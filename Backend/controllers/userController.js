const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const sendFailure = require("../utils/sendFailure");
const escapeRegex = require("../utils/escapeRegex");
const { clientUrl } = require("../config/appUrls");
const { getEmailProvider } = require("../services/email");
const { createUserAdminService } = require("../services/userAdminService");
const sessionService = require("../services/sessionService");
const { clearSessionCookies } = require("../config/sessionCookies");

const BCRYPT_ROUNDS = 12;

const userAdminService = createUserAdminService({
  emailProvider: getEmailProvider(),
  clientUrl,
});

const contextOf = (req) => ({ actor: req.user, ipAddress: req.ip });

const ok = (res, body, status = 200) => res.status(status).json({ success: true, ...body });

/** Lists users, optionally filtered. Secret fields are removed by the model. */
const getAllUsers = async (req, res) => {
  try {
    const { role, status, search } = req.query;
    const filter = {};

    if (role) filter.role = role;
    if (status) filter.status = status;
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ fullName: pattern }, { email: pattern }, { membershipId: pattern }];
    }

    const users = await User.find(filter).sort("-createdAt");
    return ok(res, { count: users.length, users });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch users.");
  }
};

/** Returns one user. */
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "User not found.");

    return ok(res, { user });
  } catch (error) {
    return sendFailure(res, error, "Failed to fetch user.");
  }
};

/** Creates a librarian or admin account. */
const createStaff = async (req, res) => {
  try {
    const { user, emailSent } = await userAdminService.createStaff(req.body, contextOf(req));
    const message = emailSent
      ? "Account created and invitation sent."
      : 'Account created, but the email failed. Ask them to use "Forgot password".';
    return ok(res, { message, user }, 201);
  } catch (error) {
    return sendFailure(res, error, "Failed to create the account.");
  }
};

/** Changes a user's role. */
const changeUserRole = async (req, res) => {
  try {
    const user = await userAdminService.changeRole(req.params.id, req.body.role, contextOf(req));
    return ok(res, { message: "User role updated.", user });
  } catch (error) {
    return sendFailure(res, error, "Failed to change the role.");
  }
};

/** Changes an account's status. */
const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const user = await userAdminService.changeStatus(req.params.id, status, contextOf(req));
    return ok(res, { message: `User account ${status}.`, user });
  } catch (error) {
    return sendFailure(res, error, "Failed to update user status.");
  }
};

/** Deletes a user. */
const deleteUser = async (req, res) => {
  try {
    await userAdminService.deleteUser(req.params.id, contextOf(req));
    return ok(res, { message: "User deleted successfully." });
  } catch (error) {
    return sendFailure(res, error, "Failed to delete user.");
  }
};

/** Updates the signed-in user's own details (FR-R10). */
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    // The route has already limited the body to the editable fields.
    user.set(req.body);
    if (req.file?.path) user.profileImage = req.file.path;
    await user.save();

    return ok(res, { message: "Profile updated successfully.", user });
  } catch (error) {
    return sendFailure(res, error, "Failed to update profile.");
  }
};

/** Changes the password and signs out every device, including this one. */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AppError(400, "Current password is incorrect.");
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await user.save();

    await sessionService.endAllForUser(user._id);
    clearSessionCookies(res);
    return ok(res, { message: "Password changed. Please log in again." });
  } catch (error) {
    return sendFailure(res, error, "Failed to change password.");
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createStaff,
  changeUserRole,
  updateUserStatus,
  deleteUser,
  updateProfile,
  changePassword,
};