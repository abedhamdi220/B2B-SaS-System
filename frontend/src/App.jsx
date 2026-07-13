import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

// استيراد مزود الحالة المركزية للمصادقة
import { AuthProvider, useAuth } from './context/AuthContext';

// استيراد الهيكل الأساسي
import DashboardLayout from './layouts/DashboardLayout'; // تم تعديل المسار ليعكس المجلدات

// استيراد الصفحات
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Reports from './pages/Reports';
import Advisor from './pages/Advisor';
import Login from './pages/Login';
import Register from './pages/Register';
import ReportDetails from './pages/ReportDetails';

// ---------------------------------------------------------
// مكونات الحماية (Guards) الذكية المعتمدة على الـ Context
// ---------------------------------------------------------

const ProtectedRoute = () => {
  const { token, loading } = useAuth();

  // شاشة تحميل أنيقة أثناء التحقق من الجلسة في الخلفية
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-blue-600 gap-4" dir="rtl">
        <Loader2 className="animate-spin" size={48} />
        <p className="font-bold text-slate-500 animate-pulse">جاري التحقق من الهوية...</p>
      </div>
    );
  }

  // إذا لم يكن هناك توكن، اطرده لصفحة الدخول
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

const PublicRoute = () => {
  const { token, loading } = useAuth();

  if (loading) return null; // لا داعي لإظهار شيء هنا، فقط ننتظر القرار

  // إذا كان مسجلاً، امنعه من العودة لصفحة الدخول
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

// ---------------------------------------------------------

function App() {
  return (
    // يجب أن يكون BrowserRouter هو الأب الخارجي ليتمكن AuthProvider من استخدام useNavigate
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* المسارات العامة (Guest Routes) */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          {/* المسارات المحمية (Protected Routes) */}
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

          {/* التقاط الروابط الخاطئة (404 Fallback) */}
          <Route path="*" element={<Navigate to={localStorage.getItem('token') ? "/dashboard" : "/login"} replace />} />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
