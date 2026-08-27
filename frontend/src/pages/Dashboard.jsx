import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, FileText, FolderClock, Loader2, Plus, RefreshCw, UploadCloud } from 'lucide-react';
import api from '../api/axios';

const formatDate = (dateValue) => new Intl.DateTimeFormat('ar-SA', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(dateValue));

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/reports/summary');
      setStats(response.data || {});
    } catch (err) {
      setError(err.sanitizedMessage || 'تعذر تحميل ملخص مساحة العمل. تحقق من الاتصال ثم أعد المحاولة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
        <Loader2 className="animate-spin text-[#7A5A00]" size={36} aria-hidden="true" />
        <p className="text-sm font-semibold text-[#62544A]">جارٍ تحميل مساحة العمل…</p>
      </div>
    );
  }

  if (error) {
    return (
      <section className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center text-center">
        <div className="surface-card w-full p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#B42318]"><RefreshCw size={22} aria-hidden="true" /></div>
          <h1 className="mt-5 text-xl font-extrabold text-[#241815]">تعذر تحميل لوحة التحكم</h1>
          <p className="mt-2 text-sm leading-6 text-[#62544A]">{error}</p>
          <button type="button" onClick={fetchDashboardData} className="button-primary focus-ring mt-6"><RefreshCw size={17} aria-hidden="true" />إعادة المحاولة</button>
        </div>
      </section>
    );
  }

  const totalReports = stats?.total_reports || 0;
  const recentReports = stats?.recent_reports || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-col justify-between gap-5 border-b border-[#E4DDD3] pb-7 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold text-[#7A5A00]">مساحة العمل</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#241815] md:text-4xl">نظرة عامة على بياناتك</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#62544A]">تابع ملفاتك الأخيرة، ثم ارفع ملفاً جديداً أو افتح تقريراً جاهزاً للتحليل.</p>
        </div>
        <Link to="/upload" className="button-primary focus-ring shrink-0"><UploadCloud size={18} aria-hidden="true" />رفع ملف جديد</Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="ملخص مساحة العمل">
        <div className="surface-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#62544A]">إجمالي التقارير</p>
              <p className="mt-4 text-4xl font-extrabold tracking-tight text-[#241815]">{totalReports.toLocaleString('ar-SA')}</p>
              <p className="mt-2 text-xs font-semibold text-[#62544A]">تقارير متاحة في الأرشيف</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><FileText size={22} aria-hidden="true" /></span>
          </div>
        </div>
        <div className="surface-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#62544A]">نشاط حديث</p>
              <p className="mt-4 text-4xl font-extrabold tracking-tight text-[#241815]">{recentReports.length.toLocaleString('ar-SA')}</p>
              <p className="mt-2 text-xs font-semibold text-[#62544A]">تقارير تم تحديثها مؤخراً</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><FolderClock size={22} aria-hidden="true" /></span>
          </div>
        </div>
      </section>

      <section className="surface-card overflow-hidden" aria-labelledby="recent-reports-title">
        <div className="flex flex-col gap-3 border-b border-[#E4DDD3] bg-[#FCFBF8] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="recent-reports-title" className="text-lg font-extrabold text-[#241815]">آخر التقارير</h2>
            <p className="mt-1 text-sm text-[#62544A]">ابدأ من آخر عمل أجريته أو افتح الأرشيف الكامل.</p>
          </div>
          {totalReports > recentReports.length && <Link to="/reports" className="focus-ring w-fit rounded-lg text-sm font-extrabold text-[#7A5A00] underline decoration-[#D4AF37] decoration-2 underline-offset-4 hover:text-[#5C4500]">عرض كل التقارير</Link>}
        </div>

        {recentReports.length > 0 ? (
          <div className="divide-y divide-[#E4DDD3]">
            {recentReports.map((report) => (
              <Link key={report.id} to={`/reports/${report.id}`} className="focus-ring flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-[#FCFBF8] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><BarChart3 size={19} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-[#241815]">{report.title}</h3>
                    <p className="mt-1 text-sm text-[#62544A]">آخر تحديث {formatDate(report.created_at)}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-2 self-start rounded-lg bg-[#F5F1E9] px-3 py-2 text-sm font-extrabold text-[#7A5A00] sm:self-auto">فتح التقرير <ArrowLeft className="rtl-flip" size={16} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="px-6 py-14 text-center sm:py-16">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]"><FileText size={26} aria-hidden="true" /></span>
            <h3 className="mt-5 text-xl font-extrabold text-[#241815]">لم ترفع بيانات بعد</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">ابدأ برفع ملف CSV أو Excel. ستظهر لك حالة المعالجة ثم يصبح تقريرك جاهزاً للاستعراض.</p>
            <Link to="/upload" className="button-primary focus-ring mt-6"><Plus size={17} aria-hidden="true" />رفع أول ملف</Link>
          </div>
        )}
      </section>
    </div>
  );
}
