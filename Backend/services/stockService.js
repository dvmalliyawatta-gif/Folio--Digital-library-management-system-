/**
 * The only place book stock changes. Each update checks and changes the count
 * in one step, so two requests can never take the same copy.
 */
const Book = require("../models/Book");

/**
 * Takes one copy of an active book.
 *
 * @returns {Promise<?object>} The book, or null if it has no free copy.
 */
const reserveCopy = (bookId, session) =>
  Book.findOneAndUpdate(
    { _id: bookId, status: "active", availableStock: { $gt: 0 } },
    { $inc: { availableStock: -1 } },
    { returnDocument: "after", session }
  );

/** Puts one copy back on the shelf. */
const releaseCopy = (bookId, session) =>
  Book.updateOne({ _id: bookId }, { $inc: { availableStock: 1 } }, { session });

/**
 * Adds new copies or removes lost and damaged ones (FR-L10).
 *
 * @returns {Promise<?object>} The updated book, or null if either count would drop below zero.
 */
const changeTotalStock = (bookId, adjustment, session) =>
  Book.findOneAndUpdate(
    { _id: bookId, totalStock: { $gte: -adjustment }, availableStock: { $gte: -adjustment } },
    { $inc: { totalStock: adjustment, availableStock: adjustment } },
    { returnDocument: "after", session }
  );

module.exports = { reserveCopy, releaseCopy, changeTotalStock };