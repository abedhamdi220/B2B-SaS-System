import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css'; // قم بإزالة التعليق عن هذا السطر إذا كان لديك ملف index.css للستايل العام

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
