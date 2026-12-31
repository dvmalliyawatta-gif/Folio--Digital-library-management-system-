const Rental = require("../models/Rental");
require("../models/Book"); // registers the model used by populate()
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");
const { RENTAL_STATUS, OPEN_LOAN_STATUSES } = require("../config/constants");
const withTransaction = require("../utils/withTransaction");
const { getSystemSettings } = require("./settingsService");
const { chargePenalty } = require("./penaltyService");
const stockService = require("./stockService");

const describeReturn = (title, { overdueDays, penaltyAmount }) =>
  overdueDays > 0
    ? `"${title}" returned. Overdue by ${overdueDays} day(s). Penalty: Rs. ${penaltyAmount}.`
    : `"${title}" returned successfully. Thank you!`;

/** A failed notification must not make a saved return look like a failure. */
const notifyReturn = async (rental, charge) => {
  try {
    await Notification.create({
      recipient: rental.reader._id,
      type: "return_confirmed",
      title: "Book Returned",
      message: describeReturn(rental.book.title, charge),
      rental: rental._id,
    });
  } catch (error) {
    console.error(`[Return] Notification failed for rental ${rental._id}:`, error);
  }
};

/** Saves the return, stock, penalty and audit entry together. */
const saveReturn = async ({ rentalId, actorId, ipAddress, returnedAt, currentRate, session }) => {
  // Checking and changing the status in one step means that only one request
  // can ever return this rental (no double stock or double charge).
  const rental = await Rental.findOneAndUpdate(
    { _id: rentalId, status: { $in: OPEN_LOAN_STATUSES } },
    { $set: { status: RENTAL_STATUS.RETURNED, returnedAt } },
    { returnDocument: "after", session }
  );
  if (!rental) return null;

  await stockService.releaseCopy(rental.book, session);

  // BR-012: the penalty stops on the day of physical return.
  const charge = await chargePenalty({ rental, asOf: returnedAt, currentRate, session });

  const note =
    charge.overdueDays > 0
      ? `Overdue: ${charge.overdueDays} days, Penalty: Rs. ${charge.penaltyAmount}`
      : null;
  await AuditLog.create(
    [{ actor: actorId, action: "RENTAL_RETURNED", targetModel: "Rental", targetId: rental._id, note, ipAddress }],
    { session }
  );

  return { rental, charge };
};

/**
 * Records the physical return of a book (FR-L05).
 *
 * @param {object} options
 * @param {string} options.rentalId
 * @param {object} options.actorId - Librarian or admin recording the return.
 * @param {string} options.ipAddress
 * @param {Date} [options.returnedAt]
 * @returns {Promise<?{rental: object, charge: object}>} Null if there is no open loan.
 */
const returnRental = async ({ rentalId, actorId, ipAddress, returnedAt = new Date() }) => {
  const { penaltyRatePerDay: currentRate } = await getSystemSettings();

  const result = await withTransaction((session) =>
    saveReturn({ rentalId, actorId, ipAddress, returnedAt, currentRate, session })
  );
  if (!result) return null;

  // Only safe fields of the reader are loaded: never the password hash or tokens.
  await result.rental.populate([
    { path: "book" },
    { path: "reader", select: "fullName email membershipId" },
  ]);
  await notifyReturn(result.rental, result.charge);
  return result;
};

module.exports = { returnRental };