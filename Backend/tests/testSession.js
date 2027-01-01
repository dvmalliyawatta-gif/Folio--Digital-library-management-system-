const sessionService = require("../services/sessionService");

/** Signs a test user in and returns their access token. */
const tokenFor = async (user) => (await sessionService.start(user._id)).token;

module.exports = { tokenFor };