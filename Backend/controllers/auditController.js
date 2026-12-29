const AuditLog = require("../models/AuditLog");

// ── Get Audit Logs (Admin) ────────────────────────────────────────────────────
const getAuditLogs = async (req, res) => {
  try {
    const { action, targetModel, startDate, endDate, page = 1, limit = 20 } = req.query;

    const filter = {};
    if (action) filter.action = new RegExp(action, "i");
    if (targetModel) filter.targetModel = targetModel;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("actor", "fullName email role")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit)),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      logs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch audit logs.",
      error: error.message,
    });
  }
};

module.exports = { getAuditLogs };