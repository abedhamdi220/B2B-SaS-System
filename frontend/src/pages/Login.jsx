import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.sanitizedMessage || 'بيانات الدخول غير صحيحة، يرجى المحاولة مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FDFBF7] font-sans" dir="rtl">
      <div className="hidden lg:flex lg:w-1/2 bg-[#2A1A17] text-[#FDFBF7] relative flex-col justify-between p-16 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-[#D4AF37] rounded-full opacity-10 blur-3xl"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-[#8D7B68] rounded-full opacity-10 blur-3xl"></div>

        <div className="relative z-10">
          <h1 className="text-3xl font-bold tracking-wide">DataEngine.</h1>
        </div>

        <div className="relative z-10 max-w-lg">
          <h2 className="text-5xl font-medium leading-[1.2] mb-6">
            التحليل الحتمي.<br/>
            <span className="text-[#D4AF37]">بدون نسبة خطأ أو هلوسة.</span>
          </h2>
          <p className="text-lg text-[#FDFBF7]/70 leading-relaxed font-light">
            نظام متقدم صُمم بعقلية معمارية صارمة لمعالجة البيانات الضخمة للمؤسسات. نعتمد على استخراج الإحصائيات رياضياً لضمان موثوقية اتخاذ القرارات الإستراتيجية.
          </p>
        </div>

        <div className="relative z-10 text-sm text-[#FDFBF7]/50">
          © {new Date().getFullYear()} B2B SaaS Platform
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8 lg:p-16">
        <div className="w-full max-w-md">

          <div className="lg:hidden mb-12">
            <h1 className="text-3xl font-bold text-[#2A1A17]">DataEngine.</h1>
          </div>

          <div className="mb-10">
            <h2 className="text-3xl font-bold text-[#2A1A17] mb-3">الوصول للمحرك</h2>
            <p className="text-[#8D7B68] text-sm">قم بمصادقة هويتك المؤسسية لبدء الجلسة المعزولة.</p>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100 flex items-center gap-3">
              <span className="w-1.5 h-1.5 bg-red-600 rounded-full"></span>
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-8">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#2A1A17]">مُعرف المؤسسة (البريد)</label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="elegant-input"
                placeholder="analyst@company.com"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-sm font-medium text-[#2A1A17]">مفتاح الوصول (المرور)</label>
                <button type="button" className="text-xs text-[#D4AF37] hover:text-[#B8941F] transition-colors">
                  نسيت مفتاح الوصول؟
                </button>
              </div>
              <input
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="elegant-input"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-8 h-14 bg-[#2A1A17] text-[#FDFBF7] rounded-lg hover:bg-[#3E2723] active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-3 shadow-md shadow-[#2A1A17]/10 disabled:opacity-70"
            >
              <span>{loading ? 'جاري التحقق...' : 'بدء جلسة التحليل'}</span>
              {!loading && <ArrowLeft size={18} className="rtl-flip opacity-80" />}
            </button>
          </form>

          <div className="mt-12 text-center text-sm text-[#8D7B68]">
            مؤسسة جديدة؟{' '}
            <Link to="/register" className="text-[#D4AF37] font-bold hover:text-[#B8941F] transition-colors">
              طلب مساحة عمل معزولة
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
