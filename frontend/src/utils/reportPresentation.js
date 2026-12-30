export const REPORT_FEEDBACK_ENABLED = process.env.REACT_APP_ENABLE_REPORT_FEEDBACK === 'true';

export const SAFE_PROCESSING_FAILURE_MESSAGE =
  'تعذرت معالجة الملف. يمكنك مراجعة بنية البيانات أو تجربة نسخة أخرى. إذا تكرر الخطأ، تواصل مع الدعم مع ذكر اسم الملف.';

export function parseReportSummary(value) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    return parsed;
  } catch {
    return {};
  }
}

export function getReportSheetNames(value) {
  const summary = parseReportSummary(value);
  return Object.keys(summary).filter((key) => key !== 'deterministic_insights');
}
