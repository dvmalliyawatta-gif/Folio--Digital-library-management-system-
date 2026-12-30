const express = require("express");
const {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
} = require("../controllers/notificationController");
const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { idParams, noQuery } = require("../validators/common");

const router = express.Router();

// All signed-in users, and only their own notifications
router.get("/my", protect, validate({ query: noQuery }), getMyNotifications);
router.patch("/:id/read", protect, validate({ params: idParams }), markAsRead);
router.patch("/read-all", protect, markAllAsRead);

module.exports = router;