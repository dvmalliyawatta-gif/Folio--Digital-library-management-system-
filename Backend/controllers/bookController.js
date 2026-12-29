const Book = require("../models/Book");
const AuditLog = require("../models/AuditLog");
const APIFeatures = require("../utils/apiFeatures");

// ── Get All Books (public, with search + filter + pagination) ─────────────────
const getAllBooks = async (req, res) => {
  try {
    const features = new APIFeatures(
      Book.find({ status: "active" }).populate("category", "name"),
      req.query
    )
      .search(["title", "authors", "isbn"])
      .filter()
      .sort()
      .paginate();

    const books = await features.query;
    const total = await Book.countDocuments({ status: "active" });

    return res.status(200).json({
      success: true,
      total,
      count: books.length,
      books,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch books.",
      error: error.message,
    });
  }
};

// ── Get Single Book ───────────────────────────────────────────────────────────
const getBookById = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id).populate("category", "name");

    if (!book || book.status === "archived") {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    return res.status(200).json({
      success: true,
      book,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch book.",
      error: error.message,
    });
  }
};

// ── Create Book (Librarian / Admin) ───────────────────────────────────────────
const createBook = async (req, res) => {
  try {
    const {
      title, authors, isbn, category, genre,
      publisher, publishedYear, language,
      description, totalStock,
    } = req.body;

    const existingBook = await Book.findOne({ isbn });
    if (existingBook) {
      return res.status(400).json({
        success: false,
        message: "A book with this ISBN already exists.",
      });
    }

    const coverImage = req.file?.path || null; // Cloudinary URL via multer

    const book = await Book.create({
      title, authors, isbn, category, genre,
      publisher, publishedYear, language,
      description, totalStock, coverImage,
    });

    await AuditLog.create({
      actor: req.user._id,
      action: "BOOK_CREATED",
      targetModel: "Book",
      targetId: book._id,
      after: book.toObject(),
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: "Book added successfully.",
      book,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create book.",
      error: error.message,
    });
  }
};



// ── Update Book (Librarian / Admin) ───────────────────────────────────────────
const updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    const before = book.toObject();

    const allowedFields = [
      "title", "authors", "category", "genre",
      "publisher", "publishedYear", "language", "description",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        book[field] = req.body[field];
      }
    });

    if (req.file?.path) {
      book.coverImage = req.file.path;
    }

    await book.save();

    await AuditLog.create({
      actor: req.user._id,
      action: "BOOK_UPDATED",
      targetModel: "Book",
      targetId: book._id,
      before,
      after: book.toObject(),
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Book updated successfully.",
      book,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update book.",
      error: error.message,
    });
  }
};

// ── Update Stock ──────────────────────────────────────────────────────────────
const updateStock = async (req, res) => {
  try {
    const { adjustment, reason } = req.body;
    // adjustment: positive = new copies, negative = lost/damaged

    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "A reason is required for stock adjustments.",
      });
    }

    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    const newTotal = book.totalStock + adjustment;
    const newAvailable = book.availableStock + adjustment;

    if (newTotal < 0 || newAvailable < 0) {
      return res.status(400).json({
        success: false,
        message: "Stock adjustment would result in negative stock.",
      });
    }

    const before = book.toObject();
    book.totalStock = newTotal;
    book.availableStock = newAvailable;
    await book.save();

    await AuditLog.create({
      actor: req.user._id,
      action: "STOCK_UPDATED",
      targetModel: "Book",
      targetId: book._id,
      before,
      after: book.toObject(),
      note: reason,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Stock updated successfully.",
      book,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update stock.",
      error: error.message,
    });
  }
};

// ── Archive Book (Admin) ──────────────────────────────────────────────────────
const archiveBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      { status: "archived" },
      { new: true }
    );

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    await AuditLog.create({
      actor: req.user._id,
      action: "BOOK_ARCHIVED",
      targetModel: "Book",
      targetId: book._id,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: "Book archived successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to archive book.",
      error: error.message,
    });
  }
};

module.exports = {
  getAllBooks,
  getBookById,
  createBook,
  updateBook,
  updateStock,
  archiveBook,
};