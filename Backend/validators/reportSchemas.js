const { z } = require("zod");
const { positiveNumberText } = require("./bookSchemas");

const MAX_LOG_PAGE_SIZE = 100;

const date = z.iso.date("Use the date format YYYY-MM-DD.").optional();

// Text in this format sorts the same way as the dates themselves.
const inOrder = ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate;
const ORDER_ERROR = { message: "Start date must not be after end date.", path: ["endDate"] };

const reportRangeQuery = z
  .strictObject({ startDate: date, endDate: date })
  .refine(inOrder, ORDER_ERROR);

const auditQuery = z
  .strictObject({
    // Letters and underscores only, because the controller searches with a pattern.
    action: z.string().regex(/^[A-Za-z_]{1,50}$/, "Invalid action.").optional(),
    targetModel: z.string().regex(/^[A-Za-z]{1,30}$/, "Invalid record type.").optional(),
    startDate: date,
    endDate: date,
    page: positiveNumberText.optional(),
    limit: positiveNumberText
      .refine((value) => Number(value) <= MAX_LOG_PAGE_SIZE, `Limit is at most ${MAX_LOG_PAGE_SIZE}.`)
      .optional(),
  })
  .refine(inOrder, ORDER_ERROR);

module.exports = { reportRangeQuery, auditQuery };