/**
 * Rebuilds every reader's penaltyBalance from the Penalty records, which hold
 * the correct totals. Old double charges only inflated the balance.
 *
 *   npm run repair:penalties              preview only
 *   npm run repair:penalties -- --apply   save the changes
 *
 * Stop the API server before using --apply.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Penalty = require("../models/Penalty");
const User = require("../models/User");

const paymentsTotal = (penalty) => penalty.payments.reduce((sum, { amount }) => sum + amount, 0);

/** Explains why a record cannot be trusted, or returns null if it looks right. */
const findProblem = (penalty, seenRentals) => {
  if (seenRentals.has(String(penalty.rental))) return "two penalty records for one rental";
  if (penalty.paidAmount !== paymentsTotal(penalty)) return "paid amount differs from payment history";
  if (penalty.paidAmount + penalty.waivedAmount > penalty.totalAmount) {
    return "more was paid or waived than charged";
  }
  return null;
};

/** Adds up what each reader owes and lists the records a person must check. */
const summarisePenalties = (penalties) => {
  const owedByReader = new Map();
  const review = [];
  const seenRentals = new Set();

  for (const penalty of penalties) {
    const readerId = String(penalty.reader);
    const problem = findProblem(penalty, seenRentals);
    seenRentals.add(String(penalty.rental));
    if (problem) review.push({ readerId, penaltyId: String(penalty._id), problem });

    const owed = penalty.totalAmount - penalty.paidAmount - penalty.waivedAmount;
    owedByReader.set(readerId, (owedByReader.get(readerId) ?? 0) + owed);
  }
  return { owedByReader, review };
};

/**
 * Finds wrong balances and, when apply is true, corrects them. Readers with a
 * suspicious record are reported and left unchanged.
 *
 * @param {{apply?: boolean}} [options]
 * @returns {Promise<{changes: object[], review: object[]}>}
 */
const repairPenaltyBalances = async ({ apply = false } = {}) => {
  const { owedByReader, review } = summarisePenalties(await Penalty.find().lean());
  const skipped = new Set(review.map(({ readerId }) => readerId));

  const users = await User.find({
    $or: [{ penaltyBalance: { $ne: 0 } }, { _id: { $in: [...owedByReader.keys()] } }],
  }).select("email penaltyBalance");

  const changes = users
    .filter((user) => !skipped.has(user.id))
    .map((user) => ({
      userId: user.id,
      email: user.email,
      before: user.penaltyBalance,
      after: owedByReader.get(user.id) ?? 0,
    }))
    .filter(({ before, after }) => before !== after);

  if (apply) {
    for (const { userId, after } of changes) {
      await User.updateOne({ _id: userId }, { $set: { penaltyBalance: after } });
    }
  }
  return { changes, review };
};

const main = async () => {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const { changes, review } = await repairPenaltyBalances({ apply });
    console.log(apply ? "Balances UPDATED:" : "PREVIEW (nothing saved):");
    console.table(changes);
    if (review.length) {
      console.log("Check these by hand (their readers were not changed):");
      console.table(review);
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((error) => {
    console.error("Repair failed:", error);
    process.exitCode = 1;
  });
}

module.exports = { repairPenaltyBalances };