import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';

// Lazy-load AgentPanel so customers never download agent dashboard code
const AgentPanel = lazy(() => import('./pages/AgentPanel'));

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="main-content">
            <Suspense
              fallback={
                <div className="container page">
                  <div className="loading-box">Loading module...</div>
                </div>
              }
            >
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                <Route
                  path="/book-parcel"
                  element={
                    <ProtectedRoute>
                      <BookParcelPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/my-parcels"
                  element={
                    <ProtectedRoute>
                      <MyParcelsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/agent"
                  element={
                    <ProtectedRoute allowedRoles={['agent']}>
                      <AgentPanel />
                    </ProtectedRoute>
                  }
                />

                <Route path="/" element={<Navigate to="/my-parcels" replace />} />
                <Route path="*" element={<Navigate to="/my-parcels" replace />} />
              </Routes>
            </Suspense>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
