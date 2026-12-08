const crypto = require('crypto');

/**
 * Generates a unique human-readable tracking ID (e.g., SP-20261208-A1B2C3).
 */
const generateTrackingId = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SP-${datePart}-${randomPart}`;
};

module.exports = {
  generateTrackingId,
};
