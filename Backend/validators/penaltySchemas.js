const { z } = require("zod");

// A sanity ceiling that stops typing mistakes such as extra zeros.
const MAX_AMOUNT = 1_000_000;
const MAX_REFERENCE_LENGTH = 100;
const MAX_REASON_LENGTH = 500;

// Whole rupees only. A number sent as text ("50") is rejected, not converted.
const amount = z
  .number({ error: "Amount must be a number." })
  .int("Amount must be in whole rupees.")
  .positive("Amount must be more than zero.")
  .max(MAX_AMOUNT, "Amount is too large.");

const rentalIdParams = z.strictObject({
  rentalId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid rental ID."),
});

const noQuery = z.strictObject({});

// FR-L06: a digital payment must carry its reference.
const paymentBody = z
  .strictObject({
    amount,
    method: z.enum(["cash", "digital"]).default("cash"),
    reference: z.string().trim().min(1).max(MAX_REFERENCE_LENGTH).nullish(),
  })
  .refine((body) => body.method !== "digital" || body.reference, {
    message: "A reference is required for digital payments.",
    path: ["reference"],
  });

// BR-011: every waiver needs a written reason.
const waiverBody = z.strictObject({
  amount,
  reason: z
    .string({ error: "A reason is required." })
    .trim()
    .min(1, "A reason is required.")
    .max(MAX_REASON_LENGTH),
});

module.exports = { rentalIdParams, noQuery, paymentBody, waiverBody };