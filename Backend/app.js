const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/db");
require("dotenv").config();

// ── Route imports ─────────────────────────────────────────────────────────────
const authRoutes         = require("./routers/authRoutes");
const bookRoutes         = require("./routers/bookRoutes");
const categoryRoutes     = require("./routers/categoryRoutes");
const rentalRoutes       = require("./routers/rentalRoutes");
const penaltyRoutes      = require("./routers/penaltyRoutes");
const userRoutes         = require("./routers/userRoutes");
const notificationRoutes = require("./routers/notificationRoutes");
const reportRoutes       = require("./routers/reportRoutes");
const settingsRoutes     = require("./routers/settingsRoutes");
const auditRoutes        = require("./routers/auditRoutes");

// ── Cron job import ───────────────────────────────────────────────────────────
const { startPenaltyJob } = require("./jobs/penaltyJob");
const { startReservationJob } = require("./jobs/reservationJob");

const app = express();

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// ── Rate limiters ─────────────────────────────────────────────────────────────

// Global limiter — 300 requests per 15 minutes per IP (a single page makes several)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});

// Stricter limiter for routes where passwords or tokens can be guessed
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
});

app.use("/api", globalLimiter);

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "📚 Folio API is running",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
  });
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use(["/api/auth/login", "/api/auth/reset-password", "/api/auth/verify-email"], authLimiter);
app.use("/api/auth",          authRoutes);
app.use("/api/books",         bookRoutes);
app.use("/api/categories",    categoryRoutes);
app.use("/api/rentals",       rentalRoutes);
app.use("/api/penalties",     penaltyRoutes);
app.use("/api/users",         userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reports",       reportRoutes);
app.use("/api/settings",      settingsRoutes);
app.use("/api/audit",         auditRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found.`,
  });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("[ERROR]", err.stack);

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: "Validation error.",
      errors: messages,
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({
      success: false,
      message: `${field} already exists.`,
    });
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid ID format.",
    });
  }

  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    // Details of unexpected errors stay in the server log.
    message: status < 500 ? err.message : "Internal server error.",
  });
});

// ── Start server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  // Express 5 passes a failure to this callback, so it must be checked.
  app.listen(PORT, (error) => {
    if (error) {
      console.error(`Cannot open port ${PORT} (${error.code}). Change PORT in .env or stop the program using it.`);
      process.exit(1);
    }
    console.log(`🚀 Folio server running on port ${PORT}`);
    console.log(`📌 Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`🌐 API Base: http://localhost:${PORT}/api`);
  });

  // Start cron jobs after server is up
  startPenaltyJob();
  startReservationJob();
});