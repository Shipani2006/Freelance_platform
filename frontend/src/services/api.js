import axios from 'axios';

export const TOKEN_KEY = 'fh_token';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      onUnauthorized?.();
    }
    return Promise.reject(err);
  },
);

/** Extract a human-readable message from an Axios error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  const d = err?.response?.data;
  if (d?.errors?.length) return d.errors.map((e) => e.message).join(', ');
  return d?.message || err?.message || fallback;
}

/** Map validation errors to { field: message }. */
export const fieldErrors = (err) =>
  Object.fromEntries((err?.response?.data?.errors || []).map((e) => [e.field, e.message]));

/** Unwrap { success, data, meta } envelopes. */
export const unwrap = (res) => res.data.data;

/** Build multipart form data from an object (arrays → repeated keys, files → appended). */
export function toFormData(obj, files = {}) {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x) => fd.append(`${k}[]`, x));
    else fd.append(k, v);
  });
  Object.entries(files).forEach(([k, list]) => [].concat(list || []).forEach((f) => fd.append(k, f)));
  return fd;
}

/** Download a file from an authenticated endpoint. */
export async function downloadFile(url, filename, params) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export default api;
