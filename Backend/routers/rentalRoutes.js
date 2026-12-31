const express = require("express");
const {
  reserveBook,
  approveReservation,
  rejectReservation,
  collectBook,
  expireReservation,
  returnBook,
  cancelReservation,
  getMyRentals,
  getAllRentals,
} = require("../controllers/rentalController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { idParams, noQuery } = require("../validators/common");
const {
  reserveBody,
  rejectBody,
  noBody,
  rentalListQuery,
} = require("../validators/rentalSchemas");

const router = express.Router();
const readerOnly = [protect, authorise("reader")];
const staffOnly = [protect, authorise("librarian", "admin")];
const actionOnRental = validate({ params: idParams, body: noBody });

// Reader routes
router.post("/", readerOnly, validate({ body: reserveBody }), reserveBook);
router.get("/my", readerOnly, validate({ query: noQuery }), getMyRentals);
router.delete("/:id/cancel", readerOnly, actionOnRental, cancelReservation);

// Librarian and admin routes
router.get("/", staffOnly, validate({ query: rentalListQuery }), getAllRentals);
router.patch("/:id/approve", staffOnly, actionOnRental, approveReservation);
router.patch(
  "/:id/reject",
  staffOnly,
  validate({ params: idParams, body: rejectBody }),
  rejectReservation
);
router.patch("/:id/collect", staffOnly, actionOnRental, collectBook);
router.patch("/:id/expire", staffOnly, actionOnRental, expireReservation);
router.patch("/:id/return", staffOnly, actionOnRental, returnBook);

module.exports = router;