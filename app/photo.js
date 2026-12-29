/* 쪽과 마스터에 놓는 이미지. 자리 계산, 파일 읽기, PDF와 IDML에 적는 일만 하고, 손대기는 photoui.js가 맡는다.
   원고의 pics는 그 원고의 k번째 쪽에, 마스터의 pics는 그 마스터를 쓰는 모든 쪽에 놓인다. 길이는 mm, 원점은 쪽의 왼쪽 위.
   { id, f 파일 이름, name, k 원고의 몇 번째 쪽(마스터는 side 'R'|'L'), x, y, w, h 상자, pw, ph 원본 화소 수, cs 'rgb'|'cmyk'|'gray',
     fit 'fill' 채움 | 'fit' 맞춤 | 'free' 직접, cx, cy 상자 한가운데에 오는 그림의 자리(0~1), z 채움을 1로 본 배율(직접일 때),
     wrap 글이 피해 흐름, gap 글과의 간격, cap 캡션, cst 캡션의 단락 스타일, cgap 그림과 캡션 사이, ppi 실제 인쇄 크기의 해상도 }
   뒤집어 쓰는 마스터에서는 오른쪽 면 자리로만 적고 왼쪽 면에서는 자리만 뒤집는다. 그림은 뒤집지 않는다.
   원본 파일은 저장소의 '책id/pic/파일 이름'에 있어 책 파일과 자동 백업에 함께 담긴다 */
