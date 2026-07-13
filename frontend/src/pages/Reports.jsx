import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import {
  Search,
  FileText,
  ArrowLeft,
  Loader2,
  Plus,
  Calendar
} from 'lucide-react';

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);

        const response = await api.get('/reports');
        const fetchedData = response.data?.data || response.data || response;

        setReports(Array.isArray(fetchedData) ? fetchedData : []);
      } catch (err) {
        setError(err.sanitizedMessage || 'حدث خطأ أثناء جلب التقارير.');
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const filteredReports = reports.filter((report) =>
    report.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header & Search Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pb-6 border-b border-[#E8E5D9] mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-[#2A1A17] mb-2">
            الأرشيف
          </h1>
          <p className="text-[#8D7B68] font-medium text-sm">
            سجل التقارير التحليلية • {reports.length} ملف
          </p>
        </div>

        <div className="w-full md:w-96 relative group">
          <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#8D7B68] group-focus-within:text-[#D4AF37] transition-colors z-10">
            <Search size={18} />
          </div>

          <input
            type="text"
            placeholder="البحث في السجلات..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#E8E5D9] rounded-xl py-3 pr-11 pl-4 font-medium text-sm text-[#2A1A17] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 outline-none transition-all placeholder:text-[#8D7B68]/60 shadow-sm"
          />
        </div>
      </div>

      {/* State Handlers */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-4 text-[#D4AF37]">
          <Loader2 className="animate-spin" size={36} strokeWidth={2} />
          <p className="font-medium text-sm text-[#8D7B68]">
            جاري سحب السجلات...
          </p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-100 rounded-2xl p-6 flex items-start gap-4 shadow-sm">
          <div>
            <h4 className="font-bold text-red-800 text-lg mb-1">
              فشل في المزامنة
            </h4>
            <p className="text-sm font-medium text-red-700/80">
              {error}
            </p>
          </div>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center bg-white border border-[#E8E5D9] rounded-2xl shadow-sm">
          <div className="w-20 h-20 bg-[#F6F4EB] rounded-full flex items-center justify-center text-[#D4AF37] mb-6">
            <Search size={32} />
          </div>
          <h3 className="text-xl font-bold text-[#2A1A17] mb-2">
            لا توجد سجلات مطابقة
          </h3>
          <p className="text-[#8D7B68] text-sm max-w-md mx-auto leading-relaxed mb-8">
            لم نتمكن من العثور على أي بيانات تطابق معايير البحث الخاصة بك، أو
            لم تقم برفع أي ملفات حتى الآن.
          </p>

          <Link
            to="/upload"
            className="bg-[#D4AF37] text-[#2A1A17] px-6 py-3 rounded-xl font-bold text-sm hover:bg-[#B8941F] transition-all shadow-md shadow-[#D4AF37]/20 flex items-center gap-2"
          >
            <Plus size={16} />
            <span>إدراج ملف جديد</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredReports.map((report) => {
            // [UX Improvement]: فحص حالة المعالجة لمنع الدخول لتقرير غير مكتمل
            const isProcessing = report.status === 'processing' || report.document?.status === 'processing';

            return isProcessing ? (
              <div
                key={report.id}
                className="group bg-white/60 border border-[#E8E5D9] rounded-2xl flex flex-col justify-between min-h-[200px] overflow-hidden cursor-not-allowed opacity-80"
              >
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-gray-50 text-[#8D7B68] p-3 rounded-xl opacity-70">
                      <FileText size={24} strokeWidth={1.5} />
                    </div>
                    {/* شارة المعالجة */}
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] bg-[#FDFBF7] px-3 py-1.5 rounded-lg border border-[#D4AF37]/30">
                      <Loader2 size={12} className="animate-spin" />
                      قيد المعالجة
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#2A1A17] leading-snug line-clamp-2">
                    {report.title}
                  </h3>
                </div>

                <div className="p-5 bg-gray-50/50 border-t border-[#E8E5D9] flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#8D7B68]" dir="ltr">
                    <Calendar size={14} />
                    {new Date(report.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  <span className="text-[11px] font-bold text-[#8D7B68]">
                    يرجى الانتظار...
                  </span>
                </div>
              </div>
            ) : (
              <Link
                key={report.id}
                to={`/reports/${report.id}`}
                className="group bg-white border border-[#E8E5D9] rounded-2xl flex flex-col justify-between hover:border-[#D4AF37] hover:shadow-md transition-all duration-300 min-h-[200px] overflow-hidden"
              >
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-[#F6F4EB] text-[#D4AF37] p-3 rounded-xl">
                      <FileText size={24} strokeWidth={1.5} />
                    </div>
                    <span className="text-xs font-bold text-[#8D7B68] bg-[#FDFBF7] px-3 py-1.5 rounded-lg border border-[#E8E5D9]">
                      محفوظ
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#2A1A17] leading-snug line-clamp-2">
                    {report.title}
                  </h3>
                </div>

                <div className="p-5 bg-[#FDFBF7] border-t border-[#E8E5D9] flex items-center justify-between group-hover:bg-[#F6F4EB] transition-colors">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#8D7B68]" dir="ltr">
                    <Calendar size={14} />
                    {new Date(report.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  <ArrowLeft
                    size={18}
                    className="text-[#D4AF37] rtl-flip transform group-hover:-translate-x-1 transition-transform"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
