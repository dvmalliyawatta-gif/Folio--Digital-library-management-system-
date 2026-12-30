const mongoose = require("mongoose");
const User = require("../models/User");
const Penalty = require("../models/Penalty");
const AuditLog = require("../models/AuditLog");
const SystemSettings = require("../models/SystemSettings");
const validate = require("../middleware/validate");
const { paymentBody, waiverBody } = require("../validators/penaltySchemas");
const { recordPayment, waivePenalty } = require("../services/settlementService");
const controller = require("../controllers/penaltyController");
const { startTestDb } = require("./testDb");

const rentalId = new mongoose.Types.ObjectId().toString();
const librarian = { _id: new mongoose.Types.ObjectId(), role: "librarian" };
const admin = { _id: new mongoose.Types.ObjectId(), role: "admin" };

let db;
let reader;

const fakeResponse = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });
const pay = (amount) =>
  recordPayment({ rentalId, amount, method: "cash", actor: librarian, ipAddress: "test" });
const waive = (amount, actor = librarian) =>
  waivePenalty({ rentalId, amount, reason: "Flood damage", actor, ipAddress: "test" });
const balance = async () => (await User.findById(reader._id)).penaltyBalance;

const givePenalty = async (totalAmount) => {
  await Penalty.create({ rental: rentalId, reader: reader._id, totalAmount });
  await User.updateOne({ _id: reader._id }, { penaltyBalance: totalAmount });
};

beforeAll(async () => {
  db = await startTestDb();
});

afterAll(async () => {
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
  await SystemSettings.create({});
  reader = await User.create({
    fullName: "Test Reader",
    email: "reader@example.com",
    passwordHash: "not-a-real-hash",
    membershipId: "LIB-TEST-1",
  });
});

describe("request validation", () => {
  test.each([
    ["an amount sent as text", paymentBody, { amount: "50" }],
    ["a negative amount", paymentBody, { amount: -50 }],
    ["a zero amount", paymentBody, { amount: 0 }],
    ["cents", paymentBody, { amount: 10.5 }],
    ["an unknown field", paymentBody, { amount: 10, paidAmount: 0 }],
    ["a digital payment without a reference", paymentBody, { amount: 10, method: "digital" }],
    ["a blank waiver reason", waiverBody, { amount: 10, reason: "   " }],
    ["a missing body", paymentBody, undefined],
  ])("rejects %s", (_name, schema, body) => {
    const res = fakeResponse();
    const next = jest.fn();
    validate({ body: schema })({ body }, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  test("accepts a cash payment and fills in the method", () => {
    const req = { body: { amount: 10 } };
    const next = jest.fn();
    validate({ body: paymentBody })(req, fakeResponse(), next);

    expect(next).toHaveBeenCalled();
    expect(req.body.method).toBe("cash");
  });
});

describe("payments and waivers", () => {
  test("part payments reduce the balance until paid", async () => {
    await givePenalty(100);
    await pay(40);
    const penalty = await pay(60);

    expect(penalty.status).toBe("paid");
    expect(await balance()).toBe(0);
    expect(await AuditLog.countDocuments()).toBe(2);
  });

  test("a payment above the remaining amount changes nothing", async () => {
    await givePenalty(100);

    await expect(pay(101)).rejects.toMatchObject({ status: 400 });
    expect(await balance()).toBe(100);
  });

  test("a waiver cannot make the balance negative", async () => {
    await givePenalty(100);

    await expect(waive(500)).rejects.toMatchObject({ status: 400 });
    expect(await balance()).toBe(100);
  });

  test("two payments at the same moment cannot overpay", async () => {
    await givePenalty(100);
    const results = await Promise.allSettled([pay(100), pay(100)]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await balance()).toBe(0);
    expect((await Penalty.findOne()).paidAmount).toBe(100);
  });

  test("a librarian cannot pass the limit in small steps (BR-010)", async () => {
    await givePenalty(900);
    await waive(300);

    await expect(waive(300)).rejects.toMatchObject({ status: 403 });
    await waive(200);
    expect(await balance()).toBe(400);
  });

  test("an admin may waive above the limit", async () => {
    await givePenalty(900);
    const penalty = await waive(900, admin);

    expect(penalty.status).toBe("waived");
    expect(await balance()).toBe(0);
  });

  test("a missing penalty gives 404", async () => {
    await expect(pay(10)).rejects.toMatchObject({ status: 404 });
  });

  test("the payment response never contains the password hash", async () => {
    await givePenalty(100);
    const res = fakeResponse();
    await controller.recordPayment(
      { params: { rentalId }, body: { amount: 10, method: "cash" }, user: librarian, ip: "test" },
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(JSON.stringify(res.json.mock.calls[0][0])).not.toContain("passwordHash");
  });
});