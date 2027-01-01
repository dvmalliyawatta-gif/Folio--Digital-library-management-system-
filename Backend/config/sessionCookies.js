const crypto = require("crypto");

const REFRESH_COOKIE = "folio_refresh";
const CSRF_COOKIE = "folio_csrf";
const CSRF_BYTES = 32;

// Secure unless this is clearly a development or test machine.
const secure = !["development", "test"].includes(process.env.NODE_ENV);

// httpOnly: page scripts cannot read it. Path: sent only to the auth routes.
const options = { httpOnly: true, secure, sameSite: "strict", path: "/api/auth" };

/** Sets the CSRF cookie and returns its value for the client to send back. */
const setCsrfCookie = (res, value = crypto.randomBytes(CSRF_BYTES).toString("hex")) => {
  res.cookie(CSRF_COOKIE, value, options);
  return value;
};

/** Sets both cookies. Returns the CSRF token. */
const setSessionCookies = (res, refreshToken) => {
  res.cookie(REFRESH_COOKIE, refreshToken, options);
  return setCsrfCookie(res);
};

const clearSessionCookies = (res) => {
  res.clearCookie(REFRESH_COOKIE, options);
  res.clearCookie(CSRF_COOKIE, options);
};

module.exports = {
  REFRESH_COOKIE,
  CSRF_COOKIE,
  setCsrfCookie,
  setSessionCookies,
  clearSessionCookies,
};