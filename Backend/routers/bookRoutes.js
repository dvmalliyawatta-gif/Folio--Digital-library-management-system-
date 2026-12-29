const express = require("express");
const router = express.Router();

const {
  getAllBooks,
  getBookById,
  createBook,
  updateBook,
  updateStock,
  archiveBook,
} = require("../controllers/bookController");

const { protect, authorise, optionalAuth } = require("../middleware/authMiddleware");

// Public — guests can browse
router.get("/", optionalAuth, getAllBooks);
router.get("/:id", optionalAuth, getBookById);

// Librarian + Admin only
router.post("/", protect, authorise("librarian", "admin"), createBook);
router.put("/:id", protect, authorise("librarian", "admin"), updateBook);
router.patch("/:id/stock", protect, authorise("librarian", "admin"), updateStock);

// Admin only
router.delete("/:id", protect, authorise("admin"), archiveBook);

module.exports = router;