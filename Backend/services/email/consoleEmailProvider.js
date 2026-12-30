/**
 * Development only: prints emails to the terminal instead of sending them.
 * The printed links are live, so this must never be used in production.
 */
const consoleEmailProvider = {
  send: async ({ to, subject, text }) => {
    console.log(`\n--- EMAIL (not sent) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---`);
  },
};

module.exports = { consoleEmailProvider };