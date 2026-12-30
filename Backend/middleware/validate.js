const describe = (issue) => ({ field: issue.path.join("."), message: issue.message });

/**
 * Checks parts of a request against zod schemas before the controller runs.
 * The body is replaced with the cleaned result.
 *
 * @param {{params?: object, query?: object, body?: object}} schemas
 * @returns {import("express").RequestHandler}
 */
const validate = (schemas) => (req, res, next) => {
  for (const [part, schema] of Object.entries(schemas)) {
    // Express leaves req.body undefined when no JSON was sent.
    const result = schema.safeParse(req[part] ?? {});

    if (!result.success) {
      const errors = result.error.issues.map(describe);
      return res.status(400).json({ success: false, message: errors[0].message, errors });
    }
    // Express 5 makes req.query read-only, so only the body is replaced.
    if (part === "body") req.body = result.data;
  }
  return next();
};

module.exports = validate;