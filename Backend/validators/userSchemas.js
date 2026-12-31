const { z } = require("zod");
const {
  email,
  newPassword,
  existingPassword,
  fullName,
  phone,
  address,
} = require("./authSchemas");

const STAFF_ROLES = ["librarian", "admin"];
const ALL_ROLES = ["reader", ...STAFF_ROLES];

// FR-R10: the email cannot be changed here because it needs re-verification.
const profileBody = z
  .strictObject({ fullName, phone, address })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update.");

const changePasswordBody = z
  .strictObject({ currentPassword: existingPassword, newPassword })
  .refine((body) => body.currentPassword !== body.newPassword, {
    message: "The new password must be different.",
    path: ["newPassword"],
  });

const statusBody = z.strictObject({
  status: z.enum(["active", "suspended", "deactivated"], { error: "Invalid account status." }),
});

const userListQuery = z.strictObject({
  role: z.enum(ALL_ROLES).optional(),
  status: z.enum(["active", "suspended", "deactivated"]).optional(),
  search: z.string().max(100).optional(),
});

// FR-A09. No password field: the new user chooses it from the invitation.
const createStaffBody = z.strictObject({
  fullName,
  email,
  phone,
  address,
  role: z.enum(STAFF_ROLES, { error: "Role must be librarian or admin." }),
});

const roleBody = z.strictObject({ role: z.enum(ALL_ROLES, { error: "Invalid role." }) });

module.exports = {
  profileBody,
  changePasswordBody,
  statusBody,
  userListQuery,
  createStaffBody,
  roleBody,
};