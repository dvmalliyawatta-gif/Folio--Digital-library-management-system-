const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const AppError = require("../utils/AppError");
const generateMembershipId = require("../utils/generateMembershipId");
const sessionService = require("./sessionService");
const { createSecureToken, hashToken } = require("../utils/secureToken");
const { verificationEmail, passwordResetEmail } = require("../utils/emailTemplates");

const BCRYPT_ROUNDS = 12;
const VERIFY_TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_LIFETIME_MS = 15 * 60 * 1000;

const INVALID_LOGIN = "Invalid email or password.";

const audit = (user, action, ipAddress) =>
  AuditLog.create({ actor: user._id, action, targetModel: "User", targetId: user._id, ipAddress });

/** Sets a new verification token on the user and returns the raw value. */
const assignVerifyToken = (user) => {
  const { token, hash } = createSecureToken();
  user.emailVerifyToken = hash;
  user.emailVerifyExpires = new Date(Date.now() + VERIFY_TOKEN_LIFETIME_MS);
  return token;
};

/** The fields the client needs after logging in. */
const publicProfile = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  membershipId: user.membershipId,
  profileImage: user.profileImage,
  penaltyBalance: user.penaltyBalance,
});

/**
 * Account rules: registration, verification, login and password reset.
 *
 * @param {object} dependencies
 * @param {{send: Function}} dependencies.emailProvider
 * @param {string} dependencies.apiUrl - Base address of this API.
 * @param {string} dependencies.clientUrl - Base address of the frontend.
 */
const createAuthService = ({ emailProvider, apiUrl, clientUrl }) => {
  /** Returns false instead of throwing, so a mail outage does not undo the work. */
  const deliver = async (user, message) => {
    try {
      await emailProvider.send({ to: user.email, ...message });
      return true;
    } catch (error) {
      console.error(`[Email] Could not send "${message.subject}":`, error.message);
      return false;
    }
  };

  const sendVerification = (user, token) =>
    deliver(
      user,
      verificationEmail({ name: user.fullName, link: `${apiUrl}/api/auth/verify-email/${token}` })
    );

  return {
    /** FR-R01. Returns whether the verification email was sent. */
    async register({ password, ...details }, ipAddress) {
      if (await User.exists({ email: details.email })) {
        throw new AppError(400, "Email already registered.");
      }

      const user = new User({
        ...details,
        passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        membershipId: generateMembershipId(),
      });
      const token = assignVerifyToken(user);
      await user.save();
      await audit(user, "USER_REGISTERED", ipAddress);

      return { emailSent: await sendVerification(user, token) };
    },

    /** Marks the email as verified. The token is removed, so it works once. */
    async verifyEmail(token) {
      const user = await User.findOneAndUpdate(
        { emailVerifyToken: hashToken(token), emailVerifyExpires: { $gt: new Date() } },
        { $set: { emailVerified: true, emailVerifyToken: null, emailVerifyExpires: null } }
      );
      if (!user) throw new AppError(400, "Invalid or expired verification token.");
    },

    /** Sends a fresh link and cancels the old one. Says nothing about the account. */
    async resendVerification(email) {
      const user = await User.findOne({ email, emailVerified: false });
      if (!user) return;

      const token = assignVerifyToken(user);
      await user.save();
      // Not awaited: a slower reply would reveal that the account exists.
      sendVerification(user, token);
    },

    /** FR-R02. */
    async login({ email, password }, ipAddress) {
      const user = await User.findOne({ email });
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw new AppError(401, INVALID_LOGIN);
      }
      if (!user.emailVerified) {
        throw new AppError(403, "Please verify your email before logging in.");
      }
      if (user.status !== "active") {
        throw new AppError(403, `Account is ${user.status}. Contact the library.`);
      }

      await audit(user, "USER_LOGIN", ipAddress);
      const tokens = await sessionService.start(user._id);
      return { ...tokens, user: publicProfile(user) };
    },

    /** Emails a reset link if the account exists. Says nothing about the account. */
    async forgotPassword(email) {
      const user = await User.findOne({ email });
      if (!user) return;

      const { token, hash } = createSecureToken();
      user.resetPasswordToken = hash;
      user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_LIFETIME_MS);
      await user.save();

      const link = `${clientUrl}/reset-password/${token}`;
      // Not awaited, for the same reason as above.
      deliver(user, passwordResetEmail({ name: user.fullName, link }));
    },

    /** Sets a new password. The token is removed in the same step. */
    async resetPassword(token, password, ipAddress) {
      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = await User.findOneAndUpdate(
        { resetPasswordToken: hashToken(token), resetPasswordExpires: { $gt: new Date() } },
        { $set: { passwordHash, resetPasswordToken: null, resetPasswordExpires: null } }
      );
      if (!user) throw new AppError(400, "Reset token is invalid or has expired.");

      // A thief who knew the old password is signed out too.
      await sessionService.endAllForUser(user._id);
      await audit(user, "PASSWORD_RESET", ipAddress);
    },
  };
};

module.exports = { createAuthService };