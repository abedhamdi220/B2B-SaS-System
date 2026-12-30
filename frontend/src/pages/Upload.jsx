import React, { useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, X, ArrowLeft } from 'lucide-react';

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_FILE_SIZE_MB = 20;

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle'); // idle, uploading, success, error
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const selectFile = useCallback((candidate) => {
    if (!candidate) return;
    const validType = /\.(csv|xlsx|xls)$/i.test(candidate.name);
    const validSize = candidate.size <= MAX_FILE_SIZE_BYTES;

    if (!validType) {
      setFile(null);
      setStatus('error');
      setMessage('اختر ملفاً بصيغة CSV أو XLSX أو XLS.');
      return;
    }

    if (!validSize) {
      setFile(null);
      setStatus('error');
      setMessage('حجم الملف أكبر من الحد المسموح، وهو 20 ميغابايت.');
      return;
    }

    setFile(candidate);
    setStatus('idle');
    setMessage('');
    setUploadProgress(0);
  }, []);

  const handleFileChange = (event) => {
    selectFile(event.target.files?.[0]);
  };

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setStatus('uploading');
      setUploadProgress(0);
      const response = await api.post('/documents', formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        },
      });

      setStatus('success');
      setMessage('تم استلام الملف وقبوله. بدأت المعالجة في الخلفية؛ انتقل إلى التقارير لمتابعة الحالة وفتح التقرير بعد اكتمال التحليل.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFile(null);
    } catch (error) {
      setStatus('error');
      setMessage(error.sanitizedMessage || 'حدث خطأ أثناء رفع الملف.');
    }
  };

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    selectFile(e.dataTransfer.files?.[0]);
  }, [selectFile]);

  const clearFile = () => {
    setFile(null);
    setStatus('idle');
    setMessage('');
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-4xl mx-auto">
      {/* Header Area */}
      <div className="pb-6 mb-8 border-b border-[#E8E5D9] text-center">
        <div className="w-16 h-1.5 bg-[#D4AF37] mx-auto rounded-full mb-6"></div>
        <h1 className="text-3xl md:text-4xl font-bold text-[#2A1A17] mb-2">
          مستودع البيانات
        </h1>
        <p className="text-[#8D7B68] font-medium text-sm">
          ارفع ملفات CSV أو XLSX أو XLS، بحجم يصل إلى 20 MiB، ثم تابع تقدم التحليل من صفحة التقارير.
        </p>
      </div>

      <div className="space-y-8">
        {/* Drop Zone (Premium Soft Style) */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative border-2 rounded-3xl transition-all duration-300 ease-out flex flex-col items-center justify-center text-center p-12 md:p-24 shadow-sm ${
            isDragging
              ? 'border-[#D4AF37] bg-[#FDFBF7] scale-[1.02] shadow-[#D4AF37]/10 shadow-xl'
              : 'border-dashed border-[#E8E5D9] bg-white hover:border-[#D4AF37] hover:bg-[#FDFBF7]'
          }`}
        >
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            ref={fileInputRef}
            className="hidden"
            id="file-upload"
          />

          {!file ? (
            <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center w-full">
              <div className={`p-5 rounded-full mb-6 transition-all duration-300 ${isDragging ? 'bg-[#D4AF37] text-white animate-bounce' : 'bg-[#F6F4EB] text-[#D4AF37]'}`}>
                <Upload size={36} strokeWidth={2} />
              </div>
              <h3 className={`text-xl font-bold mb-2 ${isDragging ? 'text-[#D4AF37]' : 'text-[#2A1A17]'}`}>
                {isDragging ? 'أفلت الملف الآن' : 'انقر لتصفح الملفات أو اسحبها إلى هنا'}
              </h3>
              <p className="text-sm font-medium text-[#8D7B68] mb-8">
                الحد الأقصى لحجم الملف هو {MAX_FILE_SIZE_MB}MB
              </p>

              <div className="flex gap-2">
                {['CSV', 'XLSX', 'XLS'].map((ext) => (
                  <span key={ext} className="px-3 py-1.5 text-xs font-bold text-[#8D7B68] bg-[#F6F4EB] rounded-md border border-[#E8E5D9]">
                    {ext}
                  </span>
                ))}
              </div>
            </label>
          ) : (
            <div className="w-full max-w-lg border border-[#E8E5D9] bg-white rounded-2xl p-6 flex items-center justify-between gap-6 shadow-sm">
              <div className="flex items-center gap-4 w-full overflow-hidden">
                <div className="p-3 bg-green-50 text-green-600 rounded-xl shrink-0">
                  <FileText size={28} strokeWidth={2} />
                </div>
                <div className="text-right flex-1 min-w-0">
                  <h4 className="text-base font-bold text-[#2A1A17] truncate mb-1" dir="ltr">
                    {file.name}
                  </h4>
                  <p className="text-xs font-medium text-[#8D7B68]">
                    {(file.size / 1024 / 1024).toFixed(2)} MB • جاهز للرفع
                  </p>
                </div>
              </div>
              <button
                onClick={clearFile}
                className="shrink-0 p-2.5 text-[#8D7B68] hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                disabled={status === 'uploading'}
                title="إلغاء التحديد"
              >
                <X size={20} />
              </button>
            </div>
          )}
        </div>

        {/* Upload Action */}
        {status !== 'success' && file && (
          <div className="flex justify-center animate-in fade-in slide-in-from-bottom-2">
            <button
              onClick={handleUpload}
              disabled={status === 'uploading'}
              className="w-full md:w-auto px-10 py-4 bg-[#D4AF37] text-[#2A1A17] rounded-xl font-bold text-sm hover:bg-[#B8941F] disabled:opacity-70 transition-all flex items-center justify-center gap-3 shadow-lg shadow-[#D4AF37]/20"
            >
              {status === 'uploading' ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  <span>{uploadProgress > 0 && uploadProgress < 100 ? `جارٍ رفع الملف ${uploadProgress}%` : 'جارٍ إرسال الملف…'}</span>
                </>
              ) : (
                <>
                  <Upload size={18} />
                  <span>بدء تحليل الملف</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Status Blocks (Elegant Alerts) */}
        {status === 'success' && (
          <div role="status" aria-live="polite" className="border border-green-200 bg-green-50 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-sm animate-in slide-in-from-bottom-4 fade-in">
            <div className="flex items-start gap-4">
              <div className="text-green-600 shrink-0 mt-0.5">
                <CheckCircle size={24} strokeWidth={2} />
              </div>
              <div>
                <h4 className="font-bold text-green-800 text-lg mb-1">تم استلام الملف بنجاح</h4>
                <p className="text-sm font-medium text-green-700/80">{message}</p>
              </div>
            </div>

            <Link
              to="/reports"
              className="w-full sm:w-auto bg-white border border-green-200 text-green-700 hover:bg-green-600 hover:text-white hover:border-green-600 rounded-xl px-6 py-3 font-bold text-sm transition-colors flex items-center justify-center gap-2 shrink-0 shadow-sm"
            >
              <span>متابعة المعالجة والتقارير</span>
              <ArrowLeft size={16} className="rtl-flip" />
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="border border-red-200 bg-red-50 rounded-2xl p-6 flex items-start gap-4 shadow-sm animate-in slide-in-from-bottom-4 fade-in">
            <div className="text-red-500 shrink-0 mt-0.5">
              <AlertCircle size={24} strokeWidth={2} />
            </div>
            <div>
              <h4 className="font-bold text-red-800 text-lg mb-1">فشل في المعالجة</h4>
              <p className="text-sm font-medium text-red-700/80">{message}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
