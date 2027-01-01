const Book = require("../models/Book");
require("../models/Category"); // registers the model used by populate()
const escapeRegex = require("../utils/escapeRegex");

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT = "-createdAt";

const contains = (value) => new RegExp(escapeRegex(value), "i");
const equalsIgnoringCase = (value) => new RegExp(`^${escapeRegex(value)}$`, "i");

/** SRS 3.2: title, author, ISBN and description. */
const searchConditions = (search) => {
  const pattern = contains(search);
  // ISBNs are stored without hyphens or spaces.
  const looksLikeIsbn = /^[\d\s-]*\d[\d\s-]*$/.test(search);
  const isbnPattern = looksLikeIsbn ? contains(search.replace(/[\s-]/g, "")) : pattern;

  return [
    { title: pattern },
    { authors: pattern },
    { isbn: isbnPattern },
    { description: pattern },
  ];
};

const yearCondition = ({ publishedYear, yearFrom, yearTo }) => {
  if (publishedYear) return Number(publishedYear);
  if (!yearFrom && !yearTo) return null;
  return {
    ...(yearFrom && { $gte: Number(yearFrom) }),
    ...(yearTo && { $lte: Number(yearTo) }),
  };
};

/** Builds the one filter used for both the results and their count (FR-R04). */
const buildFilter = (query) => {
  const { search, category, genre, language, author, available } = query;
  const year = yearCondition(query);

  return {
    status: "active",
    ...(search && { $or: searchConditions(search) }),
    ...(category && { category }),
    ...(genre && { genre: equalsIgnoringCase(genre) }),
    ...(language && { language: equalsIgnoringCase(language) }),
    ...(author && { authors: contains(author) }),
    ...(year && { publishedYear: year }),
    ...(available && { availableStock: available === "true" ? { $gt: 0 } : 0 }),
  };
};

/**
 * One page of the public catalogue.
 *
 * @param {object} query - Already validated by the route.
 * @returns {Promise<{books: object[], total: number, page: number, totalPages: number}>}
 */
const listBooks = async (query) => {
  const filter = buildFilter(query);
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? DEFAULT_PAGE_SIZE);
  // The ID breaks ties, so a book cannot appear on two pages.
  const sort = `${query.sort ?? DEFAULT_SORT} _id`;

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate("category", "name")
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Book.countDocuments(filter),
  ]);

  return { books, total, page, totalPages: Math.ceil(total / limit) };
};

module.exports = { listBooks };