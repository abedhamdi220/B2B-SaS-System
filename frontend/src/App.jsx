import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Upload = lazy(() => import('./pages/Upload'));
const Reports = lazy(() => import('./pages/Reports'));
const Advisor = lazy(() => import('./pages/Advisor'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ReportDetails = lazy(() => import('./pages/ReportDetails'));
const NotFound = lazy(() => import('./pages/NotFound'));

function AppLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FAF8F3] text-[#241815]" dir="rtl" role="status" aria-live="polite">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]"><Loader2 className="animate-spin" size={24} aria-hidden="true" /></span>
      <p className="text-sm font-bold text-[#62544A]">جارٍ تجهيز مساحة العمل…</p>
    </div>
  );
}

function ProtectedRoute() {
  const { token, loading } = useAuth();
  if (loading) return <AppLoading />;
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function PublicRoute() {
  const { token, loading } = useAuth();
  if (loading) return <AppLoading />;
  return token ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<AppLoading />}>
          <Routes>
            <Route element={<PublicRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<DashboardLayout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="upload" element={<Upload />} />
                <Route path="reports" element={<Reports />} />
                <Route path="reports/:id" element={<ReportDetails />} />
                <Route path="advisor" element={<Advisor />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
