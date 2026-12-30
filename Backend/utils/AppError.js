/**
 * An expected problem whose message is safe to show to the client.
 */
class AppError extends Error {
  /**
   * @param {number} status - HTTP status code.
   * @param {string} message
   */
  constructor(status, message) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

module.exports = AppError;