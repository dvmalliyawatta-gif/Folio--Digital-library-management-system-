const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/User");
const Book = require("../models/Book");
const Rental = require("../models/Rental");
const Penalty = require("../models/Penalty");
const Notification = require("../models/Notification");
const SystemSettings = require("../models/SystemSettings");
const AuditLog = require("../models/AuditLog");
const { returnRental } = require("../services/returnService");
const { processOverdueRentals } = require("../services/overdueService");
const { returnBook } = require("../controllers/rentalController");
const { repairPenaltyBalances } = require("../scripts/repairPenaltyBalances");

const at = (value) => new Date(`${value}+05:30`);
const DUE = at("2026-12-01T10:00:00");
const JOB_DAY_4 = at("2026-12-05T00:00:00");
const JOB_DAY_5 = at("2026-12-06T00:00:00");
const RETURN_DAY_5 = at("2026-12-06T15:00:00");

let replicaSet;
let reader;
let book;
let rental;

const giveBack = (returnedAt = RETURN_DAY_5) =>
  returnRental({ rentalId: rental.id, actorId: reader._id, ipAddress: "test", returnedAt });
const balance = async () => (await User.findById(reader._id)).penaltyBalance;
const stock = async () => (await Book.findById(book._id)).availableStock;

beforeAll(async () => {
  // Transactions need a replica set, even with a single server.
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  // Driver 7.9+ loads "os" with import(), which Jest cannot run, so pass it in.
  await mongoose.connect(replicaSet.getUri(), { runtimeAdapters: { os: require("os") } });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
  await SystemSettings.create({});
  reader = await User.create({
    fullName: "Test Reader",
    email: "reader@example.com",
    passwordHash: "not-a-real-hash",
    membershipId: "LIB-TEST-1",
  });
  book = await Book.create({
    title: "Test Book",
    authors: ["Author"],
    isbn: "9780000000001",
    category: new mongoose.Types.ObjectId(),
    totalStock: 1,
  });
  await Book.updateOne({ _id: book._id }, { availableStock: 0 });
  rental = await Rental.create({ reader: reader._id, book: book._id, status: "collected", dueDate: DUE });
});

test("the job followed by a return charges once, not twice", async () => {
  await processOverdueRentals(JOB_DAY_5);
  const { charge } = await giveBack();

  expect(charge.penaltyAmount).toBe(100);
  expect(await balance()).toBe(100);
  expect(await Penalty.countDocuments()).toBe(1);
});

test("daily runs add only the difference and alert once", async () => {
  await processOverdueRentals(JOB_DAY_4);
  await processOverdueRentals(JOB_DAY_5);
  await processOverdueRentals(JOB_DAY_5);

  expect(await balance()).toBe(100);
  expect(await Notification.countDocuments({ type: "overdue_alert" })).toBe(1);
});

test("nothing happens later on the due date", async () => {
  await processOverdueRentals(at("2026-12-01T18:00:00"));

  expect((await Rental.findById(rental.id)).status).toBe("collected");
  expect(await Penalty.countDocuments()).toBe(0);
});

test("an on-time return costs nothing", async () => {
  await giveBack(at("2026-12-01T17:00:00"));

  expect(await balance()).toBe(0);
  expect(await stock()).toBe(1);
});

test("two returns at the same moment count once", async () => {
  const results = await Promise.all([giveBack(), giveBack()]);

  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await balance()).toBe(100);
  expect(await stock()).toBe(1);
  expect(await AuditLog.countDocuments({ action: "RENTAL_RETURNED" })).toBe(1);
});

test("the job and a return at the same moment stay consistent", async () => {
  await Promise.all([processOverdueRentals(JOB_DAY_5), giveBack()]);

  expect((await Rental.findById(rental.id)).status).toBe("returned");
  expect(await balance()).toBe(100);
});

test("the job never reopens a returned rental", async () => {
  await giveBack();
  await processOverdueRentals(at("2026-12-09T00:00:00"));

  expect((await Rental.findById(rental.id)).status).toBe("returned");
  expect(await balance()).toBe(100);
});

test("a rate change does not reprice an overdue loan", async () => {
  await processOverdueRentals(JOB_DAY_4);
  await SystemSettings.updateOne({}, { penaltyRatePerDay: 30 });
  await giveBack();

  expect(await balance()).toBe(100);
});

test("a paid penalty becomes partial when more days are added", async () => {
  await processOverdueRentals(JOB_DAY_4);
  await Penalty.updateOne({}, { paidAmount: 80, status: "paid" });
  await giveBack();

  expect((await Penalty.findOne()).status).toBe("partial");
});

test("the return response never contains the password hash", async () => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  await returnBook({ params: { id: rental.id }, user: reader, ip: "test" }, res);

  expect(res.status).toHaveBeenCalledWith(200);
  expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain("passwordHash");
});

test("repair previews first, then fixes a doubled balance", async () => {
  await giveBack();
  await User.updateOne({ _id: reader._id }, { penaltyBalance: 180 });

  const preview = await repairPenaltyBalances();
  expect(preview.changes).toEqual([expect.objectContaining({ before: 180, after: 100 })]);
  expect(await balance()).toBe(180);

  await repairPenaltyBalances({ apply: true });
  expect(await balance()).toBe(100);
});

test("repair leaves suspicious records for a person to check", async () => {
  await giveBack();
  await Penalty.updateOne({}, { paidAmount: 50 });

  const { changes, review } = await repairPenaltyBalances({ apply: true });
  expect(changes).toHaveLength(0);
  expect(review[0].problem).toMatch(/payment history/);
});