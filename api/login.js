import crypto from 'node:crypto';
import { COOKIE, makeSession, body } from './_lib.js';

export default async function handler(req, res) {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const pw = String(body(req).password || '');
  const real = process.env.ADMIN_PASSWORD || '';
  const a = crypto.createHash('sha256').update(pw).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  if (!real || !process.env.ADMIN_SECRET || !crypto.timingSafeEqual(a, b)) {
    await new Promise(r => setTimeout(r, 800));
    return res.status(401).json({ error: '비밀번호가 맞지 않습니다.' });
  }
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(makeSession())}; Path=/; Max-Age=${7 * 86400}; HttpOnly; Secure; SameSite=Strict`);
  res.status(200).json({ ok: true });
}
