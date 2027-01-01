/**
 * Makes user text match literally, so it cannot act as a pattern. This stops
 * crashes on input such as "C++" and deliberately slow patterns.
 *
 * @param {string} value
 * @returns {string}
 */
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = escapeRegex;