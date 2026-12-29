const express = require("express");
const router = express.Router();

const {
  getAllUsers,
  getUserById,
  updateProfile,
  changePassword,
  updateUserStatus,
  deleteUser,
} = require("../controllers/userController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Authenticated reader — own profile
router.put("/profile", protect, updateProfile);
router.patch("/change-password", protect, changePassword);

// Admin only
router.get("/", protect, authorise("admin"), getAllUsers);
router.get("/:id", protect, authorise("admin", "librarian"), getUserById);
router.patch("/:id/status", protect, authorise("admin"), updateUserStatus);
router.delete("/:id", protect, authorise("admin"), deleteUser);

module.exports = router;