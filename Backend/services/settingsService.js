const SystemSettings = require("../models/SystemSettings");

/**
 * Returns the library's settings, creating the defaults on first use.
 *
 * @returns {Promise<import("mongoose").Document>}
 */
const getSystemSettings = async () =>
  (await SystemSettings.findOne()) ?? SystemSettings.create({});

module.exports = { getSystemSettings };