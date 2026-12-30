const AppError = require("./AppError");

/**
 * Sends expected errors to the client and hides everything else.
 *
 * @param {import("express").Response} res
 * @param {Error} error
 * @param {string} fallback - Safe message for unexpected errors.
 */
const sendFailure = (res, error, fallback) => {
  if (error instanceof AppError) {
    return res.status(error.status).json({ success: false, message: error.message });
  }
  console.error(`[Error] ${fallback}`, error);
  return res.status(500).json({ success: false, message: fallback });
};

module.exports = sendFailure;