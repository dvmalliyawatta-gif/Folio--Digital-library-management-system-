/**
 * Small steps shared by the rental services.
 */
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

/** Writes the audit entry inside the same transaction as the change. */
const auditRental = (action, rental, { actorId, ipAddress, note }, session) =>
  AuditLog.create(
    [{ actor: actorId, action, targetModel: "Rental", targetId: rental._id, ipAddress, note }],
    { session }
  );

/** Loads the book and only the safe fields of the reader. */
const loadDetails = (rental) =>
  rental.populate([{ path: "book" }, { path: "reader", select: "fullName email membershipId" }]);

/** A failed notification must not make a saved change look like a failure. */
const notifyReader = async (rental, type, title, message) => {
  try {
    await Notification.create({
      recipient: rental.reader._id ?? rental.reader,
      type,
      title,
      message,
      rental: rental._id,
    });
  } catch (error) {
    console.error(`[Rental] Notification failed for rental ${rental._id}:`, error);
  }
};

module.exports = { addDays, auditRental, loadDetails, notifyReader };