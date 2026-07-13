import Echo from 'laravel-echo';
import windowPusher from 'pusher-js';
import api from './axios'; // نستخدم axios الذي أعددناه مسبقاً لجلب التوكن

window.Pusher = windowPusher;

const initializeEcho = () => {
  const token = localStorage.getItem('token');

  if (!token) return null;

  return new Echo({
    broadcaster: 'pusher',
    key: import.meta.env.VITE_WEBSOCKETS_KEY || 'your-pusher-key', // استبدل المفتاح
    cluster: import.meta.env.VITE_WEBSOCKETS_CLUSTER || 'mt1',
    wsHost: import.meta.env.VITE_WEBSOCKETS_SERVER || window.location.hostname,
    wsPort: import.meta.env.VITE_WEBSOCKETS_PORT || 6001,
    forceTLS: false, // اجعلها true في بيئة الإنتاج (Production)
    disableStats: true,
    // توثيق القنوات الخاصة (Private Channels) باستخدام توكن المستخدم للوصول الآمن
    authorizer: (channel, options) => {
        return {
            authorize: (socketId, callback) => {
                api.post('/broadcasting/auth', {
                    socket_id: socketId,
                    channel_name: channel.name
                })
                .then(response => {
                    callback(false, response.data);
                })
                .catch(error => {
                    callback(true, error);
                });
            }
        };
    },
  });
};

export default initializeEcho;
