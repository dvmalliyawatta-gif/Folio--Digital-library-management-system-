/**
 * Compares each book's availableStock with its active rentals.
 *
 *   node scripts/repairStock.js            preview only
 *   node scripts/repairStock.js --apply    save the changes
 *
 * Stop the API server before using --apply.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Book = require("../models/Book");
const Rental = require("../models/Rental");
const { ACTIVE_RENTAL_STATUSES } = require("../config/constants");

/**
 * @param {{apply?: boolean}} [options]
 * @returns {Promise<{changes: object[], review: object[]}>} Books with more
 *   active rentals than copies are listed for review and left unchanged.
 */
const repairStock = async ({ apply = false } = {}) => {
  const counts = await Rental.aggregate([
    { $match: { status: { $in: ACTIVE_RENTAL_STATUSES } } },
    { $group: { _id: "$book", active: { $sum: 1 } } },
  ]);
  const activeByBook = new Map(counts.map(({ _id, active }) => [String(_id), active]));

  const changes = [];
  const review = [];
  for (const book of await Book.find().select("title totalStock availableStock")) {
    const active = activeByBook.get(book.id) ?? 0;
    const expected = book.totalStock - active;

    if (expected < 0) {
      review.push({ title: book.title, total: book.totalStock, active });
    } else if (expected !== book.availableStock) {
      changes.push({ bookId: book.id, title: book.title, before: book.availableStock, after: expected });
    }
  }

  if (apply) {
    for (const { bookId, after } of changes) {
      await Book.updateOne({ _id: bookId }, { $set: { availableStock: after } });
    }
  }
  return { changes, review };
};

const main = async () => {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const { changes, review } = await repairStock({ apply });
    console.log(apply ? "Stock UPDATED:" : "PREVIEW (nothing saved):");
    console.table(changes);
    if (review.length) {
      console.log("More rentals than copies. Check these by hand:");
      console.table(review);
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((error) => {
    console.error("Repair failed:", error);
    process.exitCode = 1;
  });
}

module.exports = { repairStock };