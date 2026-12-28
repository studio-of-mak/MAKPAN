/* 자동 차례: 다른 원고의 장 제목과 소제목을 모아 차례 원고의 글을 만든다. 쪽수가 바뀌면 조판할 때마다 다시 적는다.
   item.toc = { t: 맨 위에 적을 말, ch: 장 제목, nm: 원고 이름, hd: 소제목, dots: 점선, fix: 글을 직접 고치는 중 }
   한 줄은 '제목<탭>쪽번호'이고, 쪽번호를 오른쪽 끝에 두는 일은 rich.js가 한다. 모양은 마스터의 단락 스타일 '차례'와 '차례 소제목' */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports, K = () => node ? require('./book.js') : root.Book, T = () => node ? require('./type.js') : root.Type;
  const items = B => B.parts.flatMap(p => p.items), auto = it => !!it?.toc && !it.toc.fix, list = B => items(B).filter(auto);
  const make = B => ({ t: '차례', ch: 1, nm: items(B).some(i => i.type === 'title') ? 0 : 1, hd: 1, dots: 0 });
  const HASH = /^#{1,3}\s+/, flat = s => s.replace(HASH, '').replace(/\[\^\d+\]/g, '').replace(/\s+/g, ' ').trim();

  /* 모을 제목들: [{ lv, t, id, at }]. at은 원고의 몇 번째 줄인지, null이면 그 원고의 첫 쪽 */
  function heads(B, o) {
    const out = [];
    for (const it of items(B)) {
      if (it.toc) continue; const lines = (it.text || '').split('\n');
      if (it.type === 'title') { if (o.ch) { const t = lines.filter(l => !/^-{3,}\s*$/.test(l)).map(flat).filter(Boolean).join(' ') || it.name; if (t) out.push({ lv: 1, t, id: it.id, at: null }); } continue; }
      if (o.nm && it.type === 'text' && it.name) out.push({ lv: o.ch && items(B).some(i => i.type === 'title') ? 2 : 1, t: flat(it.name), id: it.id, at: null });
      if (o.hd && it.text) lines.forEach((l, at) => { if (T().nameOf(l, it.ps?.[at]) !== 'head') return; const t = flat(l); if (t) out.push({ lv: 2, t, id: it.id, at }); });
    }
    return out;
  }
  /* comps: 원고 id → 앉힌 결과, order: 쪽 순서대로의 이름표('원고id:몇 번째'). 바뀐 글이 있으면 true */
  function fill(B, comps, order) {
    const l = list(B); if (!l.length) return false; const pos = new Map(); order.forEach((t, i) => { if (typeof t === 'string' && !pos.has(t)) pos.set(t, i); }); let moved = false;
    for (const it of l) {
      const rows = heads(B, it.toc).map((h, i) => ({ ...h, i, p: pos.get(`${h.id}:${h.at === null ? 0 : comps.get(h.id)?.starts?.[h.at]}`) })).filter(h => h.p !== undefined).sort((a, b) => a.p - b.p || a.i - b.i), top = rows.length && it.toc.t ? 1 : 0;
      const text = [...(top ? [it.toc.t] : []), ...rows.map(h => `${h.t}\t${K().folio(B, h.p + 1)}`)].join('\n'), ps = Object.fromEntries([...(top ? [[0, { s: 'head' }]] : []), ...rows.map((h, i) => [i + top, { s: h.lv === 1 ? 'toc' : 'toc2' }])]);
      if (text === it.text && JSON.stringify(ps) === JSON.stringify(it.ps)) continue; it.text = text; it.ps = ps; if (!text) it.n = 0; moved = true;
    }
    return moved;
  }
  /* 원고를 자동 차례로 바꾼다. 넘기지 않으면 비어 있는 '차례' 원고를 쓰고, 없으면 첫 묶음 끝에 새로 만든다 */
  function put(B, it) {
    it = it || items(B).find(i => i.toc) || items(B).find(i => !i.text && /차례|목차/.test(i.name));
    if (!it) { it = K().item('front', '차례'); if (!B.parts.length) B.parts.push(K().part('앞붙이', [])); B.parts[0].items.push(it); }
    if (!it.toc) { it.toc = make(B); it.pages = ''; it.chars = ''; it.ps = {}; } return it;
  }
  const clean = i => { const o = i?.toc; if (!o || typeof o !== 'object') return {}; const f = k => o[k] ? 1 : 0; return { toc: { t: typeof o.t === 'string' ? o.t.slice(0, 200).replace(/\s+/g, ' ') : '차례', ch: f('ch'), nm: f('nm'), hd: f('hd'), dots: f('dots'), ...(o.fix ? { fix: 1 } : {}) } }; };
  const api = { auto, list, make, heads, fill, put, clean };
  if (node) module.exports = api; else root.HKToc = api;
})(typeof self !== 'undefined' ? self : this);
