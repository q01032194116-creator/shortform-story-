import crypto from 'node:crypto';
import { put, get, list, del, head } from '@vercel/blob';

export { put, get, list, del, head };
export const COOKIE = 'sfs_admin';

const PW = () => process.env.ADMIN_PASSWORD || '';

// 로그인 쿠키: ADMIN_PASSWORD로 서명 (비밀번호를 바꾸면 기존 로그인은 모두 풀림)
function sign(exp) {
  return crypto.createHmac('sha256', PW()).update('sfs-admin:' + exp).digest('hex');
}
export function makeSession(days) {
  const exp = Date.now() + days * 864e5;
  return `${exp}.${sign(exp)}`;
}
export function isAdmin(req) {
  if (!PW()) return false;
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
export function storageConnected() {
  return !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}
// 한국 시간 기준 연-월
export function kstMonth(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 7);
}
export async function readPrivateJson(pathname) {
  const r = await get(pathname, { access: 'private', useCache: false });
  if (!r) return null;
  return { data: JSON.parse(await new Response(r.stream).text()), etag: r.blob?.etag || r.headers?.get?.('etag') || '' };
}
export function writePrivateJson(pathname, data, extra = {}) {
  return put(pathname, JSON.stringify(data), {
    access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ...extra
  });
}
export function isQuotaError(e) {
  const s = `${e?.name || ''} ${e?.message || ''}`;
  return /Suspended|quota|limit exceeded|usage limit/i.test(s);
}
