import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessageCircle, Send, Star } from 'lucide-react';
import api from '../api/axios';

const REASONS = [
  { value: 'clarity', label: 'وضوح النتائج وطريقة عرضها' },
  { value: 'accuracy', label: 'دقة التحليل والاستنتاجات' },
  { value: 'navigation', label: 'سهولة التنقل داخل التقرير' },
  { value: 'speed', label: 'سرعة المعالجة' },
  { value: 'other', label: 'سبب آخر' },
];

const RATING_LABELS = {
  1: 'غير مفيد',
  2: 'يحتاج إلى تحسين',
  3: 'مقبول',
  4: 'مفيد',
  5: 'مفيد جدًا',
};

function getResponseData(response) {
  if (response && Object.prototype.hasOwnProperty.call(response, 'data')) {
    return response.data;
  }

  return response ?? null;
}

export default function ReportFeedback({ reportId }) {
  const [rating, setRating] = useState(0);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [feedbackId, setFeedbackId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadFeedback = async () => {
      setLoading(true);
      setLoadError('');
      setSubmitError('');
      setSuccessMessage('');
      setRating(0);
      setReason('');
      setComment('');
      setFeedbackId(null);

      try {
        const response = await api.get(`/reports/${reportId}/feedback`);
        const existing = getResponseData(response);

        if (cancelled || !existing) return;

        setFeedbackId(existing.id || null);
        setRating(Number(existing.rating) || 0);
        setReason(existing.reason || '');
        setComment(existing.comment || '');
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.sanitizedMessage || 'تعذر تحميل تقييمك السابق. يمكنك إرسال تقييم جديد.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadFeedback();

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (rating < 1 || rating > 5 || saving) return;

    setSaving(true);
    setSubmitError('');
    setSuccessMessage('');

    try {
      const response = await api.post(`/reports/${reportId}/feedback`, {
        rating,
        reason: reason || null,
        comment: comment.trim() || null,
      });
      const saved = getResponseData(response);

      if (saved) {
        setFeedbackId(saved.id || feedbackId);
        setRating(Number(saved.rating) || rating);
        setReason(saved.reason || '');
        setComment(saved.comment || '');
      }

      setSuccessMessage(response?.message || 'تم حفظ تقييمك. شكرًا لمساعدتنا على تحسين التجربة.');
    } catch (error) {
      setSubmitError(error.sanitizedMessage || 'تعذر حفظ التقييم. تحقق من الاتصال ثم حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="surface-card p-6 md:p-8" aria-labelledby="report-feedback-title">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]">
          <MessageCircle size={21} aria-hidden="true" />
        </span>
        <div>
          <h2 id="report-feedback-title" className="text-lg font-extrabold text-[#241815]">
            ما مدى فائدة هذا التقرير؟
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#62544A]">
            تقييمك يساعدنا على تحسين وضوح النتائج ودقتها وسهولة استخدامها.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 py-8 text-sm font-semibold text-[#62544A]" role="status" aria-live="polite">
          <Loader2 size={19} className="animate-spin text-[#7A5A00]" aria-hidden="true" />
          جارٍ تحميل التقييم…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {loadError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900" role="status">
              {loadError}
            </p>
          )}

          <fieldset>
            <legend className="mb-3 text-sm font-bold text-[#241815]">اختر تقييمك من نجمة إلى خمس نجوم</legend>
            <div className="flex flex-wrap items-center gap-2" dir="ltr">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setRating(value);
                    setSuccessMessage('');
                  }}
                  className={`focus-ring inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border transition-colors ${
                    rating >= value
                      ? 'border-[#D4AF37] bg-[#FFF9E6] text-[#8A6500]'
                      : 'border-[#D7CFC3] bg-white text-[#8D7B68] hover:bg-[#FCFBF8]'
                  }`}
                  aria-label={`تقييم ${value} من 5`}
                  aria-pressed={rating === value}
                >
                  <Star size={23} fill={rating >= value ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              ))}
              {rating > 0 && (
                <span className="mr-2 text-sm font-bold text-[#62544A]" dir="rtl">
                  {RATING_LABELS[rating]}
                </span>
              )}
            </div>
          </fieldset>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor={`feedback-reason-${reportId}`} className="mb-2 block text-sm font-bold text-[#241815]">
                ما الجانب الأهم الذي تريد تقييمه؟ <span className="font-medium text-[#8D7B68]">(اختياري)</span>
              </label>
              <select
                id={`feedback-reason-${reportId}`}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setSuccessMessage('');
                }}
                className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white px-3 text-sm text-[#241815]"
              >
                <option value="">اختر سببًا</option>
                {REASONS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`feedback-comment-${reportId}`} className="mb-2 block text-sm font-bold text-[#241815]">
                تعليق إضافي <span className="font-medium text-[#8D7B68]">(اختياري)</span>
              </label>
              <textarea
                id={`feedback-comment-${reportId}`}
                value={comment}
                onChange={(event) => {
                  setComment(event.target.value);
                  setSuccessMessage('');
                }}
                maxLength={1000}
                rows={3}
                placeholder="ما الذي أعجبك؟ وما الذي يمكن تحسينه؟"
                className="focus-ring min-h-24 w-full resize-y rounded-xl border border-[#D7CFC3] bg-white p-3 text-sm leading-6 text-[#241815] placeholder:text-[#8D7B68]"
              />
              <p className="mt-1 text-left text-[11px] text-[#8D7B68]" dir="ltr">{comment.length}/1000</p>
            </div>
          </div>

          {submitError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800" role="alert">
              {submitError}
            </p>
          )}

          {successMessage && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800" role="status" aria-live="polite">
              <CheckCircle2 size={17} aria-hidden="true" />
              {successMessage}
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-[#E4DDD3] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-[#62544A]">
              يمكنك تحديث تقييمك لاحقًا. لا يظهر تقييمك للمستخدمين الآخرين.
            </p>
            <button
              type="submit"
              disabled={rating < 1 || saving}
              className="button-primary focus-ring w-full sm:w-auto"
            >
              {saving ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              {saving ? 'جارٍ حفظ التقييم…' : feedbackId ? 'تحديث التقييم' : 'إرسال التقييم'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
