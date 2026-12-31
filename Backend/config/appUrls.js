/**
 * Addresses used to build the links in emails.
 */
const apiUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

module.exports = { apiUrl, clientUrl };