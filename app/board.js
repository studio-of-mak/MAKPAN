/* 페이지네이션 판에 놓는 것: 글 상자, 메모, 도형, 선, 곡선, 프레임. 값을 다듬는 일과 그리는 일만 하고, 손대기는 app.js가 맡는다.
   { id, k 종류, x, y, w, h, t 글, size, bold, al 정렬, aw 글 길이에 맞춘 폭, c 선·글자 색, f 채움(''이면 없음), sw 선 굵기, name, hide, lock, g 묶음, gn 묶음 이름, p 곡선의 점 [x, y, 앞 손잡이 x, y, 뒤 손잡이 x, y], end 닫힘 }
   선과 화살표의 w, h는 시작점에서 끝점까지의 거리라 음수일 수 있다. 배열의 뒤가 위에 놓이고, 프레임은 언제나 카드 뒤에 깔린다 */
(function (root) {
  const NAMES = { frame: '프레임', text: '글 상자', note: '메모', rect: '사각형', oval: '원', line: '선', arrow: '화살표', path: '곡선' }, LINE = ['line', 'arrow'], WORDS = ['text', 'note'];
  const num = (v, d, a, b) => Number.isFinite(+v) && v !== '' && v !== null ? Math.min(b, Math.max(a, +v)) : d, r1 = v => Math.round(v * 10) / 10, far = 1e6;
  function clean(list) {
    const ids = new Set(), okId = v => /^[a-z0-9]{1,12}$/.test(v), hex = (c, d) => /^#[0-9a-f]{6}$/.test(c) ? c : d, out = [];
    for (const q of (Array.isArray(list) ? list : []).slice(0, 5000)) {
      if (!q || !Object.hasOwn(NAMES, q.k)) continue; let id = okId(q.id) && !ids.has(q.id) ? q.id : ''; while (!id || ids.has(id)) id = Math.random().toString(36).slice(2, 9) || 'o'; ids.add(id); const ln = LINE.includes(q.k);
      const o = { id, k: q.k, x: num(q.x, 0, -far, far), y: num(q.y, 0, -far, far), w: num(q.w, 100, ln ? -far : 1, far), h: num(q.h, 100, ln ? -far : 1, far), t: typeof q.t === 'string' ? q.t.slice(0, 20000) : '', size: num(q.size, 24, 4, 800), bold: !!q.bold, al: ['left', 'center', 'right'].includes(q.al) ? q.al : 'left', aw: !!q.aw, c: hex(q.c, '#ffffff'), f: q.f === '' ? '' : hex(q.f, ''), sw: num(q.sw, 3, 0, 200), name: typeof q.name === 'string' ? q.name.slice(0, 100) : '', hide: !!q.hide, lock: !!q.lock, g: okId(q.g) ? q.g : '', gn: typeof q.gn === 'string' ? q.gn.slice(0, 100) : '' };
      if (q.k === 'path') { o.p = (Array.isArray(q.p) ? q.p : []).slice(0, 2000).filter(a => Array.isArray(a) && a.length === 6 && a.every(Number.isFinite)); o.end = !!q.end; if (o.p.length < 2) continue; }
      out.push(o);
    }
    return out;
  }
  const box = o => [Math.min(o.x, o.x + o.w), Math.min(o.y, o.y + o.h), Math.abs(o.w), Math.abs(o.h)];
  const union = l => { if (!l.length) return null; const b = l.map(box), x = Math.min(...b.map(q => q[0])), y = Math.min(...b.map(q => q[1])); return [x, y, Math.max(...b.map(q => q[0] + q[2])) - x, Math.max(...b.map(q => q[1] + q[3])) - y]; };
  /* 점들로 곡선의 길을 만든다 */
  function curve(p, end) { if (!p.length) return ''; const seg = (a, b) => `C${r1(a[4])} ${r1(a[5])} ${r1(b[2])} ${r1(b[3])} ${r1(b[0])} ${r1(b[1])}`; return `M${r1(p[0][0])} ${r1(p[0][1])}` + p.slice(1).map((q, i) => seg(p[i], q)).join('') + (end ? seg(p.at(-1), p[0]) + 'Z' : ''); }
  /* 곡선이 실제로 닿는 네모. 손잡이까지 넣으면 상자가 헐렁해진다 */
  function reach(p, end) { const X = [], Y = [], n = p.length; for (let i = 0; i < n - (end ? 0 : 1); i++) { const a = p[i], b = p[(i + 1) % n]; for (let k = 0; k <= 24; k++) { const t = k / 24, u = 1 - t, f = j => u ** 3 * a[j] + 3 * u * u * t * a[4 + j] + 3 * u * t * t * b[2 + j] + t ** 3 * b[j]; X.push(f(0)); Y.push(f(1)); } } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }
  /* 판의 자리로 적힌 점들을 곡선 하나로: x, y를 네모의 왼쪽 위로 옮기고 점은 거기서부터 잰다 */
  function pathOf(p, end) { const [a, b, c, d] = reach(p, end); return { x: r1(a), y: r1(b), w: Math.max(1, r1(c - a)), h: Math.max(1, r1(d - b)), end, p: p.map(q => q.map((v, i) => r1(v - (i % 2 ? b : a)))) }; }
  function shape(o) {
    const { w, h } = o, s = o.sw / 2;
    if (o.k === 'oval') return `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z`; if (o.k === 'path') return curve(o.p, o.end); if (o.k === 'line') return `M0 0L${w} ${h}`;
    if (o.k === 'arrow') { const L = Math.hypot(w, h) || 1, a = Math.min(L * .5, Math.max(9, o.sw * 4)), ux = w / L, uy = h / L, bx = w - ux * a, by = h - uy * a; return `M0 0L${w} ${h}M${r1(bx - uy * a * .6)} ${r1(by + ux * a * .6)}L${w} ${h}L${r1(bx + uy * a * .6)} ${r1(by - ux * a * .6)}`; }
    if (o.k === 'note') { const r = Math.min(16, h / 2, w / 2), t = Math.min(16, w / 3); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r + t}L${r * .6} ${h + t}V${h - r * .25}Q0 ${h - r * .5} 0 ${h - r}V${r}Q0 0 ${r} 0Z`; }
    return `M0 0H${w}V${h}H0Z`;
  }
  const FONT = 'Pretendard,"Apple SD Gothic Neo","Noto Sans KR",sans-serif', LEAD = 1.35, PAD = { text: 4, note: 14 };
  /* 화면의 줄바꿈처럼: 띄어쓰기에서 나누고, 한 낱말이 폭보다 길면 글자에서 나눈다 */
  function wrap(g, t, room) {
    const out = []; for (const line of t.split('\n')) { let s = ''; for (const w of line.match(/\s+|\S+/g) || ['']) { if (g.measureText(s + w.trimEnd()).width <= room || !s && !w.trim()) { s += w; continue; } if (/^\s/.test(w)) { s += w; continue; } if (s.trim()) { out.push(s.trimEnd()); s = ''; } for (const ch of w) { if (s && g.measureText(s + ch).width > room) { out.push(s); s = ''; } s += ch; } } out.push(s.trimEnd()); } return out;
  }
  /* 그림으로 저장할 때. g는 판의 좌표에 맞춰 놓은 캔버스 */
  function draw(g, o, ink) {
    g.save(); g.translate(o.x, o.y); g.lineJoin = g.lineCap = 'round';
    if (o.k !== 'text') { const d = new Path2D(shape(o)); if (o.f && !LINE.includes(o.k)) { g.fillStyle = o.f; g.fill(d); } if (o.sw && o.k !== 'note') { g.strokeStyle = o.c; g.lineWidth = o.sw; if (['rect', 'frame'].includes(o.k)) g.lineJoin = 'miter'; g.stroke(d); } }
    if (o.k === 'frame') { g.font = `600 13px ${FONT}`; g.fillStyle = '#a9a9ae'; g.fillText(o.name || NAMES.frame, 0, -8); }
    if (WORDS.includes(o.k)) { const p = PAD[o.k]; g.font = `${o.bold ? 700 : 400} ${o.size}px ${FONT}`; g.fillStyle = o.k === 'note' ? ink : o.c; g.textBaseline = 'alphabetic'; wrap(g, o.t, o.aw ? 1e9 : o.w - 2 * p + .5).forEach((s, i) => { const w = g.measureText(s).width; g.fillText(s, o.al === 'left' ? p : o.al === 'right' ? o.w - p - w : (o.w - w) / 2, p + (i + .5) * o.size * LEAD + o.size * .35); }); }
    g.restore();
  }
  /* 네모 a가 네모 b로 바뀔 때 그 안의 것을 함께 옮기고 늘인다 */
  function fit(o, a, b) {
    const kx = a[2] ? b[2] / a[2] : 1, ky = a[3] ? b[3] / a[3] : 1, X = v => r1(b[0] + (v - a[0]) * kx), Y = v => r1(b[1] + (v - a[1]) * ky), n = { ...o, x: X(o.x), y: Y(o.y), w: r1(o.w * kx), h: r1(o.h * ky) };
    if (!LINE.includes(o.k)) { n.w = Math.max(1, n.w); n.h = Math.max(1, n.h); } if (o.p) n.p = o.p.map(q => q.map((v, i) => r1(v * (i % 2 ? ky : kx)))); if (WORDS.includes(o.k)) { n.w = Math.max(o.size * 1.5, n.w); if (kx !== 1) n.aw = false; } return n;
  }
  const api = { NAMES, LINE, WORDS, FONT, LEAD, PAD, clean, box, union, curve, pathOf, shape, wrap, draw, fit };
  if (typeof module !== 'undefined') module.exports = api; else root.HKBoard = api;
})(typeof window === 'undefined' ? globalThis : window);
