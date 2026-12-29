const Penalty = require("../models/Penalty");
const User = require("../models/User");
const { PENALTY_STATUS } = require("../config/constants");
const { countOverdueDays } = require("../utils/overdueDays");

/** Works out the status from the money, so it stays true when a total grows. */
const derivePenaltyStatus = ({ totalAmount, paidAmount, waivedAmount }) => {
  const settled = paidAmount + waivedAmount;
  if (settled <= 0) return PENALTY_STATUS.PENDING;
  if (settled < totalAmount) return PENALTY_STATUS.PARTIAL;
  return paidAmount > 0 ? PENALTY_STATUS.PAID : PENALTY_STATUS.WAIVED;
};

/**
 * Brings one rental's penalty up to date. This is the ONLY place that charges
 * a penalty. It adds just the difference from what was already charged, so
 * calling it again for the same day changes nothing.
 *
 * @param {object} options
 * @param {object} options.rental - Rental with _id, reader id and dueDate.
 * @param {Date} options.asOf - Time to calculate up to.
 * @param {number} options.currentRate - Rupees per day, used on first charge only.
 * @param {import("mongoose").ClientSession} options.session - Open transaction.
 * @returns {Promise<{overdueDays: number, penaltyAmount: number, isFirstCharge: boolean}>}
 */
const chargePenalty = async ({ rental, asOf, currentRate, session }) => {
  const overdueDays = countOverdueDays(rental.dueDate, asOf);
  if (overdueDays === 0) {
    return { overdueDays: 0, penaltyAmount: 0, isFirstCharge: false };
  }

  const penalty =
    (await Penalty.findOne({ rental: rental._id }).session(session)) ??
    // The rate is stored here and reused, so later rate changes do not
    // reprice a loan that is already overdue.
    new Penalty({ rental: rental._id, reader: rental.reader, ratePerDay: currentRate });

  const totalAmount = overdueDays * penalty.ratePerDay;
  const difference = totalAmount - penalty.totalAmount;
  if (difference <= 0) {
    return {
      overdueDays: penalty.overdueDays,
      penaltyAmount: penalty.totalAmount,
      isFirstCharge: false,
    };
  }

  const isFirstCharge = penalty.totalAmount === 0;
  penalty.overdueDays = overdueDays;
  penalty.totalAmount = totalAmount;
  penalty.status = derivePenaltyStatus(penalty);
  await penalty.save({ session });

  await User.updateOne(
    { _id: rental.reader },
    { $inc: { penaltyBalance: difference } },
    { session }
  );

  return { overdueDays, penaltyAmount: totalAmount, isFirstCharge };
};

module.exports = { chargePenalty };