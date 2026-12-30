const Penalty = require("../models/Penalty");
const settlementService = require("../services/settlementService");
const AppError = require("../utils/AppError");
require("../models/Rental"); // registers the model used by populate()

// Reader fields that are safe to send back (never the password hash or tokens).
const READER = { path: "reader", select: "fullName email membershipId" };

/** Shows expected errors to the client and hides everything else. */
const sendFailure = (res, error, fallback) => {
  if (error instanceof AppError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  console.error(`[Penalty] ${fallback}`, error);
  return res.status(500).json({ success: false, message: fallback });
};

/** Lists all penalties, newest first. */
const getAllPenalties = async (req, res) => {
  try {
    const penalties = await Penalty.find().populate(READER).populate("rental").sort("-createdAt");
    return res.status(200).json({ success: true, count: penalties.length, penalties });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch penalties.");
  }
};

/** Returns the penalty of one rental. */
const getPenaltyByRental = async (req, res) => {
  try {
    const penalty = await Penalty.findOne({ rental: req.params.rentalId })
      .populate(READER)
      .populate("rental");

    if (!penalty) throw new AppError(404, "No penalty found for this rental.");
    return res.status(200).json({ success: true, penalty });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch penalty.");
  }
};

/** Records a payment. The body is already validated by the route. */
const recordPayment = async (req, res) => {
  try {
    const penalty = await settlementService.recordPayment({
      ...req.body,
      rentalId: req.params.rentalId,
      actor: req.user,
      ipAddress: req.ip,
    });
    await penalty.populate(READER);

    return res.status(200).json({
      success: true,
      message: `Rs. ${req.body.amount} payment recorded successfully.`,
      penalty,
    });
  } catch (error) {
    return sendFailure(res, error, "Failed to record payment.");
  }
};

/** Waives part or all of a penalty. The body is already validated by the route. */
const waivePenalty = async (req, res) => {
  try {
    const penalty = await settlementService.waivePenalty({
      ...req.body,
      rentalId: req.params.rentalId,
      actor: req.user,
      ipAddress: req.ip,
    });
    await penalty.populate(READER);

    return res.status(200).json({
      success: true,
      message: `Rs. ${req.body.amount} penalty waived successfully.`,
      penalty,
    });
  } catch (error) {
    return sendFailure(res, error, "Failed to waive penalty.");
  }
};

module.exports = { getAllPenalties, getPenaltyByRental, recordPayment, waivePenalty };