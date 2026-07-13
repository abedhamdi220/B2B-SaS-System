import React, { useEffect, useState } from 'react';
import api from '../api/axios';
import { Link } from 'react-router-dom';
import { FileText, Activity, AlertCircle, Loader2, ArrowLeft, Plus } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await api.get('/reports/summary');
        setStats(response.data || {});
      } catch (err) {
        setError(err.sanitizedMessage || 'حدث خطأ أثناء جلب بيانات لوحة التحكم.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-[#D4AF37] gap-4">
        <Loader2 className="animate-spin" size={36} />
        <p className="font-medium text-[#8D7B68] text-sm">جاري تهيئة محرك الاستنتاج...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6 mb-8 text-red-700 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <AlertCircle size={24} className="text-red-500" />
          <h3 className="text-lg font-bold">فشل الاتصال بالمحرك</h3>
        </div>
        <p className="text-sm font-medium">{error}</p>
      </div>
    );
  }

  const totalReports = stats?.total_reports || 0;
  const recentReports = stats?.recent_reports || [];

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">

      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pb-6 border-b border-[#E8E5D9]">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-[#2A1A17] mb-2">
            مركز القيادة الإحصائية
          </h1>
          <p className="text-[#8D7B68] font-medium text-sm">
            حالة محرك البيانات • عزل تام للبيانات مُفعّل (B2B Isolation)
          </p>
        </div>
        <Link
          to="/upload"
          className="bg-[#D4AF37] text-[#2A1A17] px-6 py-3.5 rounded-xl flex items-center gap-2 font-bold text-sm hover:bg-[#B8941F] transition-all shadow-lg shadow-[#D4AF37]/20 active:scale-[0.98] group shrink-0"
        >
          <Plus size={18} className="transition-transform group-hover:rotate-90" />
          <span>معالجة دفعة جديدة</span>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E8E5D9] rounded-2xl p-8 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow duration-300">
          <div className="flex justify-between items-start mb-8">
            <span className="text-sm font-bold text-[#8D7B68]">السجلات المُعالجة رياضياً</span>
            <div className="bg-[#F6F4EB] p-3 rounded-full text-[#D4AF37]">
              <FileText size={24} strokeWidth={2} />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-5xl font-bold text-[#2A1A17] leading-none">
              {totalReports}
            </span>
            <span className="text-sm font-medium text-[#8D7B68]">
              ملف
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E8E5D9] rounded-2xl p-8 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow duration-300">
          <div className="flex justify-between items-start mb-8">
            <span className="text-sm font-bold text-[#8D7B68]">سلامة محرك الاستنتاج</span>
            <div className="bg-green-50 p-3 rounded-full text-green-600">
              <Activity size={24} strokeWidth={2} />
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold text-[#2A1A17] leading-none">
              حتمي 100%
            </span>
            <span className="text-sm font-medium text-green-600 bg-green-50 px-2 py-1 rounded-md">
              آمن وخالٍ من الهلوسة
            </span>
          </div>
        </div>
      </div>

      {/* Recent Reports List */}
      <div className="bg-white border border-[#E8E5D9] rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-[#FDFBF7] p-6 border-b border-[#E8E5D9] flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[#D4AF37] rounded-full"></div>
          <h2 className="text-lg font-bold text-[#2A1A17]">سجل المعالجات الأحدث</h2>
        </div>

        {recentReports.length > 0 ? (
          <div className="divide-y divide-[#E8E5D9]">
            {recentReports.map((report) => (
              <div key={report.id} className="p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-[#FDFBF7] transition-colors">
                <div>
                  <h4 className="font-bold text-[#2A1A17] text-lg mb-1">{report.title}</h4>
                  <p className="text-sm text-[#8D7B68]" dir="ltr">
                    {new Date(report.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
                <Link
                  to={`/reports/${report.id}`}
                  className="flex items-center gap-2 text-sm font-bold text-[#D4AF37] hover:text-[#B8941F] group shrink-0 bg-[#F6F4EB] hover:bg-[#F0EBE1] px-4 py-2.5 rounded-lg transition-colors"
                >
                  <span>استعراض الإحصائيات</span>
                  <ArrowLeft size={16} className="rtl-flip transform group-hover:-translate-x-1 transition-transform" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-16 text-center flex flex-col items-center">
            <div className="w-20 h-20 bg-[#F6F4EB] rounded-full flex items-center justify-center text-[#D4AF37] mb-6">
              <FileText size={32} />
            </div>
            <h3 className="text-xl font-bold text-[#2A1A17] mb-2">
              محرك البيانات بانتظار المدخلات
            </h3>
            <p className="text-[#8D7B68] text-sm max-w-md mx-auto leading-relaxed mb-8">
              لا توجد تقارير في مساحة العمل المعزولة الخاصة بك. قم بإدراج ملف بصيغة مدعومة لبدء الاستخراج الرياضي الدقيق للأنماط والرؤى.
            </p>
            <Link
              to="/upload"
              className="bg-[#2A1A17] text-[#FDFBF7] px-6 py-3 rounded-xl font-bold text-sm hover:bg-[#3E2723] transition-colors flex items-center gap-2 shadow-md"
            >
              <Plus size={16} /> بدء التلقيم (Ingestion)
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
