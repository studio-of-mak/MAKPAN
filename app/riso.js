/* 리소: 쪽마다 어떤 잉크로 찍을지 정하고, 색을 잉크별 판으로 나누고, 겹친 모습을 보여 주고, 잉크마다 그레이스케일 PDF를 쓴다.
   앞부분은 화면과 상관없는 계산이라 Node에서도 돈다. 화면(mount)은 app.js가 필요한 것만 넘겨준다. 길이는 mm.
   잉크 이름과 화면용 색값: riso-colors 1.0.1 (MIT, Copyright (c) 2017 Matt DesLauriers), 원자료는 stencil.wiki/colors. 모두 어림값이다 */
(function (root) {
  const INKS = [['Black', '검정', '#000000'], ['Gray', '회색', '#928d88'], ['Light Gray', '밝은 회색', '#88898a'], ['Blue', '파랑', '#0078bf'], ['Medium Blue', '미디엄 블루', '#3255a4'], ['Federal Blue', '페더럴 블루', '#3d5588'], ['Cornflower', '콘플라워', '#62a8e5'], ['Aqua', '아쿠아', '#5ec8e5'], ['Teal', '틸', '#00838a'], ['Mint', '민트', '#82d8d5'], ['Green', '초록', '#00a95c'], ['Hunter Green', '헌터 그린', '#407060'], ['Fluorescent Green', '형광 초록', '#44d62c'],
    ['Yellow', '노랑', '#ffe800'], ['Fluorescent Yellow', '형광 노랑', '#ffe900'], ['Sunflower', '선플라워', '#ffb511'], ['Orange', '주황', '#ff6c2f'], ['Fluorescent Orange', '형광 주황', '#ff7477'], ['Red', '빨강', '#ff665e'], ['Bright Red', '브라이트 레드', '#f15060'], ['Crimson', '크림슨', '#e45d50'], ['Fluorescent Pink', '형광 분홍', '#ff48b0'], ['Burgundy', '버건디', '#914e72'], ['Purple', '보라', '#765ba7'], ['Violet', '바이올렛', '#9d7ad2'], ['Brown', '갈색', '#925f52'], ['Flat Gold', '플랫 골드', '#bb8b41'], ['Metallic Gold', '메탈릭 골드', '#ac936e']];
  const slug = n => n.toLowerCase().replace(/[^a-z]/g, '').slice(0, 24);
  const COMMON = INKS.map(([name, ko, hex]) => ({ id: slug(name), name, ko, hex })), KO = new Map(COMMON.map(i => [i.id, i.ko]));
  const MODES = [['match', '색 맞춤'], ['tone', '명암만']], CAPS = [[100, '100% (그대로)'], [85, '85%'], [70, '70%']], DPIS = [[300, '300dpi'], [600, '600dpi']], MAX = 4;
  // 인쇄 가능 영역의 처음 값은 A3 기계를 쓰는 한 스튜디오(Good Press)의 안내값이다. 기계마다 다르므로 화면에서 고친다
  const AREA = [404, 281], A3 = [420, 297];
  const fresh = () => ({ inks: ['black', 'blue', 'fluorescentpink', 'yellow'].map(id => { const { name, hex } = COMMON.find(i => i.id === id); return { id, name, hex }; }), base: ['black', 'fluorescentpink'], pages: [], mode: 'match', key: true, cap: 100, only: false, show: '', dpi: 300, aw: AREA[0], ah: AREA[1] });

  /* 저장된 내용을 믿고 쓸 수 있는 꼴로. 한 번도 고치지 않은 책은 null */
  function clean(x) {
    if (!x || typeof x !== 'object') return null;
    const f = fresh(), okId = v => typeof v === 'string' && /^[a-z0-9]{1,24}$/.test(v), one = (v, l, d) => l.some(q => q[0] === v) ? v : d, seen = new Set(), num = (v, d) => Number.isFinite(+v) && +v >= 20 ? Math.min(3000, +v) : d;
    const inks = (Array.isArray(x.inks) ? x.inks : []).slice(0, 60).filter(i => okId(i?.id) && !seen.has(i.id) && seen.add(i.id)).map(i => ({ id: i.id, name: typeof i.name === 'string' && i.name.trim() ? i.name.slice(0, 40) : '잉크', hex: /^#[0-9a-f]{6}$/.test(i.hex) ? i.hex : '#000000' }));
    if (!inks.length) return f;
    const pick = l => [...new Set(Array.isArray(l) ? l : [])].filter(id => seen.has(id)).slice(0, MAX), base = pick(x.base);
    const okT = t => (Number.isInteger(t) && t > 0) || (typeof t === 'string' && /^([a-z0-9]{1,12}:\d{1,4}|cover:[a-zA-Z]{1,12})$/.test(t)), had = new Set();
    return { inks, base: base.length ? base : [inks[0].id], pages: (Array.isArray(x.pages) ? x.pages : []).slice(0, 2e4).filter(p => okT(p?.t) && !had.has(p.t) && had.add(p.t)).map(p => ({ t: p.t, inks: pick(p.inks) })).filter(p => p.inks.length), mode: one(x.mode, MODES, 'match'), key: x.key !== false, cap: one(x.cap, CAPS, 100), only: !!x.only, show: typeof x.show === 'boolean' ? x.show : '', dpi: one(x.dpi, DPIS, 300), aw: num(x.aw, f.aw), ah: num(x.ah, f.ah) };
  }

  /* ---------- 색 나누기 ---------- */
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), grayOf = c => .299 * c[0] + .587 * c[1] + .114 * c[2];
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* 잉크를 a만큼씩 겹쳐 찍은 색 */
  const mix = (inks, a) => [0, 1, 2].map(c => inks.reduce((p, k, i) => p * (1 - a[i] * (1 - k[c])), 1));
  /* 겹친 색이 t에 가장 가까워지는 잉크 양. 잉크 하나만 움직이면 결과가 직선으로 변하므로 하나씩 돌아가며 맞춘다 */
  function solve(t, inks) {
    let best = null;
    for (const from of [0, .5]) {
      const a = inks.map(() => from);
      for (let r = 0; r < 60; r++) for (let i = 0; i < a.length; i++) {
        let up = 0, dn = 2e-3; // 같은 색이면 잉크를 덜 쓰는 쪽으로
        for (let c = 0; c < 3; c++) { let rest = 1; for (let j = 0; j < a.length; j++) if (j !== i) rest *= 1 - a[j] * (1 - inks[j][c]); const d = rest * (1 - inks[i][c]); up += d * (rest - t[c]); dn += d * d; }
        a[i] = Math.min(1, Math.max(0, up / dn));
      }
      const m = mix(inks, a), e = m.reduce((s, v, c) => s + (v - t[c]) ** 2, 0) + 2e-3 * a.reduce((s, v) => s + v * v, 0); if (!best || e < best.e) best = { a, e };
    }
    return best.a;
  }
  /* 색 하나를 잉크마다의 농도(0~1)로 */
  function split(t, inks, { mode = 'match', key = true } = {}) {
    const dark = 1 - grayOf(t), order = inks.map((k, i) => [grayOf(k), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    if (inks.length === 1) return [dark];
    if (mode === 'tone') { const a = inks.map(() => 0); order.forEach((i, r) => { a[i] = r ? dark * (1 - .12 * (r - 1)) : dark ** 1.8; }); return a; }
    const a = solve(t, inks); if (!key) return a;
    // 무채색은 가장 진한 잉크 한 판에만 둔다. 글자가 여러 판에 나뉘면 어긋날 때 번져 보인다
    const gray = 1 - step(.08, .25, Math.max(...t) - Math.min(...t)); return a.map((v, i) => v * (1 - gray) + (i === order[0] ? dark * gray : 0));
  }
  /* 자주 쓰는 표. 17³칸을 미리 풀어 두고 사이는 잇는다 */
  const N = 17, tables = new Map();
  function table(hexes, set = {}) {
    const key = JSON.stringify([hexes, set.mode, set.key, set.cap]); if (tables.has(key)) return tables.get(key);
    const inks = hexes.map(rgbOf), n = inks.length, cap = (set.cap || 100) / 100, T = new Float32Array(N ** 3 * n);
    for (let r = 0, q = 0; r < N; r++) for (let g = 0; g < N; g++) for (let b = 0; b < N; b++, q += n) split([r / 16, g / 16, b / 16], inks, set).forEach((v, i) => { T[q + i] = v * cap * 255; });
    if (tables.size > 40) tables.delete(tables.keys().next().value); tables.set(key, T); return T;
  }
  /* px(RGBA)의 한 네모를 잉크마다의 판(out[i], 0은 흰 종이, 255는 꽉 참)에 적는다 */
  function separate(px, W, rect, T, out, outW = W, dy = 0) {
    const n = out.length, [x0, y0, x1, y1] = rect, P = new Uint32Array(px.buffer, px.byteOffset, px.length >> 2), last = new Uint8Array(n), S = N * N * n; let was = -1;
    for (let y = y0; y < y1; y++) for (let x = x0, p = y * W + x0, q = (y + dy) * outW + x0; x < x1; x++, p++, q++) {
      const v = P[p]; if (v === 0xffffffff) continue;
      if (v !== was) {
        was = v; const a = (v >>> 24) / 255, ch = s => (((v >>> s) & 255) * a + 255 * (1 - a)) / 255 * 16, r = ch(0), g = ch(8), b = ch(16), ri = Math.min(15, r | 0), gi = Math.min(15, g | 0), bi = Math.min(15, b | 0), fr = r - ri, fg = g - gi, fb = b - bi, o = (ri * N * N + gi * N + bi) * n;
        for (let i = 0; i < n; i++) { const k = o + i, m = (u, w, f) => u + (w - u) * f, c = z => m(m(T[z], T[z + n], fb), m(T[z + N * n], T[z + N * n + n], fb), fg), d = m(c(k), c(k + S), fr); last[i] = d < 2.5 ? 0 : d + .5; }
      }
      for (let i = 0; i < n; i++) out[i][q] = last[i];
    }
  }
  /* 판들을 겹쳐 화면 그림(RGBA)으로. plates: [{ p, hex, dx, dy, turn }]. dot이 있으면 그 간격(화소)의 망점으로 바꿔 그린다 */
  function overprint(plates, W, H, dot = 0) {
    const n = W * H, R = new Float32Array(n * 3).fill(255), out = new Uint8ClampedArray(n * 4);
    for (const { p, hex, dx = 0, dy = 0, turn = 0 } of plates) {
      const k = rgbOf(hex), c = Math.cos(turn) * 2 * Math.PI / (dot || 1), s = Math.sin(turn) * 2 * Math.PI / (dot || 1);
      for (let y = Math.max(0, dy); y < Math.min(H, H + dy); y++) for (let x = Math.max(0, dx), q = y * W + x; x < Math.min(W, W + dx); x++, q++) {
        let a = p[q - dy * W - dx]; if (!a) continue; a /= 255;
        // 글자처럼 농도가 갑자기 바뀌는 가장자리는 실제 망점이 화면보다 훨씬 촘촘하므로 그대로 둔다
        const o = q - dy * W - dx, edge = dot && Math.abs((p[o - 1] ?? 0) - (p[o + 1] ?? 0)) + Math.abs((p[o - W] ?? 0) - (p[o + W] ?? 0)) > 70;
        if (dot && a < .995 && !edge) { const w = (Math.cos(x * c + y * s) + Math.cos(y * c - x * s)) / 4 + .5; a = Math.min(1, Math.max(0, (w - 1 + a) * dot * .7 + .5)); }
        for (let i = 0; i < 3; i++) R[q * 3 + i] *= 1 - a * (1 - k[i]);
      }
    }
    for (let i = 0; i < n; i++) { out[i * 4] = R[i * 3]; out[i * 4 + 1] = R[i * 3 + 1]; out[i * 4 + 2] = R[i * 3 + 2]; out[i * 4 + 3] = 255; }
    return out;
  }
  const ANGLES = [45, 75, 15, 0].map(d => d * Math.PI / 180), SLIP = [[0, 0], [.9, -.6], [-.7, .8], [.5, 1]];

  /* 판 한 면의 쪽 자리를 왼쪽 위에서 잰 화소로. 뒷면을 돌려 앉힌 판은 자리도 함께 돈다 */
  function rects(sh, side, k, W, H) {
    const up = sh.tumble && side.key === 'BACK', at = (v, hi) => Math.min(hi, Math.max(0, Math.round(v * k)));
    return side.cells.map(c => { let [x, y, w, h] = c.clip; y = sh.H - y - h; if (up) { x = sh.W - x - w; y = sh.H - y - h; } return [at(x, W), at(y, H), at(x + w, W), at(y + h, H)]; });
  }
  /* 재단 크기의 그림이 인쇄 가능 영역(가운데)을 넘는지 */
  function spill(sh, aw, ah) {
    const l = Math.max(aw, ah), s = Math.min(aw, ah), w = sh.W >= sh.H ? l : s, h = sh.W >= sh.H ? s : l, mx = Math.max(0, (sh.W - w) / 2), my = Math.max(0, (sh.H - h) / 2);
    const over = sh.sides.some(d => d.cells.some(c => c.page && (c.x < mx - .05 || c.y < my - .05 || c.x + c.w > sh.W - mx + .05 || c.y + c.h > sh.H - my + .05)));
    return { over, box: [mx, my, sh.W - 2 * mx, sh.H - 2 * my] };
  }

  /* ---------- PDF 쓰기 ---------- */
  const zlib = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  /* 잉크 하나의 PDF에 판 한 면을 더한다. plane은 0이 흰 종이인 농도라 뒤집어 읽게 한다(Decode) */
  async function addPlate(PDFLib, doc, font, { plane, w, h, sh, side, marks, label, bars }) {
    const { PDFName, PDFRawStream } = PDFLib, ctx = doc.context, MM = 72 / 25.4, F = v => (Math.round(v * 1e5) / 1e5).toString(), pt = v => F(v * MM), pg = doc.addPage([sh.W * MM, sh.H * MM]), body = await zlib(plane);
    const im = ctx.register(PDFRawStream.of(ctx.obj({ Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Decode: [1, 0], Filter: 'FlateDecode', Length: body.length }), body));
    const line = l => `${pt(l[0])} ${pt(l[1])} m ${pt(l[2])} ${pt(l[3])} l S`, ops = [`q ${pt(sh.W)} 0 0 ${pt(sh.H)} 0 0 cm /Plate Do Q`, 'q'];
    if (sh.tumble && side.key === 'BACK') ops.push(`-1 0 0 -1 ${pt(sh.W)} ${pt(sh.H)} cm`);
    ops.push('0 G 0 g 0.25 w', ...marks.crop.map(line), '[2 1.5] 0 d', ...marks.fold.map(line), '[] 0 d');
    for (const [x, y] of marks.reg) { const r = 1.5, k = r * .5523, p = (...v) => v.map(pt).join(' '); ops.push(line([x - 2.3, y, x + 2.3, y]), line([x, y - 2.3, x, y + 2.3]), `${p(x + r, y)} m ${p(x + r, y + k, x + k, y + r, x, y + r)} c ${p(x - k, y + r, x - r, y + k, x - r, y)} c ${p(x - r, y - k, x - k, y - r, x, y - r)} c ${p(x + k, y - r, x + r, y - k, x + r, y)} c S`); }
    if (bars) for (const b of marks.bars) ops.push(`${b.map(pt).join(' ')} re f`);
    ops.push(`BT /F1 6 Tf ${pt(sh.box[0] + sh.box[2] * .09)} ${pt(sh.box[1] + sh.box[3] + 3)} Td (${label.replace(/[^ -~]/g, '').replace(/[()\\]/g, '')}) Tj ET`, 'Q');
    pg.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(ops.join('\n')))); pg.node.set(PDFName.of('Resources'), ctx.obj({ XObject: { Plate: im }, Font: { F1: font.ref } }));
  }

  const api = { INKS: COMMON, MODES, MAX, fresh, clean, split, mix, rgbOf, table, separate, overprint, rects, spill, addPlate, mount };

  /* ---------- 화면 ----------
     A는 app.js가 넘긴 것: B, st, J, o, grid(지금 값), H, K, thumb, esc, opt, hint, update, saveFile, zip, isCover, spots, slots, name, stamp, spine, rgb, cmykOf, runs */
  function mount(A) {
    const $ = id => document.getElementById(id), { esc, opt, H } = A, look = { of: 'all', slip: true, dot: false, area: true, cover: false, more: false }; let sel = new Set(), job = 0, held = null, busy = false, whose = '';
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    $('mid').insertAdjacentHTML('beforeend', `<section class="pane" id="rpane" aria-label="리소"><div class="ph"><div><h2>리소</h2><p>쪽마다 잉크를 고르면 색을 잉크별 판으로 나눕니다. 하리꼬미는 인쇄판 탭에서 정한 그대로 이어집니다. 화면의 잉크 색은 어림값입니다.</p></div><button type="button" class="chip" id="rabout" aria-expanded="false" aria-controls="rguide">리소 알아보기</button></div><div id="rguide" hidden>${GUIDE}</div><div id="rtools"></div><div id="rview"></div><p id="rcov" class="note" role="status"></p><div id="rpages"></div></section>`);
    $('right').insertAdjacentHTML('beforeend', '<div id="rside"></div>');
    // 설명은 처음 들어왔을 때 펼쳐 두고, 한 번 닫으면 다시 부를 때만 연다
    const GKEY = 'makpan-riso-guide', guide = on => { $('rguide').hidden = !on; $('rabout').setAttribute('aria-expanded', on); try { localStorage[GKEY] = on ? 'on' : 'off'; } catch {} };
    let shut = false; try { shut = localStorage[GKEY] === 'off'; } catch {} guide(!shut);
    $('rabout').onclick = () => { guide($('rguide').hidden); if (!$('rguide').hidden) $('rpane').scrollTop = 0; }; $('rgx').onclick = () => { guide(false); $('rabout').focus(); };
    const cfg = () => A.B.riso || fresh(), edit = f => { const r = A.B.riso ||= fresh(); f(r); if (r.show === '') r.show = true; A.update(); };
    const ink = (r, id) => r.inks.find(i => i.id === id), title = i => KO.has(i.id) ? `${i.name} <small>${KO.get(i.id)}</small>` : esc(i.name);
    const isRiso = m => /^리소/.test(A.B.kinds.find(k => k.id === m.kind)?.name || '');

    /* 쪽 자리마다의 열쇠. 본문은 자리 번호, 표지는 앞표지 같은 이름 */
    const keyOf = (c, inside) => A.isCover() ? c.slot || (inside || (c.page && c.page === A.J.cover.slots.frontIn) ? 'frontIn' : 'front') : c.page ? c.page - 1 : null;
    const tokOf = k => A.isCover() ? `cover:${k}` : A.grid[k]?.tok;
    function plan(r) { // 열쇠 → 찍을 잉크들. 빈 목록이면 찍지 않는 쪽
      const own = new Map(), cov = A.isCover(), on = new Set(), idx = t => cov ? (String(t).startsWith('cover:') ? t.slice(6) : undefined) : A.spots.get(t);
      for (const p of r.pages) { const k = idx(p.t); if (k !== undefined) own.set(k, p.inks); } if (r.only) for (const m of A.B.marks) if (isRiso(m)) on.add(idx(m.t));
      return { own, of: k => { if (k === null || (r.only && !on.has(k))) return []; const l = own.get(k) || r.base; return r.inks.filter(i => l.includes(i.id)).map(i => i.id); } };
    }
    /* 인쇄판과 3D에 리소로 보일 쪽인지. key는 자리 번호나 표지 자리. 리소 화면을 아직 안 만졌으면 가공에 리소를 붙인 쪽만 */
    function inksAt(key, cov = false) {
      const r = cfg(); if (r.show === false) return []; const is = t => cov ? t === `cover:${key}` : A.spots.get(t) === key, own = r.pages.find(p => is(p.t))?.inks, mark = A.B.marks.some(m => isRiso(m) && is(m.t)); if (r.show === true && !r.only ? false : !mark && !(own && !r.only)) return [];
      const l = own || r.base; return r.inks.filter(i => l.includes(i.id)).map(i => i.id);
    }
    /* 화소를 이 잉크들로 나눴다가 다시 겹친다. 흰 종이에 잉크만 찍은 모습 */
    function press(px, W, h, ids) { const r = cfg(), out = ids.map(() => new Uint8Array(W * h)); separate(px, W, [0, 0, W, h], table(ids.map(d => ink(r, d).hex), r), out); return overprint(ids.map((d, i) => ({ p: out[i], hex: ink(r, d).hex })), W, h); }
    /* 판 한 면에 쓰는 잉크. 서랍에 놓인 차례대로 */
    const inksOn = (r, P, side, si) => { const u = new Set(); for (const c of side.cells) if ((c.page && A.J.list[c.page - 1]) || c.paint) for (const i of P.of(keyOf(c, si === 1))) u.add(i); return r.inks.filter(i => u.has(i.id)); };

    /* 판 한 면을 화면 크기로 그리고 잉크별로 나눈다 */
    const pics = new Map(), decode = async url => { if (!pics.has(url)) { if (pics.size > 60) pics.delete(pics.keys().next().value); const im = new Image(); im.src = url; pics.set(url, im.decode().then(() => im)); } return pics.get(url); };
    async function plates(r, P, sh, side, si, k, still) {
      const W = Math.round(sh.W * k), h = Math.round(sh.H * k), c = document.createElement('canvas'); c.width = W; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, h); g.scale(k, k);
      if (sh.tumble && side.key === 'BACK') { g.translate(sh.W, sh.H); g.rotate(Math.PI); }
      for (const q of side.cells) {
        const no = q.page && A.J.list[q.page - 1], [x, y, w, hh] = q.clip, src = no && A.J.src[no - 1]; if (!P.of(keyOf(q, si === 1)).length) continue;
        g.save(); g.beginPath(); g.rect(x, sh.H - y - hh, w, hh); g.clip();
        if (q.paint) { if (q.paint.bg) { g.fillStyle = A.rgb(q.paint.bg); g.fillRect(x, sh.H - y - hh, w, hh); } if (q.paint.text) g.drawImage(A.spine(q.w, q.h, Math.min(8, 1600 / q.h), A.rgb(q.paint.fg)), q.x, sh.H - q.y - q.h, q.w, q.h); }
        if (src) {
          const im = await A.thumb(no, Math.max(src.w, src.h) * k); if (!still()) return null;
          const z = H.fitScale(A.o, src, q); g.translate(q.x + q.w / 2 + q.shift, sh.H - q.y - q.h / 2); g.rotate((q.rot || 0) * Math.PI / 180);
          if (im) { const e = await decode(im.url); g.drawImage(e, -im.w * z / 2, -im.h * z / 2, im.w * z, im.h * z); }
          g.fillStyle = '#111'; for (const s of A.stamp(q)) { g.font = `${s.size * 25.4 / 72}px Helvetica,Arial,sans-serif`; g.textAlign = { l: 'left', c: 'center', r: 'right' }[s.a]; g.fillText(s.t, s.x - q.w / 2, s.y - q.h / 2); }
        }
        g.restore();
      }
      const px = g.getImageData(0, 0, W, h).data, on = inksOn(r, P, side, si), out = new Map(on.map(i => [i.id, new Uint8Array(W * h)])), at = rects(sh, side, k, W, h);
      side.cells.forEach((q, i) => { const l = P.of(keyOf(q, si === 1)).filter(d => out.has(d)); if (l.length) separate(px, W, at[i], table(l.map(d => ink(r, d).hex), r), l.map(d => out.get(d))); });
      return { W, h, k, on, out };
    }
    const markPath = (sh, m) => { const Y = y => sh.H - y, l = a => a.map(q => `M${q[0]} ${Y(q[1])}L${q[2]} ${Y(q[3])}`).join(''); return { line: l(m.crop) + m.reg.map(([x, y]) => `M${x - 2.3} ${Y(y)}h4.6M${x} ${Y(y) - 2.3}v4.6M${x + 1.5} ${Y(y)}a1.5 1.5 0 1 0-3 0a1.5 1.5 0 1 0 3 0`).join(''), fold: l(m.fold) }; };
    const marksOf = (sh, side) => H.marks({ ...A.o, regMarks: true }, sh, side);
    function paint() {
      if (!held) return; const r = cfg();
      held.sides.forEach((s, si) => {
        const c = $('rview').querySelectorAll('canvas')[si]; if (!c) return; const { W, h, k, on, out } = s.pl, show = on.filter(i => look.of === 'all' || look.of === i.id), g = c.getContext('2d'); c.width = W; c.height = h;
        const place = i => { const n = on.indexOf(i) % SLIP.length; return look.slip && look.of === 'all' ? SLIP[n].map(v => Math.round(v * k)) : [0, 0]; };
        g.putImageData(new ImageData(overprint(show.map(i => { const [dx, dy] = place(i); return { p: out.get(i.id), hex: ink(r, i.id)?.hex || i.hex, dx, dy, turn: ANGLES[on.indexOf(i) % ANGLES.length] }; }), W, h, look.dot ? 5 * devicePixelRatio : 0), W, h), 0, 0);
        // 맞춤표는 모든 판에 같은 자리로 찍히므로, 어긋난 만큼 겹선으로 보인다
        const { line, fold } = markPath(held.sh, marksOf(held.sh, s.side)); g.save(); g.scale(k, k); if (held.sh.tumble && s.side.key === 'BACK') { g.translate(held.sh.W, held.sh.H); g.rotate(Math.PI); } g.globalCompositeOperation = 'multiply'; g.lineWidth = Math.max(.12, .7 / k);
        const back = held.sh.tumble && s.side.key === 'BACK' ? -1 : 1; for (const i of show) { const [dx, dy] = place(i); g.save(); g.translate(back * dx / k, back * dy / k); g.strokeStyle = ink(r, i.id)?.hex || i.hex; g.stroke(new Path2D(line)); g.setLineDash([1.6, 1]); g.stroke(new Path2D(fold)); g.restore(); } g.restore();
        if (look.area) { const [x, y, w, hh] = spill(held.sh, r.aw, r.ah).box; g.save(); g.scale(k, k); g.strokeStyle = '#1700f2'; g.lineWidth = 1.2 / k; g.setLineDash([5 / k, 4 / k]); g.strokeRect(x, y, w, hh); g.restore(); }
      });
    }
    /* 넓고 진한 면이 있는지. 판 넓이에서 농도 90%를 넘는 몫 */
    function cover() {
      const l = []; for (const s of held.sides) for (const i of s.pl.on) { const p = s.pl.out.get(i.id); let n = 0, all = 0; for (const v of p) { all += v; if (v > 229) n++; } l.push({ i, side: s.side.name, mean: all / 255 / p.length * 100, full: n / p.length * 100 }); }
      const heavy = l.filter(q => q.full > 15); const say = held.sides.map(s => [s.side.name, l.filter(q => q.side === s.side.name && q.mean > .05)]).filter(q => q[1].length).map(([n, q]) => `${n} ${q.map(z => `${z.i.name} ${Math.max(1, Math.round(z.mean))}%`).join(', ')}`).join(' / ');
      $('rcov').textContent = say ? `잉크가 덮는 넓이: ${say}.${heavy.length ? ` ${heavy.map(q => `${q.side} ${q.i.name}`).join(', ')}에 진한 면이 넓습니다. 얼룩지거나 묻어날 수 있으니 농도를 낮추는 편이 안전합니다.` : ''}` : '이 판에는 리소로 찍을 내용이 없습니다.';
    }

    async function view(r, P) {
      const my = ++job, J = A.J, sh = J.pl.sheets[J.cur], box = $('rview'), two = sh.sides.length, room = Math.max(280, (box.clientWidth - 18 * (two - 1)) / two), k = Math.min(1500, room * devicePixelRatio) / sh.W, still = () => my === job && A.J === J;
      const sig = sh.sides.map(s => s.name).join() + sh.W + sh.H; if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = sh.sides.map(s => `<figure><figcaption>${s.name}</figcaption><canvas width="${sh.W}" height="${sh.H}" style="aspect-ratio:${sh.W}/${sh.H}" role="img" aria-label="${s.name} 미리보기"></canvas></figure>`).join(''); held = null; }
      const sides = []; for (const [si, side] of sh.sides.entries()) { const pl = await plates(r, P, sh, side, si, k, still).catch(e => { console.error(e); return null; }); if (!pl || !still()) return; sides.push({ side, pl }); }
      held = { sh, sides }; if (look.of !== 'all' && !sides.some(s => s.pl.on.some(i => i.id === look.of))) look.of = 'all'; tools(r); paint(); cover();
    }

    function tools(r) {
      const J = A.J, on = new Map(); held?.sides.forEach(s => s.pl.on.forEach(i => on.set(i.id, i))); const act = document.activeElement?.closest?.('#rtools') ? document.activeElement.dataset.r : null;
      $('rtools').innerHTML = `<div class="stl two" role="group" aria-label="본문과 표지"><button type="button" data-r="body" aria-pressed="${!look.cover}">본문</button><button type="button" data-r="cover" aria-pressed="${look.cover}">표지</button></div><div class="rnav"><button type="button" class="round" data-r="prev" aria-label="이전 판"${J.cur ? '' : ' disabled'}>←</button><select data-r="sheet" aria-label="판 고르기">${opt(J.pl.sheets.map((s, i) => [i, esc(s.label)]), J.cur)}</select><button type="button" class="round" data-r="next" aria-label="다음 판"${J.cur < J.pl.sheets.length - 1 ? '' : ' disabled'}>→</button></div><div class="rof" role="group" aria-label="볼 판"><button type="button" data-r="of:all" aria-pressed="${look.of === 'all'}">겹친 모습</button>${[...on.values()].map(i => `<button type="button" data-r="of:${i.id}" aria-pressed="${look.of === i.id}"><i style="--c:${ink(r, i.id)?.hex || i.hex}"></i>${esc(i.name)}</button>`).join('')}</div><div class="tog">${[['slip', '어긋난 모습'], ['dot', '망점'], ['area', '인쇄 가능 영역']].map(([k, t]) => `<label><input class="vh" type="checkbox" data-r="see:${k}"${look[k] ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
      if (act) $('rtools').querySelector(`[data-r="${act}"]`)?.focus();
    }
    /* 쪽 띠: 대마다 묶고, 쪽마다 찍을 잉크를 색 줄로 */
    function strip(r, P) {
      const J = A.J, cov = A.isCover(), seen = new Set(), rows = J.pl.sheets.map((sh, k) => ({ k, label: sh.label, keys: [...new Set(sh.sides.flatMap((s, si) => s.cells.filter(c => cov ? (c.page || c.paint) : c.page && A.grid[c.page - 1]?.tok).map(c => keyOf(c, si === 1))))].filter(q => !seen.has(q) && seen.add(q)).sort((a, b) => cov ? 0 : a - b) })).filter(q => q.keys.length);
      sel = new Set([...sel].filter(q => seen.has(q))); const top = $('rpages').scrollTop, act = document.activeElement?.closest?.('#rpages') ? document.activeElement.dataset : null;
      $('rpages').innerHTML = `<div class="rph"><h3>쪽마다 다른 잉크 쓰기</h3><small>쪽이나 대를 누르고 오른쪽에서 잉크를 고르세요.</small>${sel.size ? '<button type="button" class="chip" data-g="none">고르기 끝</button>' : ''}</div>` + rows.map(w => `<div class="rsh${w.k === J.cur ? ' on' : ''}"><button type="button" class="rsig" data-g="${w.k}" aria-label="${esc(w.label)}의 쪽 모두 고르기">${esc(w.label)}</button><div>${w.keys.map(q => { const l = P.of(q); return `<button type="button" class="rpg${P.own.has(q) ? ' own' : ''}" data-p="${q}" aria-pressed="${sel.has(q)}" aria-label="${esc(A.name(q))}, ${l.length ? l.map(d => esc(ink(r, d).name)).join(', ') : '리소로 찍지 않음'}"><b>${esc(A.name(q))}</b><span>${l.map(d => `<i style="--c:${ink(r, d).hex}"></i>`).join('')}</span></button>`; }).join('')}</div></div>`).join('');
      $('rpages').scrollTop = top; if (act) $('rpages').querySelector(act.p !== undefined ? `[data-p="${act.p}"]` : `[data-g="${act.g}"]`)?.focus();
    }
    const countPlates = (r, P) => A.J.pl.sheets.reduce((n, sh) => n + sh.sides.reduce((m, s, si) => m + inksOn(r, P, s, si).length, 0), 0);
    function notes(r, P) {
      const pl = A.J.pl, sh = pl.sheets[0], out = [], used = new Set(pl.sheets.flatMap(q => q.sides.flatMap((s, si) => inksOn(r, P, s, si).map(i => i.id))));
      if (Math.max(sh.W, sh.H) > A3[0] + .5 || Math.min(sh.W, sh.H) > A3[1] + .5) out.push([`지금 용지는 ${Math.round(sh.W)}×${Math.round(sh.H)}mm입니다. 리소는 A3까지 받는 곳이 많고, 더 큰 종이를 받는 기계도 있습니다.`, 'a3', 'A3로 바꾸기']);
      if (pl.sheets.some(q => spill(q, r.aw, r.ah).over)) out.push([`쪽 일부가 인쇄 가능 영역 ${r.aw}×${r.ah}mm 밖에 놓입니다. 그 자리는 찍히지 않을 수 있습니다. 판형이나 접지를 줄이거나, 인쇄소에서 받은 영역으로 고치세요.`]);
      if (r.only && !A.B.marks.some(isRiso)) out.push(['가공 탭에서 ‘리소’를 붙인 쪽이 아직 없습니다.', 'fx', '가공 탭 열기']);
      if (used.size > 2) out.push(['잉크가 세 가지를 넘으면 종이를 기계에 두 번 이상 넣어 찍는 곳이 많습니다. 넣을 때마다 어긋남이 커질 수 있습니다.']);
      if (r.dpi === 600 && pl.plates > 16) out.push(['600dpi는 파일이 크고 만드는 데 오래 걸립니다.']);
      return out;
    }
    const RULES = ['종이 끝까지는 찍히지 않습니다. 가장자리까지 색을 채우려면 큰 종이에 찍고 잘라야 합니다.', '잉크가 종이에 스며들어 마르기 때문에 코팅하지 않은 종이에 찍습니다. 다 마른 뒤에도 조금 묻어날 수 있습니다.', '판마다 조금씩 어긋납니다. 맞닿는 색은 살짝 겹치고, 작은 글자는 한 잉크로 찍으세요.', '넓은 면을 90~100%로 채우면 고르지 않게 찍힐 수 있습니다.'];
    function side(r, P) {
      const box = $('rside'), act = box.contains(document.activeElement) ? document.activeElement.dataset.s : null, cov = A.isCover(), keys = [...sel], lists = keys.map(k => P.own.get(k) || r.base), have = id => keys.length ? lists.every(l => l.includes(id)) : r.base.includes(id), some = id => keys.length && !have(id) && lists.some(l => l.includes(id)), N0 = A.J.pl, n = countPlates(r, P);
      const own = keys.length && keys.some(k => P.own.has(k)), where = !keys.length ? '책 전체' : cov ? keys.map(A.name).join(', ') : `${A.runs(keys)}`, W = notes(r, P);
      box.innerHTML = `<p class="rsum">${esc(A.paper())} ${N0.sheets.length}장, 리소 판 최대 ${n}개</p><p class="note">판은 잉크마다, 면마다 하나씩입니다. 아무것도 찍히지 않는 판은 저장할 때 뺍니다.</p><button type="button" id="rsave" data-s="save"${n && N0.ok && !busy ? '' : ' disabled'}>잉크별 PDF 저장</button>
        <h3>찍을 잉크<small>${esc(where)}</small></h3><div class="rink" role="group" aria-label="찍을 잉크">${r.inks.map(i => `<button type="button" data-s="use:${i.id}" aria-pressed="${have(i.id) ? 'true' : some(i.id) ? 'mixed' : 'false'}"><i style="--c:${i.hex}"></i><span>${title(i)}</span></button>`).join('')}</div>${own ? '<button type="button" class="link" data-s="same">책 전체와 같게</button>' : `<p class="note">한 쪽에 ${MAX}가지까지 고릅니다.</p>`}
        <h3>쓸 잉크<small>${r.inks.length}가지</small></h3><p class="note">인쇄소마다 가진 잉크가 다릅니다. 맡길 곳에 있는 것만 골라 두세요. 색을 누르면 견본에 맞춰 고칠 수 있습니다.</p>
        <ul class="rbox">${r.inks.map(i => `<li data-ink="${i.id}"><button type="button" class="sw" data-s="color:${i.id}" style="--c:${i.hex}" aria-label="${esc(i.name)}의 색 고치기"></button>${KO.has(i.id) ? `<span>${title(i)}</span>` : `<input data-s="name:${i.id}" value="${esc(i.name)}" maxlength="40" aria-label="잉크 이름">`}<button type="button" class="round" data-s="drop:${i.id}" aria-label="${esc(i.name)} 빼기" title="빼기"${r.inks.length > 1 ? '' : ' disabled'}>×</button></li>`).join('')}</ul>
        <details id="rmore"${look.more ? ' open' : ''}><summary>잉크 더 고르기</summary><div class="rall">${COMMON.map(i => `<button type="button" data-s="have:${i.id}" aria-pressed="${!!ink(r, i.id)}" title="${i.name}"><i style="--c:${i.hex}"></i><span>${i.name}<small>${i.ko}</small></span></button>`).join('')}</div></details><button type="button" class="link" data-s="new">직접 더하기</button>
        <h3>색 나누기</h3><div class="stl two" role="group" aria-label="색 나누는 방법">${MODES.map(([k, t]) => `<button type="button" data-s="mode:${k}" aria-pressed="${r.mode === k}">${t}</button>`).join('')}</div><p class="note">${r.mode === 'match' ? '고른 잉크를 겹쳐 원래 색에 가장 가깝게 만듭니다. 한 가지 잉크면 명암으로 찍습니다.' : '밝고 어두운 정도만 보고 모든 잉크에 나눕니다. 진한 잉크는 그늘에 더 몰립니다.'}</p>
        <div class="card">${r.mode === 'match' ? `<label class="check"><input type="checkbox" data-s="key"${r.key ? ' checked' : ''}>검정과 회색은 가장 진한 잉크 하나로</label>` : ''}<label class="row"><span>가장 진한 농도<small>낮추면 글자도 함께 옅어짐</small></span><span class="ctl"><select data-s="cap">${opt(CAPS, r.cap)}</select></span></label><label class="row"><span>리소로 찍을 쪽</span><span class="ctl"><select data-s="only">${opt([['', '전체'], [1, '가공에 ‘리소’ 붙인 쪽']], r.only ? 1 : '')}</select></span></label><label class="check"><input type="checkbox" data-s="show"${r.show === false || (r.show === '' && !A.B.marks.some(isRiso)) ? '' : ' checked'}>인쇄판과 3D에도 리소로 보이기</label><label class="row"><span>해상도</span><span class="ctl"><select data-s="dpi">${opt(DPIS, r.dpi)}</select></span></label><div class="row"><span>인쇄 가능 영역<small>인쇄소 값으로 고치기</small></span><span class="ctl rarea"><input type="number" min="20" max="3000" data-s="aw" value="${r.aw}" aria-label="인쇄 가능 영역 긴 변"><em>×</em><input type="number" min="20" max="3000" data-s="ah" value="${r.ah}" aria-label="인쇄 가능 영역 짧은 변"><em>mm</em></span></div></div>
        <h3>확인할 것</h3><ul class="card msgs">${W.map(([t, k, b]) => `<li>${esc(t)}${k ? `<button type="button" data-s="${k}">${b}</button>` : ''}</li>`).join('')}${RULES.map(t => `<li>${t}</li>`).join('')}<li>기계와 종이에 따라 다르니 파일을 보내기 전에 인쇄소에 최대 용지, 인쇄 가능 영역, 종이 두께, 가진 잉크를 확인하세요.</li></ul>`;
      if (act) box.querySelector(`[data-s="${act}"]`)?.focus({ preventScroll: true });
    }
    function draw() {
      const key = `${A.B.id}/${A.isCover()}`; if (whose !== key) { whose = key; sel.clear(); held = null; look.of = 'all'; $('rview').innerHTML = ''; delete $('rview').dataset.sig; }
      if (!A.J.pl) return; const r = cfg(), P = plan(r); tools(r); strip(r, P); side(r, P); view(r, P);
    }

    /* ---------- 내보내기 ---------- */
    async function save() {
      const J = A.J, o = A.o, r = structuredClone(cfg()), P = plan(r), cov = A.isCover(), B = A.B, say = t => { $('state').textContent = t; }; if (busy || !J.pl?.ok || !countPlates(r, P)) return; busy = true; $('rsave').disabled = true;
      const list = J.list.slice(), pl = J.pl, jobs = pl.sheets.flatMap(sh => sh.sides.map((side, si) => ({ sh, side, on: inksOn(r, P, side, si), sets: side.cells.map(c => P.of(keyOf(c, si === 1))) }))), base = A.file(J.isSample ? B.title : J.name.replace(/\.pdf$/i, '')), kind = cov ? '표지' : '본문', files = new Map(); let doc;
      try {
        say('판을 앉히는 중');
        // 맞춤표는 잉크마다 벡터로 따로 찍으므로 하리꼬미 PDF에는 넣지 않는다
        const bytes = await H.write(A.PDFLib, await A.finalDoc(), J.src, list, { ...o, cropMarks: false, foldMarks: false, regMarks: false, collate: false, label: false, stamp: A.stamp }, pl, base); doc = await A.pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
        for (const [n, { sh, side, on, sets }] of jobs.entries()) {
          say(`잉크별 판을 만드는 중 ${n + 1}/${jobs.length}`); await new Promise(q => setTimeout(q)); if (!on.length) continue;
          const pg = await doc.getPage(n + 1), k = r.dpi / 25.4, W = Math.round(sh.W * k), h = Math.round(sh.H * k), out = new Map(on.map(i => [i.id, new Uint8Array(W * h)])), at = rects(sh, side, k, W, h), c = document.createElement('canvas'), band = Math.min(h, Math.max(256, Math.floor(16e6 / W)));
          // 한 번에 다 그리면 큰 종이에서 메모리가 모자라므로 가로 띠로 나눠 그린다
          for (let y = 0; y < h; y += band) {
            const bh = Math.min(band, h - y); c.width = W; c.height = bh; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, bh);
            const v = pg.getViewport({ scale: r.dpi / 72, offsetY: -y }); await pg.render({ canvasContext: g, viewport: v }).promise; const px = g.getImageData(0, 0, W, bh).data;
            side.cells.forEach((q, i) => { const l = sets[i], [x0, y0, x1, y1] = at[i], a = Math.max(0, y0 - y), z = Math.min(bh, y1 - y); if (l.length && z > a) separate(px, W, [x0, a, x1, z], table(l.map(d => ink(r, d).hex), r), l.map(d => out.get(d)), W, y); });
          }
          c.width = c.height = 0; pg.cleanup(); const inked = on.filter(i => out.get(i.id).some(v => v)); if (!inked.length) continue; // 아무것도 찍히지 않는 판은 뺀다
          const m = marksOf(sh, side), dark = inked.reduce((a, b) => grayOf(rgbOf(b.hex)) < grayOf(rgbOf(a.hex)) ? b : a);
          for (const i of inked) {
            const key = `${i.id}/${side.name}`; if (!files.has(key)) { const d = await A.PDFLib.PDFDocument.create(); d.setTitle(`${B.title} ${i.name} ${side.name}`); d.setCreator('막판'); files.set(key, { i, side: side.name, d, font: await (typeof module !== 'undefined' && module.exports ? require('./latin.js') : root.HKLatin).embed(A.PDFLib, d), sheets: [] }); }
            const f = files.get(key), name = i.name.replace(/[^ -~]/g, '').trim() || `INK ${r.inks.findIndex(q => q.id === i.id) + 1}`; await addPlate(A.PDFLib, f.d, f.font, { plane: out.get(i.id), w: W, h, sh, side, marks: m, bars: i === dark, label: `${cov ? 'COVER' : `SIG ${sh.sig} SHEET ${sh.sub || 1}`}  ${side.key}  ${name}` }); f.sheets.push(sh.label);
          }
        }
        if (!files.size) { say(''); A.hint('리소로 찍을 내용이 없습니다.'); return; }
        const pack = [], used = new Set(), lines = [`${B.title} 리소 ${kind}`, `종이 ${A.paper()} ${Math.round(pl.sheets[0].W)}×${Math.round(pl.sheets[0].H)}mm, ${pl.sheets.length}장, ${r.dpi}dpi 그레이스케일`, '모든 파일은 같은 크기이고 맞춤표가 같은 자리에 있습니다. 크기를 바꾸지 말고 100%로 찍어 주세요.', '색값은 화면에서 본 어림값입니다.', ''];
        for (const f of files.values()) { let nm = `${base}_리소_${kind}_${A.file(f.i.name).replace(/ /g, '-')}_${f.side}`; while (used.has(nm)) nm += '-2'; used.add(nm); pack.push([`${nm}.pdf`, await f.d.save()]); lines.push(`${nm}.pdf`, `  잉크 ${f.i.name} (${f.i.hex}), ${f.side}, ${f.sheets.length}쪽: ${f.sheets.map((s, i) => `${i + 1}쪽 ${s}`).join(', ')}`); }
        pack.push(['인쇄 안내.txt', '\ufeff' + lines.join('\r\n') + '\r\n']); say('묶는 중'); const ok = await A.saveFile(`${base}_리소_${kind}.zip`, A.zip(pack), 'application/zip'); say(''); if (ok) A.hint(`잉크별 PDF ${pack.length - 1}개를 저장했습니다.`);
      } catch (e) { console.error(e); A.hint('리소 PDF를 만들지 못했습니다. 해상도를 낮추고 다시 눌러 주세요.'); }
      finally { doc?.destroy(); busy = false; if (A.st.tab === 'riso' && $('rsave')) $('rsave').disabled = false; }
    }

    /* ---------- 입력 ---------- */
    const setInks = id => edit(r => {
      const flip = (l, on) => on ? [...l, id] : l.filter(q => q !== id);
      if (!sel.size) { const on = !r.base.includes(id); if (on && r.base.length >= MAX) return A.hint(`한 쪽에는 ${MAX}가지까지 고를 수 있습니다.`); if (!on && r.base.length === 1) return A.hint('잉크가 하나는 있어야 합니다.'); r.base = flip(r.base, on); return; }
      const P = plan(r), now = new Map([...sel].map(k => [k, P.own.get(k) || r.base])), on = ![...now.values()].every(l => l.includes(id));
      if (on && [...now.values()].some(l => !l.includes(id) && l.length >= MAX)) return A.hint(`한 쪽에는 ${MAX}가지까지 고를 수 있습니다.`); if (!on && [...now.values()].some(l => l.length === 1)) return A.hint('잉크가 하나는 있어야 합니다.');
      give(r, new Map([...now].map(([k, l]) => [k, l.includes(id) === on ? l : flip(l, on)])));
    });
    /* 고른 쪽에 잉크를 적는다. l이 null이면 책 전체를 따른다 */
    function give(r, m) { const cov = A.isCover(); r.pages = r.pages.filter(p => { const k = cov ? (String(p.t).startsWith('cover:') ? p.t.slice(6) : undefined) : A.spots.get(p.t); return !m.has(k); }); for (const [k, l] of m) { const t = tokOf(k); if (l && t) r.pages.push({ t, inks: l }); } }
    const dropInk = (r, id) => { if (r.inks.length < 2) return; r.inks = r.inks.filter(i => i.id !== id); r.base = r.base.filter(i => i !== id); if (!r.base.length) r.base = [r.inks[0].id]; r.pages = r.pages.map(p => ({ ...p, inks: p.inks.filter(i => i !== id) })).filter(p => p.inks.length); };
    const DO = {
      save, use: setInks, same: () => edit(r => give(r, new Map([...sel].map(k => [k, null])))), drop: id => edit(r => dropInk(r, id)), have: id => edit(r => { if (ink(r, id)) return dropInk(r, id); const { name, hex } = COMMON.find(i => i.id === id); r.inks.push({ id, name, hex }); }),
      new: () => { const id = 'own' + A.K.id().slice(0, 9); edit(r => r.inks.push({ id, name: `내 잉크 ${r.inks.filter(i => !KO.has(i.id)).length + 1}`, hex: '#1700f2' })); const i = $('rside').querySelector(`[data-s="name:${id}"]`); i?.focus(); i?.select(); }, mode: k => edit(r => { r.mode = k; }), a3: () => A.setPaper('a3'), fx: () => A.go('fx'),
      color: (id, e) => { const was = structuredClone(A.B.riso ?? null), r = A.B.riso ||= fresh(), i = ink(r, id), at = $('rside').querySelector(`[data-s="color:${id}"]`); root.HKPick.open(at, { value: i.hex, swatches: COMMON.map(q => [q.hex, q.hex, q.name]).filter((q, n, l) => l.findIndex(z => z[0] === q[0]) === n), input: c => { i.hex = c; at.style.setProperty('--c', c); paint(); }, done: A.update, shut: () => { if (!was && i.hex === ink(fresh(), id)?.hex) A.B.riso = null; $('rside').querySelector(`[data-s="color:${id}"]`)?.focus({ preventScroll: true }); } }); },
    };
    $('rside').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (!b) return; const [k, v] = b.dataset.s.split(':'); DO[k]?.(v, e); });
    $('rside').addEventListener('toggle', e => { if (e.target.id === 'rmore') look.more = e.target.open; }, true);
    $('rside').addEventListener('change', e => { e.stopPropagation(); const [k, v] = (e.target.dataset.s || '').split(':'), t = e.target; if (!k) return; edit(r => { if (k === 'name') { const i = ink(r, v); i.name = t.value.trim() || i.name; } else if (k === 'key') r.key = t.checked; else if (k === 'only') r.only = !!t.value; else if (k === 'show') r.show = t.checked; else if (k === 'aw' || k === 'ah') r[k] = Math.min(3000, Math.max(20, +t.value || AREA[+(k === 'ah')])); else r[k] = +t.value; }); });
    const turn = d => { const n = A.J.cur + d; if (n >= 0 && n < A.J.pl.sheets.length) { A.J.cur = n; draw(); } };
    $('rtools').addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (!b) return; const [k, v] = b.dataset.r.split(':'); if (k === 'prev') turn(-1); if (k === 'next') turn(1); if (k === 'of') { look.of = v; tools(cfg()); paint(); } if (k === 'body' || k === 'cover') { look.cover = k === 'cover'; A.go('riso'); } });
    $('rtools').addEventListener('change', e => { e.stopPropagation(); const [k, v] = e.target.dataset.r.split(':'); if (k === 'sheet') { A.J.cur = +e.target.value; draw(); } if (k === 'see') { look[v] = e.target.checked; paint(); } });
    $('rpages').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const r = cfg(), P = plan(r), key = v => A.isCover() ? v : +v;
      if (b.dataset.g === 'none') sel.clear();
      else if (b.dataset.g !== undefined) { const l = [...b.parentElement.querySelectorAll('[data-p]')].map(q => key(q.dataset.p)), all = l.every(q => sel.has(q)); l.forEach(q => all ? sel.delete(q) : sel.add(q)); }
      else if (b.dataset.p !== undefined) { const q = key(b.dataset.p); if (!sel.delete(q)) sel.add(q); const at = A.J.pl.sheets.findIndex(s => s.sides.some((d, si) => d.cells.some(c => keyOf(c, si === 1) === q))); if (at >= 0 && at !== A.J.cur) { A.J.cur = at; return draw(); } }
      strip(r, P); side(r, P);
    });
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (A.st.tab === 'riso' && A.J.pl) view(cfg(), plan(cfg())); }, 250); });
    return { draw, save, inksAt, press, get cover() { return look.cover; }, get at() { return [...sel].find(Number.isInteger) ?? null; } };
  }

  const GUIDE = `<div class="rgh"><h3>리소로 찍는다는 것</h3><button type="button" class="round" id="rgx" aria-label="설명 닫기" title="닫기">×</button></div>
<div class="rglead"><p>리소그래프는 1980년대에 나온 공판 인쇄기입니다. 얇은 원지에 작은 구멍을 뚫어 드럼에 감고, 그 구멍으로 잉크를 밀어내 종이에 찍습니다. 복사기처럼 쓰지만 원리는 실크스크린에 가깝습니다.</p><p>잉크마다 판을 따로 만들어 한 색씩 겹쳐 찍습니다. 잉크가 비쳐서 분홍 위에 파랑을 얹으면 보라가 됩니다. 형광 분홍처럼 보통의 4색 인쇄로는 내기 어려운 색도 씁니다.</p></div>
<div class="rgs"><section><h4>왜 리소인가</h4><ul><li>같은 것을 여러 장 찍을 때 비용이 낮아 진, 포스터, 작은 책에 잘 맞습니다.</li><li>한 장마다 조금씩 어긋나고 질감이 다릅니다. 그 차이까지 결과물의 표정이 됩니다.</li><li>색을 몇 가지로 줄이고 어떻게 겹칠지 정하는 일이 곧 디자인이 됩니다.</li></ul></section>
<section><h4>이 화면이 하는 일</h4><ul><li>리소는 잉크마다 흑백 파일이 따로 필요합니다. 조판한 책을 그대로 잉크별 판으로 나눠, 색마다 파일을 다시 만드는 수고를 덜어 줍니다.</li><li>인쇄소에 맡기기 전에 색이 겹치고 어긋난 모습을 미리 봅니다.</li><li>하리꼬미가 이어지므로, 찍은 종이를 접으면 바로 책이 됩니다.</li></ul></section></div>
<h4>쓰는 차례</h4><ol><li><b>쓸 잉크 고르기</b>잉크 28가지에서 맡길 인쇄소에 있는 것만 골라 둡니다. 없는 색은 직접 더합니다.</li><li><b>찍을 잉크 정하기</b>책 전체에 1~4가지를 정합니다. 아래에서 쪽이나 대를 누르면 그 자리만 다르게 할 수 있고, 표지도 따로 봅니다.</li><li><b>미리보기</b>겹친 모습과 잉크별 판을 번갈아 봅니다. 어긋난 모습과 망점은 화면에서만 보이고 파일에는 들어가지 않습니다.</li><li><b>잉크별 PDF 저장</b>판을 잉크마다, 앞뒷면마다 흑백 PDF로 나눠 zip 하나에 담습니다. 맞춤표는 모두 같은 자리에 찍힙니다.</li></ol>
<p class="rgn">책의 일부만 리소로 찍으려면 가공 탭에서 그 쪽에 ‘리소’를 붙이고, 오른쪽 ‘리소로 찍을 쪽’에서 고르세요.</p>
<p class="rgn">사진을 원본과 똑같이 옮기는 일에는 맞지 않습니다. 잉크 색은 어림값이고, 인쇄 가능 영역 404×281mm는 한 스튜디오의 값입니다. 맡길 인쇄소의 값으로 고쳐 주세요. 어긋나거나 묻은 장이 나올 수 있으니 필요한 것보다 10~20% 넉넉히 찍는 편이 좋습니다.</p>`;

  const CSS = `#rguide{margin:0 0 22px;padding:18px 22px 20px;border-radius:16px;background:#ffffff0d;box-shadow:var(--rim2);font-size:14px;line-height:1.65}#rguide>*{max-width:980px}.rgh{display:flex;align-items:center;justify-content:space-between;max-width:none!important}.rgh h3{font-size:18px;font-weight:700;letter-spacing:-.02em}#rguide h4{margin:18px 0 6px;font-size:14px;font-weight:700;color:#fff}.rglead,.rgs{display:grid;grid-template-columns:1fr 1fr;gap:0 32px}.rglead{margin-top:6px}#rguide ul{padding-left:17px}#rguide li+li{margin-top:4px}#rguide ol{list-style:none;counter-reset:rg;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 22px;margin:0;padding:0}#rguide ol li{counter-increment:rg;margin:0;font-size:13px;line-height:1.55;color:var(--mute)}#rguide ol b{display:block;margin-bottom:2px;color:var(--ink);font-size:14px}#rguide ol b::before{content:counter(rg) ". "}.rgn{margin-top:14px;color:var(--mute);font-size:13px}#rabout[aria-expanded=true]{background:var(--on)}
@media(max-width:1300px){#rguide ol{grid-template-columns:1fr 1fr}}@media(max-width:760px){.rglead,.rgs,#rguide ol{grid-template-columns:minmax(0,1fr)}.rglead p+p{margin-top:8px}}
[data-tab=riso] :is(#stagebox,#side,#over),body:not([data-tab=riso]) :is(#rpane,#rside){display:none}
#rtools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:14px}#rtools .stl{width:150px;margin:0}.rnav{display:flex;align-items:center;gap:4px}.rnav select{min-width:104px;background-color:var(--card);border-radius:99px;padding-left:14px}
.rof{display:flex;flex-wrap:wrap;gap:5px}.rof button{display:flex;align-items:center;gap:7px;min-height:32px;padding:0 13px;border-radius:99px;color:var(--mute);font-size:13px}.rof button:hover{background:var(--on)}.rof [aria-pressed=true]{background:var(--sel);color:#fff;font-weight:600}
#rpane i,#rside i{flex:none;width:14px;height:14px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}
#rview{display:flex;gap:18px;align-items:flex-start}#rview figure{flex:1;min-width:0;margin:0}#rview figcaption{margin-bottom:6px;font-size:13px;font-weight:600}#rview canvas{display:block;width:100%;height:auto;max-height:62vh;object-fit:contain;object-position:left top}#rcov{margin:12px 0 22px;min-height:1.4em}
.rph{display:flex;align-items:center;gap:12px;min-height:34px;margin-bottom:6px}.rph h3{font-size:16px}.rph .chip{margin-left:auto}.rsh{display:grid;grid-template-columns:92px minmax(0,1fr);gap:12px;align-items:start;padding:9px 0;border-top:1px solid var(--line)}.rsh>div{display:flex;flex-wrap:wrap;gap:6px}.rsig{min-height:32px;text-align:left;font-size:13px;color:var(--mute)}.rsig:hover{color:var(--ink);text-decoration:underline;text-underline-offset:3px}.rsh.on .rsig{color:#fff;font-weight:600}
.rpg{display:grid;gap:5px;align-content:space-between;min-width:44px;min-height:46px;padding:6px 7px;border-radius:10px;background:var(--card);box-shadow:var(--rim2);text-align:left;font-size:13px}.rpg:hover{background:var(--on)}.rpg b{font-weight:500}.rpg.own b::after{content:" •"}.rpg span{display:flex;gap:2px;height:7px}#rpane .rpg i{flex:1;width:auto;height:7px;border-radius:2px}.rpg[aria-pressed=true]{background:var(--sel);box-shadow:inset 0 0 0 1.5px #fff}
.rsum{font-size:16px;line-height:1.45;font-weight:700;letter-spacing:-.02em;margin-bottom:4px}#rsave{width:100%;min-height:42px;border-radius:99px;background:var(--pt);color:#000;font-size:15px;font-weight:700}#rsave:hover:enabled{background:#7dff63}
.rink{display:grid;gap:5px;margin-bottom:8px}.rink button,.rall button{display:flex;align-items:center;gap:10px;min-height:38px;padding:4px 12px;border-radius:10px;background:var(--card);text-align:left;font-size:13px}.rink button:hover,.rall button:hover{background:var(--on)}.rink [aria-pressed=true],.rall [aria-pressed=true]{background:var(--sel)}.rink [aria-pressed=mixed]{box-shadow:inset 0 0 0 1px #ffffff66}.rink span{flex:1}.rink button::after{content:"";width:9px;height:9px;border-radius:50%;box-shadow:inset 0 0 0 1.5px #8a8a8a}.rink [aria-pressed=true]::after{background:#f5f5f7;box-shadow:none}.rink [aria-pressed=mixed]::after{background:#8a8a8a}
.rbox{list-style:none;border-top:1px solid var(--line)}.rbox li{display:grid;grid-template-columns:24px minmax(0,1fr) 30px;align-items:center;gap:8px;min-height:40px;border-bottom:1px solid var(--line);font-size:13px}.rbox input{min-height:30px;padding:0 6px;border:0;border-radius:10px;background:var(--card)}
#rmore{margin:12px 0 4px}#rmore summary{min-height:32px;cursor:pointer;font-size:13px}.rall{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:6px 0}.rall button{padding:5px 9px;gap:8px;font-size:13px;line-height:1.25}.rall small{display:block}.ctl.rarea{max-width:none}.ctl.rarea input{width:58px;text-align:right}#rside .row .ctl{max-width:190px}
@media(max-width:1400px){#rview{flex-direction:column}#rview figure{flex:none;width:100%}}@media(max-width:1000px){#rview canvas{max-height:none}}`;

  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKRiso = api;
})(typeof self !== 'undefined' ? self : this);
