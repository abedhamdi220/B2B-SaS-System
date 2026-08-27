import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowLeft, FileClock, FileText, Loader2, Plus, RefreshCw, Search, X } from 'lucide-react';
import api from '../api/axios';

const formatDate = (dateValue) => new Intl.DateTimeFormat('ar-SA', {
  day: 'numeric', month: 'short', year: 'numeric',
}).format(new Date(dateValue));

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState(null);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/reports');
      const fetchedData = response.data?.data || response.data || response;
      setReports(Array.isArray(fetchedData) ? fetchedData : []);
    } catch (err) {
      setError(err.sanitizedMessage || 'تعذر تحميل التقارير. تحقق من الاتصال ثم أعد المحاولة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const filteredReports = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('ar-SA');
    if (!normalizedQuery) return reports;
    return reports.filter((report) => report.title?.toLocaleLowerCase('ar-SA').includes(normalizedQuery));
  }, [reports, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;

  return (
    <div className="space-y-7 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-col gap-5 border-b border-[#E4DDD3] pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[#7A5A00]">مساحة العمل</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#241815] md:text-4xl">التقارير</h1>
          <p className="mt-3 text-sm leading-6 text-[#62544A]">ابحث في ملفاتك، تابع المعالجة، وافتح التقارير الجاهزة للاستكشاف.</p>
        </div>
        <Link to="/upload" className="button-primary focus-ring w-full shrink-0 sm:w-auto"><Plus size={18} aria-hidden="true" />رفع ملف جديد</Link>
      </header>

      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" aria-label="البحث في التقارير">
        <p className="text-sm font-semibold text-[#62544A]">{reports.length.toLocaleString('ar-SA')} {reports.length === 1 ? 'تقرير' : 'تقارير'} في الأرشيف</p>
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
          <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="ابحث باسم الملف أو التقرير" className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white py-3 pl-11 pr-11 text-sm font-medium text-[#241815] shadow-sm placeholder:text-[#62544A]/70 focus:border-[#7A5A00]" aria-label="البحث في التقارير" />
          {isSearching && <button type="button" onClick={() => setSearchQuery('')} className="focus-ring absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#62544A] hover:bg-[#F5F1E9] hover:text-[#241815]" aria-label="مسح البحث"><X size={17} aria-hidden="true" /></button>}
        </div>
      </section>

      {loading ? (
        <div className="flex min-h-[45vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite"><Loader2 className="animate-spin text-[#7A5A00]" size={36} aria-hidden="true" /><p className="text-sm font-semibold text-[#62544A]">جارٍ تحميل التقارير…</p></div>
      ) : error ? (
        <section className="surface-card mx-auto max-w-xl p-8 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#B42318]"><RefreshCw size={22} aria-hidden="true" /></span><h2 className="mt-5 text-xl font-extrabold text-[#241815]">تعذر تحميل التقارير</h2><p className="mt-2 text-sm leading-6 text-[#62544A]">{error}</p><button type="button" onClick={fetchReports} className="button-primary focus-ring mt-6"><RefreshCw size={17} aria-hidden="true" />إعادة المحاولة</button></section>
      ) : reports.length === 0 ? (
        <section className="surface-card px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]"><Archive size={27} aria-hidden="true" /></span><h2 className="mt-5 text-xl font-extrabold text-[#241815]">لا توجد تقارير بعد</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">ارفع ملف CSV أو Excel، وسننشئ تقريراً يمكنك استكشافه عند اكتمال المعالجة.</p><Link to="/upload" className="button-primary focus-ring mt-6"><Plus size={17} aria-hidden="true" />رفع أول ملف</Link></section>
      ) : filteredReports.length === 0 ? (
        <section className="surface-card px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]"><Search size={27} aria-hidden="true" /></span><h2 className="mt-5 text-xl font-extrabold text-[#241815]">لا توجد نتائج مطابقة</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">لم نجد تقريراً باسم «{searchQuery}». جرّب كلمة أخرى أو امسح البحث لعرض كل التقارير.</p><button type="button" onClick={() => setSearchQuery('')} className="button-secondary focus-ring mt-6"><X size={17} aria-hidden="true" />مسح البحث</button></section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="قائمة التقارير">
          {filteredReports.map((report) => {
            const isProcessing = ['queued', 'processing', 'uploading'].includes(report.status) || ['queued', 'processing', 'uploading'].includes(report.document?.status);
            const cardContent = <>
              <div className="flex items-start justify-between gap-4">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isProcessing ? 'bg-amber-50 text-amber-700' : 'bg-[#F5F1E9] text-[#7A5A00]'}`}>
                  {isProcessing ? <Loader2 className="animate-spin" size={21} aria-hidden="true" /> : <FileText size={21} aria-hidden="true" />}
                </span>
                <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${isProcessing ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>{isProcessing ? 'قيد المعالجة' : 'جاهز'}</span>
              </div>
              <div className="mt-6"><h2 className="line-clamp-2 text-lg font-extrabold leading-7 text-[#241815]">{report.title}</h2><p className="mt-2 text-sm leading-6 text-[#62544A]">{isProcessing ? 'نعالج الملف الآن. حدّث الحالة خلال لحظات.' : 'افتح التقرير لمراجعة الملخص والبيانات والرؤى.'}</p></div>
              <div className="mt-6 flex items-center justify-between border-t border-[#E4DDD3] pt-4 text-xs font-bold text-[#62544A]"><span>{formatDate(report.created_at)}</span><span className="flex items-center gap-1.5 text-[#7A5A00]">{isProcessing ? 'تحديث الحالة' : 'فتح التقرير'} <ArrowLeft className="rtl-flip" size={15} aria-hidden="true" /></span></div>
            </>;
            return isProcessing ? <button key={report.id} type="button" onClick={fetchReports} className="focus-ring surface-card min-h-[236px] p-6 text-right transition-colors hover:bg-[#FCFBF8]">{cardContent}</button> : <Link key={report.id} to={`/reports/${report.id}`} className="focus-ring surface-card min-h-[236px] p-6 transition-colors hover:border-[#CDBEAB] hover:bg-[#FCFBF8] hover:shadow-md">{cardContent}</Link>;
          })}
        </section>
      )}
    </div>
  );
}
