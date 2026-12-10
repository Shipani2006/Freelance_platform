import api, { unwrap, toFormData, downloadFile } from './api.js';

const paged = (r) => ({ data: r.data.data, meta: r.data.meta });

export const disputeService = {
  list: (params) => api.get('/disputes', { params }).then(paged),
  get: (id) => api.get(`/disputes/${id}`).then(unwrap),
  create: (data, files) => api.post('/disputes', toFormData(data, { files })).then(unwrap),
  addEvidence: (id, description, files) => api.post(`/disputes/${id}/evidence`, toFormData({ description }, { files })).then(unwrap),
  setStatus: (id, status, note) => api.patch(`/disputes/${id}/status`, { status, note }).then(unwrap),
  resolve: (id, resolution, notes) => api.post(`/disputes/${id}/resolve`, { resolution, notes }).then(unwrap),
  reject: (id, notes) => api.post(`/disputes/${id}/reject`, { notes }).then(unwrap),
};

export const adminService = {
  users: (params) => api.get('/admin/users', { params }).then(paged),
  user: (id) => api.get(`/admin/users/${id}`).then(unwrap),
  setUserStatus: (id, status, reason) => api.patch(`/admin/users/${id}/status`, { status, reason }).then(unwrap),
  bulkUserStatus: (ids, status, reason) => api.patch('/admin/users/bulk-status', { ids, status, reason }).then((r) => r.data),
  verifications: (params) => api.get('/admin/verifications', { params }).then(paged),
  reviewVerification: (id, decision, notes) => api.patch(`/admin/verifications/${id}`, { decision, notes }).then(unwrap),
  categories: () => api.get('/admin/categories').then(unwrap),
  saveCategory: (id, data) => (id ? api.put(`/admin/categories/${id}`, data) : api.post('/admin/categories', data)).then(unwrap),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`),
  skills: (params) => api.get('/admin/skills', { params }).then(unwrap),
  saveSkill: (id, data) => (id ? api.put(`/admin/skills/${id}`, data) : api.post('/admin/skills', data)).then(unwrap),
  deleteSkill: (id) => api.delete(`/admin/skills/${id}`),
  jobs: (params) => api.get('/admin/jobs', { params }).then(paged),
  job: (id) => api.get(`/admin/jobs/${id}`).then(unwrap),
  bulkModerateJobs: (ids, removed, reason) => api.patch('/admin/jobs/bulk-moderate', { ids, removed, reason }).then((r) => r.data),
  moderateJob: (id, removed, reason) => api.patch(`/admin/jobs/${id}/moderate`, { removed, reason }).then(unwrap),
  reviews: (params) => api.get('/admin/reviews', { params }).then(paged),
  moderateReview: (id, hidden, reason) => api.patch(`/admin/reviews/${id}`, { hidden, reason }).then(unwrap),
  bulkModerateReviews: (ids, hidden, reason) => api.patch('/admin/reviews/bulk', { ids, hidden, reason }).then((r) => r.data),
  settings: () => api.get('/admin/settings').then(unwrap),
  saveSettings: (data) => api.put('/admin/settings', data).then((r) => r.data),
  logs: (params) => api.get('/admin/logs', { params }).then(paged),
  exportLogs: (params) => downloadFile('/admin/logs', 'activity-logs.csv', { ...params, format: 'csv' }),
};
