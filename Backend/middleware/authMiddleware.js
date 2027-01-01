const User = require("../models/User");
const sessionService = require("../services/sessionService");
const { verifyAccessToken } = require("../utils/generateToken");

const BEARER = "Bearer ";

const deny = (res, status, message) => res.status(status).json({ success: false, message });

const readToken = (req) => {
  const header = req.headers.authorization;
  return header?.startsWith(BEARER) ? header.slice(BEARER.length) : null;
};

/** The token's user, or null if the session has ended or the user is gone. */
const findSessionUser = async ({ id, sid }) => {
  if (!sid || !(await sessionService.isActive(sid, id))) return null;
  return User.findById(id).select("-passwordHash");
};

/** Requires a valid token, a live session and an active account. */
const protect = async (req, res, next) => {
  const token = readToken(req);
  if (!token) return deny(res, 401, "Access denied. No token provided.");

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    const expired = error.name === "TokenExpiredError";
    return deny(res, 401, expired ? "Session expired. Please login again." : "Invalid token.");
  }

  const user = await findSessionUser(claims);
  if (!user) return deny(res, 401, "Your session has ended. Please log in again.");
  if (user.status !== "active") return deny(res, 403, `Your account is ${user.status}.`);

  req.user = user;
  return next();
};

/** Role-based access control. Use after protect. */
const authorise =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return deny(res, 403, `Access denied. Required role: ${roles.join(" or ")}.`);
    }
    return next();
  };

/** For public routes: a bad or missing token just means "guest". */
const optionalAuth = async (req, res, next) => {
  const token = readToken(req);
  req.user = null;
  if (!token) return next();

  try {
    const user = await findSessionUser(verifyAccessToken(token));
    if (user?.status === "active") req.user = user;
  } catch {
    // The visitor stays a guest.
  }
  return next();
};

module.exports = { protect, authorise, optionalAuth };