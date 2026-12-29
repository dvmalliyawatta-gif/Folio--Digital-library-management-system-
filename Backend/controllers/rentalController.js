const mongoose = require("mongoose");
const Rental = require("../models/Rental");
const Book = require("../models/Book");
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");
const { RENTAL_STATUS, ACTIVE_RENTAL_STATUSES } = require("../config/constants");
const { getSystemSettings } = require("../services/settingsService");
const { returnRental } = require("../services/returnService");

// Reader fields that are safe to send back (never the password hash or tokens).
const READER_FIELDS = "fullName email membershipId";
const BOOK_AND_READER = [{ path: "book" }, { path: "reader", select: READER_FIELDS }];

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const sendError = (res, status, message) => res.status(status).json({ success: false, message });

/** Logs the real error on the server and sends the client a safe message. */
const sendServerError = (res, error, message) => {
  console.error(`[Rental] ${message}`, error);
  return sendError(res, 500, message);
};

/** Returns why this reader may not reserve now, or null if they may. */
const findReservationBlocker = async (reader, settings) => {
  // BR-005: unpaid penalty above the limit
  if (reader.penaltyBalance > settings.maxPenaltyBalance) {
    return `You have an outstanding penalty of Rs. ${reader.penaltyBalance}. Please settle before reserving.`;
  }

  // BR-001: maximum active rentals
  const activeCount = await Rental.countDocuments({
    reader: reader._id,
    status: { $in: ACTIVE_RENTAL_STATUSES },
  });
  if (activeCount >= settings.maxRentalLimit) {
    return `You have reached the maximum rental limit of ${settings.maxRentalLimit} books.`;
  }

  // BR-004: too many overdue books
  const overdueCount = await Rental.countDocuments({
    reader: reader._id,
    status: RENTAL_STATUS.OVERDUE,
  });
  if (overdueCount >= settings.maxRentalLimit) {
    return "You have overdue books. Please return them before reserving.";
  }
  return null;
};

