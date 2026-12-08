import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Protects private routes and optionally enforces role-based access.
 * Non-authenticated users redirect to /login.
 * Non-authorized users (e.g., non-agents visiting AgentPanel) redirect to /my-parcels.
 */
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/my-parcels" replace />;
  }

  return children;
};

export default ProtectedRoute;
