import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/logo.svg';

const LoginPage = () => {
  const { isAuthenticated, role, login } = useAuth();
  const navigate = useNavigate();

  const [portal, setPortal] = useState('customer'); // 'customer' | 'agent'
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [stationCode, setStationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to={role === 'agent' ? '/agent' : '/my-parcels'} replace />;
  }

  const handlePortalSwitch = (nextPortal) => {
    setPortal(nextPortal);
    setError('');
    setStationCode('');
  };

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const response = await api.post('/auth/login', { email, password });
        const { customer, token } = response.data;

        if (portal === 'agent' && customer.role !== 'agent') {
          setError('This account is registered as a Customer. Please use the Customer portal.');
          setLoading(false);
          return;
        }

        if (portal === 'customer' && customer.role === 'agent') {
          setError('This account is registered as a Hub Agent. Please use the Hub Agent portal.');
          setLoading(false);
          return;
        }

        login(customer, token);
        navigate(customer.role === 'agent' ? '/agent' : '/my-parcels', { replace: true });
        return;
      }

      // Sign Up flow
      const endpoint = portal === 'agent' ? '/auth/agent-register' : '/auth/register';
      const payload =
        portal === 'agent'
          ? { name, email, password, phone, stationCode }
          : { name, email, password, phone };

      const response = await api.post(endpoint, payload);
      const { customer, token } = response.data;

      login(customer, token);
      navigate(customer.role === 'agent' ? '/agent' : '/my-parcels', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to authenticate. Please check your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isAgentPortal = portal === 'agent';

  return (
    <div className="auth-layout">
      <div className="auth-hero">
        <div className="auth-hero-content">
          <div className="auth-brand">
            <img src={logo} alt="SwiftParcel" className="auth-logo" />
            <span>SwiftParcel</span>
          </div>
          <h1>Reliable Courier Booking &amp; Live Hub Dispatch</h1>
          <p>
            Separate portals for Customers and Hub Station Agents. Customers can book and track
            deliveries pan-India, while verified Hub Agents manage station dispatches.
          </p>

          <div className="auth-highlights">
            <div className="highlight-item">
              <Truck size={18} />
              <span>Customer Portal: Pan-India booking, live fare estimate &amp; tracking</span>
            </div>
            <div className="highlight-item">
              <ShieldCheck size={18} />
              <span>Agent Portal: Station-code verified access to assigned city hub panel</span>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          {/* Role Portal Selector */}
          <div className="portal-switcher" role="group" aria-label="Select login portal">
            <button
              type="button"
              className={`portal-btn ${!isAgentPortal ? 'active' : ''}`}
              onClick={() => handlePortalSwitch('customer')}
            >
              <User size={15} />
              <span>Customer Portal</span>
            </button>
            <button
              type="button"
              className={`portal-btn ${isAgentPortal ? 'active' : ''}`}
              onClick={() => handlePortalSwitch('agent')}
            >
              <ShieldCheck size={15} />
              <span>Hub Agent Portal</span>
            </button>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('register')}
            >
              Sign Up
            </button>
          </div>

          <h2 className="auth-title">
            {isAgentPortal
              ? mode === 'login'
                ? 'Hub Agent Sign In'
                : 'Register Hub Agent'
              : mode === 'login'
              ? 'Customer Sign In'
              : 'Create Customer Account'}
          </h2>
          <p className="auth-subtitle">
            {isAgentPortal
              ? mode === 'login'
                ? 'Sign in with your station agent credentials to open Agent Panel.'
                : 'Enter your assigned Hub Station Secret Code to activate your city agent panel.'
              : mode === 'login'
              ? 'Sign in with your SwiftParcel customer email and password.'
              : 'Book and track parcels across India.'}
          </p>

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            {mode === 'register' && (
              <>
                <div className="form-group">
                  <label htmlFor="name">Full Name</label>
                  <div className="input-with-icon">
                    <User size={16} />
                    <input
                      id="name"
                      type="text"
                      placeholder="Kishan Patel"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="phone">Phone Number (Optional)</label>
                  <div className="input-with-icon">
                    <Phone size={16} />
                    <input
                      id="phone"
                      type="tel"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} />
                <input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  id="password"
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
            </div>

            {isAgentPortal && mode === 'register' && (
              <div className="form-group">
                <label htmlFor="stationCode">Hub Station Secret Code</label>
                <div className="input-with-icon">
                  <KeyRound size={16} />
                  <input
                    id="stationCode"
                    type="password"
                    placeholder="Enter assigned city hub secret code"
                    value={stationCode}
                    onChange={(e) => setStationCode(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className={`btn btn-full ${isAgentPortal ? 'btn-accent' : 'btn-primary'}`}
              disabled={loading}
            >
              <span>
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : isAgentPortal
                  ? mode === 'login'
                    ? 'Sign In to Agent Panel'
                    : 'Verify Code & Open Agent Panel'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Customer Account'}
              </span>
              <ArrowRight size={17} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
