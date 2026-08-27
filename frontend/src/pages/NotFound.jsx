import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Home, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8F3] px-5 py-10 text-center" dir="rtl">
      <section className="surface-card w-full max-w-lg p-8 sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5F1E9] text-[#7A5A00]"><SearchX size={28} aria-hidden="true" /></span>
        <p className="mt-6 text-sm font-bold text-[#7A5A00]">خطأ 404</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#241815]">هذه الصفحة غير موجودة</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#62544A]">قد يكون الرابط غير صحيح أو أن الصفحة نُقلت. ارجع إلى مساحة العمل أو سجل الدخول للمتابعة.</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/dashboard" className="button-primary focus-ring"><Home size={17} aria-hidden="true" />العودة إلى لوحة التحكم</Link>
          <Link to="/login" className="button-secondary focus-ring"><ArrowRight className="rtl-flip" size={17} aria-hidden="true" />تسجيل الدخول</Link>
        </div>
      </section>
    </main>
  );
}
