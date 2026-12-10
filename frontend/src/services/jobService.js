import api, { unwrap, toFormData } from './api.js';

const paged = (r) => ({ data: r.data.data, meta: r.data.meta });

export const jobService = {
  search: (params) => api.get('/jobs', { params }).then(paged),
  mine: (params) => api.get('/jobs/mine', { params }).then(paged),
  get: (id) => api.get(`/jobs/${id}`).then(unwrap),
  create: (data, files) => api.post('/jobs', toFormData(data, { attachments: files })).then(unwrap),
  update: (id, data, files) => api.put(`/jobs/${id}`, toFormData(data, { attachments: files })).then(unwrap),
  setStatus: (id, status) => api.patch(`/jobs/${id}/status`, { status }).then(unwrap),
  remove: (id) => api.delete(`/jobs/${id}`),
};

export const proposalService = {
  submit: (data, files) => api.post('/proposals', toFormData(data, { attachments: files })).then(unwrap),
  mine: (params) => api.get('/proposals/mine', { params }).then(paged),
  forJob: (jobId, params) => api.get(`/proposals/job/${jobId}`, { params }).then(unwrap),
  get: (id) => api.get(`/proposals/${id}`).then(unwrap),
  update: (id, data) => api.put(`/proposals/${id}`, data).then(unwrap),
  withdraw: (id) => api.patch(`/proposals/${id}/withdraw`),
  shortlist: (id) => api.patch(`/proposals/${id}/shortlist`),
  reject: (id) => api.patch(`/proposals/${id}/reject`),
  unshortlist: (id) => api.patch(`/proposals/${id}/unshortlist`),
  accept: (id, data) => api.post(`/proposals/${id}/accept`, data).then(unwrap),
};