(function (root) {
  const T = () => root.Type || require('./type.js');
  const MM = 72 / 25.4, IN = 25.4, r2 = v => Math.round(v * 100) / 100, MAX = 2000;
  const id = () => Math.random().toString(36).slice(2, 9) || 'p', fid = () => 'ph' + id() + id();
  const num = (v, d, a, b) => Number.isFinite(+v) && v !== '' && v !== null ? Math.min(b, Math.max(a, +v)) : d, fin = (v, d) => Number.isFinite(v) ? v : d;

  /* 상자 안에 그림이 놓이는 자리(쪽 안의 mm). 채움에서는 상자에 빈틈이 생기지 않는 데까지만 옮겨진다 */
  function inner(q) {
    const full = Math.max(q.w / q.pw, q.h / q.ph), s = q.fit === 'fit' ? Math.min(q.w / q.pw, q.h / q.ph) : q.fit === 'free' ? full * q.z : full, w = q.pw * s, h = q.ph * s;
    const hold = (c, half) => q.fit === 'fit' ? .5 : q.fit === 'free' ? c : Math.min(1 - half, Math.max(half, c)), cx = hold(q.cx, Math.min(.5, q.w / 2 / w)), cy = hold(q.cy, Math.min(.5, q.h / 2 / h));
    return { x: q.x + q.w / 2 - cx * w, y: q.y + q.h / 2 - cy * h, w, h, cx, cy };
  }
  /* 실제 인쇄 크기의 해상도 */
  const ppi = q => Math.round(q.pw / (inner(q).w / IN));
  const set = (q, more) => { Object.assign(q, more); q.ppi = ppi(q); return q; };
  const make = more => set({ id: id(), f: '', name: '', x: 0, y: 0, w: 50, h: 50, pw: 1, ph: 1, cs: 'rgb', fit: 'fill', cx: .5, cy: .5, z: 1, wrap: true, gap: 4, cap: '', cst: 'note', cgap: 2, ppi: 0 }, more);
  /* 글상자: 그림이 없고 자기 글(cap)로 상자를 채우는 것. 본문은 흐르지 않는다. own은 단락 스타일(cst) 위에 이 상자에만 준 속성, va는 글의 세로 자리 */
  const makeBox = more => make({ box: true, own: { indent: 0 }, va: 'top', cst: 'body', ...more });
  function clean(list, master, styles, own = () => ({})) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).slice(0, MAX).filter(q => q && (q.box === true || /^ph[a-z0-9]{1,22}$/.test(q.f) && q.pw >= 1 && q.ph >= 1)).map(q => {
      let i = /^[a-z0-9]{1,12}$/.test(q.id) && !seen.has(q.id) ? q.id : id(); seen.add(i);
      return make({ id: i, f: q.box ? '' : q.f, name: typeof q.name === 'string' ? q.name.slice(0, 200) : '', ...(master ? { side: q.side === 'L' ? 'L' : 'R' } : { k: Math.round(num(q.k, 0, 0, 4999)) }), x: num(q.x, 0, -3000, 3000), y: num(q.y, 0, -3000, 3000), w: num(q.w, 50, 1, 6000), h: num(q.h, 50, 1, 6000), pw: Math.round(num(q.pw, 1, 1, 1e5)), ph: Math.round(num(q.ph, 1, 1, 1e5)), cs: ['cmyk', 'gray'].includes(q.cs) ? q.cs : 'rgb',
        fit: ['fit', 'free'].includes(q.fit) ? q.fit : 'fill', cx: num(q.cx, .5, -5, 6), cy: num(q.cy, .5, -5, 6), z: num(q.z, 1, .05, 50), wrap: q.wrap !== false, gap: num(q.gap, 4, 0, 100), cap: typeof q.cap === 'string' ? q.cap.slice(0, q.box ? 50000 : 5000) : '', cst: !styles || styles.includes(q.cst) ? q.cst || 'note' : 'note', cgap: num(q.cgap, 2, 0, 100), ...(q.box ? { box: true, own: own(q.own), va: ['center', 'bottom'].includes(q.va) ? q.va : 'top' } : {}) });
    });
  }
  /* 판형을 바꾸면 자리와 크기도 같은 비율로 옮긴다 */
  const resize = (l, kx, ky) => l?.forEach(q => set(q, { x: r2(q.x * kx), y: r2(q.y * ky), w: Math.max(1, r2(q.w * kx)), h: Math.max(1, r2(q.h * ky)) }));
  const last = it => (it.pics || []).reduce((a, q) => Math.max(a, q.k), -1);

  /* 쪽 가득한 이미지가 어느 면에 맞춰 놓였는지: 한쪽은 재단선 밖(도련), 다른 쪽은 책등에 딱 닿는다. 아니면 '' */
  const sideOf = (q, w) => q.x < -1 && Math.abs(q.x + q.w - w) < 1 ? 'L' : q.x + q.w > w + 1 && Math.abs(q.x) < 1 ? 'R' : '';
  /* 그 이미지가 앞 글이 늘고 줄어 반대쪽 면에 오면 도련이 책등 쪽에 남으므로, 자리만 뒤집어 바깥으로 보낸다 */
  const turned = (q, side, w) => { const s = sideOf(q, w); return !!s && s !== side; }, turn = (q, side, w) => turned(q, side, w) ? { ...q, x: r2(w - q.x - q.w) } : q;
  /* 두 쪽이 한 그림인지. a는 먼저 오는 쪽의 이미지, b는 다음 쪽의 이미지, first는 먼저 오는 면('L', 오른쪽 넘김은 'R') */
  function pair(a = [], b = [], w, first = 'L', same = true) {
    const next = first === 'L' ? 'R' : 'L', out = (q, s) => s === 'L' ? q.x + q.w > w + 10 && q.x < w : q.x < -10 && q.x + q.w > 0;
    return a.some(q => out(q, first)) || b.some(q => out(q, next)) || same && a.some(q => sideOf(q, w) === first) && b.some(q => sideOf(q, w) === next);
  }

  /* ---------- 쪽마다 놓이는 것 ---------- */
  const onMaster = (m, side, w) => (m.pics || []).filter(q => m.mirror || q.side === side).map(q => m.mirror && side === 'L' ? { ...q, x: w - q.x - q.w } : q);
  const onPage = (m, side, w, it, k) => [...onMaster(m, side, w), ...(it?.pics || []).filter(q => q.k === k).map(q => turn(q, side, w))].map(q => q.box ? { ...q, sd: side } : q);
  /* 마주 보는 쪽에서 책등을 넘어오는 이미지 */
  const over = (list, side, w) => list.map(q => ({ ...q, x: q.x + (side === 'R' ? -w : w), far: true })).filter(q => q.x < w - .01 && q.x + q.w > .01);
  /* page와 mate는 { it, k, m, side }. mate는 마주 보는 쪽이고 없으면 null */
  const around = (page, mate, w) => [...(mate ? over(onPage(mate.m, mate.side, w, mate.it, mate.k), page.side, w).map(q => ({ ...q, cm: mate.m })) : []), ...onPage(page.m, page.side, w, page.it, page.k).map(q => ({ ...q, cm: page.m }))];

  /* 캡션을 그림 아래에 그림 폭으로 앉힌다. { x, y, w, h, lines, m } m은 줄의 자리를 읽을 때 쓰는 영역 */
  function caption(q, m, faceOf) {
    if (q.box) { // 글상자: 상자 안에만 앉히고, 넘치는 글은 over로 알린다
      if (!q.cap.trim()) return null; const t = T(), ps = {}; q.cap.split('\n').forEach((_, i) => { ps[i] = { ...q.own, s: q.cst }; });
      const f = { x: q.x, y: q.y, w: q.w, h: q.h }, box = { ...m, pad: 0, va: q.va, mirror: false, R: [f], L: [f] }, c = t.compose(q.cap, { masterAt: () => box, sideAt: () => q.sd || 'R', faceOf, w: 1, limit: 1, ps }); return { ...f, lines: c.pages[0].lines, m: box, over: c.over };
    }
    if (!q.cap.trim()) return null; const t = T(), text = q.cap.replace(/\s+$/, ''), ps = {}; text.split('\n').forEach((_, i) => { ps[i] = { s: q.cst }; });
    const f = { x: q.x, y: q.y + q.h + q.cgap, w: q.w, h: 3000 }, box = { ...m, pad: 0, va: 'top', mirror: false, R: [f], L: [f] }, lines = t.compose(text, { masterAt: () => box, sideAt: () => 'R', faceOf, w: 1, limit: 1, ps }).pages[0].lines, s = t.styleOf(m, q.cst), end = lines.at(-1);
    return { ...f, h: end ? end.y + s.size * t.PT * .25 : 0, lines, m: box };
  }
  /* 글이 피해야 할 네모들 */
  const holes = (list, faceOf) => list.filter(q => q.wrap).map(q => { const c = q.box ? null : caption(q, q.cm, faceOf), g = q.gap; return { x: q.x - g, y: q.y - g, w: q.w + 2 * g, h: (c ? c.y + c.h - q.y : q.h) + 2 * g }; });

  /* 인쇄 전 점검이 쓰는 목록: 책에 놓인 이미지마다 자리, 실제 크기, 해상도. at은 쪽 이름표('원고id:몇 번째')이고 마스터에 놓인 것은 null */
  const every = b => [...b.masters.flatMap(m => (m.pics || []).map(q => ({ q, master: m, item: null, at: null }))), ...b.parts.flatMap(p => p.items.flatMap(it => (it.pics || []).map(q => ({ q, master: null, item: it, at: `${it.id}:${q.k}` }))))], boxes = b => every(b).filter(o => o.q.box), list = b => every(b).filter(o => !o.q.box).map(o => { const i = inner(o.q); return { ...o, name: o.q.name, ppi: ppi(o.q), px: [o.q.pw, o.q.ph], box: [o.q.w, o.q.h], mm: [r2(i.w), r2(i.h)], cs: o.q.cs }; });
  const fileIds = b => new Set(list(b).map(o => o.q.f));

  /* ---------- 이미지 파일 ---------- */
  const isJpeg = b => b[0] === 0xff && b[1] === 0xd8, isPng = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const str = (b, a, n) => String.fromCharCode(...b.subarray(a, a + n)), join = l => { const o = new Uint8Array(l.reduce((a, p) => a + p.length, 0)); let p = 0; for (const x of l) { o.set(x, p); p += x.length; } return o; };
  /* JPEG의 머리를 읽고, 찍은 곳 같은 사진 정보(EXIF, XMP, IPTC)를 뺀 바이트를 돌려준다. 그림은 다시 누르지 않는다 */
  function jpeg(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [b.subarray(0, 2)], icc = []; let p = 2, w = 0, h = 0, n = 0, turn = 1, adobe = false;
    while (p + 4 <= b.length) {
      if (b[p] !== 0xff) throw new Error('jpeg'); const k = b[p + 1]; if (k === 0xff) { p++; continue; } if (k === 0xda) break;
      const len = v.getUint16(p + 2), a = p + 4, end = p + 2 + len, tag = str(b, a, Math.min(14, Math.max(0, len - 2))); let keep = true; if (len < 2 || end > b.length) throw new Error('jpeg');
      if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) { h = v.getUint16(a + 1); w = v.getUint16(a + 3); n = b[a + 5]; }
      else if (k === 0xe0) keep = false; else if (k === 0xe1 || k === 0xed || k === 0xfe) { keep = false; if (tag.startsWith('Exif\0\0')) turn = turnOf(b.subarray(a + 6, end)); }
      else if (k === 0xe2) { if (tag.startsWith('ICC_PROFILE\0')) icc.push([b[a + 12], b.subarray(a + 14, end)]); else keep = false; } else if (k === 0xee && tag.startsWith('Adobe')) adobe = true;
      if (keep) out.push(b.subarray(p, end)); p = end;
    }
    if (!w || !h || p + 4 > b.length) throw new Error('jpeg');
    // 해상도 표시는 모두 72ppi로 맞춘다. 실제 해상도는 놓인 크기로 센다
    if (!adobe) out.splice(1, 0, Uint8Array.of(0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 0, 72, 0, 72, 0, 0));
    return { w, h, cs: n === 4 ? 'cmyk' : n === 1 ? 'gray' : 'rgb', n, turn, adobe, icc: icc.length ? join(icc.sort((x, y) => x[0] - y[0]).map(q => q[1])) : null, bytes: join([...out, b.subarray(p)]) };
  }
  function turnOf(t) {
    try { const v = new DataView(t.buffer, t.byteOffset, t.byteLength), le = t[0] === 0x49, at = v.getUint32(4, le); for (let i = 0, n = v.getUint16(at, le); i < n; i++) if (v.getUint16(at + 2 + i * 12, le) === 0x112) return v.getUint16(at + 10 + i * 12, le) || 1; } catch {} return 1;
  }
  /* PNG에서 그림에 필요 없는 덩어리를 뺀다. 색 프로파일이 든 것은 화면에서 sRGB로 바꿔 받아야 한다 */
  function png(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [b.subarray(0, 8)]; let p = 8, icc = false, alpha = [4, 6].includes(b[25]);
    while (p + 12 <= b.length) { const n = v.getUint32(p), t = str(b, p + 4, 4), end = p + 12 + n; if (end > b.length) throw new Error('png'); if (t === 'iCCP') icc = true; if (t === 'tRNS') alpha = true; if (['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(t)) out.push(b.subarray(p, end)); p = end; if (t === 'IEND') break; }
    return { w: v.getUint32(16), h: v.getUint32(20), cs: [0, 4].includes(b[25]) ? 'gray' : 'rgb', icc, alpha, bytes: join(out) };
  }

  /* ---------- PDF ---------- */
  /* 원본 JPEG은 다시 누르지 않고 색 프로파일까지 그대로 넣는다 */
  /* 색 팔레트가 있는 PNG(망점이나 선 그림)는 압축된 줄을 풀지 않고 그대로 넣는다. 몇 색뿐인 그림을 RGB로 풀면 느리고 커진다 */
  function flat(b) {
    if (b[25] !== 3 || b[28]) return null; const v = new DataView(b.buffer, b.byteOffset, b.byteLength), rows = []; let p = 8, pal = null;
    while (p + 12 <= b.length) { const n = v.getUint32(p), t = str(b, p + 4, 4), a = p + 8; if (t === 'tRNS') return null; if (t === 'PLTE') pal = b.subarray(a, a + n); if (t === 'IDAT') rows.push(b.subarray(a, a + n)); p = a + n + 4; }
    return pal && rows.length ? { w: v.getUint32(16), h: v.getUint32(20), bits: b[24], pal, bytes: join(rows) } : null;
  }
  async function embed(PDFLib, d, bytes) {
    const f = isPng(bytes) && flat(bytes); if (f) return d.context.register(PDFLib.PDFRawStream.of(d.context.obj({ Type: 'XObject', Subtype: 'Image', Width: f.w, Height: f.h, BitsPerComponent: f.bits, ColorSpace: ['Indexed', 'DeviceRGB', f.pal.length / 3 - 1, PDFLib.PDFHexString.of([...f.pal].map(x => x.toString(16).padStart(2, '0')).join(''))], Filter: 'FlateDecode', DecodeParms: { Predictor: 15, Colors: 1, BitsPerComponent: f.bits, Columns: f.w }, Length: f.bytes.length }), f.bytes));
    const ctx = d.context; if (!isJpeg(bytes)) { const i = await d.embedPng(bytes); await i.embed(); return i.ref; }
    const j = jpeg(bytes), dev = { 1: 'DeviceGray', 3: 'DeviceRGB', 4: 'DeviceCMYK' }[j.n]; if (!dev) throw new Error('jpeg'); let cs = dev;
    if (j.icc && str(j.icc, 16, 4) === { 1: 'GRAY', 3: 'RGB ', 4: 'CMYK' }[j.n]) cs = ['ICCBased', ctx.register(ctx.flateStream(j.icc, { N: j.n, Alternate: dev }))];
    return ctx.register(PDFLib.PDFRawStream.of(ctx.obj({ Type: 'XObject', Subtype: 'Image', Width: j.w, Height: j.h, BitsPerComponent: 8, ColorSpace: cs, Filter: 'DCTDecode', Length: j.bytes.length, ...(j.n === 4 && j.adobe ? { Decode: [1, 0, 1, 0, 1, 0, 1, 0] } : {}) }), j.bytes));
  }
  /* PDF 쪽에 그릴 명령. at(x, y)는 쪽의 mm를 PDF 좌표로 바꾼 글 */
  function ops(q, name, at, F) { const i = inner(q); return `q ${at(q.x, q.y + q.h)} ${F(q.w * MM)} ${F(q.h * MM)} re W n ${F(i.w * MM)} 0 0 ${F(i.h * MM)} ${at(i.x, i.y + i.h)} cm /${name} Do Q`; }

  /* ---------- 인디자인 ----------
     그림은 문서 안에 넣어(embed) 링크가 끊기지 않게 한다. to(x, y)는 쪽의 mm를 펼침면의 pt로. data(f)는 base64로 적은 파일 */
  function idml(q, key, { to, data, n, x }) {
    const file = data(q.f); if (!file) return ''; const i = inner(q), [x0, y0] = to(q.x, q.y), [x1, y1] = to(q.x + q.w, q.y + q.h), [ix, iy] = to(i.x, i.y), s = i.w * MM / q.pw, png = !file.startsWith('/9j/'), name = (q.name || '이미지').replace(/\.[^.]*$/, '') + (png ? '.png' : '.jpg'), g = n(q.gap * MM), eff = q.ppi || ppi(q);
    const pts = [[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(p => { const a = `${n(p[0])} ${n(p[1])}`; return `<PathPointType Anchor="${a}" LeftDirection="${a}" RightDirection="${a}"/>`; }).join('');
    return `<Rectangle Self="${key}" ContentType="GraphicType" AppliedObjectStyle="ObjectStyle/$ID/[None]" ItemLayer="hkLayer" Name="${x(q.name)}" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0" ItemTransform="1 0 0 1 0 0"><Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>${pts}</PathPointArray></GeometryPathType></PathGeometry></Properties>${wrap(q.wrap, g, g, q.cap.trim() ? '0' : g, g)}<Image Self="${key}i" Space="$ID/#Links_${{ cmyk: 'CMYK', gray: 'Gray' }[q.cs] || 'RGB'}" ActualPpi="72 72" EffectivePpi="${eff} ${eff}" ImageRenderingIntent="UseColorSettings" ImageTypeName="${png ? '$ID/Portable Network Graphics (PNG)' : '$ID/JPEG'}" AppliedObjectStyle="ObjectStyle/$ID/[None]" ItemTransform="${s.toFixed(6)} 0 0 ${s.toFixed(6)} ${n(ix)} ${n(iy)}"><Properties><Profile type="string">$ID/Embedded</Profile><GraphicBounds Left="0" Top="0" Right="${q.pw}" Bottom="${q.ph}"/><Contents><![CDATA[${file}]]></Contents></Properties><Link Self="${key}l" LinkResourceURI="file:Links/${encodeURIComponent(name)}" LinkResourceFormat="${png ? '$ID/Portable Network Graphics (PNG)' : '$ID/JPEG'}" StoredState="Embedded" LinkClassID="35906" LinkObjectModified="false" LinkResourceModified="false" CanEmbed="true" CanUnembed="true" CanPackage="true" ImportPolicy="NoAutoImport" ExportPolicy="NoAutoExport"/></Image></Rectangle>`;
  }
  const wrap = (on, t, l, b, r) => `<TextWrapPreference Inverse="false" ApplyToMasterPageOnly="false" TextWrapSide="LargestArea" TextWrapMode="${on ? 'BoundingBoxTextWrap' : 'None'}"><Properties><TextWrapOffset Top="${t}" Left="${l}" Bottom="${b}" Right="${r}"/></Properties></TextWrapPreference>`;

  const api = { sideOf, turned, turn, pair, inner, ppi, set, make, fid, makeBox, every, boxes, clean, resize, last, onMaster, onPage, over, around, caption, holes, list, fileIds, isJpeg, isPng, jpeg, png, embed, ops, idml, wrap, join };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKPhoto = api;
})(typeof self !== 'undefined' ? self : this);
