const express = require("express");
const router = express.Router();

const {
  reserveBook,
  approveReservation,
  rejectReservation,
  collectBook,
  returnBook,
  cancelReservation,
  getMyRentals,
  getAllRentals,
} = require("../controllers/rentalController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Reader routes
router.post("/", protect, authorise("reader"), reserveBook);
router.get("/my", protect, authorise("reader"), getMyRentals);
router.delete("/:id/cancel", protect, authorise("reader"), cancelReservation);

// Librarian + Admin routes
router.get("/", protect, authorise("librarian", "admin"), getAllRentals);
router.patch("/:id/approve", protect, authorise("librarian", "admin"), approveReservation);
router.patch("/:id/reject", protect, authorise("librarian", "admin"), rejectReservation);
router.patch("/:id/collect", protect, authorise("librarian", "admin"), collectBook);
router.patch("/:id/return", protect, authorise("librarian", "admin"), returnBook);

module.exports = router;