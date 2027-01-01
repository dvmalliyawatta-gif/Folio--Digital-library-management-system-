const { z } = require("zod");
const { objectId } = require("./common");

const MAX_STOCK = 10_000;
const MAX_PAGE_SIZE = 100;

const text = (label, maxLength) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(maxLength, `${label} is too long.`);

/** ISBN-13: digits weighted 1, 3, 1, 3... must add up to a multiple of 10. */
const hasValidCheckDigit = (isbn) =>
  [...isbn].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0) % 10 === 0;

// SRS 7.2: ISBN-13. Hyphens and spaces are removed before saving.
const isbn = z
  .string({ error: "ISBN is required." })
  .transform((value) => value.replace(/[-\s]/g, ""))
  .pipe(
    z
      .string()
      .regex(/^\d{13}$/, "ISBN must have 13 digits.")
      .refine(hasValidCheckDigit, "ISBN check digit is wrong.")
  );

const wholeNumber = (label, min, max) =>
  z
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

const category = objectId("Invalid category ID.");

// Fields that may be both set on creation and edited later.
const details = {
  title: text("Title", 200),
  authors: z.array(text("Author", 100)).min(1, "At least one author is required.").max(20),
  category,
  genre: z.array(text("Genre", 50)).max(20).optional(),
  publisher: text("Publisher", 100).optional(),
  publishedYear: wholeNumber("Published year", 1000, new Date().getFullYear() + 1).optional(),
  language: text("Language", 50).optional(),
  description: z.string().trim().max(5000, "Description is too long.").optional(),
};

const createBookBody = z.strictObject({
  ...details,
  isbn,
  totalStock: wholeNumber("Total stock", 0, MAX_STOCK),
});

// ISBN and stock are left out: stock changes need a reason (FR-L10).
const updateBookBody = z
  .strictObject(details)
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update.");

const stockBody = z.strictObject({
  adjustment: wholeNumber("Adjustment", -MAX_STOCK, MAX_STOCK).refine(
    (value) => value !== 0,
    "Adjustment cannot be zero."
  ),
  reason: text("Reason", 500),
});

const positiveNumberText = z.string().regex(/^[1-9]\d{0,5}$/, "Must be a positive whole number.");

const year = z.string().regex(/^\d{4}$/, "Invalid year.");

// Only listed filters are allowed, so "status" cannot reveal archived books.
const bookListQuery = z
  .strictObject({
    search: z.string().trim().max(100).optional(),
    category: category.optional(),
    genre: z.string().max(50).optional(),
    language: z.string().max(50).optional(),
    author: z.string().trim().max(100).optional(),
    publishedYear: year.optional(),
    yearFrom: year.optional(),
    yearTo: year.optional(),
    available: z.enum(["true", "false"]).optional(),
    sort: z
      .enum(["title", "-title", "publishedYear", "-publishedYear", "createdAt", "-createdAt"])
      .optional(),
    page: positiveNumberText.optional(),
    limit: positiveNumberText
      .refine((value) => Number(value) <= MAX_PAGE_SIZE, `Limit is at most ${MAX_PAGE_SIZE}.`)
      .optional(),
  })
  .refine(({ yearFrom, yearTo }) => !yearFrom || !yearTo || yearFrom <= yearTo, {
    message: "yearFrom must not be after yearTo.",
    path: ["yearTo"],
  })
  .refine(({ publishedYear, yearFrom, yearTo }) => !publishedYear || (!yearFrom && !yearTo), {
    message: "Use publishedYear or a year range, not both.",
    path: ["publishedYear"],
  });

module.exports = { createBookBody, updateBookBody, stockBody, bookListQuery, positiveNumberText };