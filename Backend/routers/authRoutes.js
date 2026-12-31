const express = require("express");
const {
  register,
  verifyEmail,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { createEmailLimiter } = require("../middleware/emailLimiter");
const { noQuery } = require("../validators/common");
const {
  registerBody,
  loginBody,
  forgotPasswordBody: emailBody,
  resetPasswordBody,
  tokenParams,
} = require("../validators/authSchemas");

const router = express.Router();
const emailLimiter = createEmailLimiter();

// Public routes
router.post("/register", emailLimiter, validate({ body: registerBody }), register);
router.post("/login", validate({ body: loginBody }), login);
router.get("/verify-email/:token", validate({ params: tokenParams }), verifyEmail);
router.post(
  "/resend-verification",
  emailLimiter,
  validate({ body: emailBody }),
  resendVerification
);
router.post("/forgot-password", emailLimiter, validate({ body: emailBody }), forgotPassword);
router.post(
  "/reset-password/:token",
  validate({ params: tokenParams, body: resetPasswordBody }),
  resetPassword
);

// Protected route
router.get("/me", protect, validate({ query: noQuery }), getMe);

module.exports = router;