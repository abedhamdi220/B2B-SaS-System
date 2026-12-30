import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileClock,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { SAFE_PROCESSING_FAILURE_MESSAGE } from '../utils/reportPresentation';

const formatDate = (dateValue) => new Intl.DateTimeFormat('ar-SA', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(new Date(dateValue));

const getArrayPayload = (response) => {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  return [];
};

const ACTIVE_STATUSES = ['pending', 'processing'];
const REPORTS_PER_PAGE = 12;

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: REPORTS_PER_PAGE,
  });

  const reportRequestRef = useRef(0);
  const documentRequestRef = useRef(false);
  const hasLoadedReportsRef = useRef(false);

  const fetchReports = useCallback(async (pageNumber, query) => {
    const requestId = ++reportRequestRef.current;
    const initialLoad = !hasLoadedReportsRef.current;

    if (initialLoad) {
      setLoading(true);
      setError(null);
    } else {
      setRefreshing(true);
    }

    try {
      const response = await api.get('/reports', {
        params: {
          page: pageNumber,
          per_page: REPORTS_PER_PAGE,
          search: query || undefined,
        },
      });

      if (requestId !== reportRequestRef.current) return;

      const paginator = response?.data || {};
      const rows = Array.isArray(paginator.data)
        ? paginator.data
        : Array.isArray(response?.data)
          ? response.data
          : [];
      const lastPage = Math.max(1, Number(paginator.last_page || 1));

      // A narrowed search may leave the previous page outside the new result range.
      if (pageNumber > lastPage) {
        setPage(lastPage);
        return;
      }

      setReports(rows);
      setPagination({
        currentPage: Number(paginator.current_page || pageNumber || 1),
        lastPage,
        total: Number(paginator.total ?? rows.length),
        perPage: Number(paginator.per_page || REPORTS_PER_PAGE),
      });
      hasLoadedReportsRef.current = true;
      setError(null);
    } catch (err) {
      if (requestId !== reportRequestRef.current) return;

      if (!hasLoadedReportsRef.current) {
        setError(err.sanitizedMessage || 'تعذر تحميل التقارير. تحقق من الاتصال ثم أعد المحاولة.');
      } else {
        console.warn('Reports refresh failed; keeping the currently displayed reports.', err);
      }
    } finally {
      if (requestId === reportRequestRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
    if (documentRequestRef.current) return;
    documentRequestRef.current = true;

    try {
      let response;

      try {
        // Lightweight endpoint excludes document profiling payloads.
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
    const timeoutId = window.setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchQuery.trim());
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    fetchReports(page, debouncedSearch);
  }, [page, debouncedSearch, fetchReports]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const hasActiveDocuments = documents.some((document) =>
    ACTIVE_STATUSES.includes(document.status)
  );

  useEffect(() => {
    if (!hasActiveDocuments) return undefined;

    const intervalId = window.setInterval(() => {
      // Refresh the report page too: the first report can be created while
      // the document is still processing, before its final status is completed.
      fetchDocuments();
      fetchReports(page, debouncedSearch);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [hasActiveDocuments, fetchDocuments, fetchReports, page, debouncedSearch]);

  const activeDocuments = useMemo(() => documents.filter((document) =>
    ACTIVE_STATUSES.includes(document.status) && (
      !document.profile_report_id ||
      !reports.some((report) => String(report.id) === String(document.profile_report_id))
    )
  ), [documents, reports]);

  const failedDocuments = useMemo(() => documents.filter((document) =>
    document.status === 'failed'
  ), [documents]);

  const isSearching = searchQuery.trim().length > 0;

  const refreshAll = () => {
    fetchReports(page, debouncedSearch);
    fetchDocuments();
  };

  return (
    <div className="space-y-7 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-col gap-5 border-b border-[#E4DDD3] pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[#7A5A00]">مساحة العمل</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#241815] md:text-4xl">التقارير</h1>
          <p className="mt-3 text-sm leading-6 text-[#62544A]">ابحث في ملفاتك، تابع المعالجة، وافتح التقارير الجاهزة للاستكشاف.</p>
        </div>
        <Link to="/upload" className="button-primary focus-ring w-full shrink-0 sm:w-auto">
          <Plus size={18} aria-hidden="true" />رفع ملف جديد
        </Link>
      </header>

      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" aria-label="البحث في التقارير">
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold text-[#62544A]">
            {pagination.total.toLocaleString('ar-SA')} {pagination.total === 1 ? 'تقرير' : 'تقارير'} في الأرشيف
          </p>
          <button
            type="button"
            onClick={refreshAll}
            disabled={refreshing}
            className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#D7CFC3] bg-white px-3 text-xs font-bold text-[#62544A] transition-colors hover:bg-[#F5F1E9] hover:text-[#241815] disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            تحديث
          </button>
        </div>

        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="ابحث باسم الملف أو التقرير"
            className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white py-3 pl-11 pr-11 text-sm font-medium text-[#241815] shadow-sm placeholder:text-[#62544A]/70 focus:border-[#7A5A00]"
            aria-label="البحث في التقارير"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="focus-ring absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#62544A] hover:bg-[#F5F1E9] hover:text-[#241815]"
              aria-label="مسح البحث"
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {activeDocuments.length > 0 && (
        <section className="surface-card overflow-hidden" aria-labelledby="active-documents-title">
          <div className="flex items-center gap-3 border-b border-[#E4DDD3] bg-[#FCFBF8] px-6 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <FileClock size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 id="active-documents-title" className="text-lg font-extrabold text-[#241815]">ملفات قيد المعالجة</h2>
              <p className="mt-1 text-sm text-[#62544A]">تتحدث الحالة تلقائياً كل خمس ثوانٍ، ولا تحتاج إلى إعادة تحميل الصفحة.</p>
            </div>
          </div>
          <div className="divide-y divide-[#E4DDD3]">
            {activeDocuments.map((document) => (
              <div key={document.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#241815]">{document.file_name || 'ملف مرفوع'}</p>
                  <p className="mt-1 text-xs text-[#62544A]">
                    {document.profile_report_id
                      ? 'تم إنشاء التقرير، ويجري تحديث ظهوره في الأرشيف.'
                      : document.status === 'pending'
                        ? 'تم استلام الملف وهو بانتظار عامل المعالجة.'
                        : 'يجري استخراج البيانات وتحليلها وإنشاء التقرير.'}
                  </p>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  {document.profile_report_id ? 'بانتظار ظهور التقرير' : document.status === 'pending' ? 'في قائمة الانتظار' : 'قيد التحليل'}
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
              <p className="mt-1 text-sm text-[#62544A]">تعذرت معالجة بعض الملفات. راجع الإرشادات أدناه أو افتح التقرير الجزئي إن كان متاحاً.</p>
            </div>
          </div>
          <div className="divide-y divide-[#E4DDD3]">
            {failedDocuments.map((document) => (
              <div key={document.id} className="px-6 py-4">
                <p className="text-sm font-bold text-[#241815]">{document.file_name || 'ملف مرفوع'}</p>
                <p className="mt-1 text-sm leading-6 text-[#B42318]">{SAFE_PROCESSING_FAILURE_MESSAGE}</p>
                {document.profile_report_id && (
                  <Link
                    to={'/reports/' + document.profile_report_id}
                    className="focus-ring mt-2 inline-flex text-xs font-extrabold text-[#7A5A00] underline underline-offset-4"
                  >
                    فتح التقرير الجزئي
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="flex min-h-[45vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
          <Loader2 className="animate-spin text-[#7A5A00]" size={36} aria-hidden="true" />
          <p className="text-sm font-semibold text-[#62544A]">جارٍ تحميل التقارير…</p>
        </div>
      ) : error ? (
        <section className="surface-card mx-auto max-w-xl p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#B42318]">
            <RefreshCw size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-xl font-extrabold text-[#241815]">تعذر تحميل التقارير</h2>
          <p className="mt-2 text-sm leading-6 text-[#62544A]">{error}</p>
          <button type="button" onClick={refreshAll} className="button-primary focus-ring mt-6">
            <RefreshCw size={17} aria-hidden="true" />إعادة المحاولة
          </button>
        </section>
      ) : reports.length === 0 ? (
        isSearching ? (
          <section className="surface-card px-6 py-16 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]">
              <Search size={27} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-extrabold text-[#241815]">لا توجد نتائج مطابقة</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">
              لم نجد تقريراً باسم «{searchQuery}». جرّب كلمة أخرى أو امسح البحث لعرض كل التقارير.
            </p>
            <button type="button" onClick={() => setSearchQuery('')} className="button-secondary focus-ring mt-6">
              <X size={17} aria-hidden="true" />مسح البحث
            </button>
          </section>
        ) : activeDocuments.length > 0 ? (
          <section className="surface-card px-6 py-12 text-center">
            <Loader2 className="mx-auto animate-spin text-[#7A5A00]" size={30} aria-hidden="true" />
            <h2 className="mt-4 text-xl font-extrabold text-[#241815]">يتم تجهيز تقريرك الأول</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">
              استلمنا الملف، وسيظهر التقرير هنا تلقائياً بعد انتهاء التحليل.
            </p>
          </section>
        ) : (
          <section className="surface-card px-6 py-16 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]">
              <Archive size={27} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-extrabold text-[#241815]">لا توجد تقارير بعد</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#62544A]">
              ارفع ملف CSV أو Excel، وسننشئ تقريراً يمكنك استكشافه عند اكتمال المعالجة.
            </p>
            <Link to="/upload" className="button-primary focus-ring mt-6">
              <Plus size={17} aria-hidden="true" />رفع أول ملف
            </Link>
          </section>
        )
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="قائمة التقارير">
          {reports.map((report) => {
            const linkedDocument = documents.find((document) =>
              String(document.profile_report_id) === String(report.id)
            );
            // The report list also carries its linked document status, so older
            // failed reports remain correctly labelled beyond the compact status feed.
            const reportDocumentStatus = linkedDocument?.status || report.document?.status;
            const isProcessing = ACTIVE_STATUSES.includes(reportDocumentStatus);
            const isFailed = reportDocumentStatus === 'failed';
            const statusLabel = isProcessing ? 'قيد استكمال التحليل' : isFailed ? 'تحليل غير مكتمل' : 'جاهز';
            const statusClasses = isProcessing
              ? 'bg-amber-50 text-amber-800'
              : isFailed
                ? 'bg-red-50 text-red-800'
                : 'bg-emerald-50 text-emerald-800';

            return (
              <Link
                key={report.id}
                to={'/reports/' + report.id}
                className="focus-ring surface-card min-h-[236px] p-6 transition-colors hover:border-[#CDBEAB] hover:bg-[#FCFBF8] hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isProcessing ? 'bg-amber-50 text-amber-700' : isFailed ? 'bg-red-50 text-red-700' : 'bg-[#F5F1E9] text-[#7A5A00]'}`}>
                    {isProcessing
                      ? <Loader2 className="animate-spin" size={21} aria-hidden="true" />
                      : isFailed
                        ? <AlertCircle size={21} aria-hidden="true" />
                        : <FileText size={21} aria-hidden="true" />}
                  </span>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${statusClasses}`}>{statusLabel}</span>
                </div>
                <div className="mt-6">
                  <h2 className="line-clamp-2 text-lg font-extrabold leading-7 text-[#241815]">{report.title}</h2>
                  {report.document?.file_name && (
                    <p className="mt-1 truncate text-xs font-semibold text-[#7A5A00]" title={report.document.file_name}>
                      {report.document.file_name}
                    </p>
                  )}
                  <p className="mt-2 text-sm leading-6 text-[#62544A]">
                    {isProcessing
                      ? 'تم إنشاء التقرير الأولي، ويجري استكمال التحليل والرؤى.'
                      : isFailed
                        ? 'توقف استكمال المعالجة. يمكنك فتح التقرير الجزئي ومراجعة رسالة الخطأ أعلاه.'
                        : 'افتح التقرير لمراجعة الملخص والبيانات والرؤى.'}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#E4DDD3] pt-4 text-xs font-bold text-[#62544A]">
                  <span>{formatDate(report.created_at)}</span>
                  <span className="flex items-center gap-1.5 text-[#7A5A00]">
                    {isFailed ? 'فتح التقرير الجزئي' : 'فتح التقرير'}
                    <ArrowLeft className="rtl-flip" size={15} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      {!loading && !error && pagination.lastPage > 1 && (
        <nav className="flex flex-col items-center justify-between gap-3 border-t border-[#E4DDD3] pt-5 sm:flex-row" aria-label="صفحات التقارير">
          <p className="text-xs font-semibold text-[#62544A]">
            الصفحة {pagination.currentPage.toLocaleString('ar-SA')} من {pagination.lastPage.toLocaleString('ar-SA')}
            {' · '}إجمالي {pagination.total.toLocaleString('ar-SA')} تقرير
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || refreshing}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#D7CFC3] bg-white px-3 text-xs font-bold text-[#62544A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={16} aria-hidden="true" />السابق
            </button>
            <button
              type="button"
              disabled={page >= pagination.lastPage || refreshing}
              onClick={() => setPage((current) => Math.min(pagination.lastPage, current + 1))}
              className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#D7CFC3] bg-white px-3 text-xs font-bold text-[#62544A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              التالي<ChevronLeft size={16} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
