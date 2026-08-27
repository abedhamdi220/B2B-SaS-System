import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const passwordStrength = (password) => {
  if (!password) return { label: 'اختر كلمة مرور قوية', progress: 0, tone: 'bg-[#E4DDD3]' };
  const score = [password.length >= 8, /[A-Z]/.test(password), /[a-z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  if (score <= 2) return { label: 'ضعيفة', progress: 33, tone: 'bg-red-500' };
  if (score <= 4) return { label: 'جيدة', progress: 66, tone: 'bg-amber-500' };
  return { label: 'قوية', progress: 100, tone: 'bg-emerald-600' };
};

export default function Register() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const strength = useMemo(() => passwordStrength(password), [password]);
  const errors = {
    name: touched.name && name.trim().length < 2 ? 'أدخل اسماً من حرفين على الأقل.' : null,
    email: touched.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'أدخل بريداً إلكترونياً صحيحاً.' : null,
    password: touched.password && password.length < 8 ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' : null,
    confirmation: touched.confirmation && password !== passwordConfirmation ? 'كلمتا المرور غير متطابقتين.' : null,
  };

  const markTouched = (field) => setTouched((current) => ({ ...current, [field]: true }));

  const handleRegister = async (event) => {
    event.preventDefault();
    setTouched({ name: true, email: true, password: true, confirmation: true });

    if (!name.trim() || !email || password.length < 8 || password !== passwordConfirmation || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    setLoading(true);
    setError(null);
    try {
      await register({ name: name.trim(), email, password, password_confirmation: passwordConfirmation });
    } catch (err) {
      setError(err.sanitizedMessage || 'تعذر إنشاء الحساب. راجع البيانات ثم حاول مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white py-3 pl-4 pr-11 text-sm font-medium text-[#241815] shadow-sm transition-colors placeholder:text-[#62544A]/70 focus:border-[#7A5A00]';

  return (
    <main className="min-h-screen bg-[#FAF8F3] font-sans" dir="rtl">
      <div className="grid min-h-screen lg:grid-cols-2">
        <section className="order-2 hidden bg-[#F5F1E9] px-12 py-14 lg:order-1 lg:flex lg:flex-col lg:justify-between xl:px-20" aria-label="مزايا مساحة العمل">
          <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#241815]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
            DataEngine
          </div>
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#D7CFC3] bg-white px-3 py-1.5 text-xs font-bold text-[#7A5A00]">
              <ShieldCheck size={15} aria-hidden="true" /> مساحة بيانات منظمة
            </span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.15] tracking-tight text-[#241815]">من الملف الخام إلى قرار أوضح.</h1>
            <p className="mt-6 text-lg leading-8 text-[#62544A]">ابدأ مساحة عملك لرفع البيانات، متابعة المعالجة، ومراجعة مؤشراتك في مكان واحد.</p>
          </div>
          <p className="text-sm text-[#62544A]">أنشئ حسابك خلال دقيقة واحدة.</p>
        </section>

        <section className="order-1 flex items-center justify-center px-5 py-10 sm:px-8 lg:order-2 lg:px-16">
          <div className="w-full max-w-md">
            <div className="mb-10 flex items-center gap-2 lg:hidden">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
              <span className="text-2xl font-extrabold tracking-tight text-[#241815]">DataEngine</span>
            </div>

            <header className="mb-8">
              <p className="text-sm font-bold text-[#7A5A00]">ابدأ الآن</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#241815]">أنشئ مساحة عملك</h2>
              <p className="mt-3 text-sm leading-6 text-[#62544A]">ستُستخدم هذه البيانات لإنشاء حسابك ومساحة التحليل الخاصة بك.</p>
            </header>

            {error && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert" aria-live="assertive">
                <AlertCircle className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
                <p className="font-semibold leading-6">{error}</p>
              </div>
            )}

            <form onSubmit={handleRegister} noValidate className="space-y-5">
              <div>
                <label htmlFor="register-name" className="mb-2 block text-sm font-bold text-[#241815]">الاسم</label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
                  <input id="register-name" type="text" required autoComplete="name" value={name} onBlur={() => markTouched('name')} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'register-name-error' : undefined} className={inputClass} placeholder="الاسم الذي سيظهر في مساحة العمل" />
                </div>
                {errors.name && <p id="register-name-error" className="mt-2 text-xs font-bold text-red-700">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="register-email" className="mb-2 block text-sm font-bold text-[#241815]">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
                  <input id="register-email" type="email" required autoComplete="email" inputMode="email" dir="ltr" value={email} onBlur={() => markTouched('email')} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'register-email-error' : undefined} className={inputClass} placeholder="name@company.com" />
                </div>
                {errors.email && <p id="register-email-error" className="mt-2 text-xs font-bold text-red-700">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="register-password" className="mb-2 block text-sm font-bold text-[#241815]">كلمة المرور</label>
                <div className="relative">
                  <input id="register-password" type={showPassword ? 'text' : 'password'} required autoComplete="new-password" dir="ltr" value={password} onBlur={() => markTouched('password')} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby="password-help" className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white px-4 py-3 pl-12 text-sm font-medium text-[#241815] shadow-sm transition-colors placeholder:text-[#62544A]/70 focus:border-[#7A5A00]" placeholder="8 أحرف على الأقل" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="focus-ring absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#62544A] hover:bg-[#F5F1E9] hover:text-[#241815]" aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                <div id="password-help" className="mt-2 flex items-center gap-3 text-xs font-bold text-[#62544A]">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E4DDD3]"><div className={`h-full rounded-full transition-all ${strength.tone}`} style={{ width: `${strength.progress}%` }} /></div>
                  <span>{strength.label}</span>
                </div>
                {errors.password && <p className="mt-2 text-xs font-bold text-red-700">{errors.password}</p>}
              </div>

              <div>
                <label htmlFor="register-password-confirmation" className="mb-2 block text-sm font-bold text-[#241815]">تأكيد كلمة المرور</label>
                <div className="relative">
                  <input id="register-password-confirmation" type={showConfirmation ? 'text' : 'password'} required autoComplete="new-password" dir="ltr" value={passwordConfirmation} onBlur={() => markTouched('confirmation')} onChange={(event) => setPasswordConfirmation(event.target.value)} aria-invalid={Boolean(errors.confirmation)} aria-describedby={errors.confirmation ? 'register-confirmation-error' : undefined} className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white px-4 py-3 pl-12 text-sm font-medium text-[#241815] shadow-sm transition-colors placeholder:text-[#62544A]/70 focus:border-[#7A5A00]" placeholder="أعد إدخال كلمة المرور" />
                  <button type="button" onClick={() => setShowConfirmation((visible) => !visible)} className="focus-ring absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#62544A] hover:bg-[#F5F1E9] hover:text-[#241815]" aria-label={showConfirmation ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>
                    {showConfirmation ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                {passwordConfirmation && password === passwordConfirmation && <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-700"><CheckCircle2 size={14} aria-hidden="true" /> كلمتا المرور متطابقتان</p>}
                {errors.confirmation && <p id="register-confirmation-error" className="mt-2 text-xs font-bold text-red-700">{errors.confirmation}</p>}
              </div>

              <button type="submit" disabled={loading} className="button-primary focus-ring mt-3 w-full">
                {loading ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <ArrowLeft className="rtl-flip" size={18} aria-hidden="true" />}
                <span>{loading ? 'جارٍ إنشاء الحساب…' : 'إنشاء مساحة العمل'}</span>
              </button>
            </form>

            <p className="mt-8 text-center text-sm leading-6 text-[#62544A]">لديك حساب بالفعل؟ <Link to="/login" className="focus-ring rounded font-extrabold text-[#7A5A00] underline decoration-[#D4AF37] decoration-2 underline-offset-4 hover:text-[#5C4500]">تسجيل الدخول</Link></p>
          </div>
        </section>
      </div>
    </main>
  );
}
