const mongoose = require('mongoose');

/**
 * Validates parcel booking payload before running any database queries.
 */
const validateParcel = (req, res, next) => {
  const {
    originHubId,
    destinationCity,
    weightKg,
    serviceType,
    pickupAddress,
    deliveryAddress,
  } = req.body;
  const errors = [];

  if (!originHubId || !mongoose.Types.ObjectId.isValid(originHubId)) {
    errors.push('originHubId must be a valid hub ID.');
  }

  if (typeof destinationCity !== 'string' || destinationCity.trim().length < 2) {
    errors.push('destinationCity is required and must be at least 2 characters.');
  }

  const weight = Number(weightKg);
  if (
    weightKg === undefined ||
    weightKg === null ||
    Number.isNaN(weight) ||
    weight < 0.1 ||
    weight > 30
  ) {
    errors.push('weightKg must be a number between 0.1 and 30.');
  }

  if (!['standard', 'express'].includes(serviceType)) {
    errors.push('serviceType must be either "standard" or "express".');
  }

  if (pickupAddress?.pincode && !/^\d{6}$/.test(String(pickupAddress.pincode).trim())) {
    errors.push('Pickup pincode must be a valid 6-digit number.');
  }

  if (deliveryAddress?.pincode && !/^\d{6}$/.test(String(deliveryAddress.pincode).trim())) {
    errors.push('Delivery pincode must be a valid 6-digit number.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: errors[0],
      errors,
    });
  }

  next();
};

module.exports = validateParcel;
