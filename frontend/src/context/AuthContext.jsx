import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios.js';

// إنشاء الـ Context
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true); // مهم جداً لمنع الوميض (Flickering) عند تحميل الصفحة
  const navigate = useNavigate();

  // جلب بيانات المستخدم عند تحميل التطبيق إذا كان هناك توكن
  useEffect(() => {
    const fetchUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        // الاعتماد على المسار المحمي الجديد الذي أنشأناه في api.php
        const response = await api.get('/user');
        // دعم مرونة استجابة الـ axios interceptor
        const userData = response.data || response;
        setUser(userData);
      } catch (error) {
        console.error('فشلت مصادقة الجلسة، جاري تسجيل الخروج...');
        // إذا فشل جلب المستخدم (التوكن منتهي أو غير صالح)، نقوم بمسحه
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [token]);

  // دالة تسجيل الدخول
  const login = async (email, password) => {
    const response = await api.post('/login', { email, password });
    const receivedToken = response.data?.token || response.token;
    const receivedUser = response.data?.user || response.user;

    localStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(receivedUser);
    navigate('/dashboard');
  };

  // دالة التسجيل
  const register = async (userData) => {
    const response = await api.post('/register', userData);
    const receivedToken = response.data?.token || response.token;
    const receivedUser = response.data?.user || response.user;

    localStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(receivedUser);
    navigate('/dashboard');
  };

  // دالة تسجيل الخروج
  const logout = async () => {
    try {
      // إبلاغ السيرفر لإبطال التوكن من قاعدة البيانات (Best Practice)
      await api.post('/logout');
    } catch (error) {
      console.error('فشل الاتصال بالسيرفر أثناء تسجيل الخروج', error);
    } finally {
      // في كل الأحوال، نقوم بمسح الجلسة محلياً وتوجيه المستخدم
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      navigate('/login');
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom Hook لتسهيل استدعاء الـ Context في أي مكون
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
