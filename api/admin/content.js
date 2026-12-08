import { guard, body, readJson, writeJson } from '../_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!guard(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json({ content: await readJson('data/content.json', {}) });
    if (req.method === 'PUT') {
      const src = body(req).content || {};
      const clean = {};
      for (const [k, v] of Object.entries(src)) {
        if (/^[\w.]{1,40}$/.test(k) && typeof v === 'string') clean[k] = v.slice(0, 2000);
      }
      await writeJson('data/content.json', clean);
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: '저장소 오류: ' + (e.message || e) }); }
}
