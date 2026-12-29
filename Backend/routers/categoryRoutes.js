const express = require("express");
const router = express.Router();

const {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");

const { protect, authorise } = require("../middleware/authMiddleware");

// Public — anyone can see categories
router.get("/", getAllCategories);

// Librarian + Admin
router.post("/", protect, authorise("librarian", "admin"), createCategory);
router.put("/:id", protect, authorise("librarian", "admin"), updateCategory);

// Admin only
router.delete("/:id", protect, authorise("admin"), deleteCategory);

module.exports = router;