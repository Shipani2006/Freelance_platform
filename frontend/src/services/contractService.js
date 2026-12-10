import api, { unwrap, toFormData, downloadFile } from './api.js';

const paged = (r) => ({ data: r.data.data, meta: r.data.meta });

export const contractService = {
  list: (params) => api.get('/contracts', { params }).then(paged),
  get: (id) => api.get(`/contracts/${id}`).then(unwrap),
  accept: (id) => api.post(`/contracts/${id}/accept`).then(unwrap),
  decline: (id, reason) => api.post(`/contracts/${id}/decline`, { reason }).then(unwrap),
  complete: (id) => api.post(`/contracts/${id}/complete`).then(unwrap),
  cancel: (id, reason) => api.post(`/contracts/${id}/cancel`, { reason }).then(unwrap),
  addMilestone: (id, data) => api.post(`/contracts/${id}/milestones`, data).then(unwrap),
};

export const milestoneService = {
  update: (id, data) => api.put(`/milestones/${id}`, data).then(unwrap),
  remove: (id) => api.delete(`/milestones/${id}`),
  start: (id) => api.post(`/milestones/${id}/start`).then(unwrap),
  submit: (id, notes, files) => api.post(`/milestones/${id}/submit`, toFormData({ notes }, { files })).then(unwrap),
  requestRevision: (id, feedback) => api.post(`/milestones/${id}/request-revision`, { feedback }).then(unwrap),
  approve: (id, feedback) => api.post(`/milestones/${id}/approve`, { feedback }).then(unwrap),
  cancel: (id, reason) => api.post(`/milestones/${id}/cancel`, { reason }).then(unwrap),
};

export const paymentService = {
  config: () => api.get('/payments/config').then(unwrap),
  list: (params) => api.get('/payments', { params }).then(paged),
  get: (id) => api.get(`/payments/${id}`).then(unwrap),
  transactions: (params) => api.get('/payments/transactions', { params }).then(paged),
  exportTransactions: (params) => downloadFile('/payments/transactions', 'transactions.csv', { ...params, format: 'csv' }),
  exportPayments: (params) => downloadFile('/payments', `payments-${new Date().toISOString().slice(0, 10)}.csv`, { ...params, format: 'csv' }),
  receipt: (p) => downloadFile(`/payments/${p.id}/receipt`, `${p.receipt_number}.pdf`),
  createOrder: (milestoneId) => api.post('/payments/orders', { milestoneId }).then(unwrap),
  verify: (data) => api.post('/payments/verify', data).then(unwrap),
  reportFailure: (orderId, reason) => api.post('/payments/failed', { orderId, reason }).then(unwrap),
  simulate: (orderId, outcome) => api.post('/payments/simulate-checkout', { orderId, outcome }).then(unwrap),
};
