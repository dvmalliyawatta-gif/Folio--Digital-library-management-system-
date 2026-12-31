const express = require("express");
const {
  getRentalReport,
  getTopBooksReport,
  getPenaltyReport,
  getDashboardStats,
} = require("../controllers/reportController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { noQuery } = require("../validators/common");
const { reportRangeQuery } = require("../validators/reportSchemas");

const router = express.Router();
const adminOnly = [protect, authorise("admin")];

router.get(
  "/dashboard",
  protect,
  authorise("admin", "librarian"),
  validate({ query: noQuery }),
  getDashboardStats
);
router.get("/rentals", adminOnly, validate({ query: reportRangeQuery }), getRentalReport);
router.get("/books", adminOnly, validate({ query: noQuery }), getTopBooksReport);
router.get("/penalties", adminOnly, validate({ query: noQuery }), getPenaltyReport);

module.exports = router;