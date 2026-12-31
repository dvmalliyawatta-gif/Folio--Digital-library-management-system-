const express = require("express");
const {
  getAllPenalties,
  getPenaltyByRental,
  recordPayment,
  waivePenalty,
} = require("../controllers/penaltyController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const {
  rentalIdParams,
  noQuery,
  paymentBody,
  waiverBody,
} = require("../validators/penaltySchemas");

const router = express.Router();
const staffOnly = [protect, authorise("librarian", "admin")];

router.get("/", staffOnly, validate({ query: noQuery }), getAllPenalties);
router.get("/:rentalId", staffOnly, validate({ params: rentalIdParams }), getPenaltyByRental);
router.post(
  "/:rentalId/pay",
  staffOnly,
  validate({ params: rentalIdParams, body: paymentBody }),
  recordPayment
);
router.post(
  "/:rentalId/waive",
  staffOnly,
  validate({ params: rentalIdParams, body: waiverBody }),
  waivePenalty
);

module.exports = router;