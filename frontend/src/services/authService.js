import api, { unwrap } from './api.js';

export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }).then(unwrap),
  register: (payload) => api.post('/auth/register', payload).then(unwrap),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then(unwrap),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }),
  resendVerification: () => api.post('/auth/resend-verification'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  changePassword: (payload) => api.post('/auth/change-password', payload),
};
