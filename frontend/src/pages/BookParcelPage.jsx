import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  MapPin,
  Package,
  Phone,
  Scale,
  User,
  Zap,
} from 'lucide-react';
import api from '../services/api';
import LocationAutocomplete from '../components/LocationAutocomplete';

const BookParcelPage = () => {
  const [hubs, setHubs] = useState([]);
  const [loadingHubs, setLoadingHubs] = useState(true);

  // Origin Hub + Detailed Pickup Address
  const [originHubId, setOriginHubId] = useState('');
  const [originSearch, setOriginSearch] = useState('');
  const [pickupAddressLine, setPickupAddressLine] = useState('');
  const [pickupArea, setPickupArea] = useState('');
  const [pickupCity, setPickupCity] = useState('');
  const [pickupState, setPickupState] = useState('');
  const [pickupPincode, setPickupPincode] = useState('');

  // Destination Search + Detailed Delivery Address
  const [destSearch, setDestSearch] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [deliveryAddressLine, setDeliveryAddressLine] = useState('');
  const [deliveryArea, setDeliveryArea] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [deliveryState, setDeliveryState] = useState('');
  const [deliveryPincode, setDeliveryPincode] = useState('');

  // Weight & Service
  const [weightKg, setWeightKg] = useState('1.5');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchHubs = async () => {
      setLoadingHubs(true);
      setError('');
      try {
        const res = await api.get('/hubs');
        if (!isMounted) return;
        const fetchedHubs = res.data.hubs || [];
        setHubs(fetchedHubs);

        const firstOperational = fetchedHubs.find((h) => h.isOperational);
        if (firstOperational) {
          setOriginHubId(firstOperational._id);
        } else if (fetchedHubs.length > 0) {
          setOriginHubId(fetchedHubs[0]._id);
        }
      } catch (err) {
        if (!isMounted) return;
        setError(err.response?.data?.message || 'Failed to load origin hubs.');
      } finally {
        if (isMounted) setLoadingHubs(false);
      }
    };

    fetchHubs();
    return () => {
      isMounted = false;
    };
  }, []);

  // Dynamic charge calculation during render:
  // Standard = 50 + (20 * weightKg)
  // Express  = (50 + 20 * weightKg) * 1.5
  const numericWeight = parseFloat(weightKg);
  const isWeightValid = !Number.isNaN(numericWeight) && numericWeight >= 0.1 && numericWeight <= 30;
  const baseFare = isWeightValid ? 50 + 20 * numericWeight : 0;
  const estimatedCharge = isWeightValid
    ? Math.round(serviceType === 'express' ? baseFare * 1.5 : baseFare)
    : 0;

  const selectedHub = hubs.find((h) => h._id === originHubId);

  const handleSelectPickupLocation = (loc) => {
    setOriginSearch(loc.displayAddress || loc.label);
    if (loc.area) setPickupArea(loc.area);
    if (loc.city) setPickupCity(loc.city);
    if (loc.state) setPickupState(loc.state);
    if (loc.pincode) setPickupPincode(loc.pincode);
  };

  const handleSelectDestinationLocation = (loc) => {
    setDestSearch(loc.displayAddress || loc.label);
    if (loc.area) setDeliveryArea(loc.area);
    if (loc.city) setDestinationCity(loc.city);
    if (loc.state) setDeliveryState(loc.state);
    if (loc.pincode) setDeliveryPincode(loc.pincode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedParcel(null);

    if (!originHubId) {
      setError('Please select an origin dispatch hub.');
      return;
    }

    if (!/^\d{6}$/.test(pickupPincode.trim())) {
      setError('Please enter a valid 6-digit pickup pincode.');
      return;
    }

    if (!/^\d{6}$/.test(deliveryPincode.trim())) {
      setError('Please enter a valid 6-digit delivery pincode.');
      return;
    }

    if (!isWeightValid) {
      setError('Weight must be between 0.1 kg and 30 kg.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/parcels', {
        originHubId,
        destinationCity: destinationCity.trim(),
        pickupAddress: {
          addressLine: pickupAddressLine.trim(),
          area: pickupArea.trim(),
          city: pickupCity.trim(),
          state: pickupState.trim(),
          pincode: pickupPincode.trim(),
        },
        deliveryAddress: {
          recipientName: recipientName.trim(),
          recipientPhone: recipientPhone.trim(),
          addressLine: deliveryAddressLine.trim(),
          area: deliveryArea.trim(),
          city: destinationCity.trim(),
          state: deliveryState.trim(),
          pincode: deliveryPincode.trim(),
        },
        weightKg: numericWeight,
        serviceType,
      });

      setBookedParcel(res.data.parcel);
      setOriginSearch('');
      setPickupAddressLine('');
      setPickupArea('');
      setPickupCity('');
      setPickupState('');
      setPickupPincode('');

      setDestSearch('');
      setRecipientName('');
      setRecipientPhone('');
      setDeliveryAddressLine('');
      setDeliveryArea('');
      setDestinationCity('');
      setDeliveryState('');
      setDeliveryPincode('');

      setWeightKg('1.5');
      setServiceType('standard');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Book a New Parcel</h1>
          <p className="page-subtitle">
            Search any city, locality, or 6-digit pincode across India for pickup and delivery, and
            enter full doorstep address details.
          </p>
        </div>
      </div>

      {bookedParcel && (
        <div className="booking-success-banner" role="status">
          <div className="booking-success-left">
            <CheckCircle2 size={24} className="success-icon" />
            <div>
              <h3>Parcel Booked Successfully!</h3>
              <p>
                Tracking ID:{' '}
                <strong className="tracking-highlight">{bookedParcel.trackingId}</strong> · Route:{' '}
                <strong>
                  {bookedParcel.pickupAddress?.city || bookedParcel.originHubId?.city}
                </strong>{' '}
                &rarr;{' '}
                <strong>
                  {bookedParcel.destinationCity}
                  {bookedParcel.deliveryAddress?.state
                    ? `, ${bookedParcel.deliveryAddress.state}`
                    : ''}
                </strong>{' '}
                · Charge: <strong>&#8377;{bookedParcel.charge}</strong>
              </p>
            </div>
          </div>
          <Link to="/my-parcels" className="btn btn-primary btn-sm">
            <span>View My Parcels</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="book-grid">
        <form onSubmit={handleSubmit} className="form-stack">
          {/* Origin & Pickup Address Section */}
          <section className="card">
            <div className="section-title-group section-title-spaced">
              <Building2 size={19} />
              <h2 className="card-title no-margin">1. Origin Dispatch &amp; Pickup Address</h2>
            </div>

            {loadingHubs ? (
              <div className="loading-box">Loading available courier hubs...</div>
            ) : (
              <div className="form-stack">
                <div className="form-group">
                  <label htmlFor="originHub">Nearest Origin Dispatch Hub</label>
                  <div className="input-with-icon">
                    <Building2 size={16} />
                    <select
                      id="originHub"
                      value={originHubId}
                      onChange={(e) => setOriginHubId(e.target.value)}
                      required
                    >
                      <option value="">-- Select a hub --</option>
                      {hubs.map((hub) => (
                        <option key={hub._id} value={hub._id}>
                          {hub.city} — {hub.name} ({hub.pincode})
                          {!hub.isOperational ? ' [Non-Operational]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedHub && !selectedHub.isOperational && (
                    <small className="field-warning">
                      This hub is marked non-operational. Bookings from this hub will be rejected
                      by the server.
                    </small>
                  )}
                </div>

                <LocationAutocomplete
                  id="originSearch"
                  label="Quick Search Pickup Location (City / Area / 6-digit Pincode)"
                  placeholder="Type e.g. Anand, Satellite Ahmedabad, 380015..."
                  value={originSearch}
                  onChangeText={setOriginSearch}
                  onSelectLocation={handleSelectPickupLocation}
                />

                <div className="form-group">
                  <label htmlFor="pickupAddressLine">Full Pickup Street / House / Building Address</label>
                  <div className="input-with-icon">
                    <Home size={16} />
                    <input
                      id="pickupAddressLine"
                      type="text"
                      placeholder="e.g., B-204, Shyamal Residency, SG Highway"
                      value={pickupAddressLine}
                      onChange={(e) => setPickupAddressLine(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="address-two-col">
                  <div className="form-group">
                    <label htmlFor="pickupArea">Area / Landmark</label>
                    <div className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        id="pickupArea"
                        type="text"
                        placeholder="e.g., Satellite / Near ISKCON"
                        value={pickupArea}
                        onChange={(e) => setPickupArea(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="pickupCity">Pickup City</label>
                    <div className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        id="pickupCity"
                        type="text"
                        placeholder="e.g., Ahmedabad"
                        value={pickupCity}
                        onChange={(e) => setPickupCity(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="pickupState">Pickup State</label>
                    <div className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        id="pickupState"
                        type="text"
                        placeholder="e.g., Gujarat"
                        value={pickupState}
                        onChange={(e) => setPickupState(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="pickupPincode">Pickup Pincode (6 digits)</label>
                    <div className="input-with-icon">
                      <MapPin size={16} />
                      <input
                        id="pickupPincode"
                        type="text"
                        maxLength={6}
                        pattern="\d{6}"
                        placeholder="380015"
                        value={pickupPincode}
                        onChange={(e) => setPickupPincode(e.target.value.replace(/\D/g, ''))}
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Destination & Delivery Address Section */}
          <section className="card">
            <div className="section-title-group section-title-spaced">
              <MapPin size={19} />
              <h2 className="card-title no-margin">2. Destination &amp; Delivery Address</h2>
            </div>

            <div className="form-stack">
              <LocationAutocomplete
                id="destSearch"
                label="Search Destination Anywhere (City / Locality / 6-digit Pincode)"
                placeholder="Type any city or pincode e.g. Pune, Andheri Mumbai, 400053, Jaipur..."
                value={destSearch}
                onChangeText={setDestSearch}
                onSelectLocation={handleSelectDestinationLocation}
              />

              <div className="address-two-col">
                <div className="form-group">
                  <label htmlFor="recipientName">Receiver Full Name</label>
                  <div className="input-with-icon">
                    <User size={16} />
                    <input
                      id="recipientName"
                      type="text"
                      placeholder="e.g., Enter Your Name"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="recipientPhone">Receiver Phone</label>
                  <div className="input-with-icon">
                    <Phone size={16} />
                    <input
                      id="recipientPhone"
                      type="tel"
                      placeholder="e.g., Enter Your Mobile Number"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="deliveryAddressLine">
                  Full Delivery House / Flat / Street Address
                </label>
                <div className="input-with-icon">
                  <Home size={16} />
                  <input
                    id="deliveryAddressLine"
                    type="text"
                    placeholder="e.g., Flat 702, Sea View Tower, Link Road"
                    value={deliveryAddressLine}
                    onChange={(e) => setDeliveryAddressLine(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="address-two-col">
                <div className="form-group">
                  <label htmlFor="deliveryArea">Area / Locality / Landmark</label>
                  <div className="input-with-icon">
                    <MapPin size={16} />
                    <input
                      id="deliveryArea"
                      type="text"
                      placeholder="e.g., Andheri West"
                      value={deliveryArea}
                      onChange={(e) => setDeliveryArea(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="destinationCity">Destination City</label>
                  <div className="input-with-icon">
                    <MapPin size={16} />
                    <input
                      id="destinationCity"
                      type="text"
                      placeholder="e.g., Mumbai"
                      value={destinationCity}
                      onChange={(e) => setDestinationCity(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="deliveryState">Destination State</label>
                  <div className="input-with-icon">
                    <MapPin size={16} />
                    <input
                      id="deliveryState"
                      type="text"
                      placeholder="e.g., Maharashtra"
                      value={deliveryState}
                      onChange={(e) => setDeliveryState(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="deliveryPincode">Destination Pincode (6 digits)</label>
                  <div className="input-with-icon">
                    <MapPin size={16} />
                    <input
                      id="deliveryPincode"
                      type="text"
                      maxLength={6}
                      pattern="\d{6}"
                      placeholder="400053"
                      value={deliveryPincode}
                      onChange={(e) => setDeliveryPincode(e.target.value.replace(/\D/g, ''))}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Weight & Service Tier */}
          <section className="card">
            <div className="section-title-group section-title-spaced">
              <Package size={19} />
              <h2 className="card-title no-margin">3. Package Weight &amp; Service Speed</h2>
            </div>

            <div className="form-stack">
              <div className="form-group">
                <label htmlFor="weightKg">Parcel Weight (kg) — 0.1 to 30 kg</label>
                <div className="input-with-icon">
                  <Scale size={16} />
                  <input
                    id="weightKg"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="30"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Service Tier</label>
                <div className="service-tier-grid">
                  <label
                    className={`tier-option ${serviceType === 'standard' ? 'tier-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value="standard"
                      checked={serviceType === 'standard'}
                      onChange={(e) => setServiceType(e.target.value)}
                    />
                    <div className="tier-header">
                      <Package size={18} />
                      <strong>Standard Delivery</strong>
                    </div>
                    <span className="tier-desc">3–5 business days · Base rate</span>
                  </label>

                  <label
                    className={`tier-option ${serviceType === 'express' ? 'tier-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value="express"
                      checked={serviceType === 'express'}
                      onChange={(e) => setServiceType(e.target.value)}
                    />
                    <div className="tier-header">
                      <Zap size={18} className="accent-icon" />
                      <strong>Express Priority</strong>
                    </div>
                    <span className="tier-desc">1–2 business days · 1.5x priority</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting || loadingHubs}
              >
                {submitting ? 'Booking Parcel...' : 'Confirm & Book Parcel'}
              </button>
            </div>
          </section>
        </form>

        <aside className="card summary-card">
          <h2 className="card-title">Live Fare Estimate</h2>
          <p className="summary-note">
            Calculated dynamically as you type. Final charge is verified securely on our server.
          </p>

          <div className="summary-rows">
            <div className="summary-row">
              <span>Dispatch Hub</span>
              <strong>{selectedHub ? `${selectedHub.city}` : '—'}</strong>
            </div>
            <div className="summary-row">
              <span>Pickup Location</span>
              <strong>
                {pickupCity.trim()
                  ? `${pickupCity}${pickupState ? `, ${pickupState}` : ''}${
                      pickupPincode ? ` (${pickupPincode})` : ''
                    }`
                  : '—'}
              </strong>
            </div>
            <div className="summary-row">
              <span>Delivery Location</span>
              <strong>
                {destinationCity.trim()
                  ? `${destinationCity}${deliveryState ? `, ${deliveryState}` : ''}${
                      deliveryPincode ? ` (${deliveryPincode})` : ''
                    }`
                  : '—'}
              </strong>
            </div>
            <div className="summary-row">
              <span>Parcel Weight</span>
              <strong>{isWeightValid ? `${numericWeight} kg` : 'Invalid weight'}</strong>
            </div>
            <div className="summary-row">
              <span>Base + Weight Fare</span>
              <strong>{isWeightValid ? `\u20B9${Math.round(baseFare)}` : '—'}</strong>
            </div>
            <div className="summary-row">
              <span>Service Multiplier</span>
              <strong>{serviceType === 'express' ? '1.5x (Express)' : '1.0x (Standard)'}</strong>
            </div>
          </div>

          <div className="summary-total">
            <span>Estimated Total</span>
            <span className="total-amount">&#8377;{estimatedCharge}</span>
          </div>

          <div className="formula-box">
            <strong>Pricing Formula</strong>
            <code>Standard = 50 + (20 × weight)</code>
            <code>Express = (50 + 20 × weight) × 1.5</code>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default BookParcelPage;
