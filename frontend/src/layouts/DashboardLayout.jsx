import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  UploadCloud,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';

const navigation = [
  { name: 'نظرة عامة', description: 'آخر نشاطك', href: '/dashboard', icon: BarChart3 },
  { name: 'رفع ملف', description: 'إضافة بيانات جديدة', href: '/upload', icon: UploadCloud },
  { name: 'التقارير', description: 'استعراض تحليلاتك', href: '/reports', icon: FileText },
  { name: 'المستشار', description: 'اسأل عن بياناتك', href: '/advisor', icon: MessageSquare },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const closeSidebar = () => setIsSidebarOpen(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] font-sans text-[#241815]" dir="rtl">
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-[#E4DDD3] bg-[#FAF8F3]/95 px-4 backdrop-blur xl:hidden">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
          <span className="text-xl font-extrabold tracking-tight">DataEngine</span>
        </div>
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#D7CFC3] bg-white text-[#241815]"
          aria-label="فتح قائمة التنقل"
          aria-expanded={isSidebarOpen}
          aria-controls="main-navigation"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      {isSidebarOpen && (
        <button
          type="button"
          aria-label="إغلاق قائمة التنقل"
          className="fixed inset-0 z-40 cursor-default bg-[#241815]/35 backdrop-blur-[1px] xl:hidden"
          onClick={closeSidebar}
        />
      )}

      <div className="flex min-h-[calc(100vh-4rem)] xl:min-h-screen">
        <aside
          id="main-navigation"
          className={`fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col border-l border-[#E4DDD3] bg-[#F5F1E9] shadow-2xl transition-transform duration-300 xl:sticky xl:top-0 xl:h-screen xl:w-64 xl:translate-x-0 xl:shadow-none 2xl:w-72 ${
            isSidebarOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          aria-label="التنقل الرئيسي"
        >
          <div className="flex items-start justify-between px-6 pb-5 pt-7 md:px-7 md:pt-8">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
                <h1 className="text-2xl font-extrabold tracking-tight text-[#241815]">DataEngine</h1>
              </div>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#62544A]">
                تحليل بيانات واضح وقابل للمراجعة
              </p>
            </div>
            <button
              type="button"
              onClick={closeSidebar}
              className="focus-ring inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-[#62544A] hover:bg-white hover:text-[#241815] xl:hidden"
              aria-label="إغلاق القائمة"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <nav className="scrollbar-subtle flex-1 space-y-1 overflow-y-auto px-4 pb-5" aria-label="صفحات التطبيق">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.href === '/dashboard'}
                  onClick={closeSidebar}
                  className={({ isActive }) =>
                    `focus-ring flex min-h-14 items-center gap-3 rounded-xl px-4 py-3 transition-colors ${
                      isActive
                        ? 'border border-[#D7CFC3] bg-white text-[#241815] shadow-sm'
                        : 'text-[#62544A] hover:bg-white/70 hover:text-[#241815]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isActive ? 'bg-[#F5F1E9] text-[#7A5A00]' : 'bg-transparent text-[#62544A]'}`}>
                        <Icon size={19} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{item.name}</span>
                        <span className="mt-0.5 block text-[11px] font-medium text-[#62544A]">{item.description}</span>
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="m-4 rounded-2xl border border-[#E4DDD3] bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F1E9] text-base font-extrabold text-[#7A5A00]" aria-hidden="true">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#241815]" title={user?.name}>{user?.name || 'مساحة العمل'}</p>
                <p className="mt-0.5 truncate text-xs font-medium text-[#62544A]" title={user?.email} dir="ltr">{user?.email || 'جارٍ تحميل الحساب'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="focus-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold text-[#62544A] transition-colors hover:bg-red-50 hover:text-[#B42318] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogOut size={17} aria-hidden="true" />
              <span>{isLoggingOut ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}</span>
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1" id="main-content">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
