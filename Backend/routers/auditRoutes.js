const express = require("express");
const router = express.Router();

const { getAuditLogs } = require("../controllers/auditController");
const { protect, authorise } = require("../middleware/authMiddleware");

// Admin only
router.get("/", protect, authorise("admin"), getAuditLogs);

module.exports = router;