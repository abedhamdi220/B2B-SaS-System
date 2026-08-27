import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const emailError = touched.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? 'أدخل بريداً إلكترونياً صحيحاً.'
    : null;
  const passwordError = touched.password && password.length < 1
    ? 'أدخل كلمة المرور للمتابعة.'
    : null;

  const handleLogin = async (event) => {
    event.preventDefault();
    setTouched({ email: true, password: true });

    if (!email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    setLoading(true);
    setError(null);

    try {
      await login(email, password);
    } catch (err) {
      setError(err.sanitizedMessage || 'تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور ثم حاول مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF8F3] font-sans" dir="rtl">
      <div className="grid min-h-screen lg:grid-cols-2">
        <section className="relative hidden overflow-hidden bg-[#241815] px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between xl:px-20" aria-label="نبذة عن DataEngine">
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#D4AF37]/15 blur-3xl" aria-hidden="true" />
          <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-[#B8941F]/10 blur-3xl" aria-hidden="true" />
          <div className="relative flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
            DataEngine
          </div>

          <div className="relative max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#F8E6A3]">
              <ShieldCheck size={15} aria-hidden="true" /> مساحة عمل خاصة
            </span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.15] tracking-tight">
              اجعل بياناتك
              <span className="block text-[#F8E6A3]">مؤشرات واضحة.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-white/75">
              ارفع ملفاتك، راقب مراحل معالجتها، واستعرض نتائج قابلة للمراجعة في مساحة عمل واحدة.
            </p>
          </div>

          <p className="relative text-sm text-white/55">© {new Date().getFullYear()} DataEngine</p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-16">
          <div className="w-full max-w-md">
            <div className="mb-12 flex items-center gap-2 lg:hidden">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D4AF37]" aria-hidden="true" />
              <span className="text-2xl font-extrabold tracking-tight text-[#241815]">DataEngine</span>
            </div>

            <header className="mb-8">
              <p className="text-sm font-bold text-[#7A5A00]">مرحباً بعودتك</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#241815]">تسجيل الدخول</h2>
              <p className="mt-3 text-sm leading-6 text-[#62544A]">استخدم بيانات حسابك للوصول إلى مساحة عملك.</p>
            </header>

            {error && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert" aria-live="assertive">
                <AlertCircle className="mt-0.5 shrink-0" size={19} aria-hidden="true" />
                <p className="font-semibold leading-6">{error}</p>
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="space-y-5">
              <div>
                <label htmlFor="login-email" className="mb-2 block text-sm font-bold text-[#241815]">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    dir="ltr"
                    value={email}
                    onBlur={() => setTouched((current) => ({ ...current, email: true }))}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'login-email-error' : undefined}
                    className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white py-3 pl-4 pr-11 text-sm font-medium text-[#241815] shadow-sm transition-colors placeholder:text-[#62544A]/70 focus:border-[#7A5A00]"
                    placeholder="name@company.com"
                  />
                </div>
                {emailError && <p id="login-email-error" className="mt-2 text-xs font-bold text-red-700">{emailError}</p>}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="login-password" className="block text-sm font-bold text-[#241815]">كلمة المرور</label>
                  <span className="text-xs font-medium text-[#62544A]">تواصل مع مالك مساحة العمل إذا فقدتها</span>
                </div>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#62544A]" size={18} aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    onBlur={() => setTouched((current) => ({ ...current, password: true }))}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={Boolean(passwordError)}
                    aria-describedby={passwordError ? 'login-password-error' : undefined}
                    className="focus-ring min-h-12 w-full rounded-xl border border-[#D7CFC3] bg-white py-3 pl-12 pr-11 text-sm font-medium text-[#241815] shadow-sm transition-colors placeholder:text-[#62544A]/70 focus:border-[#7A5A00]"
                    placeholder="أدخل كلمة المرور"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="focus-ring absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#62544A] hover:bg-[#F5F1E9] hover:text-[#241815]"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                {passwordError && <p id="login-password-error" className="mt-2 text-xs font-bold text-red-700">{passwordError}</p>}
              </div>

              <button type="submit" disabled={loading} className="button-primary focus-ring mt-3 w-full">
                {loading ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <ArrowLeft className="rtl-flip" size={18} aria-hidden="true" />}
                <span>{loading ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</span>
              </button>
            </form>

            <p className="mt-8 text-center text-sm leading-6 text-[#62544A]">
              ليس لديك حساب؟{' '}
              <Link to="/register" className="focus-ring rounded font-extrabold text-[#7A5A00] underline decoration-[#D4AF37] decoration-2 underline-offset-4 hover:text-[#5C4500]">
                أنشئ مساحة عمل
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
