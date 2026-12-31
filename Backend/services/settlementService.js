const Penalty = require("../models/Penalty");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const AppError = require("../utils/AppError");
const withTransaction = require("../utils/withTransaction");
const { derivePenaltyStatus } = require("../utils/penaltyStatus");
const { getSystemSettings } = require("./settingsService");

/**
 * Takes money off one penalty. The penalty, the reader's balance and the audit
 * entry are saved together. If two requests clash, MongoDB repeats one of
 * them, and the repeat sees the new remaining amount.
 */
const settle = ({ rentalId, amount, actor, ipAddress, apply, action, note }) =>
  withTransaction(async (session) => {
    const penalty = await Penalty.findOne({ rental: rentalId }).session(session);
    if (!penalty) throw new AppError(404, "Penalty record not found.");

    const remaining = penalty.totalAmount - penalty.paidAmount - penalty.waivedAmount;
    if (amount > remaining) {
      throw new AppError(400, `Amount exceeds the remaining balance of Rs. ${remaining}.`);
    }

    apply(penalty);
    penalty.status = derivePenaltyStatus(penalty);
    await penalty.save({ session });

    await User.updateOne({ _id: penalty.reader }, { $inc: { penaltyBalance: -amount } }, { session });
    await AuditLog.create(
      [{ actor: actor._id, action, targetModel: "Penalty", targetId: penalty._id, note, ipAddress }],
      { session }
    );
    return penalty;
  });

/**
 * Records a full or partial payment (FR-L06).
 *
 * @param {{rentalId: string, amount: number, method: string, reference?: string,
 *   actor: object, ipAddress: string}} payment
 * @returns {Promise<import("mongoose").Document>} The updated penalty.
 * @throws {AppError} If there is no penalty or the amount is too high.
 */
const recordPayment = ({ rentalId, amount, method, reference, actor, ipAddress }) =>
  settle({
    rentalId,
    amount,
    actor,
    ipAddress,
    action: "PENALTY_PAYMENT_RECORDED",
    note: `Rs. ${amount} collected via ${method}`,
    apply: (penalty) => {
      penalty.paidAmount += amount;
      penalty.payments.push({ amount, method, reference: reference ?? null, collectedBy: actor._id });
    },
  });

/**
 * Waives all or part of a penalty (BR-010, BR-011). A librarian may only take a
 * penalty's total waived amount up to the configured limit.
 *
 * @param {{rentalId: string, amount: number, reason: string, actor: object,
 *   ipAddress: string}} waiver
 * @returns {Promise<import("mongoose").Document>} The updated penalty.
 * @throws {AppError} If the limit or the remaining balance would be exceeded.
 */
const waivePenalty = async ({ rentalId, amount, reason, actor, ipAddress }) => {
  const { penaltyWaiverLimit: limit } = await getSystemSettings();

  return settle({
    rentalId,
    amount,
    actor,
    ipAddress,
    action: "PENALTY_WAIVED",
    note: `Rs. ${amount} waived. Reason: ${reason}`,
    apply: (penalty) => {
      // Counting earlier waivers stops the limit being passed in small steps.
      if (actor.role === "librarian" && penalty.waivedAmount + amount > limit) {
        throw new AppError(
          403,
          `Librarians can waive up to Rs. ${limit} per penalty. More requires Admin approval.`
        );
      }
      penalty.waivedAmount += amount;
      penalty.waivedBy = actor._id;
      penalty.waiverReason = reason;
    },
  });
};

module.exports = { recordPayment, waivePenalty };