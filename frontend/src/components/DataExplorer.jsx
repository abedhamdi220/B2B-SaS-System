import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext'; // [تعديل هندسي]: جلب سياق المصادقة
import initializeEcho from '../api/echo'; // [تعديل هندسي]: جلب مهيئ القنوات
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

export default function DataExplorer({ documentId }) {
  const { user } = useAuth(); // [تعديل هندسي]: استخراج المستخدم الحالي

  const [data, setData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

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

  // [تعديل هندسي]: حالة مساعدة لتحفيز تحديث البيانات بأمان بعيداً عن Stale Closures
  const [reloadTrigger, setReloadTrigger] = useState(0);

  const availableOperators = [
    { value: '=', label: 'يساوي' },
    { value: '!=', label: 'لا يساوي' },
    { value: '>', label: 'أكبر من' },
    { value: '<', label: 'أصغر من' },
    { value: 'like', label: 'يحتوي على' },
    { value: 'is_null', label: 'فارغ (Null)' },
    { value: 'not_null', label: 'غير فارغ' },
  ];

  // [تعديل هندسي]: الاستماع اللحظي (WebSockets) لحدث انتهاء التنظيف
  useEffect(() => {
    if (!user?.id || !documentId) return;

    const echoInstance = initializeEcho();

    if (echoInstance) {
      echoInstance.private(`user.${user.id}`)
        .listen('.cleansing.completed', (eventData) => {
          // التحقق من أن الحدث القادم يخص هذا الملف تحديداً
          if (!eventData.documentId || eventData.documentId === documentId) {
            // تحفيز إعادة جلب البيانات
            setReloadTrigger(prev => prev + 1);
          }
        });
    }

    return () => {
      if (echoInstance) {
        echoInstance.leave(`user.${user.id}`);
      }
    };
  }, [user?.id, documentId]);


  const fetchSheetData = async () => {
    try {
      setLoading(true);
      const validFilters = filters.filter(f => f.field && f.operator && (f.value !== '' || ['is_null', 'not_null'].includes(f.operator)));

      const response = await api.post(`/sheets/${documentId}/query`, {
        search: search,
        filters: validFilters,
        page: page,
        per_page: 15
      });

      const responseData = response.data?.data || [];
      setData(responseData);
      setTotalPages(response.data?.last_page || 1);
      setTotalRecords(response.data?.total || 0);

      if (responseData.length > 0 && columns.length === 0) {
        const parsedData = typeof responseData[0].data === 'string' ? JSON.parse(responseData[0].data) : responseData[0].data;
        setColumns(Object.keys(parsedData));
      }
    } catch (error) {
      console.error('فشل جلب البيانات:', error);
    } finally {
      setLoading(false);
    }
  };

  // [تعديل هندسي]: إضافة reloadTrigger إلى مصفوفة الاعتماديات
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchSheetData();
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [search, page, documentId, filters, reloadTrigger]);

  const addFilter = () => {
    setFilters([...filters, { field: columns[0] || '', operator: '=', value: '' }]);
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
    try {
      setActionLoading(true);
      await api.post(`/sheets/${documentId}/export`);
      alert('جاري تجهيز الملف... سيصلك إشعار فور جهوزية رابط التحميل.');
    } catch (error) {
      alert(error.sanitizedMessage || 'حدث خطأ أثناء التصدير');
    } finally {
      setActionLoading(false);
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
      await api.post(`/sheets/${documentId}/cleanse`, {
        action: cleanseAction,
        column: cleanseColumn,
        default_value: cleanseAction === 'fill_nulls' ? cleanseDefaultValue : null
      });

      // إغلاق النافذة المنبثقة وتفريغ الحقول
      setShowCleanseModal(false);
      setCleanseColumn('');
      setCleanseDefaultValue('');
      setIsCleansing(false);

      // إظهار واجهة التحميل في الجدول (ستظل ظاهرة حتى يعود التحديث من الـ WebSockets)
      setLoading(true);

      // [تعديل هندسي]: تمت إزالة الـ setTimeout بالكامل لمنع الـ Race Condition.
      // الاعتماد الآن حصرياً على وصول الحدث (Event) لتشغيل fetchSheetData.

    } catch (error) {
      alert(error.sanitizedMessage || 'حدث خطأ أثناء تنفيذ عملية التنظيف.');
      setIsCleansing(false);
    }
  };

  return (
    <div className="flex flex-col h-[700px] bg-white border border-[#E8E5D9] rounded-2xl relative overflow-hidden shadow-sm">

      {/* Header & Tools Area */}
      <div className="p-5 border-b border-[#E8E5D9] bg-[#FDFBF7] flex flex-col gap-5 shrink-0 z-20 relative">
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
              className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FDFBF7] border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#2A1A17] rounded-xl font-bold text-sm transition-all shadow-sm"
            >
              <Wand2 size={16} />
              <span>تنظيف البيانات</span>
            </button>

            <button
              onClick={handleExport}
              disabled={actionLoading}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 border border-[#E8E5D9] bg-white text-[#2A1A17] hover:bg-[#F6F4EB] hover:border-[#D4AF37] rounded-xl font-bold text-sm transition-all disabled:opacity-50 shadow-sm"
            >
              {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>تصدير البيانات</span>
            </button>
          </div>
        </div>

        {/* Query Builder (Filters) */}
        {showFilters && (
          <div className="p-5 bg-white border border-[#E8E5D9] rounded-xl shadow-sm animate-in slide-in-from-top-2 fade-in duration-200 mt-2">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E8E5D9]">
              <h4 className="text-sm font-bold text-[#2A1A17]">شروط التصفية</h4>
              <button
                onClick={addFilter}
                className="flex items-center gap-1.5 font-bold text-xs text-[#D4AF37] hover:text-[#B8941F] transition-colors bg-[#F6F4EB] px-3 py-1.5 rounded-lg"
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
      <div className="flex-1 overflow-auto bg-white relative">
        {loading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center z-10 transition-all gap-3">
            <Loader2 className="animate-spin text-[#D4AF37]" size={36} strokeWidth={2.5} />
            <p className="font-bold text-sm text-[#2A1A17]">جاري المعالجة والمزامنة...</p>
          </div>
        )}

        <table className="w-full text-right text-sm border-collapse">
          <thead className="sticky top-0 z-10 bg-[#FDFBF7] text-[#8D7B68]">
            <tr>
              <th className="px-5 py-3 border-b border-[#E8E5D9] whitespace-nowrap font-bold text-xs">
                #
              </th>
              {columns.map((col, idx) => (
                <th key={idx} className="px-5 py-3 border-b border-[#E8E5D9] whitespace-nowrap font-bold text-xs text-left" dir="ltr">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E5D9] bg-white">
            {data.length > 0 ? data.map((row, index) => {
              const rowData = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
              return (
                <tr key={row.id} className="hover:bg-[#F6F4EB]/50 transition-colors">
                  <td className="px-5 py-3 font-medium text-[#8D7B68] text-xs">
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
      <div className="p-4 border-t border-[#E8E5D9] bg-[#FDFBF7] flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 relative z-20">
        <span className="text-xs font-bold text-[#8D7B68]">
          إجمالي السجلات: {(totalRecords || 0).toLocaleString()}
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-1.5 border border-[#E8E5D9] bg-white text-[#8D7B68] rounded-lg disabled:opacity-40 disabled:hover:bg-white hover:bg-[#F6F4EB] transition-colors shadow-sm"
          >
            <ChevronRight size={18} />
          </button>

          <span className="px-4 py-1.5 border border-[#E8E5D9] rounded-lg font-bold text-xs bg-white text-[#2A1A17] shadow-sm">
            {page} / {totalPages}
          </span>

          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-1.5 border border-[#E8E5D9] bg-white text-[#8D7B68] rounded-lg disabled:opacity-40 disabled:hover:bg-white hover:bg-[#F6F4EB] transition-colors shadow-sm"
          >
            <ChevronLeft size={18} />
          </button>
        </div>
      </div>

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
    </div>
  );
}
