const Category = require("../models/Category");
const AuditLog = require("../models/AuditLog");

// ── Get All Categories ────────────────────────────────────────────────────────
const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find({ status: "active" }).sort("name");

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch categories.",
      error: error.message,
    });
  }
};

// ── Create Category ───────────────────────────────────────────────────────────
const createCategory = async (req, res) => {
  try {
    const { name, description, icon } = req.body;

    const existing = await Category.findOne({
      name: { $regex: new RegExp(`^${name}$`, "i") },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Category already exists.",
      });
    }

    const category = await Category.create({ name, description, icon });

    await AuditLog.create({
      actor: req.user._id,
      action: "CATEGORY_CREATED",
      targetModel: "Category",
      targetId: category._id,
      after: category.toObject(),
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create category.",
      error: error.message,
    });
  }
};

// ── Update Category ───────────────────────────────────────────────────────────
const updateCategory = async (req, res) => {
  try {
    const { name, description, icon } = req.body;

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { name, description, icon },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    await AuditLog.create({
      actor: req.user._id,
      action: "CATEGORY_UPDATED",
      targetModel: "Category",
      targetId: category._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update category.",
      error: error.message,
    });
  }
};

// ── Delete Category ───────────────────────────────────────────────────────────
const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { status: "inactive" },
      { new: true }
    );

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    await AuditLog.create({
      actor: req.user._id,
      action: "CATEGORY_DELETED",
      targetModel: "Category",
      targetId: category._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Category removed successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete category.",
      error: error.message,
    });
  }
};

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};