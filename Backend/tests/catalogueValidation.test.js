const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Book = require("../models/Book");
const Category = require("../models/Category");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";

const app = express();
app.use(express.json());
const PATHS = {
  book: "books",
  category: "categories",
  rental: "rentals",
  notification: "notifications",
  audit: "audit",
  report: "reports",
};
for (const name of Object.keys(PATHS)) {
  app.use(`/api/${PATHS[name]}`, require(`../routers/${name}Routes`));
}

const someId = new mongoose.Types.ObjectId().toString();
const newBook = {
  title: "Test Book",
  authors: ["Author"],
  isbn: "978-0-306-40615-7",
  category: someId,
  totalStock: 10,
};

let db;
let server;
let token;

const send = async (method, path, body) => {
  const response = await fetch(`http://localhost:${server.address().port}/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
};

beforeAll(async () => {
  db = await startTestDb();
  server = app.listen(0);
});

afterAll(async () => {
  server?.close();
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
  const admin = await User.create({
    fullName: "Test Admin",
    email: "admin@example.com",
    passwordHash: "not-a-real-hash",
    membershipId: "LIB-TEST-1",
    role: "admin",
  });
  token = jwt.sign({ id: admin.id }, process.env.JWT_SECRET);
});

describe("books", () => {
  test("a valid book is saved with the hyphens removed from its ISBN", async () => {
    const { status } = await send("POST", "/books", newBook);

    expect(status).toBe(201);
    expect((await Book.findOne()).isbn).toBe("9780306406157");
  });

  test.each([
    ["a wrong check digit", { isbn: "9780306406158" }],
    ["negative stock", { totalStock: -1 }],
    ["authors sent as text", { authors: "Author" }],
    ["a chosen available stock", { availableStock: 99 }],
  ])("rejects %s", async (_name, change) => {
    const { status } = await send("POST", "/books", { ...newBook, ...change });

    expect(status).toBe(400);
    expect(await Book.countDocuments()).toBe(0);
  });

  test("a stock adjustment sent as text changes nothing", async () => {
    const book = await Book.create({ ...newBook, isbn: "9780306406157" });
    const bad = await send("PATCH", `/books/${book.id}/stock`, { adjustment: "5", reason: "New" });

    expect(bad.status).toBe(400);
    expect((await Book.findById(book.id)).totalStock).toBe(10);

    await send("PATCH", `/books/${book.id}/stock`, { adjustment: 5, reason: "New copies" });
    expect((await Book.findById(book.id)).totalStock).toBe(15);
  });

  test.each([
    "/books?status=archived",
    "/books?limit=1000000",
    "/books/123",
    "/rentals?status=lost",
    "/audit?limit=1000000",
    "/audit?page=-1",
    "/reports/rentals?startDate=yesterday",
    "/reports/rentals?startDate=2026-12-31&endDate=2026-01-01",
  ])("GET %s gives 400", async (path) => {
    expect((await send("GET", path)).status).toBe(400);
  });

  test("an ordinary search still works", async () => {
    expect((await send("GET", "/books?search=test&page=1&limit=10")).status).toBe(200);
  });
});

describe("categories and rentals", () => {
  test("a pattern is not accepted as a category name", async () => {
    expect((await send("POST", "/categories", { name: ".*" })).status).toBe(400);
  });

  test("updating only the description keeps the name", async () => {
    const category = await Category.create({ name: "Science", icon: "flask" });
    const { status } = await send("PUT", `/categories/${category.id}`, { description: "Facts" });

    expect(status).toBe(200);
    const saved = await Category.findById(category.id);
    expect([saved.name, saved.icon, saved.description]).toEqual(["Science", "flask", "Facts"]);
  });

  test("an action with a bad ID or unexpected data gives 400", async () => {
    expect((await send("PATCH", "/rentals/abc/approve")).status).toBe(400);
    const extra = await send("PATCH", `/rentals/${someId}/approve`, { status: "returned" });
    expect(extra.status).toBe(400);
  });
});