const SystemSettings = require("../models/SystemSettings");
const AuditLog = require("../models/AuditLog");

// ── Get Settings ──────────────────────────────────────────────────────────────
const getSettings = async (req, res) => {
  try {
    let settings = await SystemSettings.findOne();
    if (!settings) settings = await SystemSettings.create({});

    return res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch settings.",
      error: error.message,
    });
  }
};

// ── Update Settings (Admin) ───────────────────────────────────────────────────
const updateSettings = async (req, res) => {
  try {
    const {
      maxRentalLimit,
      reservationHoldDays,
      loanPeriodDays,
      penaltyRatePerDay,
      penaltyWaiverLimit,
      maxPenaltyBalance,
    } = req.body;

    let settings = await SystemSettings.findOne();
    if (!settings) settings = new SystemSettings();

    const before = settings.toObject();

    if (maxRentalLimit !== undefined) settings.maxRentalLimit = maxRentalLimit;
    if (reservationHoldDays !== undefined) settings.reservationHoldDays = reservationHoldDays;
    if (loanPeriodDays !== undefined) settings.loanPeriodDays = loanPeriodDays;
    if (penaltyRatePerDay !== undefined) settings.penaltyRatePerDay = penaltyRatePerDay;
    if (penaltyWaiverLimit !== undefined) settings.penaltyWaiverLimit = penaltyWaiverLimit;
    if (maxPenaltyBalance !== undefined) settings.maxPenaltyBalance = maxPenaltyBalance;

    settings.updatedBy = req.user._id;
    await settings.save();

    await AuditLog.create({
      actor: req.user._id,
      action: "SETTINGS_UPDATED",
      targetModel: "SystemSettings",
      targetId: settings._id,
      before,
      after: settings.toObject(),
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Settings updated successfully.",
      settings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update settings.",
      error: error.message,
    });
  }
};

module.exports = { getSettings, updateSettings };