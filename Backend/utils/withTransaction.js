const mongoose = require("mongoose");

/**
 * Runs database work in one transaction: all of it is saved, or none of it.
 * MongoDB may run the work again after a write conflict, so the work must
 * only touch the database (no emails or other outside effects).
 *
 * @template T
 * @param {(session: import("mongoose").ClientSession) => Promise<T>} work
 * @returns {Promise<T>} Whatever the work returned.
 */
const withTransaction = async (work) => {
  let result;
  await mongoose.connection.transaction(async (session) => {
    result = await work(session);
  });
  return result;
};

module.exports = withTransaction;