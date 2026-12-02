import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  res => res,
  async err => {
    const orig = err.config;
    const shouldRefresh = err.response?.status === 401 &&
      orig && !orig._retry &&
      !['/auth/refresh', '/auth/login', '/auth/2fa/verify', '/auth/forgot-password', '/auth/reset-password'].includes(orig.url);
    if (shouldRefresh) {
      orig._retry = true;
      try {
        await api.post('/auth/refresh');
        return api(orig);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(err);
  }
);

export default api;
