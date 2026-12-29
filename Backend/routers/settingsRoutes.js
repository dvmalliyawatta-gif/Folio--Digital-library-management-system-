const express = require("express");
const router = express.Router();

const {
  getSettings,
  updateSettings,
} = require("../controllers/settingsController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Librarian can read, only Admin can update
router.get("/", protect, authorise("admin", "librarian"), getSettings);
router.put("/", protect, authorise("admin"), updateSettings);

module.exports = router;