/* 하리꼬미(터잡기) 계산과 PDF 쓰기. 화면 코드와 분리되어 있어 Node에서도 그대로 돈다.
   단위는 mm, 원점은 전지 왼쪽 아래. */
(function (root) {
  const MM = 72 / 25.4, Latin = () => typeof module !== 'undefined' && module.exports ? require('./latin.js') : root.HKLatin; // 숫자와 라틴 글자를 심는다

  // 오프셋은 국전지를 절수로 나눠 쓰고, 프린터와 디지털 인쇄는 재단된 낱장을 쓴다
  const GROUPS = [
    ['국전 계열', 'A판형 책과 인쇄물', [['guk1', '국전지', 939, 636], ['guk2', '국2절', 636, 468], ['guk4', '국4절', 468, 318], ['guk8', '국8절', 318, 234]]],
    ['프린터', '집, 학교, 사무실', [['a4', 'A4', 297, 210], ['a3', 'A3', 420, 297], ['b5', 'B5', 257, 182], ['b4', 'B4', 364, 257]]],
    ['디지털 인쇄', '출력소의 책자와 포스터', [['sra3', 'SRA3', 450, 320], ['a3p', 'A3+', 483, 329], ['a2', 'A2', 594, 420], ['a1', 'A1', 841, 594], ['a0', 'A0', 1189, 841], ['b3', 'B3', 515, 364], ['b2', 'B2', 728, 515], ['b1', 'B1', 1030, 728]]],
    // 목록에는 없지만 '다른 규격 고르기'에서 쓸 수 있는 용지
    ['', '', [['a5', 'A5', 210, 148], ['b0', 'B0', 1456, 1030], ['letter', 'Letter', 279.4, 215.9], ['tabloid', 'Tabloid', 431.8, 279.4], ['sra4', 'SRA4', 320, 225], ['d1218', '12×18인치', 457, 305],
      ['d1319', '13×19.2인치', 488, 330], ['long', '긴 용지', 660, 330], ['db2', '디지털 B2', 750, 530]]],
  ];
  const PAPERS = GROUPS.flatMap(([group, , list]) => list.map(([id, name, w, h]) => ({ id, name, w, h, group })));

  /* 접지 한 장의 쪽 배열. 다 접힌 상태(1쪽이 맨 위)에서 거꾸로 펼쳐 가며 만든다.
     책등을 먼저 펴고, 머리, 앞마구리, 꼬리… 순으로 가로·세로를 번갈아 편다.
     그래서 S는 4, 8, 16, 32, 64…로 상한이 없다.
     음수는 거꾸로(180도) 앉는 쪽. back은 종이를 좌우로 넘겼을 때 보이는 배열. */
  const schemes = {};
  function scheme(S) {
    if (schemes[S]) return schemes[S];
    if (!(S >= 4) || Math.log2(S) % 1) throw new Error('접지 쪽수는 4, 8, 16, 32…여야 합니다');
    let g = [[Array.from({ length: S / 2 }, (_, i) => ({ t: 2 * i + 1, b: 2 * i + 2, rot: 0 }))]], vertical = true;
    while (g[0][0].length > 1) {
      const half = g[0][0].length / 2, top = st => st.slice(0, half), v = vertical;
      const flip = st => st.slice(half).reverse().map(l => ({ t: l.b, b: l.t, rot: v ? l.rot : 180 - l.rot }));
      g = v ? g.map(r => [...[...r].reverse().map(flip), ...r.map(top)]) : [...[...g].reverse().map(r => r.map(flip)), ...g.map(r => r.map(top))];
      vertical = !v;
    }
    const sign = (l, k) => l.rot ? -l[k] : l[k];
    return schemes[S] = { front: g.map(r => r.map(c => sign(c[0], 't'))), back: g.map(r => r.map(c => sign(c[0], 'b')).reverse()) };
  }

  /* G쪽을 S쪽 접지로 나누고, 남는 쪽은 절반씩 작은 접지로 채운다. 백지는 많아야 3쪽 */
  function split(G, S) {
    const out = [];
    for (let s = S; G > 0;) { if (s > G) s /= 2; else { out.push(s); G -= s; } }
    return out;
  }

  /* 대 목록. parts는 바깥에서 안쪽 순으로 끼워지는 접지들 */
  function gatherings(o, n) {
    const S = o.sheetPages, T = Math.ceil(n / 4) * 4;
    if (o.binding === 'saddle') return [{ start: 0, G: T, parts: split(T, S) }];
    const full = o.binding === 'sewn' ? S * o.nest : S, nf = Math.floor(T / full), rest = T - nf * full;
    const sizes = Array(nf).fill(full), tail = !rest ? [] : o.binding === 'sewn' ? [rest] : split(rest, S);
    // 얇은 대가 맨 뒤에 오면 떨어지기 쉬우므로 마지막 대 바로 앞에 넣는다
    if (nf >= 2) sizes.splice(nf - 1, 0, ...tail); else sizes.push(...tail);
    let start = 0;
    return sizes.map(G => { const g = { start, G, parts: split(G, S) }; start += G; return g; });
  }

  /* 접지 한 장 → 블록. 셀 좌표는 블록 왼쪽 아래 기준의 재단 크기이고 m은 [왼, 오, 아래, 위] 여백 */
  function foldBlock(o, side, S, g, off, tw, th) {
    const rows = scheme(S)[side], R = rows.length, C = rows[0].length, half = S / 2;
    const b = o.bleed, sg = o.spineGap, cw = tw + sg + b, ch = th + 2 * b, cells = [];
    rows.forEach((row, r) => row.forEach((v, c) => {
      const l = Math.abs(v), rot = v < 0 ? 180 : 0, inG = l <= half ? off + l : g.G - off - (S - l);
      let spine = (l % 2 === 1) !== (rot === 180) ? 'l' : 'r', col = c;
      if (o.direction === 'rtl') { col = C - 1 - c; spine = spine === 'l' ? 'r' : 'l'; }
      const depth = Math.min(Math.ceil(inG / 2), Math.ceil((g.G + 1 - inG) / 2)) - 1, shift = depth * o.creep;
      const left = spine === 'l' ? sg : b, right = spine === 'l' ? b : sg;
      cells.push({ page: g.start + inG, rot, spine, x: col * cw + left, y: (R - 1 - r) * ch + b, w: tw, h: th, m: [Math.min(b, left), Math.min(b, right), b, b], shift: spine === 'l' ? -shift : shift });
    }));
    const seq = (k, d) => Array.from({ length: k - 1 }, (_, i) => (i + 1) * d);
    return { w: C * cw, h: R * ch, cells, v: seq(C, cw), h_: seq(R, ch) };
  }

  /* 책등 있는 표지 한 장. cv: {w, h, spine, flap, slots, inside, spread, paint} */
  function coverBlock(o, inside) {
    const cv = o.cover, b = o.bleed, k = inside ? 'In' : '', cells = [], v = [];
    if (cv.spread) {
      const s = cv.spine, c = b + cv.w / 2, body = cv.bodyW || 0;
      if (s > 0) v.push(c - s / 2, c + s / 2);
      if (body && cv.w - 2 * body - s > 10) v.push(c - s / 2 - body, c + s / 2 + body);
      return { w: cv.w + 2 * b, h: cv.h + 2 * b, v: v.sort((p, q) => p - q), h_: [], cells: [{ page: cv.slots[inside ? 'frontIn' : 'front'], rot: 0, spine: null, x: b, y: b, w: cv.w, h: cv.h, m: [b, b, b, b], shift: 0 }] };
    }
    let row = [['flapBack', cv.flap], ['back', cv.w], ['spine', cv.spine], ['front', cv.w], ['flapFront', cv.flap]].filter(p => p[1] > 0);
    // 펼친 겉면에서 왼쪽 묶음은 앞표지가 오른쪽에 온다. 안쪽 면과 오른쪽 묶음은 각각 한 번씩 뒤집힌다
    if (inside !== (o.direction === 'rtl')) row.reverse();
    let x = b;
    row.forEach(([name, w], i) => {
      const slot = name + k;
      cells.push({ page: cv.slots[slot] || 0, slot, rot: 0, spine: null, x, y: b, w, h: cv.h, m: [i ? 0 : b, i < row.length - 1 ? 0 : b, b, b], shift: 0, paint: slot === 'spine' && !cv.slots.spine ? cv.paint : null });
      x += w; if (i < row.length - 1) v.push(x);
    });
    return { w: x + b, h: cv.h + 2 * b, v, h_: [], cells };
  }

  /* 전지 방향과 반복 수 고르기 */
  function fit(o, blockW, blockH, fill) {
    if (o.noPaper) { // 용지를 고르지 않으면 판 크기에 표시 자리만 더한다
      const w = blockW * (o.turn ? 2 : 1), m = o.cropMarks || o.foldMarks || o.regMarks || o.label ? 8 : 0;
      return { W: w + 2 * m, H: blockH + 2 * m + o.gripper, nx: 1, ny: 1, w, h: blockH, ok: true, room: m };
    }
    const cand = [[o.paperW, o.paperH], [o.paperH, o.paperW]].map(([W, H]) => {
      const mul = o.turn ? 2 : 1;
      const maxX = Math.floor((W + 1e-6) / (blockW * mul)), maxY = Math.floor((H - o.gripper + 1e-6) / blockH);
      let nx = fill ? maxX : 1, ny = fill ? maxY : 1;
      const ok = nx >= 1 && ny >= 1 && nx <= maxX && ny <= maxY;
      nx = Math.max(1, nx); ny = Math.max(1, ny);
      const w = nx * blockW * mul, h = ny * blockH;
      return { W, H, nx, ny, w, h, ok, room: Math.min(W - w, H - o.gripper - h) };
    });
    const [a, b] = cand;
    if (a.ok !== b.ok) return a.ok ? a : b;
    if (a.nx * a.ny !== b.nx * b.ny) return a.nx * a.ny > b.nx * b.ny ? a : b;
    return a.room >= b.room ? a : b;
  }

  /* 전체 계획. n: 원본 쪽수, tw/th: 재단 크기(mm) */
  function plan(o, n, tw, th) {
    const b = o.bleed, sheets = [];

    // front/back: 자리 번호 t → 블록
    const finish = (label, S, f, front, back, extra) => {
      const { w: bw, h: bh, v, h_ } = front(0), x0 = (f.W - f.w) / 2, y0 = o.gripper + (f.H - o.gripper - f.h) / 2, N = f.nx * f.ny;
      const place = (block, mirror, dx) => Array.from({ length: N }, (_, t) => {
        const i = t % f.nx, j = Math.floor(t / f.nx);
        const bx = x0 + dx + (mirror ? f.nx - 1 - i : i) * bw, by = y0 + (f.ny - 1 - j) * bh;
        return block(t).cells.map(c => ({
          ...c, page: c.page >= 1 && c.page <= n ? c.page : 0, x: bx + c.x, y: by + c.y,
          clip: [bx + c.x - c.m[0], by + c.y - c.m[2], c.w + c.m[0] + c.m[1], c.h + c.m[2] + c.m[3]],
        }));
      }).flat();
      const folds = { v: [], h: [] }, half = f.nx * bw, both = o.turn && back;
      for (let i = 0; i < f.nx; i++) for (const q of v) { folds.v.push(x0 + i * bw + q); if (both) folds.v.push(x0 + 2 * half - i * bw - q); }
      for (let j = 0; j < f.ny; j++) for (const q of h_) folds.h.push(y0 + j * bh + q);
      const sides = both ? [{ name: '돈땡', key: 'WORK-TURN', cells: [...place(front, false, 0), ...place(back, true, half)] }]
        : [{ name: '앞면', key: 'FRONT', cells: place(front, false, 0) }, ...(back ? [{ name: '뒷면', key: 'BACK', cells: place(back, true, 0) }] : [])];
      // 뒷면은 좌우로 넘긴 상태로 계산한다. 프린터가 위아래로 넘기면 180도 돌려 앉힌다
      const tumble = !both && !!back && ((o.flip === 'long' && f.W >= f.H) || (o.flip === 'short' && f.W < f.H));
      sheets.push({ tumble, edge: (f.W >= f.H) !== tumble ? 'short' : 'long', label, S, W: f.W, H: f.H, ok: f.ok, box: [x0, y0, f.w, f.h], up: N, folds, sides, ...extra });
    };

    let padded = n, groups = 0;
    if (o.binding === 'cover') {
      const out = coverBlock(o, false), inn = o.duplex ? coverBlock(o, true) : null;
      finish('표지', 0, fit({ ...o, turn: o.turn && o.duplex }, out.w, out.h, o.fill), () => out, inn && (() => inn), { sig: 1, sub: 1 });
    } else if (o.binding === 'nup') {
      const bw = tw + 2 * b, bh = th + 2 * b, per = o.duplex ? 2 : 1, items = Math.ceil(n / per), f = fit(o, bw, bh, true), N = f.nx * f.ny;
      const count = o.arrange === 'repeat' ? items : Math.ceil(items / N);
      const block = (item, face) => ({ w: bw, h: bh, v: [], h_: [], cells: [{ page: item < items ? item * per + 1 + face : 0, rot: 0, spine: null, x: b, y: b, w: tw, h: th, m: [b, b, b, b], shift: 0 }] });
      for (let s = 0; s < count; s++) {
        const it = t => o.arrange === 'repeat' ? s : o.arrange === 'stack' ? t * count + s : s * N + t;
        finish(`${s + 1}번 판`, per, f, t => block(it(t), 0), o.duplex ? t => block(it(t), 1) : null, { sig: s + 1, sub: 1 });
      }
      padded = items * per;
    } else {
      const gs = gatherings(o, n); groups = gs.length; padded = 0;
      gs.forEach((g, gi) => {
        padded += g.G; let off = 0;
        g.parts.forEach((S, s) => {
          const F = foldBlock(o, 'front', S, g, off, tw, th), B = foldBlock(o, 'back', S, g, off, tw, th);
          const label = (o.binding === 'saddle' ? `${s + 1}번 장` : g.parts.length > 1 ? `${gi + 1}대 ${s + 1}장` : `${gi + 1}대`);
          finish(label, S, fit(o, F.w, F.h, o.fill), () => F, () => B, { sig: gi + 1, sub: s + 1, first: g.start + 1, last: g.start + g.G, outer: s === 0 });
          off += S / 2;
        });
      });
    }
    // 접지 크기가 섞였을 때만 작은 접지에 쪽수를 적는다
    const big = Math.max(...sheets.map(q => q.S));
    if (groups) for (const q of sheets) if (q.S < big) q.label += ` (${q.S}쪽)`;
    const worst = sheets.reduce((m, s) => [Math.max(m[0], s.box[2]), Math.max(m[1], s.box[3] + o.gripper)], [0, 0]);
    return {
      sheets, padded, blanks: padded - n, groups, ok: sheets.length > 0 && sheets.every(s => s.ok), need: worst,
      sizes: [...new Set(sheets.map(s => s.S))].sort((p, q) => q - p),
      plates: sheets.reduce((a, s) => a + s.sides.length, 0),
      tightMarks: !o.noPaper && sheets.some(s => s.box[0] < 5 || s.H - s.box[1] - s.box[3] < 5 || s.box[1] < 5),
    };
  }

  /* 제본과 용지만 정하면 나머지를 고른다. raw에서 null·undefined인 값이 자동.
     가능한 조합을 모두 짜 본 뒤, 큰 전지(오프셋)는 판 수가 적은 쪽을,
     (그보다 더 접는 64쪽 이상은 직접 고를 때만 쓴다)
     작은 용지(디지털)는 한 부에 드는 종이가 적은 쪽을 고른다. */
  function auto(raw, n, tw, th) {
    const has = k => raw[k] !== null && raw[k] !== undefined, pick = (k, v) => has(k) ? [raw[k]] : v;
    const offset = !raw.digital && Math.max(raw.paperW, raw.paperH) >= 600, flat = raw.binding === 'nup' || raw.binding === 'cover';
    const fixed = {
      ...raw, offset,
      spineGap: has('spineGap') ? raw.spineGap : raw.binding === 'perfect' ? 3 : 0,
      gripper: has('gripper') ? raw.gripper : offset ? 10 : 0,
      creep: raw.binding === 'saddle' || raw.binding === 'sewn' ? raw.thick : 0,
      duplex: has('duplex') ? raw.duplex : n % 2 === 0,
    };
    const rank = (o, p) => {
      const perCopy = p.sheets.reduce((a, s) => a + 1 / (s.up * (o.turn ? 2 : 1)), 0), r = v => Math.round(v * 1e6);
      return offset ? [p.plates, r(perCopy), o.turn ? 1 : 0, -o.sheetPages] : [r(perCopy), p.blanks, o.turn ? 1 : 0, o.sheetPages];
    };
    const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
    let best = null, fallback = null;
    for (const bleed of pick('bleed', raw.noPaper && raw.bare ? [0] : [3, 0])) {
      for (const sheetPages of flat ? [4] : pick('sheetPages', raw.noPaper ? [4] : [4, 8, 16, 32]))
        for (const turn of flat && !fixed.duplex ? [false] : pick('turn', offset ? [false, true] : [false]))
          for (const fill of pick('fill', [true])) {
            const o = { ...fixed, bleed, sheetPages, turn, fill, nest: has('nest') ? raw.nest : Math.max(1, 16 / sheetPages) };
            const p = plan(o, n, tw, th);
            if (p.ok) { const k = rank(o, p); if (!best || less(k, best.k)) best = { k, o }; }
            else if (!fallback) fallback = o;
          }
      if (best) break;
    }
    const o = best ? best.o : fallback;
    return { o, ok: !!best, noBleed: !has('bleed') && !raw.noPaper && !!best && o.bleed === 0 };
  }

  /* 선으로 그릴 표시들. 미리보기와 PDF가 같은 값을 쓴다. */
  function marks(o, sh, side) {
    const out = { crop: [], fold: [], reg: [], bars: [] }, [x0, y0, w, h] = sh.box, x1 = x0 + w, y1 = y0 + h, G = 1, L = 4;
    const uniq = a => [...new Set(a.map(v => v.toFixed(3)))].map(Number);
    const isFold = (list, v) => list.some(q => Math.abs(q - v) < 0.01);
    if (o.cropMarks) {
      for (const x of uniq(side.cells.flatMap(c => [c.x, c.x + c.w]))) if (!isFold(sh.folds.v, x)) out.crop.push([x, y0 - G, x, y0 - G - L], [x, y1 + G, x, y1 + G + L]);
      for (const y of uniq(side.cells.flatMap(c => [c.y, c.y + c.h]))) if (!isFold(sh.folds.h, y)) out.crop.push([x0 - G, y, x0 - G - L, y], [x1 + G, y, x1 + G + L, y]);
    }
    if (o.foldMarks) {
      for (const x of uniq(sh.folds.v)) out.fold.push([x, y0 - G, x, y0 - G - L], [x, y1 + G, x, y1 + G + L]);
      for (const y of uniq(sh.folds.h)) out.fold.push([x0 - G, y, x0 - G - L, y], [x1 + G, y, x1 + G + L, y]);
    }
    if (o.regMarks) {
      // 접지선·재단선과 겹치지 않게 변의 1/8 안쪽에 둔다
      const px = w * 0.06, py = h * 0.06;
      out.reg.push([x0 + px, y0 - 3.5], [x1 - px, y0 - 3.5], [x0 + px, y1 + 3.5], [x1 - px, y1 + 3.5], [x0 - 3.5, y0 + py], [x1 + 3.5, y0 + py]);
    }
    // 접장표: 대마다 한 칸씩 내려가서, 순서가 바뀌면 책등에서 계단이 끊긴다
    if (o.collate && (o.binding === 'perfect' || o.binding === 'sewn') && sh.outer && o.spineGap >= 1) {
      const step = 6, slots = Math.max(1, Math.floor((side.cells[0].h - 20) / step)), k = (sh.sig - 1) % slots, bw = Math.min(o.spineGap, 1.5);
      for (const c of side.cells) if (c.page === sh.first) {
        const y = c.rot ? c.y + 10 + k * step : c.y + c.h - 10 - (k + 1) * step;
        const s = c.spine === 'l' ? c.x - o.spineGap : c.x + c.w + o.spineGap;
        out.bars.push([s - bw, y, 2 * bw, step]);
      }
    }
    return out;
  }

  /* ---------- 원본 읽기 ---------- */
  function readSource(doc, srcBleed) {
    return doc.getPages().map((p, i) => {
      const m = p.getMediaBox(), t = p.getTrimBox(), rot = ((p.getRotation().angle % 360) + 360) % 360;
      const hasTrim = t.width < m.width - 0.5 || t.height < m.height - 0.5;
      const crop = p.getCropBox();
      let box = hasTrim ? t : crop, from = hasTrim ? 'trim' : 'page';
      if (srcBleed != null) {
        const d = srcBleed * MM;
        box = { x: crop.x + d, y: crop.y + d, width: crop.width - 2 * d, height: crop.height - 2 * d }; from = 'manual';
      }
      const extra = Math.min(box.x - m.x, box.y - m.y, m.x + m.width - box.x - box.width, m.y + m.height - box.y - box.height) / MM;
      const swap = rot % 180 !== 0;
      return { no: i + 1, full: box, box, rot, from, bleed: Math.max(0, extra), w: (swap ? box.height : box.width) / MM, h: (swap ? box.width : box.height) / MM };
    });
  }

  /* 펼침면으로 내보낸 PDF를 한 쪽씩 나눈다. kind: auto | pages | spreads
     첫 쪽부터 펼침면이면 표지로 보고, 앞표지는 맨 앞, 뒤표지는 맨 뒤로 보낸다. */
  function splitSpreads(src, kind, rtl) {
    const min = Math.min(...src.map(p => p.w)), mixed = Math.max(...src.map(p => p.w)) >= 1.6 * min;
    const wide = kind === 'pages' ? () => false : kind === 'spreads' ? p => !mixed || p.w >= 1.6 * min
      : mixed ? p => p.w >= 1.6 * min : src.length > 1 && src.every(p => p.w / p.h > 1.25) ? () => true : () => false;
    const half = (p, right) => {
      const b = p.full, up = p.rot === 90 ? right : p.rot === 270 ? !right : null, r = p.rot === 180 ? !right : right;
      const box = up === null ? { ...b, x: b.x + (r ? b.width / 2 : 0), width: b.width / 2 } : { ...b, y: b.y + (up ? b.height / 2 : 0), height: b.height / 2 };
      return { ...p, box, w: p.w / 2 };
    };
    const out = []; let last = null, n = 0;
    src.forEach((p, i) => {
      if (!wide(p)) { out.push(p); return; }
      n++;
      const first = half(p, rtl), second = half(p, !rtl);
      if (i === 0) { out.push(second); last = first; } else out.push(first, second);
    });
    if (last) out.push(last);
    return { src: out, shape: n === 0 ? 'pages' : n === src.length ? 'spreads' : 'mixed', cover: !!last };
  }

  /* 쪽수를 4의 배수로 맞출 빈 쪽(0)을 끼운다. where: back(뒤표지 앞) | front(앞표지 뒤) | end | at번째 쪽 앞 */
  function padList(list, where, at) {
    const need = (4 - list.length % 4) % 4, i = where === 'front' ? 1 : where === 'back' ? Math.max(1, list.length - 1) : where === 'at' ? Math.min(Math.max(1, at), list.length) - 1 : list.length;
    return [...list.slice(0, i), ...Array(need).fill(0), ...list.slice(i)];
  }

  function parseRange(text, n) {
    const t = (text || '').replace(/\s/g, '');
    if (!t) return Array.from({ length: n }, (_, i) => i + 1);
    const out = [];
    for (const part of t.split(',').filter(Boolean)) {
      const m = /^(\d+)?(-)?(\d+)?$/.exec(part);
      if (!m || (!m[1] && !m[3])) return null;
      const a = m[1] ? +m[1] : 1, z = m[2] ? (m[3] ? +m[3] : n) : a;
      if (a < 1 || z > n || a > z) return null;
      for (let i = a; i <= z; i++) out.push(i);
    }
    return out.length ? out : null;
  }

  /* 크기가 다른 쪽을 판형에 맞춰 줄이거나 늘리는 비율 */
  function fitScale(o, s, c) {
    if (!o.fitPages || (Math.abs(s.w - c.w) <= 0.5 && Math.abs(s.h - c.h) <= 0.5)) return 1;
    return Math.min(c.w / s.w, c.h / s.h);
  }

  /* ---------- PDF 쓰기 ---------- */
  async function write(PDFLib, srcDoc, src, list, o, pl, name, onProgress) {
    const { PDFDocument, PDFName, PDFObjectCopier } = PDFLib;
    const out = await PDFDocument.create(), pages = srcDoc.getPages(), ctx = out.context;
    out.setTitle(o.flat ? name : `${name} 하리꼬미`); out.setCreator('막판');
    const used = [...new Set(list.filter(Boolean).map(i => src[i - 1].no))].filter(i => pages[i - 1].node.Contents()), forms = new Map();
    if (used.length) {
      const P = 20 * MM;
      const emb = await out.embedPages(used.map(i => pages[i - 1]),
        used.map(i => { const q = src.find(p => p.no === i).full; return { left: q.x - P, bottom: q.y - P, right: q.x + q.width + P, top: q.y + q.height + P }; }),
        used.map(() => [1, 0, 0, 1, 0, 0]));
      await out.flush();
      // 투명도 합성 색공간을 원본과 같게 유지한다
      const copier = PDFObjectCopier.for(srcDoc.context, ctx);
      used.forEach((i, k) => {
        forms.set(i, emb[k].ref);
        const g = pages[i - 1].node.lookup(PDFName.of('Group'));
        if (g) ctx.lookup(emb[k].ref).dict.set(PDFName.of('Group'), copier.copy(g));
      });
    }
    const font = await Latin().embed(PDFLib, out); await out.flush();
    const tint = ctx.register(ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: [1, 1, 1, 1], N: 1 }));
    const all = ctx.register(ctx.obj(['Separation', 'All', 'DeviceCMYK', tint]));
    const F = v => (Math.round(v * 1e5) / 1e5).toString(), pt = v => F(v * MM);
    // 책등 바탕색과 글자. 글자는 1비트 스텐실이라 지정한 CMYK 잉크로만 찍힌다
    const ink = a => a.map(v => F(v / 100)).join(' ') + ' k';
    let maskRef = null;
    const paint = (c, ops, xo) => {
      const { bg, fg, mask } = c.paint;
      if (bg && bg.some(v => v > 0)) ops.push('q', ink(bg), `${c.clip.map(pt).join(' ')} re f`, 'Q');
      if (!mask) return;
      maskRef = maskRef || ctx.register(ctx.flateStream(mask.bits, { Type: 'XObject', Subtype: 'Image', Width: mask.w, Height: mask.h, ImageMask: true, BitsPerComponent: 1, Decode: [1, 0] }));
      xo.Spine = maskRef;
      ops.push('q', ink(fg), `${pt(c.w)} 0 0 ${pt(c.h)} ${pt(c.x)} ${pt(c.y)} cm`, '/Spine Do', 'Q');
    };
    let done = 0;
    for (const sh of pl.sheets) for (const side of sh.sides) {
      const page = out.addPage([sh.W * MM, sh.H * MM]), ops = [], xo = {};
      if (o.flat) page.setTrimBox(o.bleed * MM, o.bleed * MM, (sh.W - 2 * o.bleed) * MM, (sh.H - 2 * o.bleed) * MM); // 표시 없이 판만 담은 표지
      if (sh.tumble && side.key === 'BACK') ops.push(`-1 0 0 -1 ${pt(sh.W)} ${pt(sh.H)} cm`);
      for (const c of side.cells) {
        if (c.paint) paint(c, ops, xo);
        const no = c.page && list[c.page - 1], s = no && src[no - 1], ref = s && forms.get(s.no);
        if (!ref) continue;
        const a = (c.rot - s.rot) * Math.PI / 180, z = fitScale(o, s, c), cos = z * Math.round(Math.cos(a)), sin = z * Math.round(Math.sin(a));
        const sx = s.box.x + s.box.width / 2, sy = s.box.y + s.box.height / 2;
        const tx = (c.x + c.w / 2 + c.shift) * MM, ty = (c.y + c.h / 2) * MM;
        xo['P' + s.no] = ref;
        ops.push('q', `${c.clip.map(pt).join(' ')} re W n`,
          `${F(cos)} ${F(sin)} ${F(-sin)} ${F(cos)} ${F(tx - cos * sx + sin * sy)} ${F(ty - sin * sx - cos * sy)} cm`, `/P${s.no} Do`, 'Q');
        for (const q of o.stamp ? o.stamp(c) : []) {
          const back = c.rot ? -1 : 1, wide = font.widthOfTextAtSize(q.t, q.size) / MM, x = q.x - (q.a === 'r' ? wide : q.a === 'c' ? wide / 2 : 0) - c.w / 2, y = c.h / 2 - q.y;
          ops.push(`q 0 0 0 1 k BT /F1 ${F(q.size)} Tf ${back} 0 0 ${back} ${F(tx + back * x * MM)} ${F(ty + back * y * MM)} Tm (${q.t}) Tj ET Q`);
        }
      }
      const m = marks(o, sh, side), line = l => `${pt(l[0])} ${pt(l[1])} m ${pt(l[2])} ${pt(l[3])} l S`;
      ops.push('q', '/All CS 1 SCN /All cs 1 scn 0.25 w', ...m.crop.map(line), '[2 1.5] 0 d', ...m.fold.map(line), '[] 0 d');
      for (const [x, y] of m.reg) {
        const r = 1.5, k = r * 0.5523, p = (...v) => v.map(pt).join(' ');
        ops.push(line([x - 2.3, y, x + 2.3, y]), line([x, y - 2.3, x, y + 2.3]),
          `${p(x + r, y)} m ${p(x + r, y + k, x + k, y + r, x, y + r)} c ${p(x - k, y + r, x - r, y + k, x - r, y)} c ${p(x - r, y - k, x - k, y - r, x, y - r)} c ${p(x + k, y - r, x + r, y - k, x + r, y)} c S`);
      }
      ops.push('Q', 'q 0 0 0 1 k', ...m.bars.map(q => `${q.map(pt).join(' ')} re f`));
      if (o.label) {
        const what = o.binding === 'cover' ? `COVER  SPINE ${F(o.cover.spine)}MM` : o.binding === 'nup' ? `SHEET ${sh.sig}` : `SIG ${sh.sig}${sh.sub > 1 || !sh.outer || o.binding !== 'perfect' ? ` SHEET ${sh.sub}` : ''}  P ${sh.first}-${sh.last}`;
        ops.push(`BT /F1 6 Tf ${pt(sh.box[0] + sh.box[2] * 0.09)} ${pt(sh.box[1] + sh.box[3] + 3)} Td (${what}  ${side.key}) Tj ET`);
      }
      ops.push('Q');
      const stream = ctx.register(ctx.flateStream(ops.join('\n')));
      page.node.set(PDFName.of('Contents'), stream);
      page.node.set(PDFName.of('Resources'), ctx.obj({ XObject: xo, Font: { F1: font.ref }, ColorSpace: { All: all } }));
      if (onProgress && ++done % 8 === 0) { onProgress(done / pl.plates); await new Promise(r => setTimeout(r)); }
    }
    return out.save();
  }

  /* 처음 열었을 때 보여 줄 견본: A5, 도련 3mm, TrimBox 포함 */
  /* 원고가 아직 없을 때 쓰는 빈 책. 쪽번호만 찍혀 있어 그대로 뽑아 접으면 가제본이 된다 */
  async function sample(PDFLib, n = 16, tw = 148, th = 210) {
    const { PDFDocument, cmyk } = PDFLib, d = await PDFDocument.create(), f = await Latin().embed(PDFLib, d);
    const b = 3 * MM, w = tw * MM, h = th * MM, z = Math.min(w, h) * .3;
    for (let i = 1; i <= n; i++) {
      const p = d.addPage([w + 2 * b, h + 2 * b]), s = String(i);
      p.setTrimBox(b, b, w, h); p.setBleedBox(0, 0, w + 2 * b, h + 2 * b);
      p.drawText(s, { x: b + w / 2 - f.widthOfTextAtSize(s, z) / 2, y: b + h / 2 - z * .34, size: z, font: f, color: cmyk(0, 0, 0, .75) });
    }
    return d.save();
  }

  /* 표지 견본: 앞표지와 뒤표지 두 쪽 */
  async function sampleCover(PDFLib, tw = 148, th = 210) {
    const { PDFDocument, cmyk } = PDFLib, d = await PDFDocument.create(), f = await Latin().embed(PDFLib, d);
    const b = 3 * MM, w = tw * MM, h = th * MM;
    ['FRONT', 'BACK'].forEach((t, i) => {
      const p = d.addPage([w + 2 * b, h + 2 * b]); p.setTrimBox(b, b, w, h); p.setBleedBox(0, 0, w + 2 * b, h + 2 * b);
      p.drawRectangle({ x: 0, y: 0, width: w + 2 * b, height: h + 2 * b, color: cmyk(0, 0, 0, i ? .12 : .2) });
      p.drawText(t, { x: b + w * .1, y: b + h * .1, size: w * .1, font: f, color: cmyk(0, 0, 0, .8) });
    });
    return d.save();
  }

  /* 맨 위 요약 문장. 한 장에 여러 벌이 앉으면 한 권이 아니라 몇 권 단위로 종이를 센다.
     접지마다 앉는 벌 수가 다르면 모두 딱 떨어지는 가장 작은 권수를 찾고, 너무 크면 한 권 평균으로 적는다 */
  function describe(p, o, name) {
    const per = p.sheets.map(s => s.up * (s.sides[0].key === 'WORK-TURN' ? 2 : 1)), turn = p.sheets[0].sides[0].key === 'WORK-TURN', n = p.sheets.length;
    const faces = turn ? `인쇄판 ${p.plates}개` : p.sheets[0].sides.length > 1 ? `양면 ${p.plates}면` : `단면 ${p.plates}면`, tail = turn ? ' 앞면과 뒷면을 같은 판으로 찍는 돈땡입니다.' : '';
    if (o.binding === 'nup') {
      const head = `${name} 한 장에 ${per[0]}개씩 앉힙니다. 종이 ${n}장, ${faces}`;
      if (o.arrange === 'repeat') return n > 1 ? `${head}으로 ${n}종류가 ${per[0]}개씩 나옵니다.${tail}`.replace(/개으로/, '개로') : `${head}으로 ${per[0]}개가 나옵니다.${tail}`.replace(/개으로/, '개로');
      return `${head}으로 ${turn ? '2벌' : '한 벌'}이 나옵니다.${tail}`.replace(/개으로/, '개로');
    }
    const gcd = (a, b) => b ? gcd(b, a % b) : a, books = per.reduce((a, b) => a * b / gcd(a, b), 1), same = per.every(q => q === per[0]);
    const head = `${name} 한 장에 ${p.sizes[0]}쪽${per[0] > 1 ? `짜리 접지를 ${per[0]}벌` : ''}씩 앉힙니다.`;
    if (books === 1) return `${head} 한 권에 종이 ${n}장, ${faces}${turn ? '가' : '이'} 듭니다.${tail}`;
    if (same) return `${head} 종이 ${n}장, ${faces}${turn ? '로' : '으로'} ${books}권이 나옵니다.${tail}`;
    const need = per.reduce((a, q) => a + books / q, 0), kinds = `서로 다른 종이가 ${n}가지(${faces})이고, `;
    return books <= 16 ? `${head} ${kinds}${books}권에 모두 ${need}장이 듭니다.${tail}` : `${head} ${kinds}한 권에 평균 ${(q => q < 1 ? Math.round(q * 100) / 100 : Math.round(q * 10) / 10)(need / books)}장이 듭니다.${tail}`;
  }

  const api = { MM, GROUPS, PAPERS, scheme, plan, auto, marks, readSource, splitSpreads, padList, fitScale, parseRange, describe, write, sample, sampleCover };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Harikomi = api;
})(typeof self !== 'undefined' ? self : this);
