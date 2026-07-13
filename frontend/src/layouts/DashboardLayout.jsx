import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, UploadCloud, FileText, MessageSquare, LogOut, Loader2, CheckCircle, X } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import initializeEcho from '../api/echo';

export default function DashboardLayout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // [تعديل النصوص]: لتتناسب مع منصة تحليل حتمية
  const navigation = [
    { name: 'مركز التحكم', href: '/dashboard', icon: LayoutDashboard },
    { name: 'معالجة الدفعات (Ingestion)', href: '/upload', icon: UploadCloud },
    { name: 'الأرشيف الإحصائي', href: '/reports', icon: FileText },
    { name: 'المستشار المُقيّد (AI)', href: '/advisor', icon: MessageSquare },
  ];

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  useEffect(() => {
    if (!user?.id) return;

    const echoInstance = initializeEcho();

    if (echoInstance) {
      echoInstance.private(`user.${user.id}`)
        .listen('.export.completed', (eventData) => {
          const newNotification = {
            id: Date.now(),
            type: 'success',
            title: 'اكتملت مهمة التصدير الآني', // تعديل النص
            message: 'السجلات المطلوبة جاهزة الآن في ملف Excel آمن.', // تعديل النص
            actionUrl: eventData.downloadUrl,
          };

          setNotifications(prev => [...prev, newNotification]);

          setTimeout(() => {
            removeNotification(newNotification.id);
          }, 10000);
        });
    }

    return () => {
      if (echoInstance) {
        echoInstance.leave(`user.${user.id}`);
      }
    };
  }, [user]);

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col md:flex-row font-sans text-[#2A1A17]" dir="rtl">

      <aside className="w-full md:w-72 bg-[#F6F4EB] border-l border-[#E8E5D9] shrink-0 flex flex-col z-20">
        <div className="p-8 pb-6">
          <h2 className="text-3xl font-bold text-[#2A1A17] tracking-wide flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37]"></span>
            DataEngine. {/* تغيير اسم المشروع */}
          </h2>
          <p className="text-xs font-medium text-[#8D7B68] mt-2 px-4">
            منصة التحليل الحتمي (B2B) {/* توضيح هوية النظام */}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto flex flex-col px-4 gap-2 mt-4">
          {navigation.map((item) => {
            const isActive = location.pathname.includes(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-300 ${
                  isActive
                    ? 'bg-white shadow-sm text-[#D4AF37] font-bold border border-[#E8E5D9]/50'
                    : 'text-[#8D7B68] hover:bg-[#E8E5D9]/40 hover:text-[#2A1A17] font-medium'
                }`}
              >
                <Icon size={20} strokeWidth={isActive ? 2.5 : 2} className="shrink-0" />
                <span className="text-sm">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-6 m-4 bg-white rounded-2xl border border-[#E8E5D9] shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-full bg-[#F6F4EB] text-[#D4AF37] border border-[#E8E5D9] flex items-center justify-center font-bold text-lg shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-[#2A1A17] truncate" title={user?.name}>
                {user?.name || 'محلل النظام'} {/* تعديل النص */}
              </p>
              <p className="text-xs font-medium text-[#8D7B68] truncate mt-0.5" title={user?.email} dir="ltr">
                {user?.email || 'جاري التحقق...'}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full flex items-center justify-center gap-2 text-[#8D7B68] hover:text-[#ef4444] hover:bg-red-50 py-2.5 rounded-lg font-medium text-sm transition-colors disabled:opacity-50"
          >
            {isLoggingOut ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <>
                <LogOut size={16} />
                <span>إنهاء الجلسة الآمنة</span> {/* تعديل النص */}
              </>
            )}
          </button>
        </div>
      </aside>

      <main className="flex-1 h-screen overflow-y-auto relative">
        <div className="p-6 md:p-10 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>

      <div className="fixed bottom-6 left-6 z-50 flex flex-col gap-4 pointer-events-none">
        {notifications.map(note => (
          <div key={note.id} className="pointer-events-auto w-80 bg-white border border-[#E8E5D9] rounded-2xl p-5 animate-in slide-in-from-bottom-5 fade-in duration-300 flex flex-col gap-4 shadow-xl shadow-[#2A1A17]/5">
            <div className="flex items-start justify-between gap-4">
              <div className="text-[#10b981] bg-green-50 p-2 rounded-full shrink-0">
                <CheckCircle size={20} strokeWidth={2.5} />
              </div>
              <div className="flex-1 pt-1">
                <h4 className="text-sm font-bold text-[#2A1A17]">{note.title}</h4>
                <p className="text-xs text-[#8D7B68] mt-1 leading-relaxed">{note.message}</p>
              </div>
              <button
                onClick={() => removeNotification(note.id)}
                className="text-[#8D7B68] hover:text-[#2A1A17] p-1 transition-colors bg-gray-50 rounded-full"
              >
                <X size={16} />
              </button>
            </div>

            {note.actionUrl && (
              <a
                href={note.actionUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => removeNotification(note.id)}
                className="block w-full text-center py-2.5 bg-[#F6F4EB] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-white rounded-xl font-bold text-xs transition-colors mt-1"
              >
                تنزيل الملف
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
