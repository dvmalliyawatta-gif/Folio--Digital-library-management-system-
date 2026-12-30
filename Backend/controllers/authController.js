const { createAuthService } = require("../services/authService");
const { getEmailProvider } = require("../services/email");
const sendFailure = require("../utils/sendFailure");

const authService = createAuthService({
  emailProvider: getEmailProvider(),
  apiUrl: process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
});

// The same replies are sent whether or not the account exists.
const RESET_REPLY = "If that email exists, a reset link has been sent.";
const RESEND_REPLY = "If that account needs verification, a new link has been sent.";

const ok = (res, message) => res.status(200).json({ success: true, message });

/** Creates a reader account. */
const register = async (req, res) => {
  try {
    const { emailSent } = await authService.register(req.body, req.ip);
    const message = emailSent
      ? "Registration successful. Please verify your email."
      : "Account created, but the email could not be sent. Please request a new link.";
    return res.status(201).json({ success: true, message });
  } catch (error) {
    return sendFailure(res, error, "Registration failed.");
  }
};

/** Confirms an email address. */
const verifyEmail = async (req, res) => {
  try {
    await authService.verifyEmail(req.params.token);
    return ok(res, "Email verified successfully. You can now login.");
  } catch (error) {
    return sendFailure(res, error, "Email verification failed.");
  }
};

/** Sends a new verification link. */
const resendVerification = async (req, res) => {
  try {
    await authService.resendVerification(req.body.email);
    return ok(res, RESEND_REPLY);
  } catch (error) {
    return sendFailure(res, error, "Failed to process request.");
  }
};

/** Signs a user in. */
const login = async (req, res) => {
  try {
    const session = await authService.login(req.body, req.ip);
    return res.status(200).json({ success: true, message: "Login successful.", ...session });
  } catch (error) {
    return sendFailure(res, error, "Login failed.");
  }
};

/** Starts a password reset. */
const forgotPassword = async (req, res) => {
  try {
    await authService.forgotPassword(req.body.email);
    return ok(res, RESET_REPLY);
  } catch (error) {
    return sendFailure(res, error, "Failed to process request.");
  }
};

/** Finishes a password reset. */
const resetPassword = async (req, res) => {
  try {
    await authService.resetPassword(req.params.token, req.body.password, req.ip);
    return ok(res, "Password reset successful. Please login.");
  } catch (error) {
    return sendFailure(res, error, "Password reset failed.");
  }
};

/** Returns the signed-in user. Secret fields are removed by the User model. */
const getMe = (req, res) => res.status(200).json({ success: true, user: req.user });

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
};