// ── Reserve Book (Reader) ─────────────────────────────────────────────────────
const reserveBook = async (req, res) => {
  try {
    const settings = await getSystemSettings();
    const { bookId } = req.body ?? {};
    const reader = req.user;

    const blocker = await findReservationBlocker(reader, settings);
    if (blocker) return sendError(res, 403, blocker);

    // BR-006: No duplicate ISBN rental
    const book = await Book.findById(bookId);
    if (!book || book.status === "archived") {
      return sendError(res, 404, "Book not found.");
    }

    const duplicateRental = await Rental.findOne({
      reader: reader._id,
      book: bookId,
      status: { $in: ACTIVE_RENTAL_STATUSES },
    });

    if (duplicateRental) {
      return sendError(res, 400, "You already have an active rental for this book.");
    }

    // Check available stock
    if (book.availableStock < 1) {
      return sendError(res, 400, "No copies available for this book.");
    }

    // Create rental and decrement available stock atomically
    const session = await Rental.startSession();
    session.startTransaction();

    try {
      const rental = await Rental.create(
        [{ reader: reader._id, book: bookId }],
        { session }
      );

      await Book.findByIdAndUpdate(
        bookId,
        { $inc: { availableStock: -1 } },
        { session }
      );

      await session.commitTransaction();
      session.endSession();

      await Notification.create({
        recipient: reader._id,
        type: "reservation_placed",
        title: "Reservation Placed",
        message: `Your reservation for "${book.title}" has been placed and is awaiting approval.`,
        rental: rental[0]._id,
      });

      await AuditLog.create({
        actor: reader._id,
        action: "RENTAL_RESERVED",
        targetModel: "Rental",
        targetId: rental[0]._id,
        ipAddress: req.ip,
      });

      return res.status(201).json({
        success: true,
        message: "Book reserved successfully. Awaiting librarian approval.",
        rental: rental[0],
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  } catch (error) {
    return sendServerError(res, error, "Failed to reserve book.");
  }
};

// ── Approve Reservation (Librarian) ──────────────────────────────────────────
const approveReservation = async (req, res) => {
  try {
    const settings = await getSystemSettings();

    const rental = await Rental.findById(req.params.id).populate(BOOK_AND_READER);

    if (!rental || rental.status !== RENTAL_STATUS.RESERVED) {
      return sendError(res, 404, "Reservation not found or already processed.");
    }

    rental.status = RENTAL_STATUS.APPROVED;
    rental.approvedAt = new Date();
    rental.collectionDeadline = addDays(new Date(), settings.reservationHoldDays);
    rental.handledBy = req.user._id;
    await rental.save();

    await Notification.create({
      recipient: rental.reader._id,
      type: "reservation_approved",
      title: "Reservation Approved",
      message: `Your reservation for "${rental.book.title}" is approved. Please collect it by ${rental.collectionDeadline.toDateString()}.`,
      rental: rental._id,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "RENTAL_APPROVED",
      targetModel: "Rental",
      targetId: rental._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Reservation approved.",
      rental,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to approve reservation.");
  }
};

// ── Reject Reservation (Librarian) ───────────────────────────────────────────
const rejectReservation = async (req, res) => {
  try {
    const { reason } = req.body ?? {};

    if (!reason) {
      return sendError(res, 400, "A rejection reason is required.");
    }

    const rental = await Rental.findById(req.params.id).populate(BOOK_AND_READER);

    if (!rental || rental.status !== RENTAL_STATUS.RESERVED) {
      return sendError(res, 404, "Reservation not found or already processed.");
    }

    rental.status = RENTAL_STATUS.REJECTED;
    rental.rejectedAt = new Date();
    rental.rejectionReason = reason;
    rental.handledBy = req.user._id;
    await rental.save();

    // Release the reserved stock
    await Book.findByIdAndUpdate(rental.book._id, {
      $inc: { availableStock: 1 },
    });

    await Notification.create({
      recipient: rental.reader._id,
      type: "reservation_rejected",
      title: "Reservation Rejected",
      message: `Your reservation for "${rental.book.title}" was rejected. Reason: ${reason}`,
      rental: rental._id,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "RENTAL_REJECTED",
      targetModel: "Rental",
      targetId: rental._id,
      note: reason,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Reservation rejected.",
      rental,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to reject reservation.");
  }
};

// ── Record Handover / Collect (Librarian) ─────────────────────────────────────
const collectBook = async (req, res) => {
  try {
    const settings = await getSystemSettings();

    const rental = await Rental.findById(req.params.id).populate(BOOK_AND_READER);

    if (!rental || rental.status !== RENTAL_STATUS.APPROVED) {
      return sendError(res, 404, "Approved reservation not found.");
    }

    const collectedAt = new Date();
    rental.status = RENTAL_STATUS.COLLECTED;
    rental.collectedAt = collectedAt;
    rental.dueDate = addDays(collectedAt, settings.loanPeriodDays);
    rental.handledBy = req.user._id;
    await rental.save();

    await Notification.create({
      recipient: rental.reader._id,
      type: "collection_reminder",
      title: "Book Collected",
      message: `You have collected "${rental.book.title}". Please return it by ${rental.dueDate.toDateString()}.`,
      rental: rental._id,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "RENTAL_COLLECTED",
      targetModel: "Rental",
      targetId: rental._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Book handover recorded.",
      rental,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to record handover.");
  }
};

// ── Record Return (Librarian) ─────────────────────────────────────────────────
const returnBook = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return sendError(res, 400, "Invalid rental ID.");
    }

    const result = await returnRental({
      rentalId: req.params.id,
      actorId: req.user._id,
      ipAddress: req.ip,
    });
    if (!result) return sendError(res, 404, "Active rental not found.");

    const { overdueDays, penaltyAmount } = result.charge;
    return res.status(200).json({
      success: true,
      message: "Book return recorded.",
      rental: result.rental,
      penalty: overdueDays > 0 ? { overdueDays, penaltyAmount } : null,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to record return.");
  }
};

// ── Cancel Reservation (Reader) ───────────────────────────────────────────────
const cancelReservation = async (req, res) => {
  try {
    const rental = await Rental.findById(req.params.id).populate("book");

    if (!rental || rental.status !== RENTAL_STATUS.RESERVED) {
      return sendError(res, 404, "Pending reservation not found.");
    }

    // Only the owner can cancel
    if (rental.reader.toString() !== req.user._id.toString()) {
      return sendError(res, 403, "You can only cancel your own reservations.");
    }

    rental.status = RENTAL_STATUS.CANCELLED;
    rental.cancellationReason = "Cancelled by reader";
    await rental.save();

    await Book.findByIdAndUpdate(rental.book._id, {
      $inc: { availableStock: 1 },
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "RENTAL_CANCELLED",
      targetModel: "Rental",
      targetId: rental._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Reservation cancelled successfully.",
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to cancel reservation.");
  }
};

// ── Get My Rentals (Reader) ───────────────────────────────────────────────────
const getMyRentals = async (req, res) => {
  try {
    const rentals = await Rental.find({ reader: req.user._id })
      .populate("book", "title authors coverImage isbn")
      .sort("-createdAt");

    return res.status(200).json({
      success: true,
      count: rentals.length,
      rentals,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to fetch rentals.");
  }
};

// ── Get All Rentals (Librarian / Admin) ───────────────────────────────────────
const getAllRentals = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};

    const rentals = await Rental.find(filter)
      .populate("reader", "fullName email membershipId")
      .populate("book", "title isbn coverImage")
      .populate("handledBy", "fullName")
      .sort("-createdAt");

    return res.status(200).json({
      success: true,
      count: rentals.length,
      rentals,
    });
  } catch (error) {
    return sendServerError(res, error, "Failed to fetch rentals.");
  }
};

module.exports = {
  reserveBook,
  approveReservation,
  rejectReservation,
  collectBook,
  returnBook,
  cancelReservation,
  getMyRentals,
  getAllRentals,
};