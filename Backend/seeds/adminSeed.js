/**
 * Creates the first administrator and the default settings.
 * The details come from ADMIN_EMAIL and ADMIN_PASSWORD in .env.
 *
 *   npm run seed
 */
require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const generateMembershipId = require("../utils/generateMembershipId");
const { getSystemSettings } = require("../services/settingsService");
const { email, newPassword } = require("../validators/authSchemas");

const BCRYPT_ROUNDS = 12;

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {Promise<boolean>} False if that email already has an account.
 * @throws {Error} If the email or password is missing or too weak.
 */
const seedAdmin = async (env) => {
  const adminEmail = email.safeParse(env.ADMIN_EMAIL);
  const password = newPassword.safeParse(env.ADMIN_PASSWORD);
  if (!adminEmail.success || !password.success) {
    throw new Error(
      "Set ADMIN_EMAIL and a strong ADMIN_PASSWORD (8+ characters, upper, lower, number) in .env."
    );
  }

  await getSystemSettings();
  if (await User.exists({ email: adminEmail.data })) return false;

  await User.create({
    fullName: env.ADMIN_NAME || "System Administrator",
    email: adminEmail.data,
    passwordHash: await bcrypt.hash(password.data, BCRYPT_ROUNDS),
    role: "admin",
    membershipId: generateMembershipId(),
    emailVerified: true,
  });
  return true;
};

const main = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const created = await seedAdmin(process.env);
    console.log(created ? "Admin account created." : "That account already exists. Nothing changed.");
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((error) => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { seedAdmin };