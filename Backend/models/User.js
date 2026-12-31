const mongoose = require("mongoose");

/** Never sent to a client (SRS 7.1). */
const SECRET_FIELDS = [
  "passwordHash",
  "emailVerifyToken",
  "emailVerifyExpires",
  "resetPasswordToken",
  "resetPasswordExpires",
];

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["reader", "librarian", "admin"],
      default: "reader",
    },
    phone: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    profileImage: {
      type: String,
      default: null,
    },
    membershipId: {
      type: String,
      unique: true,
    },
    status: {
      type: String,
      enum: ["active", "suspended", "deactivated"],
      default: "active",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifyToken: {
      type: String,
      default: null,
    },
    emailVerifyExpires: {
      type: Date,
      default: null,
    },
    resetPasswordToken: {
      type: String,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },
    penaltyBalance: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    // Applies to every API response, including populated users.
    toJSON: {
      transform: (_document, result) => {
        SECRET_FIELDS.forEach((field) => delete result[field]);
        return result;
      },
    },
  }
);

module.exports = mongoose.model("User", userSchema);