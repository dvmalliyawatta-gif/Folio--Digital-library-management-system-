const cron = require("node-cron");
const { LIBRARY_TIME_ZONE } = require("../config/constants");
const { processOverdueRentals } = require("../services/overdueService");

const EVERY_MIDNIGHT = "0 0 * * *";

const runPenaltyJob = async () => {
  try {
    const { processed, failed } = await processOverdueRentals();
    console.log(`[PenaltyJob] Done. Processed: ${processed}, failed: ${failed}.`);
  } catch (error) {
    console.error("[PenaltyJob] Run failed:", error);
  }
};

/** Schedules the daily overdue check (BR-008) at midnight, library time. */
const startPenaltyJob = () => {
  cron.schedule(EVERY_MIDNIGHT, runPenaltyJob, { timezone: LIBRARY_TIME_ZONE });
  console.log(`[PenaltyJob] Scheduled daily at midnight (${LIBRARY_TIME_ZONE}).`);
};

module.exports = { startPenaltyJob };