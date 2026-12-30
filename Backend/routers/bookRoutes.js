const express = require("express");
const {
  getAllBooks,
  getBookById,
  createBook,
  updateBook,
  updateStock,
  archiveBook,
} = require("../controllers/bookController");
const { protect, authorise, optionalAuth } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { idParams, noQuery } = require("../validators/common");
const {
  createBookBody,
  updateBookBody,
  stockBody,
  bookListQuery,
} = require("../validators/bookSchemas");

const router = express.Router();
const staffOnly = [protect, authorise("librarian", "admin")];

// Public: guests can browse
router.get("/", optionalAuth, validate({ query: bookListQuery }), getAllBooks);
router.get("/:id", optionalAuth, validate({ params: idParams, query: noQuery }), getBookById);

// Librarian and admin
router.post("/", staffOnly, validate({ body: createBookBody }), createBook);
router.put("/:id", staffOnly, validate({ params: idParams, body: updateBookBody }), updateBook);
router.patch("/:id/stock", staffOnly, validate({ params: idParams, body: stockBody }), updateStock);

// Admin only
router.delete("/:id", protect, authorise("admin"), validate({ params: idParams }), archiveBook);

module.exports = router;