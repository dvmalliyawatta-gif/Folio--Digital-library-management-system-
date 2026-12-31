const { createSmtpEmailProvider } = require("./smtpEmailProvider");
const { consoleEmailProvider } = require("./consoleEmailProvider");

const SMTP_KEYS = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM"];
const DEFAULT_SMTP_PORT = 587;

/**
 * Chooses how email is sent, based on the environment.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{send: Function}} An email provider.
 * @throws {Error} In production when SMTP settings are missing.
 */
const getEmailProvider = (env = process.env) => {
  const missing = SMTP_KEYS.filter((key) => !env[key]);

  if (missing.length === 0) {
    return createSmtpEmailProvider({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT) || DEFAULT_SMTP_PORT,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.EMAIL_FROM,
    });
  }
  if (env.NODE_ENV === "production") {
    throw new Error(`Email is not configured. Missing: ${missing.join(", ")}`);
  }
  return consoleEmailProvider;
};

module.exports = { getEmailProvider };