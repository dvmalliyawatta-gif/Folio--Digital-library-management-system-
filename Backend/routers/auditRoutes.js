const express = require("express");
const { getAuditLogs } = require("../controllers/auditController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { auditQuery } = require("../validators/reportSchemas");

const router = express.Router();

// Admin only
router.get("/", protect, authorise("admin"), validate({ query: auditQuery }), getAuditLogs);

module.exports = router;