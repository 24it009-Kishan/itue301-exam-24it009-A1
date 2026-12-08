const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const { calculateCharge } = require('../utils/chargeCalculator');
const { generateTrackingId } = require('../utils/trackingId');
const parcelEvents = require('../events/parcelEvents');

const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

const sanitizePickupAddress = (addr = {}) => ({
  addressLine: String(addr.addressLine || '').trim(),
  area: String(addr.area || '').trim(),
  city: String(addr.city || '').trim(),
  state: String(addr.state || '').trim(),
  pincode: String(addr.pincode || '').trim(),
});

const sanitizeDeliveryAddress = (addr = {}, fallbackCity = '') => ({
  recipientName: String(addr.recipientName || '').trim(),
  recipientPhone: String(addr.recipientPhone || '').trim(),
  addressLine: String(addr.addressLine || '').trim(),
  area: String(addr.area || '').trim(),
  city: String(addr.city || fallbackCity || '').trim(),
  state: String(addr.state || '').trim(),
  pincode: String(addr.pincode || '').trim(),
});

/**
 * POST /api/v1/parcels
 * Books a new parcel, computes charge server-side, and emits parcel-booked asynchronously.
 */
const bookParcel = async (req, res, next) => {
  try {
    const {
      originHubId,
      destinationCity,
      weightKg,
      serviceType,
      pickupAddress,
      deliveryAddress,
    } = req.body;

    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Origin hub not found.',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: `Origin hub "${hub.name}" is currently non-operational and cannot accept bookings.`,
      });
    }

    // Always calculate charge on backend; never trust client-submitted charges
    const weight = Number(weightKg);
    const charge = calculateCharge(weight, serviceType);
    const trackingId = generateTrackingId();
    const cleanDestinationCity = destinationCity.trim();

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId: hub._id,
      pickupAddress: sanitizePickupAddress(pickupAddress),
      destinationCity: cleanDestinationCity,
      deliveryAddress: sanitizeDeliveryAddress(deliveryAddress, cleanDestinationCity),
      weightKg: weight,
      serviceType,
      charge,
      status: 'booked',
    });

    await parcel.populate('originHubId', 'name city');

    const customer = await Customer.findById(req.user.id).select('email').lean();

    // Emit event asynchronously without awaiting notification completion
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      customerEmail: customer ? customer.email : 'unknown@swiftparcel.local',
    });

    return res.status(201).json({
      success: true,
      parcel,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/parcels/my
 * Returns parcels booked by the authenticated customer.
 */
const getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .populate('originHubId', 'name city')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/parcels
 * Agent/Admin helper endpoint to view parcels in AgentPanel.
 * When agent has an assignedHubId (and ?scope=all is not set), filters to their station's parcels.
 */
const getAllParcels = async (req, res, next) => {
  try {
    const scopeAll = req.query.scope === 'all';
    let filter = {};

    if (!scopeAll && req.user.assignedHubId) {
      const orConditions = [{ originHubId: req.user.assignedHubId }];
      if (req.user.assignedCity) {
        const escapedCity = req.user.assignedCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        orConditions.push({ destinationCity: new RegExp(`^${escapedCity}$`, 'i') });
      }
      filter = { $or: orConditions };
    }

    const parcels = await Parcel.find(filter)
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/parcels/:id/cancel
 * Allows a customer to cancel only their own parcel when status is 'booked'.
 */
const cancelParcel = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only cancel your own parcels.',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a parcel with status "${parcel.status}". Only booked parcels can be cancelled.`,
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/parcels/:id/status
 * Enforces strict sequential status flow: booked -> in-transit -> out-for-delivery -> delivered.
 */
const updateParcelStatus = async (req, res, next) => {
  try {
    const { status: nextStatus } = req.body;

    if (!nextStatus || !STATUS_FLOW.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${STATUS_FLOW.join(', ')}.`,
      });
    }

    const parcel = await Parcel.findById(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (parcel.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update status of a cancelled parcel.',
      });
    }

    const currentIndex = STATUS_FLOW.indexOf(parcel.status);
    if (currentIndex === STATUS_FLOW.length - 1) {
      return res.status(400).json({
        success: false,
        message: 'Parcel has already been delivered.',
      });
    }

    const allowedNextStatus = STATUS_FLOW[currentIndex + 1];
    if (nextStatus !== allowedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${parcel.status}" to "${nextStatus}". Expected next status: "${allowedNextStatus}".`,
      });
    }

    parcel.status = allowedNextStatus;
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      parcel,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  bookParcel,
  getMyParcels,
  getAllParcels,
  cancelParcel,
  updateParcelStatus,
};
