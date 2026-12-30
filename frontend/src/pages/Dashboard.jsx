import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, BarChart3, FileClock, FileText, FolderClock, Loader2, Plus, RefreshCw, UploadCloud } from 'lucide-react';
import api from '../api/axios';
import { SAFE_PROCESSING_FAILURE_MESSAGE } from '../utils/reportPresentation';

const formatDate = (dateValue) => new Intl.DateTimeFormat('ar-SA', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(dateValue));

const getArrayPayload = (response) => {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  return [];
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const summaryRequestRef = useRef(false);
  const documentRequestRef = useRef(false);
  const previousActiveDocumentsRef = useRef(false);

  const fetchSummary = useCallback(async (showLoading = false) => {
    if (summaryRequestRef.current) return;

    summaryRequestRef.current = true;
    if (showLoading) {
      setLoading(true);
      setError(null);
    }

    try {
      const response = await api.get('/reports/summary');
      const summary = response?.data;
      setStats(summary && typeof summary === 'object' ? summary : {});
      setError(null);
    } catch (err) {
      if (showLoading) {
        setError(err.sanitizedMessage || 'تعذر تحميل ملخص مساحة العمل. تحقق من الاتصال ثم أعد المحاولة.');
      } else {
        console.warn('Dashboard summary refresh failed.', err);
      }
    } finally {
      if (showLoading) setLoading(false);
      summaryRequestRef.current = false;
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
    if (documentRequestRef.current) return;

    documentRequestRef.current = true;
    try {
      let response;

      try {
        // This lightweight endpoint excludes large profiling payloads.
        response = await api.get('/documents/status');
      } catch (err) {
        // Backward compatibility until the backend status endpoint is deployed.
        if (err.response?.status !== 404) throw err;
        response = await api.get('/documents');
      }

      setDocuments(getArrayPayload(response));
    } catch (err) {
      console.warn('Could not refresh document processing statuses.', err);
    } finally {
      documentRequestRef.current = false;
    }
  }, []);

  useEffect(() => {
    fetchSummary(true);
    fetchDocuments();
  }, [fetchSummary, fetchDocuments]);

  const hasActiveDocuments = documents.some((document) =>
    ['pending', 'processing'].includes(document.status)
  );

  useEffect(() => {
    if (!hasActiveDocuments) return undefined;

    const intervalId = window.setInterval(fetchDocuments, 5000);
    return () => window.clearInterval(intervalId);
  }, [hasActiveDocuments, fetchDocuments]);

  useEffect(() => {
    if (previousActiveDocumentsRef.current && !hasActiveDocuments) {
      // Refresh the recent-report cards once processing reaches a terminal state.
      fetchSummary(false);
    }

    previousActiveDocumentsRef.current = hasActiveDocuments;
  }, [hasActiveDocuments, fetchSummary]);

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
          <button type="button" onClick={() => { fetchSummary(true); fetchDocuments(); }} className="button-primary focus-ring mt-6"><RefreshCw size={17} aria-hidden="true" />إعادة المحاولة</button>
        </div>
      </section>
    );
  }

  const totalReports = stats?.total_reports || 0;
  const recentReports = Array.isArray(stats?.recent_reports) ? stats.recent_reports : [];
  const processingDocuments = documents.filter((document) =>
    ['pending', 'processing'].includes(document.status)
  );
  const failedDocuments = documents.filter((document) => document.status === 'failed');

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
              <p className="text-sm font-bold text-[#62544A]">تقارير في القائمة الأخيرة</p>
              <p className="mt-4 text-4xl font-extrabold tracking-tight text-[#241815]">{recentReports.length.toLocaleString('ar-SA')}</p>
              <p className="mt-2 text-xs font-semibold text-[#62544A]">عدد التقارير المعروضة في هذا الملخص</p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><FolderClock size={22} aria-hidden="true" /></span>
          </div>
        </div>
      </section>

      {processingDocuments.length > 0 && (
        <section className="surface-card overflow-hidden" aria-labelledby="processing-documents-title">
          <div className="flex items-center gap-3 border-b border-[#E4DDD3] bg-[#FCFBF8] px-6 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><FileClock size={20} aria-hidden="true" /></span>
            <div>
              <h2 id="processing-documents-title" className="text-lg font-extrabold text-[#241815]">ملفات قيد المعالجة</h2>
              <p className="mt-1 text-sm text-[#62544A]">يتم تحديث الحالة تلقائياً كل خمس ثوانٍ.</p>
            </div>
          </div>
          <div className="divide-y divide-[#E4DDD3]">
            {processingDocuments.slice(0, 5).map((document) => (
              <div key={document.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#241815]">{document.file_name || 'ملف مرفوع'}</p>
                  <p className="mt-1 text-xs text-[#62544A]">
                    {document.profile_report_id
                      ? 'تم إنشاء التقرير ويجري استكمال التحليل النهائي.'
                      : document.status === 'pending' ? 'بانتظار بدء المعالجة' : 'يجري تحليل البيانات وإنشاء التقرير'}
                  </p>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  {document.profile_report_id ? 'استكمال التقرير' : document.status === 'pending' ? 'في قائمة الانتظار' : 'قيد التحليل'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {failedDocuments.length > 0 && (
        <section className="surface-card overflow-hidden" aria-labelledby="failed-documents-title">
          <div className="flex items-center gap-3 border-b border-red-100 bg-red-50/60 px-6 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#B42318]">
              <AlertCircle size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 id="failed-documents-title" className="text-lg font-extrabold text-[#241815]">ملفات تحتاج إلى مراجعة</h2>
              <p className="mt-1 text-sm text-[#62544A]">تعذرت معالجة بعض الملفات. يمكنك مراجعة التقرير الجزئي إن كان متاحاً.</p>
            </div>
          </div>
          <div className="divide-y divide-[#E4DDD3]">
            {failedDocuments.slice(0, 5).map((document) => (
              <div key={document.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#241815]">{document.file_name || 'ملف مرفوع'}</p>
                  <p className="mt-1 text-xs leading-5 text-[#62544A]">{SAFE_PROCESSING_FAILURE_MESSAGE}</p>
                </div>
                {document.profile_report_id && (
                  <Link to={'/reports/' + document.profile_report_id} className="focus-ring w-fit text-xs font-extrabold text-[#7A5A00] underline underline-offset-4">
                    فتح التقرير الجزئي
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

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
              <Link key={report.id} to={'/reports/' + report.id} className="focus-ring flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-[#FCFBF8] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><BarChart3 size={19} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-extrabold text-[#241815]">{report.title}</h3>
                    {report.document?.file_name && <p className="mt-1 truncate text-xs font-semibold text-[#7A5A00]" title={report.document.file_name}>{report.document.file_name}</p>}
                    <p className="mt-1 text-sm text-[#62544A]">آخر تحديث {formatDate(report.created_at)}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-2 self-start rounded-lg bg-[#F5F1E9] px-3 py-2 text-sm font-extrabold text-[#7A5A00] sm:self-auto">فتح التقرير <ArrowLeft className="rtl-flip" size={16} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        ) : processingDocuments.length > 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-bold text-[#241815]">يتم تجهيز تقريرك الأول الآن</p>
            <p className="mt-2 text-sm leading-6 text-[#62544A]">سيظهر التقرير هنا تلقائياً عند اكتمال مرحلة التحليل.</p>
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
