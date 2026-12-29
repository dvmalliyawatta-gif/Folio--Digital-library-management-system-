const express = require("express");
const router = express.Router();

const {
  getAllPenalties,
  getPenaltyByRental,
  recordPayment,
  waivePenalty,
} = require("../controllers/penaltyController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Librarian + Admin
router.get("/", protect, authorise("librarian", "admin"), getAllPenalties);
router.get("/:rentalId", protect, authorise("librarian", "admin"), getPenaltyByRental);
router.post("/:rentalId/pay", protect, authorise("librarian", "admin"), recordPayment);
router.post("/:rentalId/waive", protect, authorise("librarian", "admin"), waivePenalty);

module.exports = router;