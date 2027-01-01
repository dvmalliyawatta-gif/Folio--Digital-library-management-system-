const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Rental = require("../models/Rental");
const AuditLog = require("../models/AuditLog");
const AppError = require("../utils/AppError");
const generateMembershipId = require("../utils/generateMembershipId");
const { createSecureToken } = require("../utils/secureToken");
const { invitationEmail } = require("../utils/emailTemplates");
const { ACTIVE_RENTAL_STATUSES } = require("../config/constants");
const sessionService = require("./sessionService");

const BCRYPT_ROUNDS = 12;
const INVITATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

const audit = ({ actor, ipAddress }, action, user, changes) =>
  AuditLog.create({
    actor: actor._id,
    action,
    targetModel: "User",
    targetId: user._id,
    ipAddress,
    ...changes,
  });

/** Stops an admin locking themselves (and perhaps everyone) out. */
const assertNotSelf = (actor, userId) => {
  if (String(actor._id) === String(userId)) {
    throw new AppError(400, "You cannot do this to your own account.");
  }
};

const findUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, "User not found.");
  return user;
};

/** A reader's loans and debts must not be hidden by turning them into staff. */
const assertNothingOwed = async (user) => {
  if (user.penaltyBalance > 0) {
    throw new AppError(409, "This reader has unpaid penalties.");
  }
  if (await Rental.exists({ reader: user._id, status: { $in: ACTIVE_RENTAL_STATUSES } })) {
    throw new AppError(409, "This reader has active reservations or loans.");
  }
};

/**
 * Admin actions on accounts (FR-A02, FR-A09).
 *
 * @param {object} dependencies
 * @param {{send: Function}} dependencies.emailProvider
 * @param {string} dependencies.clientUrl - Base address of the frontend.
 */
const createUserAdminService = ({ emailProvider, clientUrl }) => {
  const sendInvitation = async (user, token) => {
    const link = `${clientUrl}/reset-password/${token}`;
    try {
      const message = invitationEmail({ name: user.fullName, role: user.role, link });
      await emailProvider.send({ to: user.email, ...message });
      return true;
    } catch (error) {
      console.error("[Email] Could not send invitation:", error.message);
      return false;
    }
  };

  return {
    /**
     * Creates a librarian or admin and emails a link to set the password.
     *
     * @returns {Promise<{user: object, emailSent: boolean}>}
     */
    async createStaff(details, context) {
      if (await User.exists({ email: details.email })) {
        throw new AppError(409, "Email already registered.");
      }

      const { token, hash } = createSecureToken();
      // Nobody knows this password, so only the invitation gives access.
      const unusablePassword = createSecureToken().token;
      const user = await User.create({
        ...details,
        passwordHash: await bcrypt.hash(unusablePassword, BCRYPT_ROUNDS),
        membershipId: generateMembershipId(),
        // The admin vouches for the address, and only its owner gets the link.
        emailVerified: true,
        resetPasswordToken: hash,
        resetPasswordExpires: new Date(Date.now() + INVITATION_LIFETIME_MS),
      });
      await audit(context, "STAFF_ACCOUNT_CREATED", user, { after: { role: user.role } });

      return { user, emailSent: await sendInvitation(user, token) };
    },

    /** Changes a role. It applies from the user's next request. */
    async changeRole(userId, role, context) {
      assertNotSelf(context.actor, userId);
      const user = await findUser(userId);
      const previous = user.role;

      if (previous === role) throw new AppError(400, `User is already ${role}.`);
      if (previous === "reader") await assertNothingOwed(user);

      user.role = role;
      await user.save();
      await audit(context, "USER_ROLE_CHANGED", user, {
        before: { role: previous },
        after: { role },
      });
      return user;
    },

    /** Activates, suspends or deactivates an account. */
    async changeStatus(userId, status, context) {
      assertNotSelf(context.actor, userId);
      const user = await findUser(userId);
      const previous = user.status;

      user.status = status;
      await user.save();
      if (status !== "active") await sessionService.endAllForUser(user._id);
      await audit(context, "USER_STATUS_UPDATED", user, {
        before: { status: previous },
        after: { status },
      });
      return user;
    },

    /** Deletes an account. */
    async deleteUser(userId, context) {
      assertNotSelf(context.actor, userId);
      const user = await User.findByIdAndDelete(userId);
      if (!user) throw new AppError(404, "User not found.");

      await sessionService.endAllForUser(user._id);
      await audit(context, "USER_DELETED", user);
    },
  };
};

module.exports = { createUserAdminService };