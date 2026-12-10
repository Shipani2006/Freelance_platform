import api, { unwrap } from './api.js';

export const catalogService = {
  categories: () => api.get('/categories').then(unwrap),
  skills: (params) => api.get('/skills', { params }).then(unwrap),
  publicStats: () => api.get('/dashboard/public').then(unwrap),
  dashboard: () => api.get('/dashboard').then(unwrap),
  counts: () => api.get('/dashboard/counts').then(unwrap),
  contact: (payload) => api.post('/contact', payload),
};
