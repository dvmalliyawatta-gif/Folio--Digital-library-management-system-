const Session = require("../models/Session");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { createSecureToken, hashToken } = require("../utils/secureToken");
const { generateAccessToken } = require("../utils/generateToken");

// FR-R02: a session ends after 24 hours without use.
const IDLE_LIFETIME_MS = 24 * 60 * 60 * 1000;
const MAX_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
// Two browser tabs may renew at almost the same time.
const ROTATION_GRACE_MS = 10 * 1000;

const ENDED = "Your session has ended. Please log in again.";

const idleDeadline = (now, absolute) =>
  new Date(Math.min(now.getTime() + IDLE_LIFETIME_MS, absolute.getTime()));

/** A refresh token is "<session id>.<random secret>". */
const parseRefreshToken = (value) => {
  const match = /^([a-f\d]{24})\.([a-f\d]{64})$/.exec(value ?? "");
  return match ? { id: match[1], hash: hashToken(match[2]) } : null;
};

const tokensFor = (session, secret) => ({
  token: generateAccessToken(session.user, session._id),
  refreshToken: `${session._id}.${secret}`,
});

/** Starts a session for a user who has just proved who they are. */
const start = async (userId) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + MAX_LIFETIME_MS);
  const { token: secret, hash } = createSecureToken();

  const session = await Session.create({
    user: userId,
    tokenHash: hash,
    idleExpiresAt: idleDeadline(now, expiresAt),
    expiresAt,
  });
  return tokensFor(session, secret);
};

/** True if the session still exists and has not expired. */
const isActive = async (sessionId, userId) =>
  Boolean(
    await Session.exists({ _id: sessionId, user: userId, idleExpiresAt: { $gt: new Date() } })
  );

/** Signs a user out of every device. */
const endAllForUser = (userId) => Session.deleteMany({ user: userId });

/**
 * An old token normally means it was copied, so the session is ended. The one
 * exception is a token replaced moments ago by another tab.
 */
const handleStaleToken = async ({ id, hash }) => {
  const session = await Session.findById(id);
  const justRotated =
    session?.previousTokenHash === hash &&
    Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE_MS;

  if (session && !justRotated) await session.deleteOne();
};

/**
 * Swaps a refresh token for a new one. Each token works once.
 *
 * @param {string} refreshToken
 * @returns {Promise<{token: string, refreshToken: string}>}
 * @throws {AppError} If the session cannot continue.
 */
const rotate = async (refreshToken) => {
  const parsed = parseRefreshToken(refreshToken);
  if (!parsed) throw new AppError(401, ENDED);

  const now = new Date();
  const current = await Session.findOne({ _id: parsed.id, idleExpiresAt: { $gt: now } });
  const { token: secret, hash } = createSecureToken();

  // Matching the old hash in the update lets only one request win.
  const session =
    current &&
    (await Session.findOneAndUpdate(
      { _id: parsed.id, tokenHash: parsed.hash },
      {
        $set: {
          tokenHash: hash,
          previousTokenHash: parsed.hash,
          rotatedAt: now,
          idleExpiresAt: idleDeadline(now, current.expiresAt),
        },
      },
      { returnDocument: "after" }
    ));
  if (!session) {
    await handleStaleToken(parsed);
    throw new AppError(401, ENDED);
  }

  if (!(await User.exists({ _id: session.user, status: "active" }))) {
    await endAllForUser(session.user);
    throw new AppError(401, ENDED);
  }
  return tokensFor(session, secret);
};

/** Logout: ends the session that owns this refresh token. */
const end = async (refreshToken) => {
  const parsed = parseRefreshToken(refreshToken);
  if (parsed) await Session.deleteOne({ _id: parsed.id, tokenHash: parsed.hash });
};

module.exports = { start, rotate, end, endAllForUser, isActive };