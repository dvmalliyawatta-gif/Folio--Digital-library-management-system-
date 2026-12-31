const Book = require("../models/Book");
const AuditLog = require("../models/AuditLog");
require("../models/Category"); // registers the model used by populate()
const APIFeatures = require("../utils/apiFeatures");
const AppError = require("../utils/AppError");
const sendFailure = require("../utils/sendFailure");
const withTransaction = require("../utils/withTransaction");
const stockService = require("../services/stockService");

const DUPLICATE_KEY = 11000;

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

const audit = (req, action, book, details) => ({
  actor: req.user._id,
  action,
  targetModel: "Book",
  targetId: book._id,
  ipAddress: req.ip,
  ...details,
});

/** Public catalogue with search, filters and pages (FR-R03). */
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
    return ok(res, { total, count: books.length, books });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch books.");
  }
};

/** One active book (FR-R05). */
const getBookById = async (req, res) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, status: "active" }).populate(
      "category",
      "name"
    );
    if (!book) throw new AppError(404, "Book not found.");
    return ok(res, { book });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch book.");
  }
};

/** Adds a book (FR-L08). The route has already validated the body. */
const createBook = async (req, res) => {
  try {
    const book = await Book.create({ ...req.body, coverImage: req.file?.path ?? null });
    await AuditLog.create(audit(req, "BOOK_CREATED", book, { after: book.toObject() }));
    return ok(res, { message: "Book added successfully.", book }, 201);
  } catch (error) {
    // The unique index also catches two requests that arrive together.
    const failure =
      error.code === DUPLICATE_KEY
        ? new AppError(400, "A book with this ISBN already exists.")
        : error;
    return sendFailure(res, failure, "Failed to create book.");
  }
};

/** Edits book details (FR-L09). Stock is never changed here. */
const updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) throw new AppError(404, "Book not found.");

    const before = book.toObject();
    book.set(req.body);
    if (req.file?.path) book.coverImage = req.file.path;
    // save() writes only the changed fields, so it cannot overwrite stock.
    await book.save();

    await AuditLog.create(audit(req, "BOOK_UPDATED", book, { before, after: book.toObject() }));
    return ok(res, { message: "Book updated successfully.", book });
  } catch (error) {
    return sendFailure(res, error, "Failed to update book.");
  }
};

/** Adds or removes copies, with a reason (FR-L10). */
const updateStock = async (req, res) => {
  try {
    const { adjustment, reason } = req.body;

    const book = await withTransaction(async (session) => {
      const updated = await stockService.changeTotalStock(req.params.id, adjustment, session);
      if (!updated) {
        const exists = await Book.exists({ _id: req.params.id }).session(session);
        throw exists
          ? new AppError(400, "Stock adjustment would result in negative stock.")
          : new AppError(404, "Book not found.");
      }

      const { totalStock, availableStock } = updated;
      const before = {
        totalStock: totalStock - adjustment,
        availableStock: availableStock - adjustment,
      };
      await AuditLog.create(
        [
          audit(req, "STOCK_UPDATED", updated, {
            before,
            after: { totalStock, availableStock },
            note: reason,
          }),
        ],
        { session }
      );
      return updated;
    });

    return ok(res, { message: "Stock updated successfully.", book });
  } catch (error) {
    return sendFailure(res, error, "Failed to update stock.");
  }
};

/** Hides a book without deleting its records. */
const archiveBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      { status: "archived" },
      { returnDocument: "after" }
    );
    if (!book) throw new AppError(404, "Book not found.");

    await AuditLog.create(audit(req, "BOOK_ARCHIVED", book));
    return ok(res, { message: "Book archived successfully." });
  } catch (error) {
    return sendFailure(res, error, "Failed to archive book.");
  }
};

module.exports = { getAllBooks, getBookById, createBook, updateBook, updateStock, archiveBook };