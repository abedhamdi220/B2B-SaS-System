import axios from 'axios';

const api = axios.create({
    baseURL: process.env.REACT_APP_API_BASE_URL || '/api',
    // Let Axios set the appropriate Content-Type for JSON and FormData requests.
    headers: {
        'Accept': 'application/json',
    },
});

// Authentication endpoints must not reuse a stale token from a previous session.
const isAuthEndpoint = (url = '') => {
    const endpoint = String(url).split('?')[0];
    return endpoint === '/login' || endpoint.endsWith('/login')
        || endpoint === '/register' || endpoint.endsWith('/register');
};

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && !isAuthEndpoint(config.url)) {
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
            const { status } = error.response;
            const data = error.response.data || {};

            switch (status) {
                case 401:
                    // Invalid credentials are a normal login error, not an expired session.
                    if (isAuthEndpoint(error.config?.url)) {
                        errorMessage = data?.message || 'بيانات الدخول غير صحيحة.';
                        break;
                    }

                    localStorage.removeItem('token');
                    if (window.location.pathname !== '/login') {
                        window.location.assign('/login');
                    }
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
