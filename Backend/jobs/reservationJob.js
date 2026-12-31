const cron = require("node-cron");
const { LIBRARY_TIME_ZONE } = require("../config/constants");
const { expireOverdueReservations } = require("../services/reservationService");

const EVERY_MIDNIGHT = "0 0 * * *";

const runReservationJob = async () => {
  try {
    const { expired, failed } = await expireOverdueReservations();
    console.log(`[ReservationJob] Done. Expired: ${expired}, failed: ${failed}.`);
  } catch (error) {
    console.error("[ReservationJob] Run failed:", error);
  }
};

/** Expires uncollected reservations (BR-002) now and every midnight. */
const startReservationJob = () => {
  cron.schedule(EVERY_MIDNIGHT, runReservationJob, { timezone: LIBRARY_TIME_ZONE });
  console.log(`[ReservationJob] Scheduled daily at midnight (${LIBRARY_TIME_ZONE}).`);
  // Catches up if the server was off at midnight.
  runReservationJob();
};

module.exports = { startReservationJob };