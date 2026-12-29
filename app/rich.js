/* 글자 스타일: 원고에서 고른 글자에만 굵게, 색, 방점을 준다. 화면과 떨어진 계산만 두어 Node에서도 돈다.
   원고의 글(text)은 그대로 두고 어디부터 어디까지인지를 따로 적는다: item.cs = [[시작, 끝, { s, b, ink, dot }]]
   s는 이름 붙인 글자 스타일(book.cstyles)의 id, 나머지는 그 위에 따로 준 값. 하나도 없는 원고는 type.js의 원래 길로만 지나가므로 줄바꿈이 바뀌지 않는다 */
(function (root) {
  const N = typeof module !== 'undefined' && module.exports ? require('./note.js') : root.HKNote;
  const PT = 25.4 / 72, MM = 72 / 25.4;
  /* 굵은 짝이 있는 글꼴은 그 글꼴로, 없는 글꼴은 같은 글자에 얇은 테두리를 둘러 굵게 한다. FAT는 이미 굵은 글꼴 */
  const BOLD = { nm: 'nmb', pl: 'plb', plt: 'plb' }, FAT = ['nmb', 'plb'], HEAVY = .035;
  const DOTS = { dot: '점', ring: '고리' }, INKS = ['k', 'k3', 'navy', 'green', 'blue', 'pink', 'red', 'white'], KEYS = ['s', 'b', 'ink', 'dot'];
  const AUTO = ['foot', 'toc', 'toc2']; // 저절로 쓰는 단락 스타일
  const LETTER = /[\p{L}\p{N}]/u;

  /* ---------- 고른 자리 ---------- */
  const same = (a, b) => KEYS.every(k => a[k] === b[k]);
  const tidy = o => { const r = {}; for (const k of KEYS) if (o[k] !== undefined) r[k] = o[k]; return r; };
  function norm(cs) {
    const out = [];
    for (const [a, b, o] of [...cs].sort((x, y) => x[0] - y[0])) { if (b <= a || !Object.keys(o).length) continue; const p = out[out.length - 1]; if (p && p[1] === a && same(p[2], o)) p[1] = b; else out.push([a, b, o]); }
    return out;
  }
  /* a부터 b까지의 값을 f로 바꾼다. 값이 없던 자리도 {}로 넘긴다 */
  function edit(cs, a, b, f) {
    const out = []; let at = a;
    for (const [x, y, o] of cs) {
      if (y <= a || x >= b) { out.push([x, y, o]); continue; }
      if (x < a) out.push([x, a, o]); if (y > b) out.push([b, y, o]);
      const l = Math.max(a, x), r = Math.min(b, y); if (l > at) out.push([at, l, tidy(f({}))]); out.push([l, r, tidy(f({ ...o }))]); at = r;
    }
    if (at < b) out.push([at, b, tidy(f({}))]);
    return norm(out);
  }
  const wipe = (cs, a, b) => edit(cs, a, b, () => ({}));
  const spans = (cs, a, b) => { const out = []; let at = a; for (const [x, y, o] of cs) { if (y <= a || x >= b) continue; if (x > at) out.push({}); out.push(o); at = Math.max(at, y); } if (at < b || !out.length) out.push({}); return out; };
  /* 글을 고치면 자리도 따라 옮긴다. 가운데에 끼운 글자는 물려받고, 앞뒤 끝에 붙인 글자는 받지 않는다 */
  function shift(cs, was, now) {
    if (!cs?.length || was === now) return cs || [];
    let p = 0, q = 0; const most = Math.min(was.length, now.length);
    while (p < most && was[p] === now[p]) p++; while (q < most - p && was[was.length - 1 - q] === now[now.length - 1 - q]) q++;
    const end = was.length - q, d = now.length - was.length;
    return norm(cs.map(([a, b, o]) => [a < p ? a : a >= end ? a + d : a === p && b >= end ? p : end + d, b <= p ? b : b >= end ? b + d : p, o]));
  }
  /* 이름 붙인 스타일 위에 따로 준 값을 얹은, 실제로 보일 모양 */
  function look(o, styles) { const s = o.s && styles.find(q => q.id === o.s) || {}, r = {}; for (const k of KEYS.slice(1)) { const v = o[k] !== undefined ? o[k] : s[k]; if (v) r[k] = v; } if (s.id) r.s = s.id; return r; }
  const fonts = (B, list) => B.cstyles?.some(s => s.b) || B.parts.some(p => p.items.some(i => i.cs?.some(c => c[2].b))) ? [...list].map(f => BOLD[f]).filter(Boolean) : [];
  function dropStyle(B, id) { B.cstyles = B.cstyles.filter(s => s.id !== id); if (!B.cstyles.length) delete B.cstyles; for (const p of B.parts) for (const it of p.items) if (it.cs) put(it, norm(it.cs.map(([a, b, o]) => { const { s, ...r } = o; return [a, b, s === id ? r : o]; }))); }
  const put = (it, cs) => { if (cs.length) it.cs = cs; else delete it.cs; };
  /* 원고의 글을 통째로 바꿀 때 글에 딸린 값을 버린다 */
  const strip = it => { delete it.cs; delete it.toc; delete it.fn; };

  /* ---------- 조판 ---------- */
  /* compose와 IDML에 넘길 값. 글자에 준 것이 없는 원고는 빈 값이라 예전과 똑같이 앉는다 */
  const opts = (B, it) => { const fn = it && N.marks(it.text, it.fn).length ? it.fn : null; return fn || it?.cs?.length || it?.toc ? { rich: { cs: it.cs, styles: B.cstyles || [], toc: it.toc, fn, tail: N.tailOf(B) } } : {}; };
  const begin = rich => rich && { ...rich, i: 0, no: 0, looks: new Map() };
  /* 문단 하나. s는 단락 스타일, raw는 소제목 표시를 뗀 글, base는 원고 안에서 그 글이 시작하는 자리. 줄 것이 없으면 null */
  function para(X, raw, base, s) {
    let tail; if (X.toc && /^toc/.test(s) && raw.includes('\t')) { const i = raw.lastIndexOf('\t'); tail = raw.slice(i + 1).trim(); raw = raw.slice(0, i); }
    const end = base + raw.length, cs = X.cs || []; while (X.i < cs.length && cs[X.i][1] <= base) X.i++;
    const looks = Array(raw.length).fill(null); let any = false;
    for (let i = X.i; i < cs.length && cs[i][0] < end; i++) { let L = X.looks.get(cs[i]); if (!L) X.looks.set(cs[i], L = look(cs[i][2], X.styles)); for (let k = Math.max(0, cs[i][0] - base); k < Math.min(raw.length, cs[i][1] - base); k++) { looks[k] = L; any = true; } }
    // 각주 자리는 글자 하나(MARK)로 바꾸고 번호를 매긴다
    const ms = X.fn ? N.marks(raw, X.fn) : [], refs = ms.length ? new Map() : null; let text = raw, L = looks;
    if (refs) { text = ''; L = []; let at = 0; for (const m of [...ms, null]) { const to = m ? m.index : raw.length; text += raw.slice(at, to); L.push(...looks.slice(at, to)); if (m) { refs.set(text.length, { id: m[1], no: ++X.no }); text += N.MARK; L.push(null); at = to + m[0].length; } } }
    if (refs) return { text, looks: L, refs, mark: X.tail, fn: X.fn, tail, dots: X.toc?.dots };
    return any || tail !== undefined ? { text: raw, looks, tail, dots: X.toc?.dots } : null;
  }
  /* 한 스타일로 앉히는 동안의 글자 재기와, 한 줄의 조각을 모양이 바뀌는 자리에서 나누기 */
  function pen(R, S, faceOf) {
    const size = S.size, em = size * PT, hs = S.hs / 100, tr = S.track / 100, base = faceOf(S), pair = BOLD[S.font], bold = pair && faceOf({ font: pair });
    const label = i => { const r = R.refs?.get(i); return r && r.no + R.mark; }, sum = t => [...t].reduce((a, ch) => a + base.adv(ch), 0);
    const faceAt = i => R.looks[i]?.b && bold || base, adv = (ch, i) => R.refs?.has(i) ? (sum(label(i)) * N.SMALL + tr) * em * hs : (faceAt(i).adv(ch) + tr) * em * hs;
    const wd = (t, at) => { let v = 0, i = at; for (const ch of t) { v += adv(ch, i); i += ch.length; } return v; };
    /* char는 양끝 맞추기로 글자마다 더하는 폭(mm) */
    function cut(seg, char, tr) {
      const out = []; let x = seg.x, i = seg.at, now = null, L;
      for (const ch of seg.t) {
        const no = label(i); if (no) { out.push({ ...(tr === 'src' ? { at: i, mark: true } : {}), t: no, x, size: size * N.SMALL, tc: 0, up: em * N.UP }); now = null; x += adv(ch, i) + char; i += ch.length; continue; }
        if (!now || R.looks[i] !== L) {
          L = R.looks[i]; now = { ...(tr === 'src' ? { at: i } : {}), t: '', x }; out.push(now);
          if (L) { if (L.b) { if (pair) now.font = pair; else if (!FAT.includes(S.font)) now.heavy = HEAVY * size; } if (L.ink) now.ink = L.ink; if (L.dot) now.dot = { k: L.dot, r: em * .062, up: em * .98, at: [] }; }
        }
        now.t += ch; if (now.dot && LETTER.test(ch)) now.dot.at.push(x + faceAt(i).adv(ch) * em * hs / 2);
        x += adv(ch, i) + char; i += ch.length;
      }
      return out;
    }
    /* 차례의 쪽번호. 폭만큼 비워 두었다가 마지막 줄의 오른쪽 끝(right)에 놓고, 원하면 사이를 점으로 잇는다 */
    const tw = R.tail ? [...R.tail].reduce((a, ch) => a + base.adv(ch), 0) * em * hs : 0;
    function tail(segs, end, right) {
      const x = right - tw, step = em * .5, n = R.dots ? Math.floor((x - em * .4 - end - em * .4) / step) : 0, w = base.adv('.') * em * hs;
      return [...segs, ...(n > 1 ? [{ t: '.'.repeat(n), x: x - em * .4 - n * step + (step - w), tc: (step - w) * MM / hs }] : []), { t: R.tail, x, tc: 0 }];
    }
    return { wd, room: tw ? tw + em : 0, tail, cut: (segs, char, tr) => segs.flatMap(s => cut(s, char, tr)) };
  }

  /* ---------- 그리기 ---------- */
  const F = v => (Math.round(v * 1e4) / 1e4).toString(), K = .5523;
  /* PDF: 방점은 글꼴에 기대지 않고 원으로 그린다. at(x, y)는 쪽 안의 mm를 PDF 자리로 바꾼다 */
  function dotOps(s, x0, y, cmyk, at) {
    const out = [], c = cmyk.map(v => F(v / 100)).join(' '), r = s.dot.r * MM;
    for (const q of s.dot.at) {
      const [x, v] = at(x0 + q, y - s.dot.up).split(' ').map(Number), k = r * K, f = (...n) => n.map(F).join(' ');
      out.push(`${f(x + r, v)} m ${f(x + r, v + k, x + k, v + r, x, v + r)} c ${f(x - k, v + r, x - r, v + k, x - r, v)} c ${f(x - r, v - k, x - k, v - r, x, v - r)} c ${f(x + k, v - r, x + r, v - k, x + r, v)} c h ${s.dot.k === 'ring' ? 'S' : 'f'}`);
    }
    return s.dot.k === 'ring' ? [`${c} K ${F(r * .42)} w`, ...out] : out;
  }
  const dotSvg = (s, x0, y, css) => s.dot.at.map(q => `<circle cx="${F(x0 + q)}" cy="${F(y - s.dot.up)}" r="${F(s.dot.r)}" ${s.dot.k === 'ring' ? `fill="none" stroke="${css}" stroke-width="${F(s.dot.r * .42)}"` : `fill="${css}"`}/>`).join('');

  /* ---------- 인디자인 ----------
     q: { chars, S, font, lead, foot(각주 단락 스타일), h: { x, flat, fontProps, colorOf, font(id) }, br }. 문단 하나를 모양이 같은 토막마다 CharacterStyleRange로 */
  const KENTEN = { dot: 'KentenSmallBlackCircle', ring: 'KentenSmallWhiteCircle' };
  function idml(R, q) {
    const { x, flat, fontProps, colorOf, font } = q.h, runs = []; let i = R.text.length - R.text.trimStart().length, L, on;
    for (const ch of R.text.trim().replace(/[^\S \u3000]/g, ' ')) { const r = R.refs?.get(i); if (r) { runs.push({ r }); L = NaN; i += ch.length; continue; } const l = R.looks[i] || null, letter = !l?.dot || LETTER.test(ch); if (!runs.length || l !== L || letter !== on) { L = l; on = letter; runs.push({ t: '', l, letter }); } runs[runs.length - 1].t += ch; i += ch.length; }
    if (R.tail) runs.push({ t: '\t' + R.tail });
    return runs.map((r, k) => {
      if (r.r) return `<CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]"${flat(q.chars)} Position="Superscript">${fontProps(q.font, q.lead)}${N.idml(R.fn[r.r.id], q.foot, x)}${q.br && k === runs.length - 1 ? '<Br/>' : ''}</CharacterStyleRange>`;
      const a = { ...q.chars }, l = r.l || {}; let fam = q.font;
      if (l.b) { const f = BOLD[q.S.font] && font(BOLD[q.S.font]); if (f) { a.FontStyle = f.style; fam = f.family; } else if (!FAT.includes(q.S.font)) { a.StrokeWeight = F(HEAVY * q.S.size); a.StrokeColor = colorOf(l.ink || q.S.ink); } }
      if (l.ink) a.FillColor = colorOf(l.ink); if (l.dot) { a.KentenKind = r.letter ? KENTEN[l.dot] : 'None'; a.KentenAlignment = 'AlignKentenCenter'; a.KentenPosition = 'AboveRight'; }
      return `<CharacterStyleRange AppliedCharacterStyle="CharacterStyle/${l.s ? `hk-c-${l.s}` : '$ID/[No character style]'}"${flat(a)}>${fontProps(fam, q.lead)}<Content>${x(r.t)}</Content>${q.br && k === runs.length - 1 ? '<Br/>' : ''}</CharacterStyleRange>`;
    }).join('');
  }
  /* 차례 줄의 오른쪽 탭. w는 글 영역의 폭(pt) */
  const tabs = (R, w) => R.tail ? `<Properties><TabList type="list"><ListItem type="record"><Alignment type="enumeration">RightAlign</Alignment><AlignmentCharacter type="string">.</AlignmentCharacter><Leader type="string">${R.dots ? '.' : ''}</Leader><Position type="unit">${F(w)}</Position></ListItem></TabList></Properties>` : '';
  const idmlStyles = (styles, h) => (styles || []).map(s => `<CharacterStyle Self="CharacterStyle/hk-c-${s.id}" Imported="false" Name="${h.x(s.name)}"${h.flat({ ...(s.ink ? { FillColor: h.colorOf(s.ink) } : {}), ...(s.dot ? { KentenKind: KENTEN[s.dot], KentenAlignment: 'AlignKentenCenter', KentenPosition: 'AboveRight' } : {}) })}/>`).join('');

  /* ---------- 저장한 값 ----------
     없던 값은 없는 채로 두어 옛 책 파일이 그대로 남는다 */
  const own = o => { const r = {}; if (o && typeof o === 'object') { if (o.b === 1 || o.b === 0) r.b = o.b; if (INKS.includes(o.ink)) r.ink = o.ink; if (o.dot === '' || Object.hasOwn(DOTS, o.dot)) r.dot = o.dot; } return r; };
  function cleanBook(x) {
    const l = (Array.isArray(x.cstyles) ? x.cstyles : []).slice(0, 100).filter((s, i, a) => /^[a-z0-9]{1,12}$/.test(s?.id) && a.findIndex(q => q?.id === s.id) === i).map(s => ({ id: s.id, name: typeof s.name === 'string' && s.name.trim() ? s.name.slice(0, 60) : '글자 스타일', ...own(s) }));
    return l.length ? { cstyles: l } : {};
  }
  function cleanItem(i, x) {
    const n = typeof i?.text === 'string' ? i.text.length : 0, ids = new Set((Array.isArray(x.cstyles) ? x.cstyles : []).map(s => s?.id)), it = {}; let at = 0;
    const cs = (Array.isArray(i?.cs) ? i.cs : []).filter(c => Array.isArray(c) && Number.isInteger(c[0]) && Number.isInteger(c[1])).sort((a, b) => a[0] - b[0]).map(([a, b, o]) => { a = Math.max(at, a); b = Math.min(n, b); if (b > a) at = b; return [a, b, { ...(typeof o?.s === 'string' && ids.has(o.s) ? { s: o.s } : {}), ...own(o) }]; });
    put(it, norm(cs)); return it;
  }

  const api = { AUTO, tabs, BOLD, DOTS, INKS, norm, edit, wipe, spans, shift, look, fonts, dropStyle, put, strip, opts, begin, para, pen, dotOps, dotSvg, idml, idmlStyles, cleanBook, cleanItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKRich = api;
})(typeof self !== 'undefined' ? self : this);
