const express = require("express");
const {
  register,
  verifyEmail,
  login,
  forgotPassword,
  resetPassword,
  getMe,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { noQuery } = require("../validators/common");
const {
  registerBody,
  loginBody,
  forgotPasswordBody,
  resetPasswordBody,
  tokenParams,
} = require("../validators/authSchemas");

const router = express.Router();

// Public routes
router.post("/register", validate({ body: registerBody }), register);
router.post("/login", validate({ body: loginBody }), login);
router.get("/verify-email/:token", validate({ params: tokenParams }), verifyEmail);
router.post("/forgot-password", validate({ body: forgotPasswordBody }), forgotPassword);
router.post(
  "/reset-password/:token",
  validate({ params: tokenParams, body: resetPasswordBody }),
  resetPassword
);

// Protected route
router.get("/me", protect, validate({ query: noQuery }), getMe);

module.exports = router;