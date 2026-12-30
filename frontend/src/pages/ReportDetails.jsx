import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { getReportSheetNames, parseReportSummary, REPORT_FEEDBACK_ENABLED } from '../utils/reportPresentation';
import {
  ArrowRight,
  Loader2,
  Hash,
  Layers,
  LayoutGrid,
  Table2,
  MessageSquare,
  Activity,
  Lightbulb,
} from 'lucide-react';

import DataExplorer from '../components/DataExplorer';
import ReportFeedback from '../components/ReportFeedback';
import Advisor from './Advisor';

export default function ReportDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState('overview');
  const [activeSheet, setActiveSheet] = useState('');
  const [documentStatus, setDocumentStatus] = useState('completed');

  useEffect(() => {
    let cancelled = false;
    let pollIntervalId = null;
    let pollInFlight = false;

    // A route parameter can change while this component remains mounted.
    // Reset report-scoped navigation so the previous report cannot bleed into the next one.
    setLoading(true);
    setReport(null);
    setError(null);
    setActiveTab('overview');
    setActiveSheet('');
    setDocumentStatus('unknown');

    const loadReport = async () => {
      const response = await api.get(`/reports/${id}`);
      const reportData = response.data || response;

      if (cancelled) return reportData?.document?.status || 'completed';

      setReport(reportData);
      const nextStatus = reportData.document?.status || 'completed';
      setDocumentStatus(nextStatus);

      const sheetNames = getReportSheetNames(reportData.summary_data);

      if (sheetNames.length > 0) {
        setActiveSheet((current) => (sheetNames.includes(current) ? current : sheetNames[0]));
      }

      return nextStatus;
    };

    const pollReportStatus = async () => {
      if (cancelled || pollInFlight) return;
      pollInFlight = true;

      try {
        const response = await api.get(`/reports/${id}/status`);
        const payload = response.data || response;
        const nextStatus = payload.status || payload.document?.status || 'unknown';

        if (cancelled) return;
        setDocumentStatus(nextStatus);

        if (!['pending', 'processing'].includes(nextStatus)) {
          if (pollIntervalId) window.clearInterval(pollIntervalId);
          await loadReport();
        }
      } catch (statusError) {
        // A missing status endpoint means the backend update is not deployed yet.
        if (statusError.response?.status === 404) {
          if (pollIntervalId) window.clearInterval(pollIntervalId);
          console.warn('Report status endpoint is not available yet.', statusError);
        } else if (!cancelled) {
          console.warn('Could not refresh report processing status.', statusError);
        }
      } finally {
        pollInFlight = false;
      }
    };

    const initialize = async () => {
      try {
        const status = await loadReport();
        if (!cancelled && ['pending', 'processing'].includes(status)) {
          pollIntervalId = window.setInterval(pollReportStatus, 4000);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.sanitizedMessage || 'تعذر جلب تفاصيل التقرير.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
      if (pollIntervalId) window.clearInterval(pollIntervalId);
    };
  }, [id]);

  if (loading || (report && String(report.id) !== String(id))) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4">
        <Loader2 className="animate-spin text-[#D4AF37]" size={40} />
        <p className="font-medium text-[#8D7B68] text-sm">
          جاري بناء لوحة التحليلات...
        </p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="bg-red-50 border border-red-100 rounded-2xl p-10 text-center space-y-6 max-w-lg shadow-sm">
          <h2 className="text-2xl font-bold text-red-800">
            فشل في استرداد البيانات
          </h2>
          <p className="text-red-700/80 font-medium">{error}</p>
          <button
            onClick={() => navigate('/reports')}
            className="bg-white border border-red-200 text-red-700 hover:bg-red-600 hover:text-white rounded-xl px-6 py-3 font-bold text-sm transition-colors shadow-sm"
          >
            العودة للأرشيف
          </button>
        </div>
      </div>
    );
  }

  const summary_data = parseReportSummary(report.summary_data);

  const sheetData = summary_data[activeSheet] || {};
  const fallbackSheet = report.document?.sheets?.find(
    (sheet) => sheet.sheet_name === activeSheet
  );
  const activeSheetId = sheetData.meta?.sheet_id || fallbackSheet?.id || null;

  const meta = sheetData.meta || {
    total_rows: 0,
    columns_schema: {},
  };

  const sheetInsights =
    summary_data.deterministic_insights?.[activeSheet] || [];

  const allSheets = Object.keys(summary_data).filter(
    (k) => k !== 'deterministic_insights'
  );

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col border-b border-[#E8E5D9] pb-8 gap-6">
        <button
          onClick={() => navigate('/reports')}
          className="flex items-center gap-2 text-[#8D7B68] hover:text-[#2A1A17] hover:bg-[#F6F4EB] px-4 py-2 rounded-xl transition-colors font-bold text-sm w-fit -mx-4 group"
        >
          <ArrowRight
            size={18}
            className="rtl-flip group-hover:-translate-x-1 transition-transform"
          />
          <span>العودة للأرشيف</span>
        </button>

        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-[#2A1A17] mb-3">
            {report.title}
          </h1>
          {report.document?.file_name && (
            <p className="mb-4 text-sm font-semibold text-[#7A5A00]">{report.document.file_name}</p>
          )}

          <div className="flex flex-wrap gap-3">
            <span className="bg-[#F6F4EB] border border-[#E8E5D9] text-[#8D7B68] px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs">
              <Hash size={16} className="text-[#D4AF37]" />
              {(meta.total_rows || 0).toLocaleString()} صف
            </span>

            <span className="bg-[#F6F4EB] border border-[#E8E5D9] text-[#8D7B68] px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs">
              <Layers size={16} className="text-[#D4AF37]" />
              {Object.keys(meta.columns_schema || {}).length} عمود
            </span>
          </div>
        </div>
      </div>

      {['pending', 'processing'].includes(documentStatus) && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900" role="status" aria-live="polite">
          <Loader2 size={19} className="mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
          <div>
            <p className="text-sm font-extrabold">التقرير قيد استكمال التحليل</p>
            <p className="mt-1 text-xs leading-5">يتم تحديث الرؤى تلقائياً بعد اكتمال المعالجة. لا تحتاج إلى إعادة تحميل الصفحة.</p>
          </div>
        </div>
      )}

      {documentStatus === 'failed' && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800" role="status">
          تعذّر إكمال معالجة الملف. يعرض التقرير البيانات التي تم إنشاؤها قبل حدوث الخطأ.
        </div>
      )}

      {/* Navigation */}
      <div className="space-y-6 mt-8">
          <div className="flex flex-wrap gap-3 border-b border-[#E4DDD3] pb-5" role="tablist" aria-label="أقسام التقرير">
          <button
            id="report-tab-overview"
            role="tab"
            aria-selected={activeTab === 'overview'}
            aria-controls="report-panel-overview"
            onClick={() => setActiveTab('overview')}
            className={`focus-ring flex min-h-11 items-center gap-2 px-5 py-3 font-bold text-sm rounded-xl transition-all shadow-sm ${
              activeTab === 'overview'
                ? 'bg-[#2A1A17] text-white'
                : 'bg-white border border-[#E8E5D9] text-[#8D7B68] hover:border-[#D4AF37] hover:text-[#2A1A17]'
            }`}
          >
            <LayoutGrid size={18} />
            <span>الملخص التحليلي</span>
          </button>

          <button
            id="report-tab-data"
            role="tab"
            aria-selected={activeTab === 'data'}
            aria-controls="report-panel-data"
            onClick={() => setActiveTab('data')}
            className={`focus-ring flex min-h-11 items-center gap-2 px-5 py-3 font-bold text-sm rounded-xl transition-all shadow-sm ${
              activeTab === 'data'
                ? 'bg-[#2A1A17] text-white'
                : 'bg-white border border-[#E8E5D9] text-[#8D7B68] hover:border-[#D4AF37] hover:text-[#2A1A17]'
            }`}
          >
            <Table2 size={18} />
            <span>البيانات الخام</span>
          </button>

          <button
            id="report-tab-ai"
            role="tab"
            aria-selected={activeTab === 'ai'}
            aria-controls="report-panel-ai"
            onClick={() => setActiveTab('ai')}
            className={`focus-ring flex min-h-11 items-center gap-2 px-5 py-3 font-bold text-sm rounded-xl transition-all shadow-sm ${
              activeTab === 'ai'
                ? 'bg-[#2A1A17] text-white'
                : 'bg-white border border-[#E8E5D9] text-[#8D7B68] hover:border-[#D4AF37] hover:text-[#2A1A17]'
            }`}
          >
            <MessageSquare size={18} />
            <span>المستشار الذكي</span>
          </button>
        </div>

        {allSheets.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-subtle" aria-label="اختيار ورقة البيانات">
            {allSheets.map((sheet) => (
              <button
                key={sheet}
                onClick={() => setActiveSheet(sheet)}
                aria-pressed={activeSheet === sheet}
                className={`focus-ring px-5 py-2.5 rounded-xl font-bold text-xs transition-colors whitespace-nowrap ${
                  activeSheet === sheet
                    ? 'bg-[#D4AF37] text-[#2A1A17] shadow-md shadow-[#D4AF37]/20'
                    : 'bg-white border border-[#E8E5D9] text-[#8D7B68] hover:bg-[#F6F4EB]'
                }`}
              >
                {sheet}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="min-h-[500px] mt-6">
        {activeTab === 'overview' && (
          <div id="report-panel-overview" role="tabpanel" aria-labelledby="report-tab-overview" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-6">
              <div className="bg-white border border-[#E8E5D9] rounded-2xl p-6 md:p-8 shadow-sm">
                <h3 className="font-bold text-[#2A1A17] flex items-center gap-2 mb-6 pb-4 border-b border-[#E8E5D9]">
                  <Lightbulb size={20} className="text-[#D4AF37]" />
                  الرؤى المستخرجة
                </h3>

                {sheetInsights.length > 0 ? (
                  <div className="space-y-4">
                    {sheetInsights.map((insight, idx) => (
                      <div
                        key={idx}
                        className={`p-5 rounded-xl border ${
                          insight.type?.includes('Anomaly')
                            ? 'bg-red-50 border-red-100'
                            : 'bg-[#F6F4EB] border-[#E8E5D9]'
                        }`}
                      >
                        <h4 className="font-bold text-[#2A1A17] text-sm mb-1.5">
                          {insight.metric}
                        </h4>
                        <p className="text-sm font-medium text-[#8D7B68] leading-relaxed">
                          {insight.description}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="border border-dashed border-[#E8E5D9] bg-[#FDFBF7] rounded-xl p-8 text-center text-[#8D7B68] font-medium text-sm">
                    لا توجد رؤى مسجلة
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-white border border-[#E4DDD3] rounded-2xl p-6 md:p-8 shadow-sm">
                <div className="flex flex-col gap-2 border-b border-[#E4DDD3] pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-bold text-[#241815] flex items-center gap-2"><Activity size={20} className="text-[#7A5A00]" />ملخص الورقة</h3>
                    <p className="mt-1 text-sm leading-6 text-[#62544A]">ابدأ بالمؤشرات الرئيسية، ثم انتقل إلى البيانات للتحقق أو التصفية.</p>
                  </div>
                  <button type="button" onClick={() => setActiveTab('data')} className="focus-ring button-secondary text-xs">استكشاف البيانات الخام</button>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl bg-[#F5F1E9] p-4"><p className="text-xs font-bold text-[#62544A]">إجمالي الصفوف</p><p className="mt-2 text-2xl font-extrabold text-[#241815]">{(meta.total_rows || 0).toLocaleString('ar-SA')}</p></div>
                  <div className="rounded-xl bg-[#F5F1E9] p-4"><p className="text-xs font-bold text-[#62544A]">الأعمدة المتاحة</p><p className="mt-2 text-2xl font-extrabold text-[#241815]">{Object.keys(meta.columns_schema || {}).length.toLocaleString('ar-SA')}</p></div>
                  <div className="rounded-xl bg-[#F5F1E9] p-4"><p className="text-xs font-bold text-[#62544A]">رؤى للمراجعة</p><p className="mt-2 text-2xl font-extrabold text-[#241815]">{sheetInsights.length.toLocaleString('ar-SA')}</p></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div id="report-panel-data" role="tabpanel" aria-labelledby="report-tab-data">
            {activeSheetId ? <DataExplorer sheetId={activeSheetId} /> : <div className="rounded-2xl border border-dashed border-[#D7CFC3] bg-white p-10 text-center text-sm font-semibold text-[#62544A]">لا تتوفر ورقة بيانات قابلة للاستكشاف في هذا التقرير بعد.</div>}
          </div>
        )}

        {activeTab === 'ai' && (
          <div id="report-panel-ai" role="tabpanel" aria-labelledby="report-tab-ai">
            {report.document_id ? <div className="h-[700px] border border-[#E4DDD3] rounded-2xl bg-white shadow-sm overflow-hidden"><Advisor documentId={report.document_id} isEmbedded={true} /></div> : <div className="rounded-2xl border border-dashed border-[#D7CFC3] bg-white p-10 text-center text-sm font-semibold text-[#62544A]">لا يمكن ربط المستشار بهذا التقرير لأن بيانات المصدر غير متاحة.</div>}
          </div>
        )}
      </div>

      {REPORT_FEEDBACK_ENABLED && ['completed', 'failed'].includes(documentStatus) && (
        <div className="mt-8">
          <ReportFeedback reportId={report.id} />
        </div>
      )}
    </div>
  );
}
