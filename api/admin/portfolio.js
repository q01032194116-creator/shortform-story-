import { guard, body, readJson, writeJson, del } from '../_lib.js';

const GALLERIES = ['video', 'ad', 'cardnews'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!guard(req, res)) return;
  try {
    if (req.method === 'GET') return res.status(200).json({ portfolio: await readJson('data/portfolio.json', { hidden: [], items: [] }) });
    if (req.method === 'PUT') {
      const p = body(req).portfolio || {};
      const old = await readJson('data/portfolio.json', { hidden: [], items: [] });
      const items = (Array.isArray(p.items) ? p.items : []).filter(i => GALLERIES.includes(i.gallery) && /^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\//.test(i.src || '')).map(i => ({
        id: String(i.id || '').slice(0, 40), gallery: i.gallery, kind: i.kind === 'video' ? 'video' : 'image',
        src: i.src, poster: /^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\//.test(i.poster || '') ? i.poster : '',
        title: String(i.title || '').slice(0, 80), subtitle: String(i.subtitle || '').slice(0, 80)
      }));
      const hidden = (Array.isArray(p.hidden) ? p.hidden : []).filter(x => /^[a-z]\d{1,3}$/.test(x));
      await writeJson('data/portfolio.json', { hidden, items });
      // 목록에서 빠진 업로드 파일은 저장소에서 삭제
      const keep = new Set(items.flatMap(i => [i.src, i.poster]));
      const gone = (old.items || []).flatMap(i => [i.src, i.poster]).filter(u => u && !keep.has(u));
      if (gone.length) await del(gone).catch(() => {});
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) { res.status(500).json({ error: '저장소 오류: ' + (e.message || e) }); }
}
