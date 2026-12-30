const crypto = require("crypto");

const TOKEN_BYTES = 32;

/**
 * Hashes a token for storage. A fast hash is enough here because the token is
 * long and random, unlike a password.
 *
 * @param {string} token
 * @returns {string}
 */
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

/**
 * Makes an emailed token. Send `token` to the user and store only `hash`, so a
 * leaked database cannot be used to take over accounts.
 *
 * @returns {{token: string, hash: string}}
 */
const createSecureToken = () => {
  const token = crypto.randomBytes(TOKEN_BYTES).toString("hex");
  return { token, hash: hashToken(token) };
};

module.exports = { createSecureToken, hashToken };