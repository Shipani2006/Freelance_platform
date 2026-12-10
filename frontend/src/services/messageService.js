import api, { unwrap, toFormData } from './api.js';

export const messageService = {
  conversations: (params) => api.get('/conversations', { params }).then(unwrap),
  start: (payload) => api.post('/conversations', payload).then(unwrap),
  get: (id) => api.get(`/conversations/${id}`).then(unwrap),
  messages: (id, params) => api.get(`/conversations/${id}/messages`, { params }).then(unwrap),
  send: (id, body, files = []) => api.post(`/conversations/${id}/messages`, toFormData({ body }, { files })).then(unwrap),
  markRead: (id) => api.patch(`/conversations/${id}/read`),
  unreadCount: () => api.get('/conversations/unread-count').then(unwrap).then((d) => d.count),
};
