const { LIBRARY_TIME_ZONE } = require("../config/constants");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// The "en-CA" locale formats a date as YYYY-MM-DD.
const calendarDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: LIBRARY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Numbers each library calendar day, so two days can be subtracted. */
const toDayNumber = (date) => Date.parse(`${calendarDate.format(date)}T00:00:00Z`) / MS_PER_DAY;

/**
 * Counts penalised days (BR-007): calendar days after the due date.
 * The time of day is ignored and the due date itself is free.
 *
 * @param {Date} dueDate - When the book was due.
 * @param {Date} asOf - Return time, or the time of the daily job.
 * @returns {number} Zero or a positive whole number.
 * @throws {TypeError} If either value is not a valid date.
 */
const countOverdueDays = (dueDate, asOf) => {
  const isValid = (value) => value instanceof Date && !Number.isNaN(value.getTime());
  if (!isValid(dueDate) || !isValid(asOf)) {
    throw new TypeError("countOverdueDays needs two valid dates.");
  }
  return Math.max(0, toDayNumber(asOf) - toDayNumber(dueDate));
};

module.exports = { countOverdueDays };