import api, { unwrap } from './api.js';

export const notificationService = {
  list: (params) => api.get('/notifications', { params }).then((r) => ({ data: r.data.data, meta: r.data.meta })),
  unreadCount: () => api.get('/notifications/unread-count').then(unwrap).then((d) => d.count),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
  remove: (id) => api.delete(`/notifications/${id}`),
};
