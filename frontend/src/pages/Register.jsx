import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register({ name, email, password, password_confirmation: passwordConfirmation });
    } catch (err) {
      setError(err.sanitizedMessage || 'عذراً، حدث خطأ أثناء التسجيل.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FDFBF7] font-sans" dir="rtl">
      <div className="flex-1 flex justify-center p-8 lg:p-16 overflow-y-auto">
        <div className="w-full max-w-md py-8">

          <div className="mb-10">
            <h2 className="text-3xl font-bold text-[#2A1A17] mb-3">طلب مساحة عمل معزولة</h2>
            <p className="text-[#8D7B68] text-sm">أدخل بيانات المؤسسة لتكوين بيئة التحليل الحتمي الخاصة بك.</p>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100 flex items-center gap-3">
              <span className="w-1.5 h-1.5 bg-red-600 rounded-full"></span>
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#2A1A17]">اسم المحلل أو المؤسسة</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="elegant-input"
                placeholder="الاسم لتعريف مساحة العمل"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#2A1A17]">البريد الإلكتروني المؤسسي</label>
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-[#2A1A17]">مفتاح الوصول</label>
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
              <div className="space-y-2">
                <label className="block text-sm font-medium text-[#2A1A17]">تأكيد المفتاح</label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  className="elegant-input"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-10 h-14 bg-[#D4AF37] text-[#2A1A17] font-bold rounded-lg hover:bg-[#B8941F] active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-3 shadow-lg shadow-[#D4AF37]/20 disabled:opacity-70"
            >
              <span>{loading ? 'جاري تهيئة المحرك...' : 'تكوين مساحة العمل'}</span>
              {!loading && <ArrowLeft size={18} className="rtl-flip" />}
            </button>
          </form>

          <div className="mt-12 text-center text-sm text-[#8D7B68]">
            لديك مؤسسة مسجلة بالفعل؟{' '}
            <Link to="/login" className="text-[#2A1A17] font-bold border-b border-[#2A1A17] pb-0.5 hover:text-[#D4AF37] hover:border-[#D4AF37] transition-colors">
              الوصول للمحرك
            </Link>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex lg:w-1/2 bg-[#F6F4EB] text-[#2A1A17] relative flex-col justify-between p-16 border-l border-[#E8E5D9]">
        <div className="relative z-10 flex justify-end">
          <h1 className="text-3xl font-bold tracking-wide">DataEngine.</h1>
        </div>

        <div className="relative z-10 max-w-lg">
          <div className="w-16 h-1 bg-[#D4AF37] mb-8 rounded-full"></div>
          <h2 className="text-5xl font-medium leading-[1.2] mb-6">
            موثوقية صارمة،<br/>
            وحماية تامة للبيانات.
          </h2>
          <p className="text-lg text-[#8D7B68] leading-relaxed font-light">
            بيانات شركتك تُعالج بمعزل تام (B2B Isolation). نحن نستبعد الذكاء الاصطناعي من العمليات الحسابية لضمان تقارير حتمية خالية من أي نسبة خطأ.
          </p>
        </div>

        <div className="relative z-10 text-sm text-[#8D7B68]">
           المحرك الأقوى لقراراتك الاستراتيجية
        </div>
      </div>
    </div>
  );
}
