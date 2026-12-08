import { isAdmin, storageConnected } from '../_lib.js';
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ admin: isAdmin(req), storage: storageConnected(), password: !!process.env.ADMIN_PASSWORD });
}
