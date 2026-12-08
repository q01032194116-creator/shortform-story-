import { isAdmin, redisConf } from '../_lib.js';
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ admin: isAdmin(req), stats: !!redisConf(), storage: !!process.env.BLOB_READ_WRITE_TOKEN });
}
