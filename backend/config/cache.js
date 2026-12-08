const NodeCache = require('node-cache');

/**
 * Shared in-memory cache instance.
 * stdTTL: 60 seconds for GET /api/v1/hubs responses.
 */
const hubCache = new NodeCache({
  stdTTL: 60,
  checkperiod: 120,
});

const HUBS_CACHE_KEY = 'all_hubs';

module.exports = {
  hubCache,
  HUBS_CACHE_KEY,
};
