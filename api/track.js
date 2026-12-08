import { redis, redisConf, kstDay } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST' || !redisConf()) return res.status(204).end();
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  const day = kstDay(), ttl = 400 * 86400;
  const k = String(b.k || '').replace(/[^\w\-]/g, '').slice(0, 40);
  const vid = String(b.v || '').replace(/[^\w\-]/g, '').slice(0, 40);
  const cmds = [];
  if (b.t === 'view') {
    cmds.push(['INCR', `st:${day}:view`], ['EXPIRE', `st:${day}:view`, ttl]);
    if (vid) cmds.push(['PFADD', `st:${day}:uv`, vid], ['EXPIRE', `st:${day}:uv`, ttl]);
    const ref = String(b.r || '').slice(0, 60).replace(/[^\w.\-]/g, '') || 'direct';
    cmds.push(['HINCRBY', `st:${day}:ref`, ref, 1], ['EXPIRE', `st:${day}:ref`, ttl]);
  } else if (b.t === 'click' && k) {
    cmds.push(['HINCRBY', `st:${day}:click`, k, 1], ['EXPIRE', `st:${day}:click`, ttl]);
  } else if (b.t === 'submit') {
    cmds.push(['INCR', `st:${day}:submit`], ['EXPIRE', `st:${day}:submit`, ttl]);
  }
  try { if (cmds.length) await redis(cmds); } catch (e) {}
  res.status(204).end();
}
