import React, { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import {
  Search,
  Download,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Filter,
  Plus,
  Trash2,
  Wand2,
  X
} from 'lucide-react';

export default function DataExplorer({ sheetId }) {
  const [data, setData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [queryError, setQueryError] = useState(null);
  const latestRequestRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [exportOperation, setExportOperation] = useState(null);

  // Pagination & General Search
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Filter System
  const [filters, setFilters] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  // Data Cleansing System (Modal States)
  const [showCleanseModal, setShowCleanseModal] = useState(false);
  const [cleanseAction, setCleanseAction] = useState('trim_spaces');
  const [cleanseColumn, setCleanseColumn] = useState('');
  const [cleanseDefaultValue, setCleanseDefaultValue] = useState('');
  const [isCleansing, setIsCleansing] = useState(false);
  const [isResumingCleanse, setIsResumingCleanse] = useState(false);
  const [cleanseOperation, setCleanseOperation] = useState(null);

  // [تعديل هندسي]: حالة مساعدة لتحفيز تحديث البيانات بأمان بعيداً عن Stale Closures
  const [reloadTrigger, setReloadTrigger] = useState(0);

  const availableOperators = [
    { value: '=', label: 'يساوي' },
    { value: '!=', label: 'لا يساوي' },
    { value: '>', label: 'أكبر من' },
    { value: '>=', label: 'أكبر من أو يساوي' },
    { value: '<', label: 'أصغر من' },
    { value: '<=', label: 'أصغر من أو يساوي' },
    { value: 'like', label: 'يحتوي على' },
    { value: 'is_null', label: 'فارغ (Null)' },
    { value: 'not_null', label: 'غير فارغ' },
  ];

  // استعادة آخر تصدير تضمن بقاء رابط التنزيل متاحاً بعد إعادة تحميل الصفحة.
  useEffect(() => {
    let cancelled = false;

    const loadLatestExport = async () => {
      try {
        const response = await api.get(`/sheets/${sheetId}/exports/latest`);
        const exportData = response.data?.export;

        if (!cancelled && exportData) {
          setExportOperation(exportData);
        }
      } catch (error) {
        console.error('فشل جلب آخر تصدير:', error);
      }
    };

    loadLatestExport();

    return () => {
      cancelled = true;
    };
  }, [sheetId]);

  // حالة التنظيف تبقى ظاهرة بعد إعادة تحميل الصفحة.
  useEffect(() => {
    let cancelled = false;

    const loadLatestOperation = async () => {
      try {
        const response = await api.get(`/sheets/${sheetId}/cleanse-operation`);
        const operation = response.data?.operation;

        if (!cancelled && operation) {
          setCleanseOperation(operation);
        }
      } catch (error) {
        // عدم وجود عملية سابقة لا يجب أن يمنع عرض بيانات الورقة.
        console.error('فشل جلب آخر عملية تنظيف:', error);
      }
    };

    loadLatestOperation();

    return () => {
      cancelled = true;
    };
  }, [sheetId]);

  // حالة التصدير تُقرأ من API، ولذلك لا يُعتمد على إشعار WebSocket للحصول على رابط الملف.
  useEffect(() => {
    if (!exportOperation?.id || !['queued', 'processing'].includes(exportOperation.status)) {
      return undefined;
    }

    let cancelled = false;

    const refreshExport = async () => {
      try {
        const response = await api.get(`/sheets/${sheetId}/exports/${exportOperation.id}`);
        const exportData = response.data?.export;

        if (!cancelled && exportData) {
          setExportOperation(exportData);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('فشل تحديث حالة التصدير:', error);
        }
      }
    };

    refreshExport();
    const intervalId = setInterval(refreshExport, 1500);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [sheetId, exportOperation?.id, exportOperation?.status]);

  // تقدم التنظيف يُقرأ من API بانتظام، لذلك لا تتعطل الواجهة إذا تأخر Pusher أو فقد اتصال WebSocket.
  useEffect(() => {
    if (!cleanseOperation?.id || !['queued', 'snapshotting', 'processing'].includes(cleanseOperation.status)) {
      return undefined;
    }

    let cancelled = false;

    const refreshOperation = async () => {
      try {
        const response = await api.get(`/sheets/${sheetId}/cleanse-operations/${cleanseOperation.id}`);
        const operation = response.data?.operation;

        if (cancelled || !operation) return;

        setCleanseOperation(operation);

        if (operation.status === 'completed') {
          setReloadTrigger((previous) => previous + 1);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('فشل تحديث حالة التنظيف:', error);
        }
      }
    };

    refreshOperation();
    const intervalId = setInterval(refreshOperation, 1500);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [sheetId, cleanseOperation?.id, cleanseOperation?.status]);

  const fetchSheetData = async () => {
    const requestId = ++latestRequestRef.current;

    try {
      setLoading(true);
      setQueryError(null);

      const validFilters = filters.filter((filter) => (
        filter.field
        && filter.operator
        && (filter.value !== '' || ['is_null', 'not_null'].includes(filter.operator))
      ));

      const response = await api.post(`/sheets/${sheetId}/query`, {
        search,
        filters: validFilters,
        page,
        per_page: 15,
      });

      if (requestId !== latestRequestRef.current) return;

      const responseData = response.data?.data || [];
      setData(responseData);
      setTotalPages(response.data?.last_page || 1);
      setTotalRecords(response.data?.total || 0);

      if (responseData.length > 0 && columns.length === 0) {
        const parsedData = typeof responseData[0].data === 'string'
          ? JSON.parse(responseData[0].data)
          : responseData[0].data;
        setColumns(Object.keys(parsedData || {}));
      }
    } catch (error) {
      if (requestId !== latestRequestRef.current) return;

      console.error('فشل جلب البيانات:', error);
      setQueryError(error.sanitizedMessage || 'تعذر تحميل نتائج الفلترة. يرجى المحاولة مرة أخرى.');
    } finally {
      if (requestId === latestRequestRef.current) {
        setLoading(false);
      }
    }
  };

  // [تعديل هندسي]: إضافة reloadTrigger إلى مصفوفة الاعتماديات
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchSheetData();
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [search, page, sheetId, filters, reloadTrigger]);

  useEffect(() => {
    setData([]);
    setColumns([]);
    setFilters([]);
    setCleanseOperation(null);
    setExportOperation(null);
    setPage(1);
  }, [sheetId]);

  const addFilter = () => {
    if (columns.length === 0) return;

    setFilters([...filters, { field: columns[0], operator: '=', value: '' }]);
  };

  const updateFilter = (index, key, val) => {
    const newFilters = [...filters];
    newFilters[index][key] = val;
    setFilters(newFilters);
    setPage(1);
  };

  const removeFilter = (index) => {
    const newFilters = filters.filter((_, i) => i !== index);
    setFilters(newFilters);
    setPage(1);
  };

  const handleExport = async () => {
    if (['queued', 'processing'].includes(exportOperation?.status)) return;

    try {
      setActionLoading(true);
      const response = await api.post(`/sheets/${sheetId}/export`);
      const exportData = response.data?.export;

      if (!exportData?.id) {
        throw new Error('لم يصل معرّف عملية التصدير من الخادم.');
      }

      setExportOperation(exportData);
    } catch (error) {
      alert(error.sanitizedMessage || error.message || 'حدث خطأ أثناء التصدير.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadExport = async () => {
    if (!exportOperation?.id || exportOperation.status !== 'completed') return;

    try {
      const blob = await api.get(
        `/sheets/${sheetId}/exports/${exportOperation.id}/download`,
        { responseType: 'blob' },
      );
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = exportOperation.file_name || 'export.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      alert(error.sanitizedMessage || 'تعذر تنزيل ملف التصدير. أعد إنشاء الملف إذا انتهت صلاحيته.');
    }
  };

  const handleCleanse = async () => {
    if (!cleanseColumn) {
      alert('يرجى تحديد العمود المراد معالجته.');
      return;
    }
    if (cleanseAction === 'fill_nulls' && !cleanseDefaultValue) {
      alert('يرجى إدخال القيمة الافتراضية لملء الفراغات.');
      return;
    }

    try {
      setIsCleansing(true);
      const response = await api.post(`/sheets/${sheetId}/cleanse`, {
        action: cleanseAction,
        column: cleanseColumn,
        default_value: cleanseAction === 'fill_nulls' ? cleanseDefaultValue : null,
      });

      const operation = response.data?.operation;
      if (!operation?.id) {
        throw new Error('لم يصل معرّف عملية التنظيف من الخادم.');
      }

      setCleanseOperation(operation);
      setShowCleanseModal(false);
      setCleanseColumn('');
      setCleanseDefaultValue('');
    } catch (error) {
      alert(error.sanitizedMessage || error.message || 'حدث خطأ أثناء تنفيذ عملية التنظيف.');
    } finally {
      setIsCleansing(false);
    }
  };

  const handleResumeCleanse = async () => {
    if (!cleanseOperation?.id) return;

    try {
      setIsResumingCleanse(true);
      const response = await api.post(
        `/sheets/${sheetId}/cleanse-operations/${cleanseOperation.id}/resume`,
      );
      setCleanseOperation(response.data?.operation || null);
    } catch (error) {
      alert(error.sanitizedMessage || 'تعذر استئناف التنظيف. يرجى المحاولة لاحقاً.');
    } finally {
      setIsResumingCleanse(false);
    }
  };

  const isCleanseActive = ['queued', 'snapshotting', 'processing'].includes(cleanseOperation?.status);
  const cleanseStatusLabel = {
    queued: 'في قائمة الانتظار',
    snapshotting: 'يتم حفظ نقطة استعادة آمنة',
    processing: 'يتم تنظيف البيانات على دفعات',
    completed: 'اكتمل التنظيف',
    failed: 'توقفت العملية وتحتاج استئنافاً',
    cancelled: 'أُلغيت العملية',
  }[cleanseOperation?.status] || '';
  const cleanseProgressRows = cleanseOperation?.status === 'snapshotting'
    ? (cleanseOperation.snapshot_processed_rows || 0)
    : (cleanseOperation?.processed_rows || 0);
  const cleanseProgressPrefix = cleanseOperation?.status === 'snapshotting'
    ? 'تم حفظ نقطة استعادة لـ'
    : 'تمت معالجة';
  const cleanseTotalRows = cleanseOperation?.total_rows || 0;
  // المصدر الأدق للتقدم هو عدد السجلات المنجزة؛ بهذه الطريقة لا تظهر نسبة مخالفة للعداد أثناء حفظ نقطة الاستعادة.
  const cleanseProgressPercent = cleanseTotalRows > 0
    ? Math.min(100, Math.round((cleanseProgressRows / cleanseTotalRows) * 100))
    : Math.min(100, Math.max(0, Number(cleanseOperation?.progress_percent) || 0));

  return (
    <section className="flex h-[clamp(32rem,calc(100dvh-12rem),48rem)] min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-[#E4DDD3] bg-white shadow-sm" aria-label="استكشاف بيانات الورقة">

      {/* Header & Tools Area */}
      <div className="p-5 border-b border-[#E8E5D9] bg-[#FDFBF7] flex flex-col gap-5 shrink-0 z-20 relative">
        {queryError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {queryError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">

          {/* Search & Filter Toggle */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-80 group">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8D7B68] pointer-events-none z-10" />
              <input
                type="text"
                placeholder="ابحث في السجلات..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full bg-white border border-[#E8E5D9] rounded-xl py-2.5 pr-10 pl-4 font-medium text-sm text-[#2A1A17] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 outline-none transition-all placeholder:text-[#8D7B68]/60"
              />
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`p-2.5 rounded-xl border transition-colors flex items-center justify-center shrink-0 ${
                showFilters || filters.length > 0
                  ? 'bg-[#F6F4EB] border-[#D4AF37] text-[#D4AF37]'
                  : 'bg-white border-[#E8E5D9] text-[#8D7B68] hover:border-[#D4AF37] hover:text-[#D4AF37]'
              }`}
              title="تصفية متقدمة"
            >
              <Filter size={18} />
            </button>
          </div>

          {/* Actions: Export & Cleanse */}
          <div className="flex gap-3 w-full md:w-auto">
            <button
              onClick={() => setShowCleanseModal(true)}
              disabled={isCleanseActive}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FDFBF7] border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#2A1A17] rounded-xl font-bold text-sm transition-all shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Wand2 size={16} />
              <span>تنظيف البيانات</span>
            </button>

            <button
              onClick={handleExport}
              disabled={actionLoading || ['queued', 'processing'].includes(exportOperation?.status)}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 border border-[#E8E5D9] bg-white text-[#2A1A17] hover:bg-[#F6F4EB] hover:border-[#D4AF37] rounded-xl font-bold text-sm transition-all disabled:cursor-not-allowed disabled:opacity-50 shadow-sm"
            >
              {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>تصدير البيانات</span>
            </button>
          </div>
        </div>

        {exportOperation && (
          <div
            className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2.5 ${
              exportOperation.status === 'failed'
                ? 'border-red-200 bg-red-50'
                : exportOperation.status === 'completed'
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-[#E4DDD3] bg-[#FFFEFC]'
            }`}
            aria-live="polite"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${
              exportOperation.status === 'failed' ? 'bg-red-500'
              : exportOperation.status === 'completed' ? 'bg-emerald-500'
              : 'animate-pulse bg-[#C99A12]'
            }`} aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#3B2A25]">
              <span className="ml-2 rounded-md bg-[#EEE8DB] px-1.5 py-1 text-[11px] font-bold text-[#62544A]">تصدير</span>
              {exportOperation.status === 'queued' ? 'في قائمة الانتظار'
                : exportOperation.status === 'processing' ? 'يتم إنشاء ملف Excel في الخلفية'
                : exportOperation.status === 'completed' ? `جاهز للتنزيل: ${exportOperation.file_name || 'export.xlsx'}`
                : (exportOperation.error_message || 'تعذر إنشاء الملف.')}
            </p>
            {exportOperation.status === 'completed' ? (
              <button onClick={handleDownloadExport} className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 text-xs font-bold text-[#2A1A17] transition-colors hover:bg-[#B8941F]">
                <Download size={14} /> تنزيل
              </button>
            ) : exportOperation.status === 'failed' ? (
              <button onClick={handleExport} disabled={actionLoading} className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 text-xs font-bold text-[#2A1A17] transition-colors hover:bg-[#B8941F] disabled:opacity-50">
                {actionLoading && <Loader2 size={14} className="animate-spin" />} إعادة المحاولة
              </button>
            ) : (
              <span className="text-[11px] font-medium text-[#78695F]">تابع عملك بأمان</span>
            )}
            <button onClick={() => setExportOperation(null)} className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78695F] transition-colors hover:bg-black/5" aria-label="إخفاء حالة التصدير" title="إخفاء">
              <X size={16} />
            </button>
          </div>
        )}

        {cleanseOperation && (
          <div
            className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2.5 ${
              cleanseOperation.status === 'failed'
                ? 'border-red-200 bg-red-50'
                : cleanseOperation.status === 'completed'
                ? 'border-emerald-200 bg-emerald-50'
                : 'border-[#E4DDD3] bg-[#FFFEFC]'
            }`}
            aria-live="polite"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${
              cleanseOperation.status === 'failed' ? 'bg-red-500'
              : cleanseOperation.status === 'completed' ? 'bg-emerald-500'
              : 'animate-pulse bg-[#C99A12]'
            }`} aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#3B2A25]">
              <span className="ml-2 rounded-md bg-[#EEE8DB] px-1.5 py-1 text-[11px] font-bold text-[#62544A]">تنظيف</span>
              {cleanseStatusLabel} · {cleanseProgressPrefix} {cleanseProgressRows.toLocaleString()} من {cleanseTotalRows.toLocaleString()} سجل
              {cleanseOperation.affected_rows > 0 && ` · تم تعديل ${cleanseOperation.affected_rows.toLocaleString()} سجل`}
            </p>
            {cleanseOperation.status !== 'failed' && (
              <div className="flex shrink-0 items-center gap-2" aria-label={`تقدم التنظيف ${cleanseProgressPercent}%`}>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E4DDD3] sm:w-28" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={cleanseProgressPercent}>
                  <div className={`h-full transition-all duration-500 ${cleanseOperation.status === 'completed' ? 'bg-emerald-500' : 'bg-[#C99A12]'}`} style={{ width: `${cleanseProgressPercent}%` }} />
                </div>
                <span className="w-9 text-left text-xs font-bold text-[#62544A]" dir="ltr">{cleanseProgressPercent}%</span>
              </div>
            )}
            {cleanseOperation.status === 'failed' && (
              <button onClick={handleResumeCleanse} disabled={isResumingCleanse} className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 text-xs font-bold text-[#2A1A17] transition-colors hover:bg-[#B8941F] disabled:opacity-50">
                {isResumingCleanse && <Loader2 size={14} className="animate-spin" />} استئناف
              </button>
            )}
            <button onClick={() => setCleanseOperation(null)} className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78695F] transition-colors hover:bg-black/5" aria-label="إخفاء حالة التنظيف" title="إخفاء">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Query Builder (Filters) */}
        {showFilters && (
          <div className="p-5 bg-white border border-[#E8E5D9] rounded-xl shadow-sm animate-in slide-in-from-top-2 fade-in duration-200 mt-2">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E8E5D9]">
              <h4 className="text-sm font-bold text-[#2A1A17]">شروط التصفية</h4>
              <button
                onClick={addFilter}
                disabled={columns.length === 0}
                className="flex items-center gap-1.5 font-bold text-xs text-[#D4AF37] hover:text-[#B8941F] transition-colors bg-[#F6F4EB] px-3 py-1.5 rounded-lg disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={14} /> إضافة شرط
              </button>
            </div>

            {filters.length === 0 ? (
              <p className="text-xs font-medium text-[#8D7B68] text-center py-4 bg-[#FDFBF7] rounded-lg">
                لم تقم بإضافة أي شروط للتصفية حتى الآن.
              </p>
            ) : (
              <div className="space-y-3">
                {filters.map((filter, idx) => (
                  <div key={idx} className="flex flex-wrap md:flex-nowrap items-center gap-2">
                    <select
                      value={filter.field}
                      onChange={(e) => updateFilter(idx, 'field', e.target.value)}
                      className="text-sm font-medium bg-white border border-[#E8E5D9] rounded-lg py-2 px-3 flex-1 outline-none focus:border-[#D4AF37] transition-colors text-[#2A1A17]"
                      dir="ltr"
                    >
                      <option value="">اختر الحقل...</option>
                      {columns.map(col => <option key={col} value={col}>{col}</option>)}
                    </select>

                    <select
                      value={filter.operator}
                      onChange={(e) => updateFilter(idx, 'operator', e.target.value)}
                      className="text-sm font-medium bg-white border border-[#E8E5D9] rounded-lg py-2 px-3 w-32 outline-none focus:border-[#D4AF37] transition-colors text-[#2A1A17]"
                    >
                      {availableOperators.map(op => <option key={op.value} value={op.value}>{op.label}</option>)}
                    </select>

                    {!['is_null', 'not_null'].includes(filter.operator) && (
                      <input
                        type="text"
                        value={filter.value}
                        onChange={(e) => updateFilter(idx, 'value', e.target.value)}
                        placeholder="القيمة"
                        className="text-sm font-medium bg-white border border-[#E8E5D9] rounded-lg py-2 px-3 flex-1 outline-none focus:border-[#D4AF37] transition-colors text-[#2A1A17] placeholder:text-[#8D7B68]/50"
                      />
                    )}

                    <button
                      onClick={() => removeFilter(idx)}
                      className="p-2 border border-[#E8E5D9] bg-white text-[#8D7B68] hover:bg-red-50 hover:text-red-500 hover:border-red-200 rounded-lg transition-colors"
                      title="إزالة الشرط"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Ledger Table Area */}
      <div className="scrollbar-subtle relative flex-1 overflow-auto bg-white" tabIndex="0" aria-label="جدول البيانات، اسحب أفقياً لرؤية أعمدة إضافية">
        {loading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center z-10 transition-all gap-3">
            <Loader2 className="animate-spin text-[#D4AF37]" size={36} strokeWidth={2.5} />
            <p className="font-bold text-sm text-[#2A1A17]">جاري المعالجة والمزامنة...</p>
          </div>
        )}

        <table className="min-w-max w-full border-collapse text-right text-sm">
          <caption className="sr-only">جدول بيانات قابل للتمرير أفقياً عند وجود أعمدة إضافية</caption>
          <thead className="sticky top-0 z-10 bg-[#FDFBF7] text-[#8D7B68]">
            <tr>
              <th scope="col" className="sticky right-0 z-20 border-b border-[#E4DDD3] bg-[#FDFBF7] px-5 py-3 text-xs font-bold whitespace-nowrap">#</th>
              {columns.map((col, idx) => (
                <th key={idx} scope="col" className="border-b border-[#E4DDD3] px-5 py-3 text-left text-xs font-bold whitespace-nowrap" dir="ltr">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E5D9] bg-white">
            {data.length > 0 ? data.map((row, index) => {
              const rowData = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
              return (
                <tr key={row.id} className="group transition-colors hover:bg-[#F5F1E9]/70">
                  <td className="sticky right-0 z-10 border-l border-[#E4DDD3] bg-white px-5 py-3 text-xs font-bold text-[#62544A] group-hover:bg-[#F5F1E9]">
                    {((page - 1) * 15) + index + 1}
                  </td>
                  {columns.map((col, idx) => (
                    <td key={idx} className="px-5 py-3 font-medium text-[#2A1A17] whitespace-nowrap text-left" dir="ltr">
                      {rowData[col] !== null && rowData[col] !== '' ? String(rowData[col]) : <span className="text-gray-300">-</span>}
                    </td>
                  ))}
                </tr>
              );
            }) : (
              <tr>
                <td colSpan={columns.length + 1} className="px-5 py-16 text-center font-medium text-[#8D7B68] text-sm">
                  {loading ? '' : 'لا توجد سجلات تتطابق مع معايير البحث.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <footer className="relative z-20 flex shrink-0 flex-col items-center justify-between gap-4 border-t border-[#E4DDD3] bg-[#FCFBF8] p-4 sm:flex-row">
        <span className="text-xs font-bold text-[#8D7B68]">
          إجمالي السجلات: {(totalRecords || 0).toLocaleString()}
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E4DDD3] bg-white text-[#62544A] shadow-sm transition-colors hover:bg-[#F5F1E9] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="الصفحة السابقة"
          >
            <ChevronRight size={18} />
          </button>

          <span className="rounded-xl border border-[#E4DDD3] bg-white px-4 py-3 text-xs font-bold text-[#241815] shadow-sm">
            الصفحة {page.toLocaleString('ar-SA')} من {totalPages.toLocaleString('ar-SA')}
          </span>

          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E4DDD3] bg-white text-[#62544A] shadow-sm transition-colors hover:bg-[#F5F1E9] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="الصفحة التالية"
          >
            <ChevronLeft size={18} />
          </button>
        </div>
      </footer>

      {/* Data Cleansing Modal */}
      {showCleanseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1A17]/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md border border-[#E8E5D9] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">

            <div className="flex items-center justify-between p-5 border-b border-[#E8E5D9] bg-[#FDFBF7]">
              <h3 className="font-bold text-[#2A1A17] flex items-center gap-2">
                <Wand2 size={20} className="text-[#D4AF37]" />
                محرك تنظيف البيانات
              </h3>
              <button
                onClick={() => !isCleansing && setShowCleanseModal(false)}
                className="text-[#8D7B68] hover:text-red-500 transition-colors p-1"
                disabled={isCleansing}
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* اختيار نوع الإجراء */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-[#2A1A17]">نوع الإجراء المطلوب</label>
                <select
                  value={cleanseAction}
                  onChange={(e) => setCleanseAction(e.target.value)}
                  disabled={isCleansing}
                  className="w-full bg-white border border-[#E8E5D9] rounded-xl py-3 px-4 font-medium text-sm text-[#2A1A17] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 outline-none transition-all disabled:opacity-50"
                >
                  <option value="trim_spaces">إزالة المسافات الزائدة (Trim Spaces)</option>
                  <option value="fill_nulls">تعبئة القيم الفارغة (Fill Nulls)</option>
                  <option value="remove_duplicates">إزالة الصفوف المكررة (Remove Duplicates)</option>
                </select>
              </div>

              {/* اختيار العمود */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-[#2A1A17]">العمود المستهدف</label>
                <select
                  value={cleanseColumn}
                  onChange={(e) => setCleanseColumn(e.target.value)}
                  disabled={isCleansing}
                  className="w-full bg-white border border-[#E8E5D9] rounded-xl py-3 px-4 font-medium text-sm text-[#2A1A17] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 outline-none transition-all disabled:opacity-50"
                  dir="ltr"
                >
                  <option value="" disabled>اختر العمود...</option>
                  {columns.map(col => <option key={col} value={col}>{col}</option>)}
                </select>
              </div>

              {/* حقل القيمة الافتراضية (يظهر فقط عند اختيار تعبئة الفراغات) */}
              {cleanseAction === 'fill_nulls' && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                  <label className="text-sm font-bold text-[#2A1A17]">القيمة الافتراضية البديلة</label>
                  <input
                    type="text"
                    value={cleanseDefaultValue}
                    onChange={(e) => setCleanseDefaultValue(e.target.value)}
                    disabled={isCleansing}
                    placeholder="أدخل القيمة التي ستحل مكان الفراغات..."
                    className="w-full bg-white border border-[#E8E5D9] rounded-xl py-3 px-4 font-medium text-sm text-[#2A1A17] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 outline-none transition-all placeholder:text-[#8D7B68]/60 disabled:opacity-50"
                  />
                </div>
              )}
            </div>

            <div className="p-5 border-t border-[#E8E5D9] bg-[#FDFBF7] flex justify-end gap-3">
              <button
                onClick={() => setShowCleanseModal(false)}
                disabled={isCleansing}
                className="px-5 py-2.5 rounded-xl font-bold text-sm text-[#8D7B68] hover:text-[#2A1A17] hover:bg-[#E8E5D9]/50 transition-colors disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                onClick={handleCleanse}
                disabled={isCleansing}
                className="flex items-center gap-2 px-6 py-2.5 bg-[#D4AF37] text-[#2A1A17] hover:bg-[#B8941F] rounded-xl font-bold text-sm transition-all shadow-md shadow-[#D4AF37]/20 disabled:opacity-70"
              >
                {isCleansing ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                <span>{isCleansing ? 'جاري التنفيذ...' : 'تنفيذ الإجراء'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
