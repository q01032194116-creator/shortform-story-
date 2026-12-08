import { applyOverrides } from './api/_render.js';

export const config = { matcher: ['/'], runtime: 'nodejs' };

const BLOB = 'https://4khvlgvfnyuxfxrh.public.blob.vercel-storage.com';

async function getJson(path) {
  try {
    const r = await fetch(`${BLOB}/${path}`, { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export default async function middleware(request) {
  try {
    const url = new URL(request.url);
    if (request.method !== 'GET') return;
    const [page, content, portfolio] = await Promise.all([
      fetch(new URL('/index.html', url), { headers: { 'x-sfs-mw': '1', cookie: request.headers.get('cookie') || '' }, redirect: 'manual' }),
      getJson('data/content.json'),
      getJson('data/portfolio.json')
    ]);
    if (page.status !== 200 || (!content && !portfolio)) return;
    const raw = await page.text();
    if (!raw.includes('data-edit=')) return;
    const html = applyOverrides(raw, content || {}, portfolio || {});
    return new Response(html, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' }
    });
  } catch {
    return;
  }
}
