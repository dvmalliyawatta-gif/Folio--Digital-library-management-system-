const crypto = require("crypto");
const { CSRF_COOKIE } = require("../config/sessionCookies");

const matches = (a, b) =>
  Boolean(a && b) &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * For routes that rely on a cookie. Another website can make the browser send
 * the cookie, but cannot read the token to put in the header.
 */
const requireCsrf = (req, res, next) => {
  if (!matches(req.get("x-csrf-token"), req.cookies?.[CSRF_COOKIE])) {
    return res.status(403).json({ success: false, message: "Invalid CSRF token." });
  }
  return next();
};

module.exports = { requireCsrf };