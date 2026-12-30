const express = require("express");
const {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { idParams, noQuery } = require("../validators/common");
const { createCategoryBody, updateCategoryBody } = require("../validators/categorySchemas");

const router = express.Router();
const staffOnly = [protect, authorise("librarian", "admin")];

// Public
router.get("/", validate({ query: noQuery }), getAllCategories);

// Librarian and admin
router.post("/", staffOnly, validate({ body: createCategoryBody }), createCategory);
router.put(
  "/:id",
  staffOnly,
  validate({ params: idParams, body: updateCategoryBody }),
  updateCategory
);

// Admin only
router.delete("/:id", protect, authorise("admin"), validate({ params: idParams }), deleteCategory);

module.exports = router;