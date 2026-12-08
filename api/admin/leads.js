import { guard, body, list, get, put, del, LEADS } from '../_lib.js';

async function readLead(b) {
  const r = await get(b.pathname, { access: 'private', useCache: false, ...LEADS() });
  if (!r) return null;
  const d = JSON.parse(await new Response(r.stream).text());
  return { ...d, _pathname: b.pathname };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!guard(req, res)) return;
  try {
    if (req.method === 'GET') {
      const blobs = [];
      let cursor;
      do {
        const r = await list({ prefix: 'leads/', cursor, limit: 1000, ...LEADS() });
        blobs.push(...r.blobs); cursor = r.cursor;
      } while (cursor);
      const leads = (await Promise.all(blobs.map(b => readLead(b).catch(() => null)))).filter(Boolean);
      leads.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return res.status(200).json({ leads });
    }
    const b = body(req);
    if (!b.pathname || !String(b.pathname).startsWith('leads/')) return res.status(400).json({ error: '잘못된 요청' });
    if (req.method === 'PATCH') {
      const r = await get(b.pathname, { access: 'private', useCache: false, ...LEADS() });
      if (!r) return res.status(404).json({ error: '없는 신청입니다.' });
      const d = JSON.parse(await new Response(r.stream).text());
      if (typeof b.status === 'string') d.status = b.status.slice(0, 20);
      if (typeof b.memo === 'string') d.memo = b.memo.slice(0, 3000);
      d.updatedAt = new Date().toISOString();
      await put(b.pathname, JSON.stringify(d), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ...LEADS() });
      return res.status(200).json({ ok: true, lead: d });
    }
    if (req.method === 'DELETE') {
      await del(b.pathname, LEADS());
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: '저장소 오류: ' + (e.message || e) });
  }
}
