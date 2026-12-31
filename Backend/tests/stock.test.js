const mongoose = require("mongoose");
const User = require("../models/User");
const Book = require("../models/Book");
const Rental = require("../models/Rental");
const AuditLog = require("../models/AuditLog");
const bookingService = require("../services/bookingService");
const { updateStock } = require("../controllers/bookController");
const { repairStock } = require("../scripts/repairStock");
const { startTestDb } = require("./testDb");

let db;

const makeReader = (name) =>
  User.create({
    fullName: name,
    email: `${name}@example.com`,
    passwordHash: "not-a-real-hash",
    membershipId: name,
  });
const makeBook = (totalStock, isbn = "9780306406157") =>
  Book.create({
    title: "Test Book",
    authors: ["Author"],
    isbn,
    category: new mongoose.Types.ObjectId(),
    totalStock,
  });
const stock = async (book) => (await Book.findById(book._id)).availableStock;
const reserve = (reader, book) =>
  bookingService.reserve({ readerId: reader._id, bookId: book.id, ipAddress: "test" });
const succeeded = (results) => results.filter((result) => result.status === "fulfilled").length;
const adjust = async (book, adjustment) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const req = {
    params: { id: book.id },
    body: { adjustment, reason: "Stock check" },
    user: { _id: new mongoose.Types.ObjectId() },
    ip: "test",
  };
  await updateStock(req, res);
  return res.status.mock.calls[0][0];
};

beforeAll(async () => {
  db = await startTestDb();
});

afterAll(async () => {
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
});

test("two readers cannot both reserve the last copy", async () => {
  const book = await makeBook(1);
  const readers = [await makeReader("a"), await makeReader("b")];

  const results = await Promise.allSettled(readers.map((reader) => reserve(reader, book)));

  expect(succeeded(results)).toBe(1);
  expect(await stock(book)).toBe(0);
  expect(await Rental.countDocuments()).toBe(1);
});

test("simultaneous requests cannot pass the 3-book limit (BR-001)", async () => {
  const reader = await makeReader("a");
  const isbns = ["9780306406157", "9781861972712", "9780131103627", "9780201633610", "9780132350884"];
  const books = await Promise.all(isbns.map((isbn) => makeBook(1, isbn)));

  const results = await Promise.allSettled(books.map((book) => reserve(reader, book)));

  expect(succeeded(results)).toBe(3);
  expect(await Rental.countDocuments()).toBe(3);
});

test("approve and cancel together leave stock matching the status", async () => {
  const book = await makeBook(1);
  const reader = await makeReader("a");
  const rental = await reserve(reader, book);

  const results = await Promise.allSettled([
    bookingService.approve({ rentalId: rental.id, actorId: reader._id, ipAddress: "test" }),
    bookingService.cancel({ rentalId: rental.id, readerId: reader._id, ipAddress: "test" }),
  ]);
  const { status } = await Rental.findById(rental.id);

  expect(succeeded(results)).toBe(1);
  expect(await stock(book)).toBe(status === "approved" ? 0 : 1);
});

test("cancelling twice returns one copy", async () => {
  const book = await makeBook(1);
  const reader = await makeReader("a");
  const rental = await reserve(reader, book);
  const cancel = () =>
    bookingService.cancel({ rentalId: rental.id, readerId: reader._id, ipAddress: "test" });

  await Promise.allSettled([cancel(), cancel()]);

  expect(await stock(book)).toBe(1);
  expect(await AuditLog.countDocuments({ action: "RENTAL_CANCELLED" })).toBe(1);
});

test("a stock change during a reservation keeps both changes", async () => {
  const book = await makeBook(2);
  const reader = await makeReader("a");

  await Promise.all([reserve(reader, book), adjust(book, 3)]);

  expect((await Book.findById(book.id)).totalStock).toBe(5);
  expect(await stock(book)).toBe(4);
});

test("copies that are out cannot be removed", async () => {
  const book = await makeBook(1);
  await reserve(await makeReader("a"), book);

  expect(await adjust(book, -1)).toBe(400);
  expect((await Book.findById(book.id)).totalStock).toBe(1);
});

test("repair previews first, then fixes a wrong count", async () => {
  const book = await makeBook(3);
  await reserve(await makeReader("a"), book);
  await Book.updateOne({ _id: book._id }, { availableStock: 3 });

  const preview = await repairStock();
  expect(preview.changes).toEqual([expect.objectContaining({ before: 3, after: 2 })]);
  expect(await stock(book)).toBe(3);

  await repairStock({ apply: true });
  expect(await stock(book)).toBe(2);
});