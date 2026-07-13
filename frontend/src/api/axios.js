import axios from 'axios';

// [تعديل أمني ومعماري]: استخدام متغيرات البيئة الخاصة بـ Vite لمنع تسريب مسارات السيرفر في الكود المصدري
const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    },
});

// إضافة الـ Token لكل طلب
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token'); // يفضل استخدام Context لاحقاً أو HttpOnly Cookies للأمان
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// [تعديل معماري وأمني]: هندسة معالجة الأخطاء بشكل مركزي (Centralized Error Handling)
api.interceptors.response.use(
    (response) => response.data,
    (error) => {
        let errorMessage = 'حدث خطأ غير متوقع. يرجى المحاولة لاحقاً.';

        if (error.response) {
            const { status, data } = error.response;

            switch (status) {
                case 401:
                    // معالجة انتهاء الجلسة
                    localStorage.removeItem('token');
                    window.location.href = '/login';
                    errorMessage = 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً.';
                    break;
                case 422:
                    // [User-Friendly]: معالجة أخطاء التحقق (Validation) وتجميعها في رسالة مقروءة
                    if (data.errors) {
                        errorMessage = Object.values(data.errors).flat().join(' | ');
                    } else {
                        errorMessage = data.message || 'البيانات المدخلة غير صالحة.';
                    }
                    break;
                case 500:
                    // [Security]: منع تسريب تفاصيل الخطأ (Stack Trace) للمستخدم النهائي
                    errorMessage = 'حدث خطأ في الخادم. فريقنا يعمل على إصلاحه.';
                    // تلميح: هنا يمكن مستقبلاً ربط الكود بخدمة تتبع الأخطاء مثل Sentry
                    break;
                default:
                    errorMessage = data.message || errorMessage;
            }
        } else if (error.request) {
            // خطأ في الشبكة أو السيرفر لا يستجيب
            errorMessage = 'تعذر الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
        }

        // إرفاق الرسالة الآمنة بالكائن ليتم استخدامها بسهولة وبأمان في الواجهة الأمامية
        error.sanitizedMessage = errorMessage;
        return Promise.reject(error);
    }
);

export default api;
