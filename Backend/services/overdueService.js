const Rental = require("../models/Rental");
const Notification = require("../models/Notification");
require("../models/Book"); // registers the model used by populate()
const { RENTAL_STATUS, OPEN_LOAN_STATUSES } = require("../config/constants");
const { countOverdueDays } = require("../utils/overdueDays");
const withTransaction = require("../utils/withTransaction");
const { getSystemSettings } = require("./settingsService");
const { chargePenalty } = require("./penaltyService");

const sendOverdueAlert = async (rental, { overdueDays, penaltyAmount }) => {
  await rental.populate("book", "title");
  await Notification.create({
    recipient: rental.reader,
    type: "overdue_alert",
    title: "Book Overdue",
    message:
      `"${rental.book.title}" is ${overdueDays} day(s) overdue. ` +
      `Current penalty: Rs. ${penaltyAmount}. Please return it as soon as possible.`,
    rental: rental._id,
  });
};

/** Marks one loan overdue and charges it, unless it was returned meanwhile. */
const processRental = async (rentalId, asOf, currentRate) => {
  const result = await withTransaction(async (session) => {
    const rental = await Rental.findOneAndUpdate(
      { _id: rentalId, status: { $in: OPEN_LOAN_STATUSES } },
      { $set: { status: RENTAL_STATUS.OVERDUE } },
      { returnDocument: "after", session }
    );
    if (!rental) return null;

    const charge = await chargePenalty({ rental, asOf, currentRate, session });
    return { rental, charge };
  });

  if (result?.charge.isFirstCharge) {
    await sendOverdueAlert(result.rental, result.charge);
  }
};

/**
 * Updates every overdue loan (BR-008). Safe to run more than once a day.
 * One failing rental does not stop the others.
 *
 * @param {Date} [asOf]
 * @returns {Promise<{processed: number, failed: number}>}
 */
const processOverdueRentals = async (asOf = new Date()) => {
  const { penaltyRatePerDay: currentRate } = await getSystemSettings();

  const candidates = await Rental.find({
    status: { $in: OPEN_LOAN_STATUSES },
    dueDate: { $lt: asOf },
  }).select("dueDate");

  // A loan that is due earlier today is not overdue yet (BR-007).
  const overdue = candidates.filter((rental) => countOverdueDays(rental.dueDate, asOf) > 0);

  const summary = { processed: 0, failed: 0 };
  for (const { _id } of overdue) {
    try {
      await processRental(_id, asOf, currentRate);
      summary.processed += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(`[PenaltyJob] Rental ${_id} failed:`, error);
    }
  }
  return summary;
};

module.exports = { processOverdueRentals };