import crypto from 'node:crypto';
import { put, body } from './_lib.js';

const FIELDS = ['name', 'phone', 'business', 'goal', 'package', 'message'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const b = body(req);
  if (b._honey) return res.status(200).json({ ok: true });
  const lead = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: '신규', memo: '' };
  for (const k of FIELDS) lead[k] = String(b[k] || '').slice(0, k === 'message' ? 3000 : 200).trim();
  lead.consent = !!b.consent;
  lead.source = String(b.source || '').slice(0, 100);
  if (!lead.name || !lead.phone) return res.status(400).json({ error: '이름과 연락처가 필요합니다.' });
  const ts = lead.createdAt.replace(/[-:.TZ]/g, '').slice(0, 14);
  await put(`leads/${ts}-${lead.id.slice(0, 8)}.json`, JSON.stringify(lead), {
    access: 'public', contentType: 'application/json', addRandomSuffix: true, cacheControlMaxAge: 60
  });
  res.status(200).json({ ok: true });
}
