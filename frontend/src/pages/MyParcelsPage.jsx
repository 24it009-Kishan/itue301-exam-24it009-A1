import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Package, PackagePlus, RefreshCw } from 'lucide-react';
import api from '../services/api';
import ParcelCard from '../components/ParcelCard';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'booked', label: 'Booked' },
  { key: 'in-transit', label: 'In Transit' },
  { key: 'out-for-delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

const MyParcelsPage = () => {
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cancellingId, setCancellingId] = useState(null);

  const fetchParcels = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/parcels/my');
      setParcels(res.data.parcels || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch your parcels.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/parcels/my');
        if (isMounted) {
          setParcels(res.data.parcels || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Failed to fetch your parcels.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCancelParcel = async (parcelId) => {
    setError('');
    setCancellingId(parcelId);
    try {
      const res = await api.patch(`/parcels/${parcelId}/cancel`);
      const updatedParcel = res.data.parcel;

      // Update cancelled parcel directly in local state without refetching
      setParcels((prevParcels) =>
        prevParcels.map((parcel) =>
          parcel._id === parcelId ? updatedParcel : parcel
        )
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel parcel.');
    } finally {
      setCancellingId(null);
    }
  };

  const filteredParcels =
    statusFilter === 'all'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  const getStatusCount = (key) => {
    if (key === 'all') return parcels.length;
    return parcels.filter((p) => p.status === key).length;
  };

  return (
    <div className="page container">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Parcels</h1>
          <p className="page-subtitle">
            Track shipment statuses, review fare charges, and manage booked parcels.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={fetchParcels}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <Link to="/book-parcel" className="btn btn-primary btn-sm">
            <PackagePlus size={15} />
            <span>Book Parcel</span>
          </Link>
        </div>
      </div>

      <div className="filter-bar" role="tablist" aria-label="Filter parcels by status">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === filter.key}
            className={`filter-pill ${statusFilter === filter.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(filter.key)}
          >
            <span>{filter.label}</span>
            <span className="filter-count">{getStatusCount(filter.key)}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-box">Loading your parcels...</div>
      ) : filteredParcels.length === 0 ? (
        <div className="empty-state">
          <Package size={38} className="empty-icon" />
          <h3>
            {parcels.length === 0
              ? 'No parcels booked yet'
              : `No parcels with status "${statusFilter}"`}
          </h3>
          <p>
            {parcels.length === 0
              ? 'Book your first courier shipment in seconds.'
              : 'Try selecting another status filter above.'}
          </p>
          {parcels.length === 0 && (
            <Link to="/book-parcel" className="btn btn-primary">
              Book a Parcel
            </Link>
          )}
        </div>
      ) : (
        <div className="parcel-grid">
          {filteredParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              originHub={parcel.originHubId}
              pickupAddress={parcel.pickupAddress}
              deliveryAddress={parcel.deliveryAddress}
              createdAt={parcel.createdAt}
              isCancelling={cancellingId === parcel._id}
              onCancel={() => handleCancelParcel(parcel._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MyParcelsPage;
