import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const STATUS_SEQUENCE = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

const getNextStatus = (currentStatus) => {
  const index = STATUS_SEQUENCE.indexOf(currentStatus);
  if (index === -1 || index === STATUS_SEQUENCE.length - 1) return null;
  return STATUS_SEQUENCE[index + 1];
};

const AgentPanel = () => {
  const { customer } = useAuth();
  const hasAssignedStation = Boolean(customer?.assignedHubId);

  const [scope, setScope] = useState(hasAssignedStation ? 'station' : 'all');
  const [hubs, setHubs] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [cacheHeader, setCacheHeader] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [updatingHubId, setUpdatingHubId] = useState(null);
  const [updatingParcelId, setUpdatingParcelId] = useState(null);

  const loadHubs = async () => {
    const res = await api.get('/hubs');
    setHubs(res.data.hubs || []);
    const xCache = res.headers['x-cache'] || res.headers.get?.('x-cache') || '';
    if (xCache) setCacheHeader(xCache);
  };

  const loadParcels = async (targetScope = scope) => {
    const query = targetScope === 'all' ? '?scope=all' : '';
    const res = await api.get(`/parcels${query}`);
    setParcels(res.data.parcels || []);
  };

  const fetchAllData = async (targetScope = scope) => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadHubs(), loadParcels(targetScope)]);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load agent dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData(scope);
  }, [scope]);

  const handleToggleHub = async (hub) => {
    setError('');
    setActionMessage('');
    setUpdatingHubId(hub._id);
    try {
      const res = await api.patch(`/hubs/${hub._id}`, {
        isOperational: !hub.isOperational,
      });
      const updatedHub = res.data.hub;
      setHubs((prev) => prev.map((h) => (h._id === hub._id ? updatedHub : h)));
      setActionMessage(
        `Hub "${updatedHub.name}" marked as ${
          updatedHub.isOperational ? 'Operational' : 'Non-Operational'
        }. Hub cache invalidated.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update hub status.');
    } finally {
      setUpdatingHubId(null);
    }
  };

  const handleAdvanceStatus = async (parcel) => {
    const nextStatus = getNextStatus(parcel.status);
    if (!nextStatus) return;

    setError('');
    setActionMessage('');
    setUpdatingParcelId(parcel._id);
    try {
      const res = await api.patch(`/parcels/${parcel._id}/status`, {
        status: nextStatus,
      });
      const updatedParcel = res.data.parcel;
      setParcels((prev) =>
        prev.map((p) => (p._id === parcel._id ? updatedParcel : p))
      );
      setActionMessage(
        `Parcel ${updatedParcel.trackingId} updated to "${updatedParcel.status}".`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update parcel status.');
    } finally {
      setUpdatingParcelId(null);
    }
  };

  const visibleHubs =
    scope === 'station' && hasAssignedStation
      ? hubs.filter((h) => h._id === customer.assignedHubId)
      : hubs;

  const assignedHubObj = hubs.find((h) => h._id === customer?.assignedHubId);

  return (
    <div className="page container">
      <div className="page-header">
        <div>
          <div className="agent-badge-row">
            <ShieldCheck size={18} className="accent-icon" />
            <span className="agent-kicker">Operations Console</span>
            {customer?.assignedCity && (
              <span className="station-pill">
                <MapPin size={13} />
                Assigned Station: {assignedHubObj?.name || `${customer.assignedCity} Hub`}
              </span>
            )}
          </div>
          <h1 className="page-title">Agent Panel</h1>
          <p className="page-subtitle">
            {scope === 'station' && customer?.assignedCity
              ? `Viewing hub controls and incoming/outgoing parcels for ${customer.assignedCity}.`
              : 'Manage courier hub availability (with cache invalidation) and advance parcel dispatch milestones.'}
          </p>
        </div>

        <div className="header-actions">
          {hasAssignedStation && (
            <div className="scope-toggle">
              <button
                type="button"
                className={`filter-pill ${scope === 'station' ? 'active' : ''}`}
                onClick={() => setScope('station')}
              >
                My Station ({customer.assignedCity})
              </button>
              <button
                type="button"
                className={`filter-pill ${scope === 'all' ? 'active' : ''}`}
                onClick={() => setScope('all')}
              >
                All Network
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fetchAllData(scope)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {actionMessage && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={17} />
          <span>{actionMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-box">Loading operations console...</div>
      ) : (
        <div className="agent-stack">
          <section className="card">
            <div className="section-head">
              <div className="section-title-group">
                <Building2 size={20} />
                <h2>
                  {scope === 'station' && customer?.assignedCity
                    ? `${customer.assignedCity} Hub Control`
                    : 'Hub Operations & Cache Control'}
                </h2>
              </div>
              <div className="cache-controls">
                {cacheHeader && (
                  <span className={`cache-badge cache-${cacheHeader.toLowerCase()}`}>
                    X-Cache: {cacheHeader}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={loadHubs}
                >
                  Test GET /hubs
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Hub Name</th>
                    <th>City</th>
                    <th>Pincode</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleHubs.map((hub) => (
                    <tr key={hub._id}>
                      <td className="font-medium">{hub.name}</td>
                      <td>{hub.city}</td>
                      <td>
                        <code>{hub.pincode}</code>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            hub.isOperational ? 'status-delivered' : 'status-cancelled'
                          }`}
                        >
                          {hub.isOperational ? 'Operational' : 'Non-Operational'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={updatingHubId === hub._id}
                          onClick={() => handleToggleHub(hub)}
                        >
                          {updatingHubId === hub._id
                            ? 'Updating...'
                            : hub.isOperational
                            ? 'Mark Non-Operational'
                            : 'Mark Operational'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="section-head">
              <div className="section-title-group">
                <Truck size={20} />
                <h2>
                  {scope === 'station' && customer?.assignedCity
                    ? `${customer.assignedCity} Station Parcels`
                    : 'Parcel Dispatch Progression'}
                </h2>
              </div>
              <span className="flow-hint">
                booked → in-transit → out-for-delivery → delivered
              </span>
            </div>

            {parcels.length === 0 ? (
              <div className="empty-state compact">
                <p>
                  {scope === 'station' && customer?.assignedCity
                    ? `No incoming or outgoing parcels for ${customer.assignedCity} yet.`
                    : 'No parcels found in the system yet.'}
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Customer</th>
                      <th>Route</th>
                      <th>Service / Charge</th>
                      <th>Status</th>
                      <th>Next Step</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parcels.map((parcel) => {
                      const nextStatus = getNextStatus(parcel.status);
                      return (
                        <tr key={parcel._id}>
                          <td>
                            <code>{parcel.trackingId}</code>
                          </td>
                          <td>
                            <div>{parcel.customerId?.name || 'Customer'}</div>
                            <small className="muted-text">{parcel.customerId?.email}</small>
                          </td>
                          <td>
                            <div>
                              {parcel.pickupAddress?.city || parcel.originHubId?.city || 'Hub'} →{' '}
                              {parcel.destinationCity}
                            </div>
                            {(parcel.deliveryAddress?.state || parcel.deliveryAddress?.pincode) && (
                              <small className="muted-text">
                                {[parcel.deliveryAddress?.state, parcel.deliveryAddress?.pincode]
                                  .filter(Boolean)
                                  .join(' - ')}
                              </small>
                            )}
                          </td>
                          <td>
                            <span className="capitalize">{parcel.serviceType}</span> · &#8377;
                            {parcel.charge}
                          </td>
                          <td>
                            <span className={`badge status-badge status-${parcel.status}`}>
                              {parcel.status}
                            </span>
                          </td>
                          <td>
                            {nextStatus ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={updatingParcelId === parcel._id}
                                onClick={() => handleAdvanceStatus(parcel)}
                              >
                                <span>
                                  {updatingParcelId === parcel._id
                                    ? 'Updating...'
                                    : `Move to ${nextStatus}`}
                                </span>
                                <ArrowRight size={14} />
                              </button>
                            ) : (
                              <span className="muted-text">No further transition</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default AgentPanel;
