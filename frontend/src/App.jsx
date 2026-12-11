import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import AppLayout from './components/layout/AppLayout';
import PageLoader from './components/ui/PageLoader';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Properties from './pages/Properties';
import Rooms from './pages/Rooms';
import Tenants from './pages/Tenants';
import RentLedger from './pages/RentLedger';
import Payments from './pages/Payments';
import RentHistory from './pages/RentHistory';
import Reminders from './pages/Reminders';
import Documents from './pages/Documents';
import AutomationLog from './pages/AutomationLog';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

function ProtectedRoute({ children }) {
  const { isAuthenticated, booting } = useAuth();
  if (booting) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="tenants" element={<Tenants />} />
                <Route path="properties" element={<Properties />} />
                <Route path="rooms" element={<Rooms />} />
                <Route path="rent" element={<RentLedger />} />
                <Route path="payments" element={<Payments />} />
                <Route path="rent-history" element={<RentHistory />} />
                <Route path="reminders" element={<Reminders />} />
                <Route path="documents" element={<Documents />} />
                <Route path="automation" element={<AutomationLog />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
