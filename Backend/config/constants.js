/**
 * Shared domain values, so that no status string is typed twice.
 */
const RENTAL_STATUS = Object.freeze({
  RESERVED: "reserved",
  APPROVED: "approved",
  REJECTED: "rejected",
  COLLECTED: "collected",
  RETURNED: "returned",
  OVERDUE: "overdue",
  CANCELLED: "cancelled",
});

/** Loans where the reader still holds the book. */
const OPEN_LOAN_STATUSES = Object.freeze([RENTAL_STATUS.COLLECTED, RENTAL_STATUS.OVERDUE]);

/** BR-001 / BR-006: rentals that count towards the reader's limit. */
const ACTIVE_RENTAL_STATUSES = Object.freeze([
  RENTAL_STATUS.RESERVED,
  RENTAL_STATUS.APPROVED,
  ...OPEN_LOAN_STATUSES,
]);

const PENALTY_STATUS = Object.freeze({
  PENDING: "pending",
  PARTIAL: "partial",
  PAID: "paid",
  WAIVED: "waived",
});

// SRS section 12: the library works in a single time zone.
const LIBRARY_TIME_ZONE = "Asia/Colombo";

module.exports = {
  RENTAL_STATUS,
  OPEN_LOAN_STATUSES,
  ACTIVE_RENTAL_STATUSES,
  PENALTY_STATUS,
  LIBRARY_TIME_ZONE,
};