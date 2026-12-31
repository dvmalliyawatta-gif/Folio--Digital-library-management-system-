const { z } = require("zod");

const PASSWORD_MIN_LENGTH = 8;
// bcrypt silently ignores everything after 72 bytes.
const PASSWORD_MAX_BYTES = 72;
// Generous limit for checking a password that already exists.
const EXISTING_PASSWORD_MAX_LENGTH = 200;
// randomBytes(32) written as hexadecimal.
const TOKEN_PATTERN = /^[a-f\d]{64}$/i;

// Requiring a string blocks query objects such as { "$ne": null }.
const email = z
  .string({ error: "A valid email is required." })
  .trim()
  .toLowerCase()
  .pipe(z.email("A valid email is required.").max(254));

const newPassword = z
  .string({ error: "A password is required." })
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
  .regex(/[a-z]/, "Password needs a lowercase letter.")
  .regex(/[A-Z]/, "Password needs an uppercase letter.")
  .regex(/\d/, "Password needs a number.")
  .refine((value) => Buffer.byteLength(value) <= PASSWORD_MAX_BYTES, "Password is too long.");

// Old passwords are not held to the new rule, so existing users can still log in.
const existingPassword = z
  .string({ error: "Password is required." })
  .min(1, "Password is required.")
  .max(EXISTING_PASSWORD_MAX_LENGTH, "Password is too long.");

const requiredText = (label, maxLength) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(maxLength, `${label} is too long.`);

const fullName = requiredText("Full name", 100);
const address = requiredText("Address", 200);
const phone = requiredText("Phone number", 20).regex(/^\+?[\d\s-]{7,}$/, "Invalid phone number.");

// FR-R01: all five details are required. "role" is rejected as an unknown field.
const registerBody = z.strictObject({ fullName, email, password: newPassword, phone, address });

const loginBody = z.strictObject({ email, password: existingPassword });
const forgotPasswordBody = z.strictObject({ email });
const resetPasswordBody = z.strictObject({ password: newPassword });

const tokenParams = z.strictObject({
  token: z.string().regex(TOKEN_PATTERN, "Invalid or expired token."),
});

module.exports = {
  registerBody,
  loginBody,
  forgotPasswordBody,
  resetPasswordBody,
  tokenParams,
  email,
  newPassword,
  existingPassword,
  fullName,
  phone,
  address,
};