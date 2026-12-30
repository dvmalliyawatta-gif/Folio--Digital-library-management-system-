const { z } = require("zod");
const { newPassword, existingPassword, fullName, phone, address } = require("./authSchemas");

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
  role: z.enum(["reader", "librarian", "admin"]).optional(),
  status: z.enum(["active", "suspended", "deactivated"]).optional(),
  search: z.string().max(100).optional(),
});

module.exports = { profileBody, changePasswordBody, statusBody, userListQuery };