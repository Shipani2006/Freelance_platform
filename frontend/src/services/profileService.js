import api, { unwrap, toFormData } from './api.js';

export const profileService = {
  uploadAvatar: (file) => api.post('/users/me/avatar', toFormData({}, { avatar: file })).then(unwrap),
  // client
  myClient: () => api.get('/clients/me').then(unwrap),
  updateClient: (data) => api.put('/clients/me', data).then(unwrap),
  client: (id) => api.get(`/clients/${id}`).then(unwrap),
  // freelancer
  searchFreelancers: (params) => api.get('/freelancers', { params }).then((r) => ({ data: r.data.data, meta: r.data.meta })),
  freelancer: (id) => api.get(`/freelancers/${id}`).then(unwrap),
  myFreelancer: () => api.get('/freelancers/me').then(unwrap),
  updateFreelancer: (data) => api.put('/freelancers/me', data).then(unwrap),
  addPortfolio: (data, image) => api.post('/freelancers/me/portfolio', toFormData(data, { image })).then(unwrap),
  updatePortfolio: (id, data, image) => api.put(`/freelancers/me/portfolio/${id}`, toFormData(data, { image })).then(unwrap),
  deletePortfolio: (id) => api.delete(`/freelancers/me/portfolio/${id}`),
  addEducation: (data) => api.post('/freelancers/me/education', data).then(unwrap),
  updateEducation: (id, data) => api.put(`/freelancers/me/education/${id}`, data).then(unwrap),
  deleteEducation: (id) => api.delete(`/freelancers/me/education/${id}`),
  addCertification: (data) => api.post('/freelancers/me/certifications', data).then(unwrap),
  updateCertification: (id, data) => api.put(`/freelancers/me/certifications/${id}`, data).then(unwrap),
  deleteCertification: (id) => api.delete(`/freelancers/me/certifications/${id}`),
  requestVerification: (data, file) => api.post('/freelancers/me/verification', toFormData(data, { document: file })).then(unwrap),
};
