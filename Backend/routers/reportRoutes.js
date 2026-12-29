const express = require("express");
const router = express.Router();

const {
  getRentalReport,
  getTopBooksReport,
  getPenaltyReport,
  getDashboardStats,
} = require("../controllers/reportController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Admin only
router.get("/dashboard", protect, authorise("admin", "librarian"), getDashboardStats);
router.get("/rentals", protect, authorise("admin"), getRentalReport);
router.get("/books", protect, authorise("admin"), getTopBooksReport);
router.get("/penalties", protect, authorise("admin"), getPenaltyReport);

module.exports = router;