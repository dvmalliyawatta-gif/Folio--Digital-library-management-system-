const { z } = require("zod");

/** A MongoDB ObjectId written as 24 hexadecimal characters. */
const objectId = (message) => z.string().regex(/^[a-f\d]{24}$/i, message);

const idParams = z.strictObject({ id: objectId("Invalid ID.") });

/** For routes that take no query string. */
const noQuery = z.strictObject({});

module.exports = { objectId, idParams, noQuery };
