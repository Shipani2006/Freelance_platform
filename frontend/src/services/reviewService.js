import api, { unwrap, downloadFile } from './api.js';

export const reviewService = {
  create: (data) => api.post('/reviews', data).then(unwrap),
  mine: (type) => api.get('/reviews/mine', { params: { type } }).then(unwrap),
  forUser: (id, params) => api.get(`/reviews/user/${id}`, { params }).then((r) => ({ data: r.data.data, meta: r.data.meta })),
};

export const reportService = {
  get: (months) => api.get('/reports', { params: { months } }).then(unwrap),
  export: (months, format) => downloadFile('/reports/export', `report-${months}m.${format}`, { months, format }),
};
