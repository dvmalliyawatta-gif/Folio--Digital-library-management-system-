const Penalty = require("../models/Penalty");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const SystemSettings = require("../models/SystemSettings");

// ── Get All Penalties (Librarian / Admin) ─────────────────────────────────────
const getAllPenalties = async (req, res) => {
  try {
    const penalties = await Penalty.find()
      .populate("reader", "fullName email membershipId")
      .populate("rental")
      .sort("-createdAt");

    return res.status(200).json({
      success: true,
      count: penalties.length,
      penalties,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch penalties.",
      error: error.message,
    });
  }
};

// ── Get Penalty by Rental ─────────────────────────────────────────────────────
const getPenaltyByRental = async (req, res) => {
  try {
    const penalty = await Penalty.findOne({ rental: req.params.rentalId })
      .populate("reader", "fullName email")
      .populate("rental");

    if (!penalty) {
      return res.status(404).json({
        success: false,
        message: "No penalty found for this rental.",
      });
    }

    return res.status(200).json({
      success: true,
      penalty,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch penalty.",
      error: error.message,
    });
  }
};

// ── Record Payment (Librarian) ────────────────────────────────────────────────
const recordPayment = async (req, res) => {
  try {
    const { amount, method, reference } = req.body;

    const penalty = await Penalty.findOne({
      rental: req.params.rentalId,
    }).populate("reader");

    if (!penalty) {
      return res.status(404).json({
        success: false,
        message: "Penalty record not found.",
      });
    }

    const remaining = penalty.totalAmount - penalty.paidAmount - penalty.waivedAmount;

    if (amount > remaining) {
      return res.status(400).json({
        success: false,
        message: `Payment amount exceeds remaining balance of Rs. ${remaining}.`,
      });
    }

    penalty.paidAmount += amount;
    penalty.payments.push({
      amount,
      method: method || "cash",
      reference: reference || null,
      collectedBy: req.user._id,
    });

    const totalSettled = penalty.paidAmount + penalty.waivedAmount;
    penalty.status = totalSettled >= penalty.totalAmount ? "paid" : "partial";

    await penalty.save();

    // Update reader penalty balance
    await User.findByIdAndUpdate(penalty.reader._id, {
      $inc: { penaltyBalance: -amount },
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "PENALTY_PAYMENT_RECORDED",
      targetModel: "Penalty",
      targetId: penalty._id,
      note: `Rs. ${amount} collected via ${method}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Rs. ${amount} payment recorded successfully.`,
      penalty,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to record payment.",
      error: error.message,
    });
  }
};

// ── Waive Penalty (Librarian / Admin) ─────────────────────────────────────────
const waivePenalty = async (req, res) => {
  try {
    const { amount, reason } = req.body;
    const settings = await SystemSettings.findOne() || {};
    const waiverLimit = settings.penaltyWaiverLimit || 500;

    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "A reason is required for waiving a penalty.",
      });
    }

    // BR-010: Librarians can only waive up to the limit
    if (req.user.role === "librarian" && amount > waiverLimit) {
      return res.status(403).json({
        success: false,
        message: `Librarians can only waive up to Rs. ${waiverLimit}. This requires Admin approval.`,
      });
    }

    const penalty = await Penalty.findOne({
      rental: req.params.rentalId,
    }).populate("reader");

    if (!penalty) {
      return res.status(404).json({
        success: false,
        message: "Penalty record not found.",
      });
    }

    penalty.waivedAmount += amount;
    penalty.waivedBy = req.user._id;
    penalty.waiverReason = reason;

    const totalSettled = penalty.paidAmount + penalty.waivedAmount;
    penalty.status = totalSettled >= penalty.totalAmount ? "waived" : "partial";

    await penalty.save();

    await User.findByIdAndUpdate(penalty.reader._id, {
      $inc: { penaltyBalance: -amount },
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "PENALTY_WAIVED",
      targetModel: "Penalty",
      targetId: penalty._id,
      note: `Rs. ${amount} waived. Reason: ${reason}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Rs. ${amount} penalty waived successfully.`,
      penalty,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to waive penalty.",
      error: error.message,
    });
  }
};

module.exports = {
  getAllPenalties,
  getPenaltyByRental,
  recordPayment,
  waivePenalty,
};