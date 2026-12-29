/* 인쇄 전 점검. 세 부분이다.
   scan   PDF 쪽을 읽어 이미지, 색, 글꼴을 찾는다. 원고로 짠 책도 넣은 PDF도 결국 PDF라서 같은 눈으로 본다
   rules  모은 것을 보고 고칠 것을 적는다. 화면을 모르므로 Node에서도 돈다
   화면   app.js가 건넨 문(A)으로 모으고 그린다 */
(function (root) {
  const MM = 72 / 25.4, r1 = v => Math.round(v * 10) / 10;

  /* ---------- PDF 읽기 ---------- */
  const SPACE = new Set([0, 9, 10, 12, 13, 32]), DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
  /* 쪽의 그리는 명령을 하나씩: f(명령, 앞에 놓인 값들, 첫 값의 자리, 명령이 끝난 자리). 글자는 길이만 남긴다 */
  function read(b, f) {
    let i = 0, args = [], from = -1; const n = b.length, deep = [], put = v => { (deep.length ? deep.at(-1) : args).push(v); };
    while (i < n) {
      const c = b[i];
      if (SPACE.has(c)) { i++; continue; }
      if (c === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; }
      if (from < 0) from = i;
      if (c === 40) { let d = 1, s = ++i; while (i < n && d) { if (b[i] === 92) i++; else if (b[i] === 40) d++; else if (b[i] === 41) d--; i++; } put({ str: Math.max(0, i - 1 - s) }); continue; }
      if (c === 60 && b[i + 1] !== 60) { const s = ++i; while (i < n && b[i] !== 62) i++; put({ str: i++ - s }); continue; }
      if (c === 60 || c === 91) { i += c === 60 ? 2 : 1; deep.push([]); continue; }
      if (c === 62 || c === 93) { i += c === 62 ? 2 : 1; const v = deep.pop(); if (v) put(v); continue; }
      if (c === 47) { let s = ++i; while (i < n && !SPACE.has(b[i]) && !DELIM.has(b[i])) i++; put({ name: text(b, s, i).replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) }); continue; }
      if (DELIM.has(c)) { i++; continue; }
      const s = i; while (i < n && !SPACE.has(b[i]) && !DELIM.has(b[i])) i++; const t = text(b, s, i);
      if (/^[+-]?(\d+\.?\d*|\.\d+)/.test(t)) { put(parseFloat(t)); continue; }
      if (t === 'true' || t === 'false' || t === 'null') { put(null); continue; }
      if (t === 'BI') { args = []; continue; }
      if (t === 'ID') { // 명령 사이에 바로 적힌 작은 그림. 끝은 앞뒤가 빈칸인 EI
        i++; while (i < n && !(b[i] === 69 && b[i + 1] === 73 && SPACE.has(b[i - 1]) && (i + 2 >= n || SPACE.has(b[i + 2])))) i++; i += 2; f('BI', args, from, i); args = []; from = -1; continue; }
      deep.length = 0; f(t, args, from, i); args = []; from = -1;
    }
  }
  const text = (b, s, e) => { let t = ''; for (; s < e; s++) t += String.fromCharCode(b[s]); return t; };
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  const boxOf = (m, x, y, w, h) => { const X = [], Y = []; for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { X.push(m[0] * a + m[2] * b + m[4]); Y.push(m[1] * a + m[3] * b + m[5]); } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
  const cross = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])], void0 = b => !(b[2] - b[0] > .01 && b[3] - b[1] > .01);

  function scan(L, page) {
    const { PDFName: N, PDFDict, PDFArray, PDFRawStream, PDFNumber, PDFContentStream } = L, ctx = page.doc.context, look = v => ctx.lookup(v), get = (d, k) => d instanceof PDFDict ? look(d.get(N.of(k))) : undefined, num = v => v instanceof PDFNumber ? v.asNumber() : 0, nm = v => v instanceof N ? v.decodeText() : '';
    const bytes = s => { try { return s instanceof PDFRawStream ? L.decodePDFRawStream(s).decode() : s instanceof PDFContentStream ? s.getUnencodedContents() : new Uint8Array(); } catch { return null; } };
    const out = { images: [], fills: [], paints: new Map(), fonts: new Map(), n: 0, unread: false };
    /* 색 공간: { k: gray|rgb|cmyk|spot|other, names } */
    function space(v, res, depth = 0) {
      v = look(v); if (depth > 6 || !v) return { k: 'other' };
      if (v instanceof N) { const t = nm(v), z = { DeviceGray: 'gray', G: 'gray', CalGray: 'gray', DeviceRGB: 'rgb', RGB: 'rgb', CalRGB: 'rgb', DeviceCMYK: 'cmyk', CMYK: 'cmyk', Pattern: 'other' }[t]; if (z) return { k: z }; const w = get(get(res, 'ColorSpace'), t); return w && w !== v ? space(w, res, depth + 1) : { k: 'other' }; }
      if (!(v instanceof PDFArray)) return { k: 'other' };
      const t = nm(look(v.get(0)));
      if (t === 'ICCBased') return { k: { 1: 'gray', 3: 'rgb', 4: 'cmyk' }[num(get(look(v.get(1))?.dict, 'N'))] || 'other' };
      if (t === 'CalRGB') return { k: 'rgb' }; if (t === 'CalGray') return { k: 'gray' };
      if (t === 'Indexed' || t === 'I') return space(v.get(1), res, depth + 1);
      if (t === 'Separation') { const q = nm(look(v.get(1))); return q === 'Black' ? { k: 'ink', names: ['Black'] } : { k: 'spot', names: [q] }; }
      if (t === 'DeviceN') { const l = look(v.get(1)), q = l instanceof PDFArray ? l.asArray().map(x => nm(look(x))) : []; return { k: q.every(x => PROCESS.includes(x)) ? 'ink' : 'spot', names: q }; }
      return { k: 'other' };
    }
    const colorIn = (s, v) => s.k === 'ink' ? { k: 'cmyk', v: PROCESS.map(p => v[s.names.indexOf(p)] || 0) } : s.k === 'spot' ? { k: 'spot', names: s.names.filter(x => x !== 'None'), v } : { k: s.k, v };
    const start = s => ({ rgb: [0, 0, 0], gray: [0], cmyk: [0, 0, 0, 1] }[s.k] || (s.names || []).map(() => 1));
    const paint = (kind, c) => { out.n++; if (c.k === 'other') return; const key = JSON.stringify([c.k, c.names, c.v.map(v => Math.round(v * 1000) / 1000)]); if (!out.paints.has(key)) out.paints.set(key, { ...c, use: new Set() }); out.paints.get(key).use.add(kind); };
    function run(b, res, ctm, clip, depth, from) {
      if (!b) { out.unread = true; return; }
      let g = from ? { ...from, ctm, clip } : { ctm, clip, f: { k: 'gray', v: [0] }, s: { k: 'gray', v: [0] }, fs: { k: 'gray' }, ss: { k: 'gray' }, tr: 0, font: '' }, path = null, cut = false; const stack = [];
      const pt = (x, y) => { const m = g.ctm, X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; path = path ? [Math.min(path[0], X), Math.min(path[1], Y), Math.max(path[2], X), Math.max(path[3], Y)] : [X, Y, X, Y]; };
      const end = (fill, line) => { if (path) { const see = cross(path, g.clip); if (fill && !void0(see)) { paint('fill', g.f); out.fills.push({ box: see, c: g.f }); } if (line && see[2] >= see[0] && see[3] >= see[1]) paint('line', g.s); if (cut) g.clip = see; } path = null; cut = false; };
      const image = (d, w, h, k, bits, mask) => { const see = cross(boxOf(g.ctm, 0, 0, 1, 1), g.clip); if (void0(see)) return; out.n++; const m = g.ctm; if (mask) paint('fill', g.f); out.images.push({ w, h, k, bits: mask ? 1 : bits, dpi: Math.min(w / (Math.hypot(m[0], m[1]) / 72), h / (Math.hypot(m[2], m[3]) / 72)), box: see }); };
      const set = (a, s) => { const n = a.filter(v => typeof v === 'number'); return s.k === 'other' && !n.length ? { k: 'other', v: [] } : colorIn(s, n); };
      read(b, (op, a) => {
        switch (op) {
          case 'q': stack.push({ ...g }); break; case 'Q': if (stack.length) g = stack.pop(); break;
          case 'cm': if (a.length > 5) g.ctm = mul(a, g.ctm); break;
          case 'm': case 'l': pt(a[0], a[1]); break; case 'c': pt(a[0], a[1]); pt(a[2], a[3]); pt(a[4], a[5]); break; case 'v': case 'y': pt(a[0], a[1]); pt(a[2], a[3]); break;
          case 're': for (const [x, y] of [[0, 0], [a[2], 0], [0, a[3]], [a[2], a[3]]]) pt(a[0] + x, a[1] + y); break;
          case 'W': case 'W*': cut = true; break; case 'n': end(); break;
          case 'f': case 'F': case 'f*': end(1); break; case 'S': case 's': end(0, 1); break; case 'B': case 'B*': case 'b': case 'b*': end(1, 1); break;
          case 'g': g.fs = { k: 'gray' }; g.f = { k: 'gray', v: a }; break; case 'G': g.ss = { k: 'gray' }; g.s = { k: 'gray', v: a }; break;
          case 'rg': g.fs = { k: 'rgb' }; g.f = { k: 'rgb', v: a }; break; case 'RG': g.ss = { k: 'rgb' }; g.s = { k: 'rgb', v: a }; break;
          case 'k': g.fs = { k: 'cmyk' }; g.f = { k: 'cmyk', v: a }; break; case 'K': g.ss = { k: 'cmyk' }; g.s = { k: 'cmyk', v: a }; break;
          case 'cs': g.fs = space(N.of(a[0]?.name || ''), res); g.f = colorIn(g.fs, start(g.fs)); break; case 'CS': g.ss = space(N.of(a[0]?.name || ''), res); g.s = colorIn(g.ss, start(g.ss)); break;
          case 'sc': case 'scn': g.f = set(a, g.fs); break; case 'SC': case 'SCN': g.s = set(a, g.ss); break;
          case 'sh': out.n++; if (!void0(g.clip)) out.fills.push({ box: g.clip, c: { k: 'other', v: [] } }); break;
          case 'Tr': g.tr = a[0]; break; case 'Tf': g.font = a[0]?.name || ''; break;
          case 'Tj': case 'TJ': case "'": case '"': {
            if (!a.flat().some(v => v?.str)) break; const t = g.tr % 4; if (t === 3) break; if (t !== 1) paint('text', g.f); else paint('text', g.s);
            const fo = get(get(res, 'Font'), g.font), sub = nm(get(fo, 'Subtype')); if (!fo || out.fonts.has(fo) || sub === 'Type3') break;
            const own = sub === 'Type0' ? look(get(fo, 'DescendantFonts')?.get?.(0)) : fo, ds = get(own, 'FontDescriptor'); out.fonts.set(fo, { name: nm(get(fo, 'BaseFont')).replace(/^[A-Z]{6}\+/, ''), in: ['FontFile', 'FontFile2', 'FontFile3'].some(k => get(ds, k)) }); break;
          }
          case 'BI': { const v = k => { for (let i = 0; i < a.length - 1; i += 2) if (k.includes(a[i]?.name)) return a[i + 1]; }, cs = v(['CS', 'ColorSpace']); image(null, v(['W', 'Width']) || 1, v(['H', 'Height']) || 1, cs?.name ? space(N.of(cs.name), res).k : 'gray', v(['BPC', 'BitsPerComponent']) || 8, a.some(q => ['IM', 'ImageMask'].includes(q?.name))); break; }
          case 'Do': {
            const x = get(get(res, 'XObject'), a[0]?.name || ''), d = x?.dict; if (!d) break; const t = nm(get(d, 'Subtype'));
            if (t === 'Image') image(d, num(get(d, 'Width')) || 1, num(get(d, 'Height')) || 1, get(d, 'ColorSpace') ? space(d.get(N.of('ColorSpace')), res).k : 'other', num(get(d, 'BitsPerComponent')) || 8, String(get(d, 'ImageMask')) === 'true');
            else if (t === 'Form' && depth < 12) { const m = get(d, 'Matrix')?.asArray?.().map(v => num(look(v))), c = m?.length === 6 ? mul(m, g.ctm) : g.ctm, q = get(d, 'BBox')?.asArray?.().map(v => num(look(v))); run(bytes(x), get(d, 'Resources') || res, c, q?.length === 4 ? cross(g.clip, boxOf(c, q[0], q[1], q[2] - q[0], q[3] - q[1])) : g.clip, depth + 1, g); }
          }
        }
      });
    }
    const m = page.getMediaBox(), c = page.node.Contents(), parts = c instanceof PDFArray ? c.asArray().map(v => bytes(look(v))) : c ? [bytes(look(c))] : [];
    if (parts.some(p => !p)) out.unread = true; const all = parts.filter(Boolean), one = new Uint8Array(all.reduce((a, p) => a + p.length + 1, 0)); let at = 0; for (const p of all) { one.set(p, at); at += p.length; one[at++] = 10; }
    run(one, page.node.Resources(), [1, 0, 0, 1, 0, 0], [m.x, m.y, m.x + m.width, m.y + m.height], 0);
    return { ...out, paints: [...out.paints.values()], fonts: [...out.fonts.values()] };
  }

  /* ---------- 색 ---------- */
  const PROCESS = ['Cyan', 'Magenta', 'Yellow', 'Black'];
  const pct = v => v.map(x => Math.round(Math.min(1, Math.max(0, x)) * 100));
  function hsv([r, g, b]) { const m = Math.max(r, g, b), d = m - Math.min(r, g, b); return [d ? ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : 0, m ? d / m : 0, m]; }
  /* 화면에서만 나는 형광색인지. 빨강과 노랑은 4도로도 꽤 가깝게 나오므로 뺀다. inks는 앱이 가진 네온 잉크의 CMYK */
  function neon(c, inks = []) {
    if (c.k === 'cmyk') { const p = pct(c.v); return inks.some(q => q.every((v, i) => Math.abs(v - p[i]) <= 1)); }
    if (c.k !== 'rgb') return false; const [h, s, v] = hsv(c.v); return s > .75 && v > .9 && h > 64 && h < 335;
  }
  /* 검은 글자가 먹 1도인지: 'k'면 먹, 'mix'면 여러 도, 검은색이 아니면 '' */
  function black(c) {
    if (c.k === 'gray') return c.v[0] < .35 ? 'k' : '';
    if (c.k === 'rgb') return Math.max(...c.v) < .35 && Math.max(...c.v) - Math.min(...c.v) < .08 ? 'mix' : '';
    if (c.k !== 'cmyk') return ''; const [a, b, d, k] = pct(c.v), more = a + b + d; if (k >= 80) return more > 0 ? 'mix' : 'k'; return Math.min(a, b, d) >= 60 ? 'mix' : '';
  }
  const white = c => c.k === 'cmyk' ? c.v.every(v => v < .005) : c.k === 'spot' ? c.v.every(v => v < .005) : (c.k === 'rgb' || c.k === 'gray') && c.v.every(v => v > .995);
  const load = c => c.k === 'cmyk' ? pct(c.v).reduce((a, b) => a + b, 0) : 0;
  /* 몇 도로 찍어야 하는 색인지 */
  const plates = c => white(c) ? [] : c.k === 'gray' ? ['K'] : c.k === 'cmyk' ? ['C', 'M', 'Y', 'K'].filter((_, i) => c.v[i] > .004) : c.k === 'rgb' ? ['C', 'M', 'Y', 'K'] : c.k === 'spot' ? c.names : [];

  /* ---------- 규칙 ----------
     p.src는 재단 자리(box)와 도련, p.scan은 scan의 결과. inner는 책등에 닿아 도련이 필요 없는 변('l', 'r', 'lr', '') */
  const hit = (a, b) => a[0] < b[2] - .01 && a[2] > b[0] + .01 && a[1] < b[3] - .01 && a[3] > b[1] + .01;
  const trimOf = s => [s.box.x, s.box.y, s.box.x + s.box.width, s.box.y + s.box.height];
  const onPage = p => { const t = trimOf(p.src); return { images: p.scan.images.filter(q => hit(q.box, t)), fills: p.scan.fills.filter(q => hit(q.box, t)) }; };
  /* 재단선에 닿는데 밖으로 need(mm)만큼 나가지 않는 변이 있는지. 책등 쪽은 접히는 자리라 보지 않는다 */
  function short(p, need) {
    const t = trimOf(p.src), side = { 0: 'lbrt', 90: 'tlbr', 180: 'rtlb', 270: 'brtl' }[p.src.rot || 0], { images, fills } = onPage(p); // 쪽 좌표의 왼쪽, 아래, 오른쪽, 위가 펼쳐 보았을 때의 어느 변인지
    let least = Infinity;
    for (const q of [...images, ...fills.filter(f => !white(f.c))]) {
      const b = q.box, d = [t[0] - b[0], t[1] - b[1], b[2] - t[2], b[3] - t[3]].map(v => v / MM), len = [b[3] - b[1], b[2] - b[0], b[3] - b[1], b[2] - b[0]];
      d.forEach((v, i) => { if (!p.inner.includes(side[i]) && v > -.3 && v < need - .1 && len[i] > 2 * MM) least = Math.min(least, Math.max(0, v)); });
    }
    return least === Infinity ? null : least;
  }
  const LOW = 150, GOOD = 250;
  /* d: { sample, binding, need, pages, cover: { sample, pages }, over, lost, missing, size, plate, spine, inks, spot(자리에 별색 표시가 있는지) }
     돌려주는 줄: { lv: 'bad'|'warn'|'ok'|'none', t 제목, d 설명, at 쪽, go [단추 글, 탭, 원고나 마스터] } */
  function rules(d) {
    const out = [], say = (lv, t, x, at = [], go) => out.push({ lv, t, d: x, at, go }), real = d.pages.filter(p => p.src && p.scan), C = d.cover?.sample === false ? d.cover.pages : [], both = [['', real, null], ['표지 ', C, ['표지 열기', 'cover']]], at = l => [...new Set(l.map(p => p.i))];
    let pics = 0, colors = 0;
    if (real.some(p => p.scan.unread) || C.some(p => p.scan.unread)) say('warn', '읽지 못한 쪽', '압축이나 형식 때문에 안을 다 읽지 못했습니다. 이 쪽은 눈으로 확인해 주세요.', at(real.filter(p => p.scan.unread)));
    for (const [who, list, go] of both) {
      const low = [], mid = [], rgb = [], bits = []; let min = Infinity;
      for (const p of list) for (const q of onPage(p).images) { pics++; if (q.bits === 1) { if (q.dpi < 600) bits.push(p); continue; } min = Math.min(min, q.dpi); if (q.dpi < LOW) low.push([p, q.dpi]); else if (q.dpi < GOOD) mid.push([p, q.dpi]); if (q.k === 'rgb') rgb.push(p); }
      const least = l => Math.round(Math.min(...l.map(x => x[1])));
      if (low.length) say('bad', `${who}이미지 해상도가 낮음`, `가장 낮은 것은 ${least(low)}dpi입니다. 인쇄하면 흐리거나 깨져 보입니다. 300dpi가 되는 원본으로 바꾸거나 작게 앉히세요.`, go ? [] : at(low.map(x => x[0])), go);
      if (mid.length) say('warn', `${who}이미지 해상도가 조금 모자람`, `가장 낮은 것은 ${least(mid)}dpi입니다. 인쇄에는 보통 300dpi를 씁니다.`, go ? [] : at(mid.map(x => x[0])), go);
      if (bits.length) say('warn', `${who}흑백 선그림의 해상도`, '600dpi보다 낮아 가장자리가 계단처럼 보일 수 있습니다.', go ? [] : at(bits), go);
      if (rgb.length) say(d.press ? 'ok' : 'warn', `${who}RGB 이미지`, d.press ? `저장할 때 CMYK로 바꿉니다(${d.press}).` : '인쇄할 때 CMYK로 바뀌면서 색이 달라집니다. 인쇄판 화면의 ‘작업 색’이나 내보내기의 ‘색’에서 CMYK를 고르면 바꿔서 저장합니다.', go ? [] : at(rgb), go);
      const cut = list.map(p => [p, short(p, d.need)]).filter(x => x[1] !== null);
      if (cut.length) say('bad', `${who}도련 부족`, `색이나 이미지가 재단선에 닿는데 바깥으로 ${d.need}mm가 나가 있지 않습니다. 가장 모자란 곳은 ${r1(Math.min(...cut.map(x => x[1])))}mm입니다. 재단하면 흰 틈이 보일 수 있습니다.`, go ? [] : at(cut.map(x => x[0])), go);
      else { const bare = list.filter(p => p.src.bleed < d.need - .1); if (bare.length) say('none', `${who}도련 없는 PDF`, '가장자리에 닿는 색이나 이미지가 없어 이대로도 괜찮습니다.', [], go); else if (list.length) say('ok', `${who}도련`, '가장자리에 닿는 색과 이미지가 재단선 밖까지 나가 있거나, 닿는 것이 없습니다.'); }
      if (!(who && d.cover.sample) && !(d.sample && !who)) { const no = new Map(); for (const p of list) for (const f of p.scan.fonts) if (!f.in) no.set(f.name, [...no.get(f.name) || [], p]); if (no.size) say('bad', `${who}PDF에 빠진 글꼴`, `${[...no.keys()].slice(0, 5).join(', ')}${no.size > 5 ? ` 등 ${no.size}개` : ''}. 글꼴을 포함해 PDF를 다시 내보내세요. 그대로 두면 다른 글꼴로 찍힐 수 있습니다.`, go ? [] : at([...no.values()].flat()), go); else if (list.length) say('ok', `${who}글꼴`, 'PDF에 쓴 글꼴이 모두 들어 있습니다.'); }
      const neo = [], neoOk = [], mix = [], heavy = [], tint = [], spots = new Map();
      for (const p of list) for (const c of p.scan.paints) {
        colors++; if (neon(c, d.inks)) (d.spot(go ? 'cover' : p.i) ? neoOk : neo).push(p); else if (c.k === 'rgb' && !white(c) && !(c.use.has('text') && black(c))) tint.push(p);
        if (c.use.has('text') && black(c) === 'mix') mix.push(p); if (load(c) > 300) heavy.push(p); if (c.k === 'spot') for (const n of c.names) spots.set(n, [...spots.get(n) || [], p]);
      }
      if (neo.length) say('bad', `${who}네온색`, '일반 4도 인쇄로는 이 색이 나오지 않고 탁해집니다. 형광 그대로 내려면 별색이 필요합니다. 별색으로 찍을 곳에는 가공 탭에서 ‘별색’이나 ‘형광 잉크’를 붙이고, 색 번호는 인쇄소의 견본을 보고 정하세요.', go ? [] : at(neo), go || ['가공 열기', 'fx']);
      if (neoOk.length) say('warn', `${who}별색으로 표시한 네온색`, '가공 탭의 표시는 PDF에 들어가지 않습니다. 이 색을 별색 판으로 따로 뽑아야 한다고 인쇄소에 알려 주세요.', go ? [] : at(neoOk), go);
      if (spots.size) say('warn', `${who}별색 ${spots.size}개`, `${[...spots.keys()].join(', ')}. 별색마다 판과 비용이 더해집니다. 의도한 색인지 확인하세요.`, go ? [] : at([...spots.values()].flat()), go);
      if (mix.length) say('bad', `${who}검은 글자가 먹 1도가 아님`, '검은 글자에 여러 잉크가 섞여 있습니다. 판이 조금만 어긋나도 글자가 번져 보입니다. 먹 100%(C0 M0 Y0 K100)로 바꾸세요.', go ? [] : at(mix), go);
      else if (list.some(p => p.scan.paints.some(c => c.use.has('text') && black(c)))) say('ok', `${who}검은 글자`, '모두 먹 1도입니다.');
      if (tint.length) say(d.press ? 'ok' : 'warn', `${who}RGB 색`, d.press ? `저장할 때 CMYK로 바꿉니다(${d.press}).` : '인쇄할 때 CMYK로 바뀌면서 색이 달라질 수 있습니다. ‘작업 색’을 CMYK로 바꾸면 저장할 때 맞춰 바꿉니다.', go ? [] : at(tint), go);
      if (heavy.length) say('warn', `${who}잉크가 많은 색`, '네 잉크를 더한 값이 300%를 넘습니다. 잘 마르지 않아 뒷장에 묻을 수 있습니다.', go ? [] : at(heavy), go);
    }
    if (!pics) say('none', '이미지', '아직 이미지가 없습니다.');
    if (d.spineText) { const c = { k: 'cmyk', v: d.spineText.map(v => v / 100) }; if (black(c) === 'mix') say('bad', '책등 글자가 먹 1도가 아님', '책등은 폭이 좁아 판이 어긋나면 더 잘 보입니다. 글자 색을 0 0 0 100으로 바꾸세요.', [], ['표지 열기', 'cover']); }
    for (const q of d.over) say('bad', `‘${q.name}’의 글이 넘침`, q.empty ? '이 원고의 마스터에 글이 들어갈 영역이 없습니다.' : `정해 둔 ${q.pages}쪽에 다 들어가지 않아 뒷부분이 빠져 있습니다.`, q.at, ['원고 열기', 'text', q.id]);
    if (d.sample && !d.over.length) say('ok', '글 넘침', '모든 글이 끝까지 앉아 있습니다.');
    for (const q of d.lost) say('bad', `글꼴 ‘${q.name}’이 없음`, '글꼴 파일을 찾지 못해 나눔명조로 앉혔습니다. 마스터 탭에서 다시 추가하세요.', q.at, ['마스터 열기', 'master', q.master]);
    for (const q of d.missing) say('bad', `글꼴 ‘${q.name}’에 없는 글자`, `${q.chars.slice(0, 16).join(' ')}${q.chars.length > 16 ? ` 외 ${q.chars.length - 16}자` : ''}. 이 글자는 비어 나옵니다. 글자가 있는 글꼴로 바꾸세요.`, q.at);
    if (d.sample && !d.lost.length && !d.missing.length) say('ok', '글꼴', '빠진 글꼴이나 없는 글자가 없습니다.');
    const pad = d.pages.filter(p => p.kind === 'pad'), blank = d.pages.filter(p => p.kind === 'blank'), wait = d.pages.filter(p => p.kind === 'wait');
    if (wait.length) say('bad', `아직 빈 원고 ${wait.length}쪽`, '쪽수만 정해져 있고 글이나 이미지가 없습니다. 지금 저장하면 쪽번호만 크게 찍힙니다.', at(wait));
    if (blank.length) say('warn', `빈 쪽 ${blank.length}쪽`, '일부러 비운 쪽인지, 펼침 그림을 마주 보게 하려고 저절로 들어간 쪽인지 확인하세요.', at(blank)); if (pad.length) say('warn', `맞춤 빈 쪽 ${pad.length}쪽`, '쪽수를 4의 배수로 맞추려고 넣은 쪽입니다. 자리는 인쇄판 탭의 ‘원본과 표시’에서 바꿉니다.', at(pad));
    if (d.cut?.length) say('bad', `갈라진 펼침 그림 ${d.cut.length}곳`, '두 쪽에 걸친 그림이 한 장의 앞면과 뒷면으로 나뉘어 마주 보지 않습니다. 인쇄판의 쪽 배열에서 ‘펼침 그림을 늘 마주 보게 두기’를 켜거나, 앞에 한 쪽을 더하거나 빼세요.', d.cut.flatMap(i => [i, i + 1]), ['인쇄판 열기', 'body']);
    if (!wait.length && !blank.length && !pad.length) say('ok', '빈 쪽', '빈 쪽이 없습니다.');
    const odd = real.filter(p => Math.abs(p.src.w - real[0].src.w) > .5 || Math.abs(p.src.h - real[0].src.h) > .5); if (odd.length) say('bad', '크기가 다른 쪽', `첫 쪽은 ${r1(real[0].src.w)}×${r1(real[0].src.h)}mm인데 이 쪽은 크기가 다릅니다.`, at(odd));
    const n = d.pages.length, P = d.plate;
    if (!P?.ok) say('bad', '인쇄판', '지금 설정으로는 용지에 앉힐 수 없습니다.', [], ['인쇄판 열기', 'body']);
    else if (d.binding === 'nup') say('ok', '쪽수', `${n}쪽을 낱장으로 앉힙니다.`);
    else if (d.binding === 'saddle') say(n % 4 ? 'bad' : 'ok', '쪽수와 종이', `${n}쪽, 종이 ${P.sheets}장입니다.${n % 4 ? ' 중철은 4의 배수여야 합니다.' : ''}`);
    else if (P.sizes.length > 1) say('warn', '쪽수와 대수', `${n}쪽이 ${P.sizes[0]}쪽 접지로 딱 나뉘지 않아 ${P.sizes.slice(1).join('쪽, ')}쪽 접지를 따로 씁니다. ${P.sizes[0]}쪽 단위로 맞추면 종이와 판을 아낄 수 있습니다.`, [], ['인쇄판 열기', 'body']);
    else say('ok', '쪽수와 대수', d.binding === 'sewn' && Math.round(n / P.sizes[0]) !== P.groups ? `${n}쪽이 ${P.sizes[0]}쪽 접지 ${Math.round(n / P.sizes[0])}장으로 딱 나뉩니다. 접지를 겹쳐 ${P.groups}대로 묶습니다.` : `${n}쪽이 ${P.sizes[0]}쪽 접지 ${P.groups}대로 딱 나뉩니다.`);
    if (d.spine) { if (d.spine.guess) say('warn', '책등이 어림값', `지금 ${r1(d.spine.mm)}mm는 쪽수와 종이 두께 ${d.spine.thick}mm로 셈한 값입니다. 본문 종이를 정한 뒤 제본소가 알려 준 두께를 표지 탭에 적으세요.`, [], ['표지 열기', 'cover']); else say('ok', '책등', `직접 적은 ${r1(d.spine.mm)}mm를 씁니다.`); }
    if (d.cover?.bare) say('none', '표지', '표지를 따로 만들지 않는 책입니다. 1쪽과 마지막 쪽이 겉면이 됩니다.', [], ['표지 열기', 'cover']);
    else if (d.cover?.sample) say('none', '표지', d.cover.tpl ? '표지 템플릿을 씁니다. 도련 3mm가 들어 있고 글자는 외곽선이라 글꼴 문제가 없습니다. 네온색은 CMYK로 찍으면 화면보다 어둡습니다.' : '표지 PDF가 없어 표지는 점검하지 못했습니다.', [], ['표지 열기', 'cover']);
    for (const q of d.more || []) out.push({ at: [], ...q });
    const rank = { bad: 0, warn: 1, none: 2, ok: 3 }; return out.sort((a, b) => rank[a.lv] - rank[b.lv]);
  }
  const api = { read, scan, neon, black, white, load, plates, short, rules, LOW, GOOD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKCheck = api;
  if (!root.HKPlug) return;

  /* ---------- 화면 ---------- */
  const seen = new WeakMap(); // PDF마다 읽은 결과. 책이 바뀌면 PDF도 새로 만들어지므로 저절로 버려진다
  api.scans = async function (doc, still = () => true) {
    if (!doc) return []; let m = seen.get(doc); if (!m) seen.set(doc, m = []); const l = doc.getPages();
    for (let i = m.length; i < l.length; i = m.length) { try { m.push(scan(PDFLib, l[i])); } catch (e) { console.warn('점검', i + 1, e); m.push({ images: [], fills: [], paints: [], fonts: [], n: 1, unread: true }); } if (i % 12 === 11) { await new Promise(r => setTimeout(r)); if (!still()) return null; } }
    return m;
  };
  /* 책의 지금 모습을 규칙이 읽는 꼴로 */
  api.gather = async function (A, still) {
    const W = A.jobs.body, V = A.jobs.cover, { B, st, grid } = A, sample = W.isSample, bare = A.noCover(), sc = await api.scans(await A.fullDoc(W), still), cs = sc && !V.isSample && !bare ? await api.scans(V.doc, still) : []; if (!sc || !cs) return null;
    const pages = grid.map((g, i) => {
      const src = g.no ? W.src[g.no - 1] : null, sn = src && sc[src.no - 1], inner = st.binding === 'nup' ? '' : A.sideOf(i) === 'R' ? 'l' : 'r';
      const kind = g.f === null ? 'pad' : !g.no ? 'blank' : sample ? W.full?.[g.no - 1] || sn?.images.length ? '' : 'wait' : sn && !sn.n ? 'blank' : '';
      return { i, src, scan: kind === 'wait' ? { ...sn, paints: [], fills: [] } : sn, inner, kind };
    });
    const where = new Map(); grid.forEach((g, i) => { if (g.own) where.set(`${g.own.item.id}:${g.own.k}`, i); }); const over = [], miss = new Map(), use = new Map();
    if (sample) for (const it of B.parts.flatMap(p => p.items)) {
      const c = it.text && A.laid.get(it.id); if (!c) continue; if (c.over) over.push({ id: it.id, name: it.name, pages: it.pages, empty: c.empty, at: [where.get(`${it.id}:${c.pages.length - 1}`)].filter(v => v !== undefined) });
      c.pages.forEach((p, k) => { const i = where.get(`${it.id}:${k}`); if (i === undefined) return; for (const l of p.lines) { use.set(l.font, (use.get(l.font) || new Set()).add(i)); const id = A.faces.has(l.font) ? l.font : 'nm', f = A.faces.get(id); if (f) for (const s of l.segs) for (const ch of s.t) if (ch.trim() && f.missing.has(ch)) { if (!miss.has(id)) miss.set(id, { name: A.fontName(id), chars: new Set(), at: new Set() }); miss.get(id).chars.add(ch); miss.get(id).at.add(i); } } });
    }
    const lost = sample ? [...A.usedFonts()].filter(([f]) => !A.faces.has(f)).map(([f, m]) => ({ name: A.fontName(f), master: m?.id, at: [...use.get(f) || []] })) : [];
    const ink = new Set(B.marks.filter(m => A.kindOf(m)?.sort === '잉크').map(m => A.coverSlot(m.t) ? 'cover' : A.spots.get(m.t))), P = W.pl, mm = A.spineNow();
    const cut = sample && A.K.splits ? A.K.splits(B, grid.map(g => g.no ? g.tok : 0)) : [];
    return { sample, press: A.press?.() || '', cut, binding: st.binding, need: Math.min(5, Math.max(0, +(st.set.bleed ?? 3))) || 3, pages, over, lost, missing: [...miss.values()].map(q => ({ ...q, chars: [...q.chars], at: [...q.at] })),
      cover: { sample: V.isSample || bare, bare, tpl: !!V.seat, pages: V.isSample || bare ? [] : V.src.map((src, i) => ({ src, scan: cs[src.no - 1], inner: src.w < .35 * Math.max(...V.src.map(q => q.w)) ? 'lr' : V.src.length > 1 ? (i % 2 === 0) !== (st.direction === 'rtl') ? 'l' : 'r' : '' })) }, plate: P && { ok: P.ok, sizes: P.sizes, groups: P.groups, sheets: P.sheets.length },
      spine: mm === null ? null : { mm, guess: st.spine === '', thick: +st.thick || 0 }, inks: Object.values(A.INK).filter(q => q[0].startsWith('네온')).map(q => q[2]), spot: i => ink.has(i), spineText: !bare && st.spineText.trim() && A.cmyk(st.spineInk), more: root.HKPlug.list.flatMap(p => p.check?.(A) || []) };
  };
  const NAME = { bad: '고칠 것', warn: '확인할 것', none: '해당 없음', ok: '괜찮음' }; let job = 0, last = '';
  const css = c => c.k === 'cmyk' ? (([a, b, d, k]) => `rgb(${[a, b, d].map(v => Math.round(255 * (1 - v) * (1 - k * .9))).join()})`)(c.v) : c.k === 'rgb' ? `rgb(${c.v.map(v => Math.round(v * 255)).join()})` : c.k === 'gray' ? `rgb(${Array(3).fill(Math.round(c.v[0] * 255)).join()})` : '#8a8a8a';
  const say = (c, INK) => { const p = c.k === 'cmyk' && pct(c.v), own = p && Object.values(INK).find(q => q[2].every((v, i) => Math.abs(v - p[i]) <= 1)); return [own?.[0] || { gray: '먹', rgb: 'RGB 색', cmyk: 'CMYK 색', spot: `별색 ${c.names?.join(', ')}` }[c.k], p ? `C${p[0]} M${p[1]} Y${p[2]} K${p[3]}` : c.k === 'rgb' ? c.v.map((v, i) => 'RGB'[i] + Math.round(v * 255)).join(' ') : c.k === 'gray' ? `K${Math.round((1 - c.v[0]) * 100)}` : `${Math.round((c.v[0] ?? 1) * 100)}%`]; };
  const runs = at => { const l = []; for (const i of [...at].sort((a, b) => a - b)) { const q = l.at(-1); if (q && q[1] === i - 1) q[1] = i; else l.push([i, i]); } return l; };
  async function draw(A) {
    const my = ++job, $ = A.$, esc = A.esc; if (!A.grid.length || !A.jobs.body.doc) return; const d = await api.gather(A, () => my === job); if (!d || my !== job) return;
    const list = rules(d), n = k => list.filter(q => q.lv === k).length, bad = n('bad'), warn = n('warn');
    $('cksum').innerHTML = bad || warn ? `<b>${bad ? `고칠 것 ${bad}개` : `확인할 것 ${warn}개`}</b>${bad && warn ? `<span>확인할 것 ${warn}개</span>` : ''}` : '<b class="ck-ok">넘겨도 좋습니다</b>';
    const html = list.map((q, i) => { const r = runs(q.at), more = r.length - 14; return `<li class="ck-${q.lv}"><i>${NAME[q.lv]}</i><div>${r.length ? `<button type="button" class="ckt" data-p="${r[0][0]}">${esc(q.t)}</button>` : q.go ? `<button type="button" class="ckt" data-go="${i}">${esc(q.t)}</button>` : `<b class="ckt">${esc(q.t)}</b>`}<p>${esc(q.d)}</p>${r.length || q.go ? `<div class="ckp">${r.slice(0, 14).map(([a, b]) => `<button type="button" data-p="${a}">${esc(A.pageName(a))}${a === b ? '' : `–${esc(A.pageName(b))}`}쪽</button>`).join('')}${more > 0 ? `<span>외 ${more}곳</span>` : ''}${q.go ? `<button type="button" class="link" data-go="${i}">${q.go[0]}</button>` : ''}</div>` : ''}</div></li>`; }).join('');
    if (html !== last) { last = html; $('cklist').innerHTML = html; } $('cklist').onclick = e => { const b = e.target.closest('button'), p = b?.dataset.p, g = list[b?.dataset.go]?.go; if (p !== undefined) A.showPage(+p); else if (g) A.openAt(g[1], g[2]); };
    const m = new Map(); for (const p of [...d.pages, ...d.cover.pages]) for (const c of p.scan?.paints || []) { if (white(c)) continue; const [a, b] = say(c, A.INK), k = a + b; if (!m.has(k)) m.set(k, { a, b, c, n: new Set() }); m.get(k).n.add(p.i ?? 'c'); }
    const cols = [...m.values()].sort((a, b) => b.n.size - a.n.size), pics = d.pages.flatMap(p => p.scan ? onPage(p).images : []);
    $('ckside').innerHTML = `<h3>쓰인 색<small>${cols.length ? `${cols.length}가지` : ''}</small></h3><ul class="card ckc">${cols.slice(0, 24).map(q => `<li><s style="background:${css(q.c)}"></s><span>${esc(q.a)}<small>${esc(q.b)}</small></span><b>${q.n.size === 1 && q.n.has('c') ? '표지' : `${q.n.size}쪽`}</b></li>`).join('') || '<li>아직 없습니다</li>'}</ul>${cols.length > 24 ? `<p class="note">많이 쓰인 24가지만 보입니다.</p>` : ''}<h3>본문 이미지</h3><div class="card">${pics.length ? `<div class="kv"><span>놓인 이미지</span><b>${pics.length}개</b></div><div class="kv"><span>가장 낮은 해상도</span><b>${Math.round(Math.min(...pics.map(q => q.dpi)))}dpi</b></div>` : '<p>아직 없습니다</p>'}</div><p class="note" style="margin-top:14px">화면의 색은 어림한 모습입니다. 최종 색은 인쇄소의 교정지로 확인하세요. 이미지 속의 색과 투명 효과까지는 보지 못합니다.</p>`;
  }
  root.HKPlug.add({
    id: 'check', group: '인쇄', after: 'fx', name: '점검', help: '점검 탭은 인쇄소에 넘기기 전에 이미지 해상도, 도련, 글꼴, 넘친 글, 빈 쪽, 대수, 책등, 인쇄 색을 살펴봅니다. 줄을 누르면 고칠 곳으로 갑니다.', icon: '<path d="M4 5h9M4 11h7M4 17h6M13 15.500l3 3 5-7"/>', draw,
    main: '<div class="ph"><div><h2>인쇄 전 점검</h2><p>인쇄소에 넘기기 전에 걸리기 쉬운 것을 찾습니다. 제목이나 쪽번호를 누르면 그 쪽으로 갑니다. 고치고 돌아오면 다시 점검합니다.</p></div><div id="cksum" role="status"></div></div><ul id="cklist"></ul>', side: '<div id="ckside"></div>',
    css: `#ckside h3:first-child{margin-top:0}#cksum{flex:none!important;display:flex;align-items:baseline;gap:14px;color:var(--mute)}#cksum b{font-size:22px;font-weight:700;letter-spacing:-.02em;color:#fff}#cksum .ck-ok{color:#fff}
#cklist{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}#cklist li{display:grid;grid-template-columns:84px minmax(0,1fr);gap:0 14px;align-items:start;padding:15px 0;border-bottom:1px solid var(--line)}#cklist li>i{justify-self:start;padding:2px 10px;border-radius:99px;font-style:normal;font-size:12px;line-height:20px;font-weight:600;white-space:nowrap;color:var(--mute);box-shadow:inset 0 0 0 1px #ffffff30}#cklist .ck-bad>i{background:#1700f2;color:#fff;box-shadow:none}#cklist .ck-warn>i{color:#fff;box-shadow:inset 0 0 0 1px #fff}
.ckt{display:block;text-align:left;font-size:16px;line-height:24px;font-weight:600}button.ckt:hover{text-decoration:underline;text-underline-offset:4px}#cklist p{max-width:50em;margin-top:3px;color:var(--mute);line-height:1.55}#cklist :is(.ck-ok,.ck-none) .ckt{font-size:14px;font-weight:500;color:#d6d6d6}#cklist :is(.ck-ok,.ck-none){padding:10px 0}#cklist :is(.ck-ok,.ck-none) p{font-size:13px;margin-top:0}
.ckp{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;color:var(--mute);font-size:13px}.ckp button:not(.link){min-height:28px;padding:0 11px;border-radius:99px;background:var(--card)}.ckp button:not(.link):hover{background:var(--on)}.ckp .link{margin-left:4px;font-size:13px}
.ckc li{display:grid;grid-template-columns:26px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:48px;border-top:1px solid var(--line)}.ckc li:first-child{border:0}.ckc s{width:26px;height:26px;border-radius:4px;box-shadow:inset 0 0 0 1px #ffffff40}.ckc small{display:block}.ckc b{font-weight:500;color:var(--mute);font-size:13px}`,
  });
})(typeof window === 'undefined' ? globalThis : window);
