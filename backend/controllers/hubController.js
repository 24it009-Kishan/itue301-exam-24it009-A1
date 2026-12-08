const Hub = require('../models/Hub');
const { hubCache, HUBS_CACHE_KEY } = require('../config/cache');

/**
 * GET /api/v1/hubs
 * Cached for 60 seconds using node-cache with X-Cache header (HIT / MISS).
 */
const getHubs = async (req, res, next) => {
  try {
    const cachedHubs = hubCache.get(HUBS_CACHE_KEY);

    if (cachedHubs) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        count: cachedHubs.length,
        hubs: cachedHubs,
      });
    }

    const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
    hubCache.set(HUBS_CACHE_KEY, hubs);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      count: hubs.length,
      hubs,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/hubs/:id
 * Updates a hub and invalidates the cached hub list.
 */
const updateHub = async (req, res, next) => {
  try {
    const allowedFields = ['name', 'city', 'pincode', 'isOperational'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one valid field to update (name, city, pincode, isOperational).',
      });
    }

    const hub = await Hub.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.',
      });
    }

    // Invalidate cached hubs so the next GET fetches fresh data from MongoDB
    hubCache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      hub,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHubs,
  updateHub,
};
