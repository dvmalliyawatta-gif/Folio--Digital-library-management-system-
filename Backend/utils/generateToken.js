const jwt = require("jsonwebtoken");

const ACCESS_TOKEN_LIFETIME = "15m";
const ALGORITHM = "HS256";

/** A short-lived token tied to one session, so logout can cancel it. */
const generateAccessToken = (userId, sessionId) =>
  jwt.sign({ id: userId, sid: sessionId }, process.env.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: ACCESS_TOKEN_LIFETIME,
  });

/** @throws If the token is forged, changed or expired. */
const verifyAccessToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALGORITHM] });

module.exports = { generateAccessToken, verifyAccessToken };