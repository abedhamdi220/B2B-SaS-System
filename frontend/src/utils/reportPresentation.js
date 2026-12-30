export const SAFE_PROCESSING_FAILURE_MESSAGE =
  'تعذرت معالجة الملف. تحقق من صيغة الملف وحجمِه وسلامة عناوين الأعمدة، ثم جرّب رفع نسخة مصححة. إذا تكرر الخطأ، تواصل مع الدعم مع ذكر اسم الملف.';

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
