const Rental = require("../models/Rental");
const bookingService = require("../services/bookingService");
const reservationService = require("../services/reservationService");
const { returnRental } = require("../services/returnService");
const AppError = require("../utils/AppError");
const sendFailure = require("../utils/sendFailure");

/** Who is acting, and from where. */
const actionOn = (req) => ({ rentalId: req.params.id, actorId: req.user._id, ipAddress: req.ip });

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

/** A reader reserves a book. */
const reserveBook = async (req, res) => {
  try {
    const rental = await bookingService.reserve({
      readerId: req.user._id,
      bookId: req.body.bookId,
      ipAddress: req.ip,
    });
    const message = "Book reserved successfully. Awaiting librarian approval.";
    return ok(res, { message, rental }, 201);
  } catch (error) {
    return sendFailure(res, error, "Failed to reserve book.");
  }
};

/** Approves a reservation. */
const approveReservation = async (req, res) => {
  try {
    const rental = await bookingService.approve(actionOn(req));
    return ok(res, { message: "Reservation approved.", rental });
  } catch (error) {
    return sendFailure(res, error, "Failed to approve reservation.");
  }
};

/** Rejects a reservation with a reason. */
const rejectReservation = async (req, res) => {
  try {
    const rental = await bookingService.reject({ ...actionOn(req), reason: req.body.reason });
    return ok(res, { message: "Reservation rejected.", rental });
  } catch (error) {
    return sendFailure(res, error, "Failed to reject reservation.");
  }
};

/** A reader cancels their own reservation. */
const cancelReservation = async (req, res) => {
  try {
    await bookingService.cancel({
      rentalId: req.params.id,
      readerId: req.user._id,
      ipAddress: req.ip,
    });
    return ok(res, { message: "Reservation cancelled successfully." });
  } catch (error) {
    return sendFailure(res, error, "Failed to cancel reservation.");
  }
};

/** Records the handover of a book. */
const collectBook = async (req, res) => {
  try {
    const rental = await reservationService.collectReservation(actionOn(req));
    return ok(res, { message: "Book handover recorded.", rental });
  } catch (error) {
    return sendFailure(res, error, "Failed to record handover.");
  }
};

/** Expires a reservation that was not collected. */
const expireReservation = async (req, res) => {
  try {
    const rental = await reservationService.expireReservation(actionOn(req));
    return ok(res, { message: "Reservation expired.", rental });
  } catch (error) {
    return sendFailure(res, error, "Failed to expire reservation.");
  }
};

/** Records the return of a book. */
const returnBook = async (req, res) => {
  try {
    const result = await returnRental(actionOn(req));
    if (!result) throw new AppError(404, "Active rental not found.");

    const { overdueDays, penaltyAmount } = result.charge;
    return ok(res, {
      message: "Book return recorded.",
      rental: result.rental,
      penalty: overdueDays > 0 ? { overdueDays, penaltyAmount } : null,
    });
  } catch (error) {
    return sendFailure(res, error, "Failed to record return.");
  }
};

/** Lists the signed-in reader's rentals. */
const getMyRentals = async (req, res) => {
  try {
    const rentals = await Rental.find({ reader: req.user._id })
      .populate("book", "title authors coverImage isbn")
      .sort("-createdAt");
    return ok(res, { count: rentals.length, rentals });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch rentals.");
  }
};

/** Lists all rentals, optionally by status. */
const getAllRentals = async (req, res) => {
  try {
    const { status } = req.query;
    const rentals = await Rental.find(status ? { status } : {})
      .populate("reader", "fullName email membershipId")
      .populate("book", "title isbn coverImage")
      .populate("handledBy", "fullName")
      .sort("-createdAt");
    return ok(res, { count: rentals.length, rentals });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch rentals.");
  }
};

module.exports = {
  reserveBook,
  approveReservation,
  rejectReservation,
  collectBook,
  expireReservation,
  returnBook,
  cancelReservation,
  getMyRentals,
  getAllRentals,
};