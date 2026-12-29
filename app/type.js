/* 조판: 원고 글을 마스터의 글 영역에 흘려 앉히고 PDF 쪽으로 그린다.
   길이는 mm, 원점은 쪽의 왼쪽 위. 글자 크기와 행간은 pt. */
(function (root) {
  const X = typeof module !== 'undefined' && module.exports ? require('./rich.js') : root.HKRich, N = typeof module !== 'undefined' && module.exports ? require('./note.js') : root.HKNote;
  if (typeof module !== 'undefined' && module.exports) root.HKPhoto = require('./photo.js');
  const HY = typeof module !== 'undefined' && module.exports ? require('./hyphen.js') : root.HKHyphen;
  const MM = 72 / 25.4, PT = 1 / MM;
  /* 정렬. 양끝 맞추기는 마지막 줄을 어디에 두는지로 넷, in과 out은 책등 쪽과 바깥쪽(면에 따라 왼쪽이나 오른쪽이 된다) */
  const ALIGN = ['justify', 'left', 'center', 'right', 'jcenter', 'jright', 'jall', 'in', 'out'], LAST = { justify: 'left', jcenter: 'center', jright: 'right', jall: 'all' };
  const spineward = m => /^(in|out)$/.test(m.align) || Object.values(m.styles || {}).some(s => /^(in|out)$/.test(s.align));
  const NO_START = new Set([..."!%),.:;?]}¢°’”†‡℃〆〉》」』】〕…‥·、。々〜～！％），．：；？］｝"]), NO_END = new Set([..."([{£¥‘“〈《「『【〔（［｛"]);
  const WIDE = /[\u1100-\u11ff\u2e80-\ua4cf\ua960-\ua97f\uac00-\ud7ff\uf900-\ufaff\uff00-\uffef]/;

  /* 글꼴 하나. 글자 폭과 PDF에 적을 글리프 번호를 한 번씩만 찾는다 */
  function face(kit, bytes) {
    const f = kit.create(bytes); if (!f.glyphForCodePoint) throw new Error('ttc');
    const w = new Map(), missing = new Set();
    const adv = ch => { let v = w.get(ch); if (v === undefined) { const g = f.glyphForCodePoint(ch.codePointAt(0)); if (!g.id && ch.trim()) missing.add(ch); w.set(ch, v = g.advanceWidth / f.unitsPerEm); } return v; };
    const cff = f['CFF ']; let map = null; // CID 방식 CFF 글꼴은 글리프 번호 대신 글꼴 안의 CID로 부른다
    if (f.CFF2 && !cff) throw new Error('cff2');
    if (cff && cff.topDict.ROS) { const c = cff.topDict.charset; map = [0]; if (c.glyphs) map.push(...c.glyphs); else if (c.ranges) for (const r of c.ranges) for (let i = 0; i <= r.nLeft; i++) map.push(r.first + i); }
    return { font: f, bytes, adv, missing, cff: !!cff, cid: g => map ? map[g] ?? g : g, has: ch => !!f.glyphForCodePoint(ch.codePointAt(0)).id };
  }

  /* 한 문단을 나눌 수 있는 덩어리로. 줄 머리와 줄 끝에 올 수 없는 문장 부호는 옆 글자에 붙인다 */
  function units(text, byWord, mark) {
    const out = []; let glue = false, open = false, i = 0;
    for (const ch of text) {
      const at = i; i += ch.length;
      if (/\s/.test(ch)) { if (out.length) out[out.length - 1].sp++; glue = open = false; continue; }
      const last = out[out.length - 1], fresh = !last || last.sp > 0, wide = WIDE.test(ch);
      const join = !fresh && (byWord || open || ch === mark || NO_START.has(ch) || (glue && !wide && !NO_END.has(ch)));
      if (join) last.t += ch; else out.push({ t: ch, sp: 0, at });
      open = NO_END.has(ch); glue = !wide && !open;
    }
    return out;
  }

  /* 단락 스타일. 본문은 마스터에 적은 값 그대로이고, 나머지는 본문에서 끌어낸 값 위에 그 마스터에서 고친 값(m.styles)을 얹는다.
     그래서 본문 글꼴을 바꾸면 따로 고치지 않은 소제목도 함께 바뀐다. more는 문단 하나에만 준 속성 */
  const PROPS = ['font', 'size', 'lead', 'track', 'hs', 'align', 'indent', 'left', 'right', 'gap', 'after', 'brk', 'hyph', 'lone', 'ink'];
  const FROM = {
    head: m => ({ size: m.size * 1.25, lead: m.lead * 1.25, gap: m.lead * .5, after: m.lead * .15, indent: 0, align: m.align === 'center' ? 'center' : 'left', keep: true }),
    quote: m => ({ size: m.size * .92, lead: m.lead * .92, gap: m.lead * .5, after: m.lead * .5, indent: 0, left: m.size * 2 * PT }),
    note: m => ({ size: m.size * .8, lead: m.lead * .8, gap: m.lead * .25, after: m.lead * .25, indent: 0, align: 'left' }),
  };
  /* 새 기본 조판(v 2)의 스타일. 앞뒤 간격을 행간의 배수로 두어 어디에 놓여도 본문 줄이 어긋나지 않는다.
     인용은 글 영역의 1/4쯤 깊게 들이고 본문과 결이 다른 글꼴로 앉힌다 */
  const BOLD = { nm: 'nmb', pl: 'plb' }, OTHER = { nm: 'pl', pl: 'nm', ng: 'nm' }, FROM2 = {
    head: m => ({ font: BOLD[m.font] || m.font, size: m.size, lead: m.lead, gap: m.lead, after: 0, indent: 0, align: m.align === 'center' ? 'center' : 'left', keep: true }),
    quote: m => ({ font: OTHER[m.font] || m.font, size: m.size, lead: m.lead, gap: m.lead, after: m.lead, indent: 0, left: Math.round((m.R?.[0]?.w || 80) * .23 * 2) / 2 }),
    note: m => ({ font: m.font === 'nm' ? 'pl' : m.font, size: Math.round(m.size * 7.6) / 10, lead: m.lead * .75, gap: m.lead * .25, after: 0, indent: 0, align: 'left' }),
  };
  /* 각주와 자동 차례의 두 단계 */
  const MORE = {
    foot: m => { const size = Math.round(Math.min(8, m.size * .78) * 10) / 10; return { size, lead: Math.round(size * 15.5) / 10, gap: 0, after: 0, indent: 0, left: 0, right: 0, align: LAST[m.align] ? 'justify' : 'left' }; },
    toc: m => ({ font: BOLD[m.font] || m.font, size: m.size, lead: m.lead, gap: m.lead * .5, after: 0, indent: 0, align: 'left', brk: 'word' }),
    toc2: m => ({ size: m.size, lead: m.lead, gap: 0, after: 0, indent: 0, left: Math.round(m.size * PT * 12) / 10, align: 'left', brk: 'word' }),
  };
  Object.assign(FROM, MORE); Object.assign(FROM2, MORE);
  /* 글자에 쓸 수 있는 잉크: [이름, 화면 색, CMYK] */
  const INK = { k: ['먹', '#1a1a1c', [0, 0, 0, 100]], k3: ['옅은 먹', '#bdbdc2', [0, 0, 0, 30]], navy: ['남색', '#22349b', [100, 90, 0, 0]], green: ['네온그린', '#39e01c', [65, 0, 100, 0]], blue: ['네온블루', '#12a5f5', [75, 15, 0, 0]], pink: ['분홍', '#f43fb0', [0, 85, 0, 0]], red: ['빨강', '#f03a37', [0, 92, 85, 0]], white: ['흰색', '#ffffff', [0, 0, 0, 0]] };
  const inkCss = i => (INK[i] || INK.k)[1], inkCmyk = i => (INK[i] || INK.k)[2];
  function styleOf(m, id = 'body', more) {
    const s = { hs: 100, left: 0, right: 0, after: 0, keep: false, ink: 'k', hyph: 'off', lone: 'off' }; for (const k of PROPS) if (m[k] !== undefined) s[k] = m[k];
    if (id !== 'body') Object.assign(s, (m.v === 2 ? FROM2 : FROM)[id]?.(m), m.styles?.[id]);
    if (more) for (const k of PROPS) if (more[k] !== undefined) s[k] = more[k];
    return s;
  }
  /* 원고의 한 줄이 쓰는 스타일 이름. 고른 스타일이 없으면 '# '로 시작하는 줄은 소제목 */
  const HASH = /^#{1,3}\s+/, nameOf = (raw, p) => p?.s || (HASH.test(raw) ? 'head' : 'body');

  const frames = (m, side, w) => side === 'R' ? m.R : m.mirror ? m.R.map(f => ({ ...f, x: w - f.x - f.w })) : m.L;
  /* 글 상자에서 안쪽 여백(m.pad)을 뺀, 글이 실제로 앉는 자리 */
  const area = (m, f) => { const p = m.pad || 0; return p ? { x: f.x + p, y: f.y + p, w: Math.max(0, f.w - 2 * p), h: Math.max(0, f.h - 2 * p) } : f; }, areas = (m, side, w) => frames(m, side, w).map(f => area(m, f));
  const grid = (m, f) => ({ rows: Math.max(0, Math.floor((f.h - m.size * PT) / (m.lead * PT) + 1e-6) + 1), cols: Math.max(0, Math.floor(f.w / (m.size * PT * (1 + m.track / 100)) + 1e-6)) });

  /* text를 쪽마다 앉힌다. masterAt(k): k번째 쪽의 마스터, sideAt(k): 'L'|'R', face(m): 글꼴
     줄은 영역 안의 자리(mm)로 돌려주므로, 대칭인 쪽은 어느 쪽에 놓여도 그대로 쓴다.
     holes(k): k번째 쪽에서 글이 피할 네모들(쪽 안의 mm). 줄마다 남은 자리 가운데 가장 넓은 곳에 앉히고, 다섯 자가 안 들어가면 한 행간씩 내려간다 */
  function compose(text, { masterAt, sideAt, faceOf, w, limit = Infinity, ps = {}, holes = () => [], rich, trace }) {
    const pages = [{ lines: [] }], paras = text.replace(/\r\n?/g, '\n').replace(/\s+$/, '').split('\n');
    let k = 0, fi = 0, y = 0, m = masterAt(0), fr = areas(m, sideAt(0), w), dead = 0, over = false, hs = holes(0); const starts = [], Q = X.begin(rich), foot = Q?.fn && N.feet(Q, { styleOf, compose, faceOf }); let next = 0;
    // 곁 상자: 마스터의 m.sb번 영역은 본문이 흐르지 않고 그 쪽의 각주가 앉는다
    const sbOf = () => Number.isInteger(m.sb) && m.sb >= 0 && m.sb < fr.length && fr.length > 1 ? m.sb : -1; let sb = sbOf(); if (sb === 0) fi = 1;
    const fopen = () => foot?.open(m, sb >= 0 ? fr[sb] : low(fr[fi]), sb >= 0), fclose = () => foot?.close(pages[k].lines, sb >= 0 ? sb : fi);
    const page = () => {
      fclose();
      dead = pages[k].lines.length ? 0 : dead + 1;
      if (k + 1 >= limit || dead > 40 || k > 3000) { over = true; return false; }
      k++; fi = 0; y = 0; m = masterAt(k); fr = areas(m, sideAt(k), w); hs = holes(k); sb = sbOf(); if (sb === 0) fi = 1; pages.push({ lines: [] }); fopen(); return true;
    };
    // 각주는 영역 아래 끝에 걸친 이미지의 위에 놓는다
    const low = f => { let h = f?.h; for (const q of f ? hs : []) if (q.x < f.x + f.w && q.x + q.w > f.x && q.y + q.h > f.y + f.h - 2 * m.lead * PT && q.y - f.y > 4 * m.lead * PT) h = Math.min(h, q.y - f.y); return f && h < f.h ? { ...f, h } : f; };
    const skip = () => { const nx = fi + 1 === sb ? fi + 2 : fi + 1; if (nx >= fr.length) return page(); if (sb < 0) foot?.close(pages[k].lines, fi); fi = nx; y = 0; if (sb < 0) foot?.open(m, low(fr[fi])); return true; }; // 다음 영역으로
    /* 글상자 안의 세로 자리(m.va). 각주는 제자리에 두고, 이미지를 피해 앉은 쪽은 줄 길이가 어긋나므로 그대로 둔다. 고르게 벌리기는 글이 다음 상자로 이어진 상자에서만 */
    function settle(p, m, q) {
      if (!m.va || m.va === 'top' || holes(q).length) return; const fr = areas(m, sideAt(q), w), last = Math.max(-1, ...p.lines.filter(l => !l.fn).map(l => l.f)), end = q === pages.length - 1;
      fr.forEach((f, i) => {
        if (m.sb === i) return; const l = p.lines.filter(l => l.f === i && !l.fn); if (!l.length) return; const low = Math.min(f.h, ...p.lines.filter(l => l.f === i && l.rule).map(l => l.y - m.lead * PT * .4)), free = low - Math.max(...l.map(l => l.y + l.size * PT * .14)); if (free <= 0) return;
        const ys = [...new Set(l.map(l => l.y))].sort((a, b) => a - b); for (const r of l) r.y += m.va === 'center' ? free / 2 : m.va === 'bottom' ? free : end && i === last || ys.length < 2 ? 0 : free * ys.indexOf(r.y) / (ys.length - 1);
      });
    }
    fopen();
    // 다음 줄이 들어갈 영역 찾기. need는 이어서 들어가야 할 높이(소제목 다음 줄까지)
    let ladder = 0; // 하이픈으로 끝난 줄이 잇달아 몇인지. 셋까지만
    const slot = (f, tall, least) => { let l = [[0, f.w]]; for (const q of hs) if (q.y < f.y + y + tall - 1e-6 && q.y + q.h > f.y + y + 1e-6) l = l.flatMap(([a, b]) => [[a, Math.min(b, q.x - f.x)], [Math.max(a, q.x + q.w - f.x), b]].filter(r => r[1] - r[0] > .01)); const b = l.reduce((a, r) => r[1] - r[0] > a[1] - a[0] + 1e-6 ? r : a, [0, 0]); return b[1] - b[0] >= Math.min(f.w, least) - 1e-6 ? { x: b[0], w: b[1] - b[0] } : null; };
    const room = (size, need, lead) => { while (true) { const f = fr[fi]; if (f && f.w > 1 && y + size * PT + need <= (foot?.used && sb < 0 ? low(f).h - foot.used : f.h) + 1e-6) { const s = hs.length ? slot(f, size * PT, size * PT * 5) : { x: 0, w: f.w }; if (s) return s; y += lead * PT; continue; } if (!skip()) return null; } };
    for (let at = 0; at < paras.length; at++) {
      let raw = paras[at]; const own = ps[at], base = next; next += raw.length + 1;
      if (/^-{3,}\s*$/.test(raw)) { if (!page()) break; continue; }
      const sid = nameOf(raw, own), full = raw.length; raw = raw.replace(HASH, ''); const cutLen = raw.length, R = Q && X.para(Q, raw, base + full - raw.length, sid); if (R) raw = R.text;
      if (!raw.trim()) { starts[at] = k; if (y > 0) y += m.lead * PT; continue; }
      let S = styleOf(m, sid, own), i = 0, first = true, was = m; const us = units(raw, S.brk === 'word', R?.refs && N.MARK);
      if (y > 0) y += S.gap * PT;
      // 외톨이 줄 막기: 문단의 첫 줄만 아래에 남거나 끝 줄만 다음 상자로 넘어가지 않게 두 줄씩 붙인다
      const lone = S.lone === 'on', placed = []; let box = null, pulled = null;
      const after = () => { let q = at + 1; while (q < paras.length && !paras[q].trim()) q++; return paras[q] !== undefined && styleOf(m, nameOf(paras[q], ps[q]), ps[q]).lone === 'on'; };
      /* 문단이 한 줄로 끝나는지. 첫 줄이나 마지막 줄 앞에서만 본다 */
      const fits = (w, head, from = i, us0 = us) => { const em = S.size * PT, hs = S.hs / 100, tr = S.track / 100, A = faceOf(S), pen = R && X.pen(R, S, faceOf), W = w - S.left - S.right - (pen ? pen.room : 0) - (head && (LAST[S.align] || S.align === 'left') ? S.indent * em : 0); let v = 0; for (let q = from; q < us0.length; q++) { if (pen) v += pen.wd(us0[q].t, us0[q].at); else for (const c of us0[q].t) v += (A.adv(c) + tr) * em * hs; if (v - tr * em * hs > W + 1e-6) return false; v += us0[q].sp * (A.adv(' ') + tr) * em * hs; } return true; };
      while (i < us.length) {
        const f = room(S.size, S.keep && first ? m.lead * PT * (1.4 + after()) : lone && first && y > 0 && fr[fi] && !fits(fr[fi].w, true) ? S.lead * PT : 0, S.lead); if (!f) break;
        const now = `${k}:${fi}`; if (lone && box && box !== now && fits(f.w)) { // 끝 줄만 넘어왔다. 앞 상자의 줄을 데려온다
          const l = placed.filter(p => p.box === box), go = l.findLastIndex(p => !fits(f.w, p.first, p.i, p.us)), all = l[0]?.first, take = go < 0 ? [] : go > 1 || go === 1 && !all && l.length > 3 ? l.slice(go) : all ? l : [], here = pages[take[0]?.k]?.lines;
          if (take.length && !take[0].top && !take.some(p => p.ref) && pulled !== now) { for (const p of take) { here.splice(here.indexOf(p.line), 1); placed.pop(); } i = take[0].i; us.splice(0, us.length, ...take[0].us); ladder = take[0].ladder; first = take[0].first; pulled = now; box = null; y = 0; continue; }
        }
        box = now;
        if (m !== was) { S = styleOf(m, sid, own); was = m; } if (first) starts[at] = k;
        const size = S.size, em = size * PT, hs = S.hs / 100, tr = S.track / 100, A = faceOf(S), pen = R && X.pen(R, S, faceOf), wd = pen ? pen.wd : t => { let v = 0; for (const c of t) v += A.adv(c) + tr; return v * em * hs; }, spw = (A.adv(' ') + tr) * em * hs;
        const ind = S.left + (first && (LAST[S.align] || S.align === 'left') ? S.indent * em : 0), W = Math.max(.1, f.w - ind - S.right - (pen ? pen.room : 0));
        const was0 = lone && us.slice(); const run = []; let x = 0, j = i, halved = null;
        while (j < us.length) {
          const uw = wd(us[j].t, us[j].at), gap = run.length ? run[run.length - 1].sp * spw : 0;
          if (x + gap + uw - tr * em > W + 1e-6) {
            // 하이픈 넣기: 들어가는 만큼만 남기고 나머지는 다음 줄로. 뒤에 붙는 '-'는 원고에 없는 글자라 자리(at)를 옮기지 않는다
            const u = us[j], cut = S.hyph === 'on' && ladder < 3 ? HY.cuts(u.t).reverse().find(q => x + gap + wd(u.t.slice(0, q), u.at) + (A.adv('-') + tr) * em * hs - tr * em * hs <= W + 1e-6) : 0;
            if (cut) { halved = u; const v = wd(u.t.slice(0, cut), u.at) + (A.adv('-') + tr) * em * hs; x += gap; run.push({ t: u.t.slice(0, cut) + '-', sp: 0, x, w: v, at: u.at }); x += v; us.splice(j, 1, { ...u, t: u.t.slice(0, cut), sp: 0 }, { ...u, t: u.t.slice(cut), at: u.at + cut }); j++; }
            break;
          }
          x += gap; run.push({ t: us[j].t, sp: us[j].sp, x, w: uw, at: us[j].at }); x += uw; j++;
        }
        if (!run.length) { // 한 덩어리가 한 줄보다 길면 글자에서 끊는다
          const cs = [...us[j].t], a0 = us[j].at; let n = 0, v = 0, p = a0; while (n < cs.length && (n === 0 || v + wd(cs[n], p) <= W)) { v += wd(cs[n], p); p += cs[n++].length; }
          if (n < cs.length) us.splice(j, 1, { t: cs.slice(0, n).join(''), sp: 0, at: a0 }, { t: cs.slice(n).join(''), sp: us[j].sp, at: p });
          run.push({ t: us[j].t, sp: us[j].sp, x: 0, w: v, at: a0 }); x = v; j++;
        }
        if (R?.refs) { const n = foot.refs(R, run); if (n.length && !foot.take(n, y + em, y > 0)) { if (halved) us.splice(j - 1, 2, halved); if (!skip()) break; continue; } } // 주가 들어갈 자리가 없으면 줄을 다음 영역으로
        const mark = lone && { k, box, i, first, ladder, us: was0, top: y === 0, ref: !!R?.refs && run.some(r => r.t.includes(N.MARK)) }; ladder = halved ? ladder + 1 : 0;
        x -= tr * em * hs; // 마지막 글자 뒤의 자간은 폭에 넣지 않는다
        // 양끝 맞추기: 낱말 사이를 먼저 벌리고, 반 글자를 넘는 몫은 자간으로 나눈다
        let extra = W - x, char = 0, space = 0; const segs = [];
        const flat = S.align === 'in' || S.align === 'out' ? (S.align === 'in') === (sideAt(k) === 'R') ? 'left' : 'right' : LAST[S.align] || S.align, justify = LAST[S.align] && (j < us.length || flat === 'all') && extra > 0;
        if (justify) {
          let sp = 0, n = 0; run.forEach((r, q) => { n += [...r.t].length; if (q < run.length - 1) sp += r.sp; }); n += sp;
          space = sp ? Math.min(extra / sp, em * .5) : 0; if (n > 1) char = Math.max(0, extra - space * sp) / (n - 1);
        }
        let px = f.x + ind + (justify ? 0 : flat === 'center' ? extra / 2 : flat === 'right' ? extra : 0), t = '', sx = px, sa = 0;
        run.forEach((r, q) => {
          if (!t) sa = r.at; t += r.t; px += r.w + [...r.t].length * char;
          if (r.sp || q === run.length - 1) { segs.push(pen || trace === 'src' ? { t, x: sx, at: sa } : { t, x: sx }); px += r.sp * (spw + space + char); t = ''; sx = px; }
        });
        pages[k].lines.push({ f: fi, y: y + em * .86, size, tc: tr * size + char * MM / hs, hs: S.hs, segs: !pen ? segs : pen.room && j === us.length ? pen.tail(pen.cut(segs, char, trace), px, f.x + f.w - S.right) : pen.cut(segs, char, trace), font: S.font, ink: S.ink, ...(trace ? { at: us[i].at } : {}), ...(trace === 'src' ? { src: base + full - (R ? cutLen : raw.length) } : {}) });
        if (mark) { mark.line = pages[k].lines.at(-1); placed.push(mark); if (placed.length > 6) placed.shift(); }
        y += S.lead * PT; i = j; first = false;
      }
      if (over) break;
      y += S.after * PT;
    }
    if (foot) { while (!over && foot.rest() && skip()); fclose(); }
    for (let q = 0; q < pages.length; q++) settle(pages[q], masterAt(q), q);
    return { pages, over, empty: over && dead > 40, starts };
  }

  /* 쪽 목록 → PDF. page: { lines, master, side, label, head, num, pics }
     pics는 [이미지, 캡션]들이고 photo(d, 파일 이름)이 그림을 넣고 이름표를 돌려준다.
     num은 글이 없는 쪽 한가운데에 찍는 가제본용 쪽번호 */
  async function draw(PDFLib, faceOf, pages, w, h, photo) {
    const { PDFDocument, PDFName } = PDFLib, d = await PDFDocument.create(), ctx = d.context, b = 3;
    const helv = await (typeof module !== 'undefined' && module.exports ? require('./latin.js') : root.HKLatin).embed(PDFLib, d), used = new Map(), F = v => (Math.round(v * 1e4) / 1e4).toString();
    const need = m => {
      if (used.has(m.font)) return; const A = faceOf(m), chars = new Map();
      used.set(m.font, { ref: ctx.nextRef(), A, chars, enc: t => { let s = ''; for (const c of t) { let q = chars.get(c); if (!q) { const gid = A.font.glyphForCodePoint(c.codePointAt(0)).id; chars.set(c, q = { gid, cid: A.cid(gid), w: A.adv(c) }); q.hex = q.cid.toString(16).padStart(4, '0'); } s += q.hex; } return s; } });
    };
    const sigs = [];
    for (const p of pages) {
      const pg = d.addPage([(w + 2 * b) * MM, (h + 2 * b) * MM]), ops = [], m = p.master, Fs = {};
      pg.setTrimBox(b * MM, b * MM, w * MM, h * MM); pg.setBleedBox(0, 0, (w + 2 * b) * MM, (h + 2 * b) * MM);
      const at = (x, y) => `${F((x + b) * MM)} ${F((h - y + b) * MM)}`;
      const text = (font, size, tc, x, y, t, hs = 100) => { const u = used.get(font), n = 'F' + [...used.keys()].indexOf(font); Fs[n] = u.ref; ops.push(`BT /${n} ${F(size)} Tf ${F(tc)} Tc ${hs === 100 ? '' : `${F(hs)} Tz `}${at(x, y)} Td <${u.enc(t)}> Tj ${hs === 100 ? '' : '100 Tz '}ET`); };
      const Xs = {}, pics = []; for (const [q, cap] of p.pics || []) { const ref = q.box ? null : await photo(d, q.f); if (ref) { Xs['P' + q.f] = ref; ops.push(root.HKPhoto.ops(q, 'P' + q.f, at, F)); } if (cap) pics.push(cap); }
      if (p.lines?.length || p.pics?.length) {
        const paint = i => { if (i === paint.on) return; paint.on = i; ops.push(`${inkCmyk(i).map(v => F(v / 100)).join(' ')} k`); };
        const fr = areas(m, p.side, w);
        const put = (l, f) => { need(l); paint(l.ink || 'k'); if (l.rule) ops.push(`${at(f.x, f.y + l.y)} ${F(l.rule[0] * MM)} ${F(l.rule[1] * MM)} re f`); for (const s of l.segs) { if (s.font) need(s); const ink = s.ink || l.ink || 'k'; paint(ink); if (s.heavy) ops.push(`${inkCmyk(ink).map(v => F(v / 100)).join(' ')} K ${F(s.heavy)} w 2 Tr`); text(s.font || l.font, s.size || l.size, s.tc ?? l.tc, f.x + s.x, f.y + l.y - (s.up || 0), s.t, l.hs); if (s.heavy) ops.push('0 Tr'); if (s.dot) ops.push(...X.dotOps(s, f.x, f.y + l.y, inkCmyk(ink), at)); } };
        for (const c of pics) for (const l of c.lines) put(l, c); for (const l of p.lines || []) put(l, fr[l.f]);
        const line = m.folio === 'none' ? null : folio(m, p, w, h);
        for (const q of line || []) { need(q); paint(q.ink); const A = used.get(q.font).A, wd = [...q.t].reduce((a, c) => a + A.adv(c), 0) * q.size * PT; text(q.font, q.size, 0, q.x - (q.a === 'r' ? wd : q.a === 'c' ? wd / 2 : 0), q.y, q.t); }
      } else if (p.num) {
        const z = Math.min(w, h) * MM * .3, tw = helv.widthOfTextAtSize(p.num, z) * PT; Fs.H = helv.ref;
        ops.push('0 0 0 .75 k', `BT /H ${F(z)} Tf ${at((w - tw) / 2, h / 2 + z * .34 * PT)} Td (${p.num}) Tj ET`);
      }
      sigs.push(hash(ops.join('\n') + w + 'x' + h));
      pg.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(ops.join('\n')))); pg.node.set(PDFName.of('Resources'), ctx.obj({ Font: Fs, ...(p.pics?.length ? { XObject: Xs } : {}) }));
    }
    for (const u of used.values()) embed(PDFLib, ctx, u);
    return { bytes: await d.save(), sigs };
  }

  /* 글꼴 심기. 트루타입은 쓴 글자의 윤곽만 남기고(번호는 그대로), CFF 글꼴은 통째로 넣는다 */
  function embed(PDFLib, ctx, { ref, A, chars }) {
    const { PDFName, PDFRawStream } = PDFLib, f = A.font, k = 1000 / f.unitsPerEm, tag = 'HKMAAA+' + (f.postscriptName || 'Font').replace(/[^\w-]/g, ''), all = [...chars].filter(q => q[1].gid).sort((a, b) => a[1].cid - b[1].cid);
    let file;
    if (A.cff) { A.packed = A.packed || ctx.flateStream(table(A.bytes, 'CFF ')).contents; file = PDFRawStream.of(ctx.obj({ Subtype: 'CIDFontType0C', Filter: 'FlateDecode', Length: A.packed.length }), A.packed); }
    else { const t = subset(A.bytes, all.map(q => q[1].gid)); file = ctx.flateStream(t, { Length1: t.length }); }
    const box = f.bbox, desc = ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: tag, Flags: 4, FontBBox: [box.minX, box.minY, box.maxX, box.maxY].map(v => v * k), ItalicAngle: f.italicAngle || 0, Ascent: f.ascent * k, Descent: f.descent * k, CapHeight: (f.capHeight || f.ascent) * k, StemV: 80, [A.cff ? 'FontFile3' : 'FontFile2']: ctx.register(file) }));
    const W = []; for (const [, q] of all) W.push(q.cid, [Math.round(q.w * 1000)]);
    const u16 = c => [...Array(c.length)].map((_, i) => c.charCodeAt(i).toString(16).padStart(4, '0')).join(''), maps = [];
    for (let i = 0; i < all.length; i += 100) { const part = all.slice(i, i + 100); maps.push(`${part.length} beginbfchar\n${part.map(([c, q]) => `<${q.hex}> <${u16(c)}>`).join('\n')}\nendbfchar`); }
    const uni = ctx.register(ctx.flateStream(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /HK def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${maps.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`));
    const str = t => PDFLib.PDFString.of(t);
    const cid = ctx.register(ctx.obj({ Type: 'Font', Subtype: A.cff ? 'CIDFontType0' : 'CIDFontType2', BaseFont: tag, CIDSystemInfo: { Registry: str('Adobe'), Ordering: str('Identity'), Supplement: 0 }, FontDescriptor: desc, DW: 1000, W, ...(A.cff ? {} : { CIDToGIDMap: 'Identity' }) }));
    ctx.assign(ref, ctx.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: tag, Encoding: 'Identity-H', DescendantFonts: [cid], ToUnicode: uni }));
  }
  function table(bytes, tag) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0, n = v.getUint16(4); i < n; i++) { const p = 12 + i * 16; if (String.fromCharCode(...bytes.subarray(p, p + 4)) === tag) return bytes.slice(v.getUint32(p + 8), v.getUint32(p + 8) + v.getUint32(p + 12)); }
  }
  function subset(bytes, gids) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), T = {};
    for (let i = 0, n = v.getUint16(4); i < n; i++) { const p = 12 + i * 16; T[String.fromCharCode(...bytes.subarray(p, p + 4))] = [v.getUint32(p + 8), v.getUint32(p + 12)]; }
    const N = v.getUint16(T.maxp[0] + 4), long = v.getInt16(T.head[0] + 50), loc = g => T.glyf[0] + (long ? v.getUint32(T.loca[0] + g * 4) : v.getUint16(T.loca[0] + g * 2) * 2), keep = new Set([0]), todo = [0, ...gids];
    while (todo.length) { // 겹글자가 끌어다 쓰는 부품 글자도 함께 남긴다
      const g = todo.pop(); keep.add(g); let p = loc(g); if (loc(g + 1) === p || v.getInt16(p) >= 0) continue;
      p += 10; let fl; do { fl = v.getUint16(p); const c = v.getUint16(p + 2); if (!keep.has(c)) todo.push(c); p += 4 + (fl & 1 ? 4 : 2) + (fl & 8 ? 2 : fl & 64 ? 4 : fl & 128 ? 8 : 0); } while (fl & 32);
    }
    const loca = new DataView(new ArrayBuffer((N + 1) * 4)), parts = []; let at = 0;
    for (let g = 0; g < N; g++) { loca.setUint32(g * 4, at); if (keep.has(g)) { const d = bytes.subarray(loc(g), loc(g + 1)); parts.push([at, d]); at += (d.length + 3) & ~3; } }
    loca.setUint32(N * 4, at);
    const glyf = new Uint8Array(at); parts.forEach(([p, d]) => glyf.set(d, p));
    const cut = t => bytes.slice(T[t][0], T[t][0] + T[t][1]), head = cut('head'); head[50] = 0; head[51] = 1;
    const list = ['cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'prep'].filter(t => T[t] || t === 'loca').map(t => [t, t === 'glyf' ? glyf : t === 'loca' ? new Uint8Array(loca.buffer) : t === 'head' ? head : cut(t)]);
    let pos = 12 + list.length * 16; const out = new Uint8Array(pos + list.reduce((a, [, d]) => a + ((d.length + 3) & ~3), 0)), o = new DataView(out.buffer), e = Math.floor(Math.log2(list.length));
    o.setUint32(0, 0x10000); o.setUint16(4, list.length); o.setUint16(6, 16 << e); o.setUint16(8, e); o.setUint16(10, list.length * 16 - (16 << e));
    list.forEach(([t, d], i) => { const p = 12 + i * 16; out.set(d, pos); for (let q = 0; q < 4; q++) out[p + q] = t.charCodeAt(q); let sum = 0; for (let q = 0; q < d.length; q += 4) sum = (sum + ((d[q] << 24 | d[q + 1] << 16 | d[q + 2] << 8 | d[q + 3]) >>> 0)) >>> 0; o.setUint32(p + 4, sum); o.setUint32(p + 8, pos); o.setUint32(p + 12, d.length); pos += (d.length + 3) & ~3; });
    return out;
  }
  /* 쪽번호와 면주 자리. a는 맞춤(l, c, r), y는 글자 밑줄. 쪽번호가 커도 면주는 본문보다 작게 둔다 */
  function folio(m, p, w, h) {
    const right = p.side === 'R', outer = right !== (m.folio === 'inner'), y = h - m.fy, out = [], hs = m.v === 2 ? Math.min(m.fs, Math.round(m.size * 8) / 10) : m.fs;
    const no = (x, a) => p.label && out.push({ t: p.label, x, y, a, no: true, size: m.fs, font: m.ff || m.font, ink: m.fi || 'k' }), head = (x, a) => p.head && out.push({ t: p.head, x, y, a, size: hs, font: m.font, ink: m.ink || 'k' });
    if (m.folio === 'center') { no(w / 2, 'c'); head(right ? w - m.fx : m.fx, right ? 'r' : 'l'); return out; }
    const x = outer ? w - m.fx : m.fx, a = outer ? 'r' : 'l', wide = p.label ? p.label.length * m.fs * PT * .6 + Math.min(m.fs, 12) * PT * 1.6 : 0;
    no(x, a); head(outer ? x - wide : x + wide, a);
    return out;
  }
  function hash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = a * 33 ^ c; b = b * 31 ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; }

  /* ---------- 원고 파일 ---------- */
  /* docx와 hwpx는 둘 다 zip 안의 XML이다. 문단 글자만 꺼낸다 */
  async function unzip(bytes, want, raws) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; let e = bytes.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
    for (let i = 0; i < n; i++) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl));
      if (want.test(name)) {
        const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = bytes.subarray(s, s + size);
        out.push([name, raws ? (how ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw) : how ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw)]);
      }
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return out.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
  }
  async function manuscript(name, bytes) {
    if (/\.(docx|hwpx)$/i.test(name)) {
      const parts = await unzip(bytes, /\.docx$/i.test(name) ? /^word\/document\.xml$/ : /^Contents\/section\d+\.xml$/); if (!parts.length) throw new Error('empty');
      return parts.map(([, x]) => {
        const doc = new DOMParser().parseFromString(x, 'application/xml'), out = [];
        for (const p of doc.getElementsByTagNameNS('*', 'p')) {
          if (!/word|hancom|hwpml/.test(p.namespaceURI)) continue;
          let t = ''; const near = n => { while (n && !(n.localName === 'p' && n.namespaceURI === p.namespaceURI)) n = n.parentNode; return n; };
          for (const q of p.getElementsByTagNameNS(p.namespaceURI, '*')) { if (near(q) !== p) continue; if (q.localName === 't') t += q.textContent; else if (q.localName === 'tab' && q.parentNode.localName !== 'tabs') t += ' '; else if (q.localName === 'br' || q.localName === 'lineBreak') t += '\n'; }
          out.push(t);
        }
        return out.join('\n');
      }).join('\n').trim();
    }
    if (/\.(hwp|doc|rtf|pages)$/i.test(name)) throw new Error('kind');
    let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { t = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'euc-kr').decode(bytes); }
    return t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  }

  const api = { unzip, MM, PT, INK, inkCss, inkCmyk, PROPS, ALIGN, spineward, styleOf, nameOf, face, units, frames, area, areas, grid, compose, draw, folio, manuscript };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Type = api;
})(typeof self !== 'undefined' ? self : this);
