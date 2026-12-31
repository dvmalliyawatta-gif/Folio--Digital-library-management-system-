const express = require("express");
const { getSettings, updateSettings } = require("../controllers/settingsController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { noQuery } = require("../validators/common");
const { updateSettingsBody } = require("../validators/settingsSchemas");

const router = express.Router();

// Librarians can read the settings; only an admin can change them.
router.get("/", protect, authorise("admin", "librarian"), validate({ query: noQuery }), getSettings);
router.put("/", protect, authorise("admin"), validate({ body: updateSettingsBody }), updateSettings);

module.exports = router;