const Rental = require("../models/Rental");
const Book = require("../models/Book");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const withTransaction = require("../utils/withTransaction");
const { RENTAL_STATUS, ACTIVE_RENTAL_STATUSES } = require("../config/constants");
const { getSystemSettings } = require("./settingsService");
const stockService = require("./stockService");
const { addDays, auditRental, loadDetails, notifyReader } = require("./rentalSupport");

/** Throws if this reader may not reserve this book now. */
const assertMayReserve = async (reader, bookId, settings, session) => {
  // BR-005
  if (reader.penaltyBalance > settings.maxPenaltyBalance) {
    throw new AppError(
      403,
      `You have an outstanding penalty of Rs. ${reader.penaltyBalance}. Please settle before reserving.`
    );
  }

  const active = await Rental.find({ reader: reader._id, status: { $in: ACTIVE_RENTAL_STATUSES } })
    .select("book status")
    .session(session);

  // BR-001
  if (active.length >= settings.maxRentalLimit) {
    throw new AppError(
      403,
      `You have reached the maximum rental limit of ${settings.maxRentalLimit} books.`
    );
  }
  // BR-004
  const overdue = active.filter(({ status }) => status === RENTAL_STATUS.OVERDUE);
  if (overdue.length >= settings.maxRentalLimit) {
    throw new AppError(403, "You have overdue books. Please return them before reserving.");
  }
  // BR-006
  if (active.some(({ book }) => String(book) === String(bookId))) {
    throw new AppError(400, "You already have an active rental for this book.");
  }
};

/** Explains why no copy could be taken. */
const stockError = async (bookId, session) => {
  const exists = await Book.exists({ _id: bookId, status: "active" }).session(session);
  return exists
    ? new AppError(400, "No copies available for this book.")
    : new AppError(404, "Book not found.");
};

/**
 * Reserves a book for a reader (FR-R06).
 *
 * @param {{readerId: object, bookId: string, ipAddress: string}} options
 * @returns {Promise<object>} The new rental.
 */
const reserve = async ({ readerId, bookId, ipAddress }) => {
  const settings = await getSystemSettings();

  const { rental, book } = await withTransaction(async (session) => {
    // Writing to the reader first makes their simultaneous requests take turns,
    // so the rental limit cannot be passed.
    const reader = await User.findByIdAndUpdate(
      readerId,
      { $set: { updatedAt: new Date() } },
      { returnDocument: "after", session }
    );
    await assertMayReserve(reader, bookId, settings, session);

    const copy = await stockService.reserveCopy(bookId, session);
    if (!copy) throw await stockError(bookId, session);

    const [created] = await Rental.create([{ reader: readerId, book: bookId }], { session });
    await auditRental("RENTAL_RESERVED", created, { actorId: readerId, ipAddress }, session);
    return { rental: created, book: copy };
  });

  await notifyReader(
    rental,
    "reservation_placed",
    "Reservation Placed",
    `Your reservation for "${book.title}" has been placed and is awaiting approval.`
  );
  return rental;
};

/** Loads a reservation that is still waiting for a decision. */
const findPending = async (rentalId, session) => {
  const rental = await Rental.findOne({ _id: rentalId, status: RENTAL_STATUS.RESERVED }).session(
    session
  );
  if (!rental) throw new AppError(404, "Reservation not found or already processed.");
  return rental;
};

/** FR-L02. */
const approve = async ({ rentalId, actorId, ipAddress }) => {
  const { reservationHoldDays } = await getSystemSettings();

  const rental = await withTransaction(async (session) => {
    const pending = await findPending(rentalId, session);
    const now = new Date();
    pending.set({
      status: RENTAL_STATUS.APPROVED,
      approvedAt: now,
      collectionDeadline: addDays(now, reservationHoldDays),
      handledBy: actorId,
    });
    await pending.save({ session });
    await auditRental("RENTAL_APPROVED", pending, { actorId, ipAddress }, session);
    return pending;
  });

  await loadDetails(rental);
  await notifyReader(
    rental,
    "reservation_approved",
    "Reservation Approved",
    `Your reservation for "${rental.book.title}" is approved. ` +
      `Please collect it by ${rental.collectionDeadline.toDateString()}.`
  );
  return rental;
};

/** FR-L03: rejects and returns the copy to stock. */
const reject = async ({ rentalId, reason, actorId, ipAddress }) => {
  const rental = await withTransaction(async (session) => {
    const pending = await findPending(rentalId, session);
    pending.set({
      status: RENTAL_STATUS.REJECTED,
      rejectedAt: new Date(),
      rejectionReason: reason,
      handledBy: actorId,
    });
    await pending.save({ session });
    await stockService.releaseCopy(pending.book, session);
    await auditRental("RENTAL_REJECTED", pending, { actorId, ipAddress, note: reason }, session);
    return pending;
  });

  await loadDetails(rental);
  await notifyReader(
    rental,
    "reservation_rejected",
    "Reservation Rejected",
    `Your reservation for "${rental.book.title}" was rejected. Reason: ${reason}`
  );
  return rental;
};

/** FR-R07: a reader cancels their own pending reservation. */
const cancel = ({ rentalId, readerId, ipAddress }) =>
  withTransaction(async (session) => {
    const pending = await findPending(rentalId, session);
    if (String(pending.reader) !== String(readerId)) {
      throw new AppError(403, "You can only cancel your own reservations.");
    }

    pending.set({ status: RENTAL_STATUS.CANCELLED, cancellationReason: "Cancelled by reader" });
    await pending.save({ session });
    await stockService.releaseCopy(pending.book, session);
    await auditRental("RENTAL_CANCELLED", pending, { actorId: readerId, ipAddress }, session);
  });

module.exports = { reserve, approve, reject, cancel };