const nodemailer = require("nodemailer");

const IMPLICIT_TLS_PORT = 465;

/**
 * Sends email through an SMTP server.
 *
 * @param {{host: string, port: number, user: string, pass: string, from: string}} config
 * @returns {{send: (message: {to: string, subject: string, text: string}) => Promise<void>}}
 */
const createSmtpEmailProvider = ({ host, port, user, pass, from }) => {
  const usesImplicitTls = port === IMPLICIT_TLS_PORT;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: usesImplicitTls,
    // Never send the password or a token over an unencrypted connection.
    requireTLS: !usesImplicitTls,
    auth: { user, pass },
  });

  return {
    send: async ({ to, subject, text }) => {
      await transport.sendMail({ from, to, subject, text });
    },
  };
};

module.exports = { createSmtpEmailProvider };