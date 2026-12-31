const Rental = require("../models/Rental");
require("../models/Book"); // registers the model used by populate()
const AppError = require("../utils/AppError");
const withTransaction = require("../utils/withTransaction");
const { RENTAL_STATUS } = require("../config/constants");
const { countOverdueDays } = require("../utils/overdueDays");
const { getSystemSettings } = require("./settingsService");
const stockService = require("./stockService");
const { addDays, auditRental, loadDetails, notifyReader } = require("./rentalSupport");

const EXPIRY_REASON = "Not collected before the deadline";

/** The whole deadline day can be used; a reservation expires the day after. */
const isPastDeadline = (deadline, now) =>
  Boolean(deadline) && countOverdueDays(deadline, now) > 0;

const findApproved = async (rentalId, session) => {
  const rental = await Rental.findOne({ _id: rentalId, status: RENTAL_STATUS.APPROVED }).session(
    session
  );
  if (!rental) throw new AppError(404, "Approved reservation not found.");
  return rental;
};

/**
 * Records the handover of an approved reservation (FR-L04, BR-002, BR-003).
 *
 * @param {{rentalId: string, actorId: object, ipAddress: string, now?: Date}} options
 * @returns {Promise<object>} The collected rental.
 * @throws {AppError} If it is not approved or the deadline has passed.
 */
const collectReservation = async ({ rentalId, actorId, ipAddress, now = new Date() }) => {
  const { loanPeriodDays } = await getSystemSettings();

  const rental = await withTransaction(async (session) => {
    const approved = await findApproved(rentalId, session);
    if (isPastDeadline(approved.collectionDeadline, now)) {
      throw new AppError(409, "The collection deadline has passed. Expire this reservation.");
    }

    approved.set({
      status: RENTAL_STATUS.COLLECTED,
      collectedAt: now,
      dueDate: addDays(now, loanPeriodDays),
      handledBy: actorId,
    });
    await approved.save({ session });
    await auditRental("RENTAL_COLLECTED", approved, { actorId, ipAddress }, session);
    return approved;
  });

  await loadDetails(rental);
  await notifyReader(
    rental,
    "collection_reminder",
    "Book Collected",
    `You have collected "${rental.book.title}". Please return it by ${rental.dueDate.toDateString()}.`
  );
  return rental;
};

/**
 * Cancels an uncollected reservation and returns the copy to stock
 * (BR-002, FR-L13). Status and stock change together, so a copy is never
 * released twice.
 *
 * @param {{rentalId: string, actorId?: object, ipAddress?: string, now?: Date}} options
 *   actorId is left out when the system does this.
 * @returns {Promise<object>} The cancelled rental.
 * @throws {AppError} If it is not approved or still within the deadline.
 */
const expireReservation = async ({ rentalId, actorId, ipAddress, now = new Date() }) => {
  const rental = await withTransaction(async (session) => {
    const approved = await findApproved(rentalId, session);
    if (!isPastDeadline(approved.collectionDeadline, now)) {
      throw new AppError(409, "This reservation is still within its collection deadline.");
    }

    approved.set({ status: RENTAL_STATUS.CANCELLED, cancellationReason: EXPIRY_REASON });
    await approved.save({ session });
    await stockService.releaseCopy(approved.book, session);

    // The audit log needs a user as actor, so system actions are not logged there.
    if (actorId) await auditRental("RENTAL_EXPIRED", approved, { actorId, ipAddress }, session);
    return approved;
  });

  await loadDetails(rental);
  await notifyReader(
    rental,
    "reservation_expired",
    "Reservation Expired",
    `Your reservation for "${rental.book.title}" was cancelled because it was not collected in time.`
  );
  return rental;
};

/**
 * Expires every reservation past its deadline. One failure does not stop the rest.
 *
 * @param {Date} [now]
 * @returns {Promise<{expired: number, failed: number}>}
 */
const expireOverdueReservations = async (now = new Date()) => {
  const candidates = await Rental.find({
    status: RENTAL_STATUS.APPROVED,
    collectionDeadline: { $lt: now },
  }).select("collectionDeadline");

  const summary = { expired: 0, failed: 0 };
  for (const rental of candidates) {
    if (!isPastDeadline(rental.collectionDeadline, now)) continue;
    try {
      await expireReservation({ rentalId: rental._id, now });
      summary.expired += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(`[ReservationJob] Rental ${rental._id} failed:`, error);
    }
  }
  return summary;
};

module.exports = { collectReservation, expireReservation, expireOverdueReservations };