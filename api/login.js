import crypto from 'node:crypto';
import { COOKIE, makeSession, body } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const b = body(req);
  const real = process.env.ADMIN_PASSWORD || '';
  const a = crypto.createHash('sha256').update(String(b.password || '')).digest();
  const c = crypto.createHash('sha256').update(real).digest();
  if (!real || !crypto.timingSafeEqual(a, c)) {
    await new Promise(r => setTimeout(r, 800));
    return res.status(401).json({ error: real ? '비밀번호가 맞지 않습니다.' : '비밀번호가 설정되지 않았습니다.' });
  }
  const days = b.remember ? 90 : 1;
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(makeSession(days))}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Lax`);
  res.status(200).json({ ok: true });
}
