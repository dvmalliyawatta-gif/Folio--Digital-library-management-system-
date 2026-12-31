const { z } = require("zod");

const wholeNumber = (label, min, max) =>
  z
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`)
    .optional();

// FR-A07. The ranges stop mistakes that would break rentals or penalties.
const updateSettingsBody = z
  .strictObject({
    maxRentalLimit: wholeNumber("Rental limit", 1, 20),
    reservationHoldDays: wholeNumber("Reservation hold days", 1, 30),
    loanPeriodDays: wholeNumber("Loan period", 1, 365),
    penaltyRatePerDay: wholeNumber("Penalty rate", 1, 1000),
    penaltyWaiverLimit: wholeNumber("Waiver limit", 0, 100000),
    maxPenaltyBalance: wholeNumber("Maximum penalty balance", 0, 100000),
  })
  .refine((body) => Object.keys(body).length > 0, "Send at least one setting to update.");

module.exports = { updateSettingsBody };