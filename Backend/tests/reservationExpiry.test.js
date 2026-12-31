const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Book = require("../models/Book");
const Rental = require("../models/Rental");
const AuditLog = require("../models/AuditLog");
const Notification = require("../models/Notification");
const {
  collectReservation,
  expireReservation,
  expireOverdueReservations,
} = require("../services/reservationService");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";

const app = express();
app.use(express.json());
app.use("/api/rentals", require("../routers/rentalRoutes"));

// Approved on 1 December with three days to collect.
const at = (value) => new Date(`${value}+05:30`);
const DEADLINE = at("2026-12-04T10:00:00");
const LAST_MOMENT = at("2026-12-04T23:59:00");
const NEXT_DAY = at("2026-12-05T00:00:00");

let db;
let librarian;
let book;
let rental;

const makeUser = (role) =>
  User.create({
    fullName: "Test User",
    email: `${role}@example.com`,
    passwordHash: "not-a-real-hash",
    membershipId: role,
    role,
  });
const stock = async () => (await Book.findById(book._id)).availableStock;
const status = async () => (await Rental.findById(rental._id)).status;
const context = (now) => ({ rentalId: rental.id, actorId: librarian._id, ipAddress: "test", now });

beforeAll(async () => {
  db = await startTestDb();
});

afterAll(async () => {
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
  librarian = await makeUser("librarian");
  const reader = await makeUser("reader");
  book = await Book.create({
    title: "Test Book",
    authors: ["Author"],
    isbn: "9780306406157",
    category: new mongoose.Types.ObjectId(),
    totalStock: 1,
  });
  await Book.updateOne({ _id: book._id }, { availableStock: 0 });
  rental = await Rental.create({
    reader: reader._id,
    book: book._id,
    status: "approved",
    collectionDeadline: DEADLINE,
  });
});

test("the book can be collected until the end of the deadline day", async () => {
  const collected = await collectReservation(context(LAST_MOMENT));

  expect(collected.status).toBe("collected");
  expect(JSON.stringify(collected)).not.toContain("passwordHash");
  expect(await expireOverdueReservations(NEXT_DAY)).toEqual({ expired: 0, failed: 0 });
});

test("handover is refused after the deadline", async () => {
  await expect(collectReservation(context(NEXT_DAY))).rejects.toMatchObject({ status: 409 });
  expect(await status()).toBe("approved");
});

test("the job cancels, restocks and notifies exactly once", async () => {
  expect(await expireOverdueReservations(NEXT_DAY)).toEqual({ expired: 1, failed: 0 });
  await expireOverdueReservations(NEXT_DAY);

  expect(await status()).toBe("cancelled");
  expect(await stock()).toBe(1);
  expect(await Notification.countDocuments({ type: "reservation_expired" })).toBe(1);
});

test("nothing expires during the deadline day", async () => {
  await expireOverdueReservations(LAST_MOMENT);
  await expect(expireReservation(context(LAST_MOMENT))).rejects.toMatchObject({ status: 409 });

  expect(await status()).toBe("approved");
  expect(await stock()).toBe(0);
});

test("two expiry requests release one copy", async () => {
  const results = await Promise.allSettled([
    expireReservation(context(NEXT_DAY)),
    expireReservation(context(NEXT_DAY)),
  ]);

  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(await stock()).toBe(1);
  expect(await AuditLog.countDocuments({ action: "RENTAL_EXPIRED" })).toBe(1);
});

test("a reservation that is not yet approved does not expire", async () => {
  await Rental.updateOne({ _id: rental._id }, { status: "reserved", collectionDeadline: null });
  await expireOverdueReservations(NEXT_DAY);

  expect(await status()).toBe("reserved");
});

test("only staff can expire a reservation", async () => {
  const server = app.listen(0);
  const reader = await User.findOne({ role: "reader" });
  const expireAs = async (user) => {
    const url = `http://localhost:${server.address().port}/api/rentals/${rental.id}/expire`;
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
    return (await fetch(url, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }))
      .status;
  };

  expect(await expireAs(reader)).toBe(403);
  server.close();
});