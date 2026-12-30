const { z } = require("zod");
const { objectId } = require("./common");
const { RENTAL_STATUS } = require("../config/constants");

const reserveBody = z.strictObject({ bookId: objectId("Invalid book ID.") });

// FR-L03: a rejection always carries a reason.
const rejectBody = z.strictObject({
  reason: z
    .string({ error: "A rejection reason is required." })
    .trim()
    .min(1, "A rejection reason is required.")
    .max(500),
});

/** For actions that take no data. */
const noBody = z.strictObject({});

const rentalListQuery = z.strictObject({
  status: z.enum(Object.values(RENTAL_STATUS), { error: "Invalid rental status." }).optional(),
});

module.exports = { reserveBody, rejectBody, noBody, rentalListQuery };