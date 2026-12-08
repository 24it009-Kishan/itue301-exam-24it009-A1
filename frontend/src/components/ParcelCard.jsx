import { MapPin, Scale, Zap, XCircle, Building2, Calendar, Home } from 'lucide-react';

const STATUS_LABELS = {
  booked: 'Booked',
  'in-transit': 'In Transit',
  'out-for-delivery': 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const formatFullAddress = (addr) => {
  if (!addr) return '';
  return [addr.addressLine, addr.area, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(', ');
};

const ParcelCard = ({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
  originHub,
  pickupAddress,
  deliveryAddress,
  createdAt,
  isCancelling = false,
}) => {
  const isExpress = serviceType === 'express';
  const canCancel = status === 'booked';
  const fullPickup = formatFullAddress(pickupAddress);
  const fullDelivery = formatFullAddress(deliveryAddress);

  return (
    <article className="parcel-card">
      <div className="parcel-card-header">
        <div>
          <span className="parcel-label">Tracking ID</span>
          <h3 className="parcel-tracking">{trackingId}</h3>
        </div>
        <div className="parcel-badges">
          {isExpress && (
            <span className="badge badge-express">
              <Zap size={12} />
              EXPRESS
            </span>
          )}
          <span className={`badge status-badge status-${status}`}>
            {STATUS_LABELS[status] || status}
          </span>
        </div>
      </div>

      <div className="parcel-details-grid">
        <div className="parcel-detail">
          <MapPin size={15} className="detail-icon" />
          <div>
            <span className="detail-label">Destination</span>
            <span className="detail-value">
              {destinationCity}
              {deliveryAddress?.state ? `, ${deliveryAddress.state}` : ''}
              {deliveryAddress?.pincode ? ` - ${deliveryAddress.pincode}` : ''}
            </span>
          </div>
        </div>

        <div className="parcel-detail">
          <Scale size={15} className="detail-icon" />
          <div>
            <span className="detail-label">Weight &amp; Service</span>
            <span className="detail-value">
              {weightKg} kg · {isExpress ? 'Express' : 'Standard'}
            </span>
          </div>
        </div>

        {originHub && (
          <div className="parcel-detail">
            <Building2 size={15} className="detail-icon" />
            <div>
              <span className="detail-label">Origin Hub</span>
              <span className="detail-value">
                {originHub.name} ({originHub.city})
              </span>
            </div>
          </div>
        )}

        {createdAt && (
          <div className="parcel-detail">
            <Calendar size={15} className="detail-icon" />
            <div>
              <span className="detail-label">Booked On</span>
              <span className="detail-value">
                {new Date(createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>
        )}
      </div>

      {(fullPickup || fullDelivery) && (
        <div className="parcel-address-stack">
          {fullPickup && (
            <div className="address-line-row">
              <Home size={14} className="detail-icon" />
              <span>
                <strong>Pickup:</strong> {fullPickup}
              </span>
            </div>
          )}
          {fullDelivery && (
            <div className="address-line-row">
              <MapPin size={14} className="detail-icon" />
              <span>
                <strong>Deliver To:</strong>{' '}
                {deliveryAddress?.recipientName ? `${deliveryAddress.recipientName} — ` : ''}
                {fullDelivery}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="parcel-card-footer">
        <div className="parcel-charge">
          <span className="charge-label">Total Charge</span>
          <span className="charge-value">&#8377;{charge}</span>
        </div>

        {canCancel && onCancel && (
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={onCancel}
            disabled={isCancelling}
          >
            <XCircle size={15} />
            <span>{isCancelling ? 'Cancelling...' : 'Cancel Parcel'}</span>
          </button>
        )}
      </div>
    </article>
  );
};

export default ParcelCard;
