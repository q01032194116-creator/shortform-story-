import crypto from 'node:crypto';
import { put, get, list, del } from '@vercel/blob';

export const COOKIE = 'sfs_admin';
const SECRET = () => process.env.ADMIN_SECRET || '';

export function sign(exp) {
  return crypto.createHmac('sha256', SECRET()).update(String(exp)).digest('hex');
}
export function makeSession(days = 7) {
  const exp = Date.now() + days * 864e5;
  return `${exp}.${sign(exp)}`;
}
export function isAdmin(req) {
  if (!SECRET()) return false;
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [exp, sig] = decodeURIComponent(raw.slice(COOKIE.length + 1)).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
export function guard(req, res) {
  if (isAdmin(req)) return true;
  res.status(401).json({ error: '로그인이 필요합니다.' });
  return false;
}
export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

// JSON 파일 읽기/쓰기 (Blob)
export async function readJson(pathname, fallback) {
  try {
    const r = await get(pathname, { access: 'public', useCache: false });
    if (!r) return fallback;
    const text = await new Response(r.stream).text();
    return JSON.parse(text);
  } catch (e) {
    if (e && /not.?found/i.test(e.name + e.message)) return fallback;
    throw e;
  }
}
export async function writeJson(pathname, data, opts = {}) {
  return put(pathname, JSON.stringify(data), {
    access: 'public', contentType: 'application/json',
    addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, ...opts
  });
}
export { put, get, list, del };

// 신청자 개인정보는 비공개(Private) 저장소에 따로 보관
export const LEADS = () => ({ token: process.env.LEADS_READ_WRITE_TOKEN });

// Upstash Redis (방문 통계용, 연결된 경우에만)
export function redisConf() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}
export async function redis(cmds) {
  const c = redisConf();
  if (!c) return null;
  const r = await fetch(c.url.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map(x => x.result);
}
export function kstDay(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}
