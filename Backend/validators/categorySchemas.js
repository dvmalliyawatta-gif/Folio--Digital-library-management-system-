const { z } = require("zod");

// The controller searches by name with a pattern, so pattern symbols are not allowed.
const NAME_PATTERN = /^[\p{L}\p{N} &\-',/]+$/u;

const name = z
  .string({ error: "Category name is required." })
  .trim()
  .min(1, "Category name is required.")
  .max(50, "Category name is too long.")
  .regex(NAME_PATTERN, "Use letters, numbers, spaces and & - ' , / only.");

const createCategoryBody = z.strictObject({
  name,
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(100).optional(),
});

const updateCategoryBody = createCategoryBody
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update.");

module.exports = { createCategoryBody, updateCategoryBody };