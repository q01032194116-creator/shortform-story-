import crypto from 'node:crypto';
import { put, kstMonth } from './_lib.js';

const MILESTONES = [25, 50, 75, 100];

// 방문 행동 묶음 1건 = Blob 기록 파일 1개
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== 'object') return res.status(204).end();
  const rec = {
    vid: String(b.vid || '').replace(/[^\w-]/g, '').slice(0, 40),
    open: b.open === true,
    act: b.act === true,
    click: b.click === true,
    scroll: Array.isArray(b.scroll) ? [...new Set(b.scroll.map(Number).filter(n => MILESTONES.includes(n)))] : [],
    utm: String(b.utm || '').trim().toLowerCase().replace(/[^\w.\-가-힣]/g, '').slice(0, 40) || 'direct',
    test: b.test === true,
    at: new Date().toISOString()
  };
  if (!rec.vid || (!rec.open && !rec.act && !rec.click && !rec.scroll.length)) return res.status(204).end();
  const now = new Date();
  const ts = new Date(now.getTime() + 9 * 3600e3).toISOString().replace(/[-:TZ.]/g, '').slice(0, 17);
  try {
    await put(`rec/${kstMonth(now)}/${ts}-${crypto.randomBytes(5).toString('hex')}.json`, JSON.stringify(rec), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false
    });
  } catch (e) {
    console.error('track save failed', e?.message);
  }
  res.status(204).end();
}
