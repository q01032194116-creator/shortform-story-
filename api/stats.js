import { guard, list, get, del, readPrivateJson, writePrivateJson, kstMonth, storageConnected, isQuotaError } from './_lib.js';

const MAX_PER_RUN = 600;
const emptyPart = () => ({ visits: 0, actives: 0, clicks: 0, scroll: { 25: 0, 50: 0, 75: 0, 100: 0 } });
const emptySum = m => ({ month: m, real: emptyPart(), test: emptyPart(), utm: {}, done: [], updatedAt: '' });

function addRec(sum, r) {
  const p = r.test ? sum.test : sum.real;
  if (r.open) p.visits++;
  if (r.act) p.actives++;
  if (r.click) p.clicks++;
  for (const s of r.scroll || []) if (s in p.scroll) p.scroll[s]++;
  if (!r.test) {
    const u = (sum.utm[r.utm || 'direct'] ||= { visits: 0, clicks: 0 });
    if (r.open) u.visits++;
    if (r.click) u.clicks++;
  }
}

async function listAll(prefix) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs); cursor = r.cursor;
  } while (cursor && out.length < 5000);
  return out;
}

// 아직 더하지 않은 기록 파일을 월 요약에 더하고, 더한 기록 파일은 지운다
async function rollUp() {
  const recs = (await listAll('rec/')).slice(0, MAX_PER_RUN);
  const byMonth = {};
  for (const b of recs) {
    const m = (b.pathname.match(/^rec\/(\d{4}-\d{2})\//) || [])[1];
    if (m) (byMonth[m] ||= []).push(b);
  }
  for (const [m, blobs] of Object.entries(byMonth)) {
    const cur = await readPrivateJson(`sum/${m}.json`);
    const sum = cur ? cur.data : emptySum(m);
    const listed = new Set(blobs.map(b => b.pathname));
    const done = new Set((sum.done || []).filter(p => listed.has(p)));
    const todo = blobs.filter(b => !done.has(b.pathname));
    const added = [];
    for (let i = 0; i < todo.length; i += 20) {
      const part = await Promise.all(todo.slice(i, i + 20).map(async b => {
        try {
          const r = await get(b.pathname, { access: 'private', useCache: false });
          if (!r) return null;
          return { p: b.pathname, rec: JSON.parse(await new Response(r.stream).text()) };
        } catch { return null; }
      }));
      for (const x of part) if (x) { addRec(sum, x.rec); added.push(x.p); }
    }
    if (!added.length) continue;
    sum.done = [...done, ...added];
    sum.updatedAt = new Date().toISOString();
    try {
      // 다른 창에서 동시에 더하는 경우 두 번 세지 않도록 조건부 저장
      await writePrivateJson(`sum/${m}.json`, sum, cur ? { ifMatch: cur.etag } : { allowOverwrite: false });
    } catch (e) {
      if (/Precondition|already exists/i.test(`${e?.name} ${e?.message}`)) continue;
      throw e;
    }
    try { await del(added); } catch (e) { console.error('delete failed', e?.message); }
  }
  return recs.length >= MAX_PER_RUN;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!guard(req, res)) return;
  const thisMonth = kstMonth();
  const out = { storage: storageConnected(), thisMonth };
  try {
    out.more = await rollUp();
    const sums = await listAll('sum/');
    const months = new Set(sums.map(b => (b.pathname.match(/^sum\/(\d{4}-\d{2})\.json$/) || [])[1]).filter(Boolean));
    months.add(thisMonth);
    out.months = [...months].sort().reverse();
    const want = /^\d{4}-\d{2}$/.test(req.query?.month || '') ? req.query.month : thisMonth;
    const load = async m => { const r = await readPrivateJson(`sum/${m}.json`).catch(() => null); const s = r ? r.data : emptySum(m); delete s.done; return s; };
    const cur = await load(thisMonth);
    out.current = { visits: cur.real.visits + cur.test.visits };
    out.selected = want === thisMonth ? cur : await load(want);
  } catch (e) {
    out.error = 'read';
    out.quota = isQuotaError(e);
    out.detail = String(e?.message || e).slice(0, 200);
  }
  res.status(200).json(out);
}
