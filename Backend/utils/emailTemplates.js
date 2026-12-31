/**
 * Plain text only, so a user's name can never inject HTML into an email.
 */

/** @returns {{subject: string, text: string}} */
const verificationEmail = ({ name, link }) => ({
  subject: "Verify your Folio account",
  text:
    `Hello ${name},\n\nOpen this link to verify your email address:\n${link}\n\n` +
    "The link works once and expires in 24 hours. If you did not register, ignore this email.",
});

/** @returns {{subject: string, text: string}} */
const passwordResetEmail = ({ name, link }) => ({
  subject: "Reset your Folio password",
  text:
    `Hello ${name},\n\nOpen this link to choose a new password:\n${link}\n\n` +
    "The link works once and expires in 15 minutes. If you did not ask for it, ignore this email.",
});

/** @returns {{subject: string, text: string}} */
const invitationEmail = ({ name, role, link }) => ({
  subject: "Your Folio staff account",
  text:
    `Hello ${name},\n\nAn administrator created a Folio ${role} account for you.\n` +
    `Open this link to choose your password:\n${link}\n\n` +
    "The link works once and expires in 24 hours. After that, use \"Forgot password\".",
});

module.exports = { verificationEmail, passwordResetEmail, invitationEmail };