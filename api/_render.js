// 관리자에서 저장한 문구·포트폴리오를 정적 index.html에 반영 (미들웨어와 테스트에서 함께 사용)
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function rich(text) {
  return esc(text).replace(/\*\*(.+?)\*\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br>');
}
// 같은 이름 태그의 중첩을 고려해 요소 범위를 찾는다
function elementRange(html, attrIndex) {
  const start = html.lastIndexOf('<', attrIndex);
  const tag = /^<([a-zA-Z0-9]+)/.exec(html.slice(start))[1].toLowerCase();
  const openEnd = html.indexOf('>', attrIndex) + 1;
  const re = new RegExp(`<(/?)${tag}(?=[\\s>/])`, 'gi');
  re.lastIndex = openEnd;
  let depth = 1, m;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return { start, openEnd, closeStart: m.index, end: html.indexOf('>', m.index) + 1, tag };
  }
  return null;
}
function inner(key, val) {
  if (key.endsWith('.items')) return val.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => `<li>${rich(s)}</li>`).join('');
  if (key.endsWith('.name')) return rich(val).replace(/ {2}/g, '&nbsp;&nbsp;');
  if (key === 'hero.desc') return `<span class="desc-accent">${rich(val)}</span>`;
  return rich(val);
}
const SHOT = { video: 'video-shot', ad: 'ad-shot', cardnews: 'cardnews-shot' };
function itemHtml(it) {
  const cap = `<figcaption><strong>${esc(it.title)}</strong>${it.subtitle ? `<span>${esc(it.subtitle)}</span>` : ''}</figcaption>`;
  if (it.kind === 'video') {
    return `<figure class="${SHOT[it.gallery]} reveal"><video controls playsinline preload="metadata"${it.poster ? ` poster="${esc(it.poster)}"` : ''} aria-label="${esc(it.title)}"><source src="${esc(it.src)}#t=0.1"></video>${cap}</figure>`;
  }
  const media = it.gallery === 'ad' ? 'ad-shot-media' : it.gallery === 'cardnews' ? 'cardnews-shot-media' : 'video-shot-media';
  return `<figure class="${SHOT[it.gallery]} reveal"><div class="${media}"><img src="${esc(it.src)}" alt="${esc(it.title)}" loading="lazy"></div>${cap}</figure>`;
}
export function applyOverrides(html, content = {}, portfolio = {}) {
  for (const [key, val] of Object.entries(content || {})) {
    if (typeof val !== 'string' || !val.trim()) continue;
    const at = html.indexOf(`data-edit="${key}"`);
    if (at < 0) continue;
    const r = elementRange(html, at);
    if (!r) continue;
    html = html.slice(0, r.openEnd) + inner(key, val) + html.slice(r.closeStart);
  }
  for (const id of (portfolio.hidden || [])) {
    const at = html.indexOf(`data-pf-id="${id}"`);
    if (at < 0) continue;
    const r = elementRange(html, at);
    if (r) html = html.slice(0, r.start) + html.slice(r.end);
  }
  for (const g of Object.keys(SHOT)) {
    const items = (portfolio.items || []).filter(i => i.gallery === g);
    if (!items.length) continue;
    const at = html.indexOf(`data-pf-gallery="${g}"`);
    if (at < 0) continue;
    const r = elementRange(html, at);
    if (r) html = html.slice(0, r.closeStart) + items.map(itemHtml).join('') + html.slice(r.closeStart);
  }
  return html;
}
