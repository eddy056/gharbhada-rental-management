import axios from 'axios';

const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const TOKEN_KEY = 'gharbhada_token';
export const USER_KEY = 'gharbhada_user';

const api = axios.create({
  baseURL: `${base}/api`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && !String(error.config?.url || '').includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
    }
    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED' ? 'Request timed out. Check your connection.' : null) ||
      (error.request ? 'Cannot reach the server. Is the API running?' : error.message);
    return Promise.reject(Object.assign(error, { friendlyMessage: message }));
  }
);

export function getErrorMessage(error) {
  return error?.friendlyMessage || error?.response?.data?.message || error?.message || 'Something went wrong';
}

export default api;
