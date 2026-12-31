const rateLimit = require("express-rate-limit");

const WINDOW_MS = 15 * 60 * 1000;
// Automated tests register many accounts from one address.
const DEFAULT_LIMIT = process.env.NODE_ENV === "test" ? 1000 : 5;

/**
 * Limits how often one address can make the server send email.
 *
 * @param {number} [limit] - Requests allowed per 15 minutes.
 */
const createEmailLimiter = (limit = DEFAULT_LIMIT) =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many email requests. Please try again after 15 minutes.",
    },
  });

module.exports = { createEmailLimiter };