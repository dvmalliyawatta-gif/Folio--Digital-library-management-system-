const express = require("express");
const mongoose = require("mongoose");
const Book = require("../models/Book");
const { startTestDb } = require("./testDb");

const app = express();
app.use("/api/books", require("../routers/bookRoutes"));

const category = new mongoose.Types.ObjectId();

let db;
let server;

const list = async (query = "") => {
  const response = await fetch(`http://localhost:${server.address().port}/api/books${query}`);
  return { status: response.status, ...(await response.json()) };
};
const titles = async (query) => (await list(query)).books.map((book) => book.title);

const addBook = (title, isbn, extra) =>
  Book.create({
    title,
    isbn,
    authors: ["Some Author"],
    category,
    totalStock: 1,
    ...extra,
  });

beforeAll(async () => {
  db = await startTestDb();
  server = app.listen(0);

  await addBook("C++ Primer", "9780321714114", { authors: ["Lippman"], publishedYear: 2012 });
  await addBook("Harry Potter", "9780747532699", {
    authors: ["J. K. Rowling"],
    publishedYear: 1997,
    description: "A young wizard goes to school.",
    genre: ["Fantasy"],
  });
  const clean = await addBook("Clean Code", "9780132350884", { publishedYear: 2008 });
  await Book.updateOne({ _id: clean._id }, { availableStock: 0 });
  await addBook("Old Edition", "9780306406157", { status: "archived", publishedYear: 1990 });
});

afterAll(async () => {
  server?.close();
  await db?.stop();
});

test("pattern symbols are searched as ordinary text", async () => {
  expect(await titles("?search=C%2B%2B")).toEqual(["C++ Primer"]);
  expect(await titles("?search=.*")).toEqual([]);
  expect((await list("?search=(")).status).toBe(200);
});

test.each([
  ["part of a title", "?search=har"],
  ["the description", "?search=wizard"],
  ["a hyphenated ISBN", "?search=978-0747532699"],
  ["an author", "?author=rowling"],
  ["a genre in any case", "?genre=fantasy"],
])("finds a book by %s", async (_name, query) => {
  expect(await titles(query)).toEqual(["Harry Potter"]);
});

test("filters by year range and availability", async () => {
  expect(await titles("?yearFrom=2000&yearTo=2010")).toEqual(["Clean Code"]);
  expect(await titles("?available=true&sort=title")).toEqual(["C++ Primer", "Harry Potter"]);
});

test("the total follows the filters and excludes archived books", async () => {
  expect(await list()).toMatchObject({ total: 3, totalPages: 1 });
  expect(await list("?search=har")).toMatchObject({ total: 1, totalPages: 1 });
});

test("pages do not overlap", async () => {
  const first = await titles("?sort=title&limit=2&page=1");
  const second = await titles("?sort=title&limit=2&page=2");

  expect([...first, ...second]).toEqual(["C++ Primer", "Clean Code", "Harry Potter"]);
});

test.each(["?yearFrom=2010&yearTo=2000", "?publishedYear=2000&yearFrom=1999", "?available=yes"])(
  "rejects %s",
  async (query) => {
    expect((await list(query)).status).toBe(400);
  }
);