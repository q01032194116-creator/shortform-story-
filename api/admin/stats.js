import { guard, redis, redisConf, kstDay } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!guard(req, res)) return;
  const days = [];
  for (let i = 29; i >= 0; i--) days.push(kstDay(new Date(Date.now() - i * 864e5)));
  const out = { days, connected: !!redisConf(), traffic: null };
  if (out.connected) {
    try {
      const cmds = [];
      for (const d of days) cmds.push(['GET', `st:${d}:view`], ['PFCOUNT', `st:${d}:uv`], ['HGETALL', `st:${d}:click`], ['HGETALL', `st:${d}:ref`], ['GET', `st:${d}:submit`]);
      const r = await redis(cmds);
      const toObj = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i < a.length; i += 2) o[a[i]] = Number(a[i + 1]); else if (a) Object.assign(o, a); return o; };
      out.traffic = days.map((d, i) => ({ day: d, views: Number(r[i * 5] || 0), visitors: Number(r[i * 5 + 1] || 0), clicks: toObj(r[i * 5 + 2]), refs: toObj(r[i * 5 + 3]), submits: Number(r[i * 5 + 4] || 0) }));
    } catch (e) { out.error = '통계 저장소 오류: ' + e.message; }
  }
  res.status(200).json(out);
}
