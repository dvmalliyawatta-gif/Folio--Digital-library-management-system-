const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const SystemSettings = require("../models/SystemSettings");
require("dotenv").config();

// ── Default admin credentials ─────────────────────────────────────────────────
const ADMIN = {
  fullName: "System Administrator",
  email: "admin@folio.com",
  password: "Admin@1234",
  phone: "0000000000",
  address: "Folio Library",
  role: "admin",
  membershipId: "LIB-ADMIN-0001",
  status: "active",
  emailVerified: true,
};

// ── Default system settings ───────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  maxRentalLimit: 3,
  reservationHoldDays: 3,
  loanPeriodDays: 21,
  penaltyRatePerDay: 20,
  penaltyWaiverLimit: 500,
  maxPenaltyBalance: 500,
};

const seed = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB");

    // ── Seed Admin ──────────────────────────────────────────────────────────
    const existingAdmin = await User.findOne({ email: ADMIN.email });

    if (existingAdmin) {
      console.log("⚠️  Admin account already exists — skipping.");
    } else {
      const passwordHash = await bcrypt.hash(ADMIN.password, 12);

      await User.create({ ...ADMIN, passwordHash });

      console.log("✅ Admin account created:");
      console.log(`   Email    : ${ADMIN.email}`);
      console.log(`   Password : ${ADMIN.password}`);
      console.log("   ⚠️  Please change this password after first login!");
    }

    // ── Seed System Settings ────────────────────────────────────────────────
    const existingSettings = await SystemSettings.findOne();

    if (existingSettings) {
      console.log("⚠️  System settings already exist — skipping.");
    } else {
      await SystemSettings.create(DEFAULT_SETTINGS);
      console.log("✅ Default system settings created:");
      console.log(`   Max rental limit     : ${DEFAULT_SETTINGS.maxRentalLimit} books`);
      console.log(`   Reservation hold     : ${DEFAULT_SETTINGS.reservationHoldDays} days`);
      console.log(`   Loan period          : ${DEFAULT_SETTINGS.loanPeriodDays} days`);
      console.log(`   Penalty rate         : Rs. ${DEFAULT_SETTINGS.penaltyRatePerDay}/day`);
      console.log(`   Waiver limit         : Rs. ${DEFAULT_SETTINGS.penaltyWaiverLimit}`);
      console.log(`   Max penalty balance  : Rs. ${DEFAULT_SETTINGS.maxPenaltyBalance}`);
    }

    console.log("\n🌱 Seeding complete. You can now start the server.");
  } catch (error) {
    console.error(`❌ Seed failed: ${error.message}`);
  } finally {
    await mongoose.disconnect();
    console.log("🔌 Disconnected from MongoDB");
    process.exit(0);
  }
};

seed();