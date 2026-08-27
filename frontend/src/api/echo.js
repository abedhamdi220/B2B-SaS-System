import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import api from './axios';

window.Pusher = Pusher;

const parseBoolean = (value, fallback = true) => {
  if (typeof value !== 'string') return fallback;

  return value.toLowerCase() !== 'false';
};

const initializeEcho = () => {
  const token = localStorage.getItem('token');
  const key = process.env.REACT_APP_PUSHER_KEY;
  const cluster = process.env.REACT_APP_PUSHER_CLUSTER;

  if (!token || !key || !cluster) {
    return null;
  }

  const host = process.env.REACT_APP_PUSHER_HOST;
  const port = Number(process.env.REACT_APP_PUSHER_PORT || 443);
  const connectionOptions = host
    ? {
        wsHost: host,
        wsPort: port,
        wssPort: port,
      }
    : {};

  return new Echo({
    broadcaster: 'pusher',
    key,
    cluster,
    forceTLS: parseBoolean(process.env.REACT_APP_PUSHER_FORCE_TLS, true),
    disableStats: true,
    ...connectionOptions,
    authorizer: (channel) => ({
      authorize: (socketId, callback) => {
        api
          .post('/broadcasting/auth', {
            socket_id: socketId,
            channel_name: channel.name,
          })
          .then((response) => callback(false, response))
          .catch((error) => callback(true, error));
      },
    }),
  });
};

export default initializeEcho;
