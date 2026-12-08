import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import OperationsPage from './pages/OperationsPage.jsx';
import AppShell from './components/AppShell.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import EquipmentPage from './pages/EquipmentPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import InspectionsPage from './pages/InspectionsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import SchemeRegisterPage from './pages/SchemeRegisterPage.jsx';
import UserManagementPage from './pages/UserManagementPage.jsx';

function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading-screen">Checking your secure session...</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function PublicRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen">Checking your secure session...</div>;
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function AdministratorRoute() {
  const { user } = useAuth();
  return user?.role === 'Admin' ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/schemes" element={<SchemeRegisterPage />} />
          <Route path="/equipment" element={<EquipmentPage />} />
          <Route path="/inspections" element={<InspectionsPage />} />
          {["faults","maintenance","reports","audit","notifications"].map(kind => <Route key={kind} path={"/"+kind} element={<OperationsPage key={kind} kind={kind} />} />)}
          <Route element={<AdministratorRoute />}>
            <Route path="/users" element={<UserManagementPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
