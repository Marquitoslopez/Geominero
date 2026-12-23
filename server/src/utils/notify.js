import Notification from '../models/Notification.js';
export async function notifyUsers(io, userIds, title, message, link = '') {
  const uniqueIds = [...new Set((userIds || []).map(id => String(id)))];
  if (!uniqueIds.length) return [];
  const docs = await Notification.insertMany(uniqueIds.map(user => ({ user, title, message, link })));
  for (const n of docs) io?.to(`user:${n.user}`).emit('notification:new', n);
  return docs;
}
