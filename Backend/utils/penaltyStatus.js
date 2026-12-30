const { PENALTY_STATUS } = require("../config/constants");

/**
 * Works out a penalty's status from its money, so the two never disagree.
 *
 * @param {{totalAmount: number, paidAmount: number, waivedAmount: number}} penalty
 * @returns {string} One of PENALTY_STATUS.
 */
const derivePenaltyStatus = ({ totalAmount, paidAmount, waivedAmount }) => {
  const settled = paidAmount + waivedAmount;
  if (settled <= 0) return PENALTY_STATUS.PENDING;
  if (settled < totalAmount) return PENALTY_STATUS.PARTIAL;
  return paidAmount > 0 ? PENALTY_STATUS.PAID : PENALTY_STATUS.WAIVED;
};

module.exports = { derivePenaltyStatus };