import { guard, body, readPrivateJson, writePrivateJson } from './_lib.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    let id = '';
    try { id = (await readPrivateJson('config/pixel.json'))?.data?.id || ''; } catch {}
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ id: /^\d{5,20}$/.test(id) ? id : '' });
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'PUT') return res.status(405).end();
  if (!guard(req, res)) return;
  const id = String(body(req).id || '').replace(/\D/g, '');
  if (id && !/^\d{5,20}$/.test(id)) return res.status(400).json({ error: '메타 픽셀 ID는 숫자 5~20자리입니다.' });
  try {
    await writePrivateJson('config/pixel.json', { id, updatedAt: new Date().toISOString() });
    const back = await readPrivateJson('config/pixel.json');
    res.status(200).json({ ok: true, id: back?.data?.id || '' });
  } catch (e) { res.status(500).json({ error: '저장하지 못했어요: ' + (e?.message || e) }); }
}
