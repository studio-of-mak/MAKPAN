/* 표지 템플릿. 표지 파일을 넣지 않았을 때 쓰는 노트 같은 표지다. 단색 바탕에 산세리프 제목만 놓고, 앞표지, 책등, 뒤표지, 날개가 한 벌이다.
   길이는 mm, 원점은 펼친 표지 재단선의 왼쪽 위. 그림을 도형 목록으로 만든 뒤 같은 목록을 SVG(화면)와 PDF(인쇄)로 적으므로 둘이 어긋나지 않는다.
   글자는 글꼴에서 외곽선을 꺼내 그린다. 글꼴이 없는 인쇄소에서도 그대로 나온다 */
(function (root) {
  const MM = 72 / 25.4;
  /* 색: [이름, 화면, CMYK] */
  const INK = { k: ['검정', '#000000', [0, 0, 0, 100]], w: ['흰색', '#ffffff', [0, 0, 0, 0]], green: ['네온그린', '#39ff14', [65, 0, 100, 0]], blue: ['네온블루', '#1700f2', [100, 90, 0, 0]], pink: ['네온핑크', '#ff2fb3', [0, 85, 0, 0]], orange: ['네온오렌지', '#ff5a00', [0, 75, 100, 0]], yellow: ['네온옐로', '#eaff00', [8, 0, 95, 0]], gray: ['옅은 먹', '#d9d9dc', [0, 0, 0, 15]] };
  /* 색 하나: 위의 이름이거나 직접 고른 #rrggbb. 직접 고른 색의 CMYK는 어림값이다 */
  const ink = c => { if (INK[c]) return INK[c]; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), k = 1 - Math.max(...v); return ['고른 색', c, k > .995 ? [0, 0, 0, 100] : [...v.map(q => Math.round((1 - q - k) / (1 - k) * 100)), Math.round(k * 100)]]; };
  const okInk = c => !!INK[c] || /^#[0-9a-f]{6}$/.test(c || ''), lum = c => [1, 3, 5].map(i => (parseInt(ink(c)[1].slice(i, i + 2), 16) / 255) ** 2.2).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const on = c => lum(c) > .18 ? 'k' : 'w'; // 바탕 위의 글자 색
  /* ---------- 도형 목록 ---------- */
  function sheet(face) {
    const ops = [], put = (d, f, s, w) => { if (d.length) ops.push({ d, f, s, w }); };
    const p = {
      ops, poly: (l, f) => put([...l.map((q, i) => [i ? 'L' : 'M', ...q]), ['Z']], f),
      rect: (x, y, w, h, f) => w > 0 && h > 0 && p.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], f),
      /* 글자 하나의 외곽선. */
      glyph(ch, id, x, y, size, turn) {
        const F = face(id), g = F.font.glyphForCodePoint(ch.codePointAt(0)), z = size / F.font.unitsPerEm;
        const at = turn ? (u, v) => [x + v * z, y + u * z] : (u, v) => [x + u * z, y - v * z];
        const d = []; let c = [0, 0];
        for (const { command: k, args: a } of g.path.commands) {
          if (k === 'closePath') { d.push(['Z']); continue; } const q = []; for (let i = 0; i < a.length; i += 2) q.push(at(a[i], a[i + 1]));
          if (k === 'quadraticCurveTo') d.push(['C', c[0] + (q[0][0] - c[0]) * 2 / 3, c[1] + (q[0][1] - c[1]) * 2 / 3, q[1][0] + (q[0][0] - q[1][0]) * 2 / 3, q[1][1] + (q[0][1] - q[1][1]) * 2 / 3, ...q[1]]); else d.push([k === 'moveTo' ? 'M' : k === 'lineTo' ? 'L' : 'C', ...q.flat()]);
          c = q.at(-1);
        }
        return d;
      },
      wide: (t, id, size) => { const F = face(id); let n = 0; for (const c of t) n += F.adv(c); return n * size; },
      /* 글줄. 낱말에서 끊고, 칸(w, rows, h)에 들어갈 때까지 크기를 줄인다. y는 첫 줄 위. 아래 끝을 돌려준다 */
      tall(t, o) { const n = ops.length, e = p.text(t, { ...o, y: 0, up: false }); ops.length = n; return e; },
      text(t, { x, y, w, size, id, f, a = 'l', lead = 1.28, rows = 4, h = 1e9, up }) {
        t = String(t || '').trim(); if (!t) return y; let l, z = size;
        const wrap = cut => { const out = []; let now = ''; for (const word of t.split(/\s+/)) { const next = now ? `${now} ${word}` : word; if (p.wide(next, id, z) <= w) { now = next; continue; } if (now) out.push(now); now = word; if (cut) while (p.wide(now, id, z) > w && now.length > 1) { let n = now.length - 1; while (n > 1 && p.wide(now.slice(0, n), id, z) > w) n--; out.push(now.slice(0, n)); now = now.slice(n); } } out.push(now); return out; };
        for (let i = 0; i < 60; i++, z *= .95) { l = wrap(z < size * .62); if (l.length <= rows && (l.length - 1) * z * lead + z <= h && l.every(q => p.wide(q, id, z) <= w + .01)) break; }
        const top = up ? y - (l.length - 1) * z * lead - z : y; put(l.flatMap((q, i) => { let c = x - (a === 'c' ? p.wide(q, id, z) / 2 : a === 'r' ? p.wide(q, id, z) : 0); return [...q].flatMap(ch => { const d = p.glyph(ch, id, c, top + z * .86 + i * z * lead, z); c += face(id).adv(ch) * z; return d; }); }), f);
        return up ? top : top + (l.length - 1) * z * lead + z;
      },
      /* 책등에 눕힌 한 줄. y에서 시작해 len 안에 앉는다 */
      lie(t, { x, y, len, size, id, f, end }) { t = String(t || '').trim(); if (!t || len <= 0) return; const z = Math.min(size, size * len / Math.max(.01, p.wide(t, id, size))); let c = end ? y + len - p.wide(t, id, z) : y; put([...t].flatMap(ch => { const d = p.glyph(ch, id, x - z * .36, c, z, true); c += face(id).adv(ch) * z; return d; }), f); },
    };
    return p;
  }

  /* 펼친 표지의 자리. fx, bx, sx는 앞표지, 뒤표지, 책등의 왼쪽 끝. into(t)는 책등에서 앞표지 쪽으로 t만큼(음수면 뒤표지 쪽) */
  function place({ w, h, spine = 0, flap = 0, bleed = 3, direction }) {
    const rtl = direction === 'rtl', left = flap, sx = left + w, W = 2 * (w + flap) + spine, z = { w, h, s: spine, flap, B: bleed, W, rtl, sx, fx: rtl ? left : sx + spine, bx: rtl ? sx + spine : left, u: Math.min(w, h * .72), m: Math.min(w, h * .72) * .09 };
    z.into = t => rtl ? t < 0 ? sx + spine - t : sx - t : t < 0 ? sx + t : sx + spine + t; z.x = z.fx + z.m; z.iw = w - 2 * z.m; z.far = z.into(w + flap + bleed); z.near = z.into(-(w + flap + bleed)); z.L = -bleed; z.R = W + bleed; z.T = -bleed; z.D = h + bleed; return z;
  }
  /* ---------- 노트 표지 ----------
     look은 '자리-크기-굵기-맞춤' [위 t, 가운데 m, 아래 b]-[작게 s, 보통 m, 크게 l]-[얇게 l, 보통 r, 굵게 b]-[왼쪽 l, 가운데 c]. 빈 값이나 모르는 값은 처음 모양 */
  const LOOK = [['제목 자리', { t: '위', m: '가운데', b: '아래' }], ['제목 크기', { m: '보통', s: '작게', l: '크게' }], ['제목 굵기', { b: '굵게', r: '보통', l: '얇게' }], ['맞춤', { l: '왼쪽', c: '가운데' }]];
  const looks = t => { const v = String(t || '').split('-'); return LOOK.map(([, o], i) => o[v[i]] ? v[i] : Object.keys(o)[0]); };
  const LIST = [
    { id: 'note', name: '노트', ink: ['blue', ''], need: ['plb', 'pl', 'plt'], draw(p, z, o, [bg, fg], [at, big, fat, side]) {
      const f = fg || on(bg), id = { b: 'plb', r: 'pl', l: 'plt' }[fat], mid = side === 'c', x = mid ? z.fx + z.w / 2 : z.x, a = mid ? 'c' : 'l', small = z.u * .036, end = z.h - z.m, size = z.u * { s: .075, m: .12, l: .2 }[big];
      p.rect(z.L, z.T, z.R - z.L, z.D - z.T, bg);
      /* 지은이와 펴낸 곳은 제목의 맞은편 끝에 한 줄로. 가운데 맞춤이면 두 줄로 쌓는다 */
      const y = at === 'b' ? z.m : end, up = at !== 'b', t = { size: small, id: 'pl', f, rows: 1, up };
      if (mid) { const [first, last] = up ? [o.publisher, o.author] : [o.author, o.publisher], y2 = p.text(first, { ...t, x, y, w: z.iw, a }); p.text(last, { ...t, x, y: first ? up ? y2 - small * .5 : y2 + small * .5 : y, w: z.iw, a }); }
      else { p.text(o.author, { ...t, x, y, w: z.iw * .6 }); p.text(o.publisher, { ...t, x: z.fx + z.w - z.m, y, w: z.iw * .37, a: 'r' }); }
      const T = { x, w: z.iw, size, id, f, a, rows: 6, h: z.h * .7, lead: 1.22 }; if (at === 't') p.text(o.title, { ...T, y: z.m }); else if (at === 'b') p.text(o.title, { ...T, y: end, up: true }); else { const h = p.tall(o.title, T); p.text(o.title, { ...T, y: (z.h - h) / 2 - z.h * .02 }); }
      if (z.s >= 4) { const X = z.sx + z.s / 2, s = Math.min(z.s * .56, z.u * .05); p.lie(o.title, { x: X, y: z.m, len: z.h * .62, size: s, id: fat === 'l' ? 'pl' : id, f }); p.lie(o.author, { x: X, y: z.h * .72, len: z.h * .28 - z.m, size: s * .8, id: 'pl', f, end: true }); }
    } },
  ];

  const find = id => LIST.find(t => t.id === id), inks = (t, colors) => t.ink.map((c, i) => okInk(colors?.[i]) ? colors[i] : c);
  function make(id, o) {
    const t = find(id), z = place(o), p = sheet(k => { const f = api.face(k) || api.face('pl') || api.face('nm'); if (!f) throw new Error('font'); return f; });
    t.draw(p, z, { title: o.title || '', author: o.author || '', publisher: o.publisher || '' }, inks(t, o.colors), looks(o.look)); return { ops: p.ops, z };
  }
  const r2 = v => Math.round(v * 100) / 100;
  /* mm 단위 SVG. part는 spread(펼친 표지 전체) 또는 front, back, spine. bleed를 주지 않으면 재단한 크기 */
  function svg(id, o) {
    const { ops, z } = make(id, { ...o, bleed: Math.max(3, o.bleed || 0) }), b = o.bleed || 0, [x, w] = { front: [z.fx, z.w], back: [z.bx, z.w], spine: [z.sx, z.s] }[o.part] || [0, z.W];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r2(x - b)} ${-b} ${r2(w + 2 * b)} ${r2(z.h + 2 * b)}" width="${r2(w + 2 * b)}mm" height="${r2(z.h + 2 * b)}mm">${ops.map(q => `<path d="${q.d.map(([k, ...a]) => k + a.map(r2).join(' ')).join('')}" ${q.f ? `fill="${ink(q.f)[1]}"` : `fill="none" stroke="${ink(q.s)[1]}" stroke-width="${r2(q.w)}"`}/>`).join('')}</svg>`;
  }
  /* 앞표지, 책등, 뒤표지, 날개를 한 쪽씩 담은 PDF. 쪽마다 도련과 재단 정보가 있다. rgb면 화면에 보일 색으로 적는다.
     돌려주는 seat는 자리마다 몇째 쪽인지 { front: 1, spine: 2, … } */
  async function pdf(PDFLib, id, o, rgb) {
    const L = PDFLib, B = 3, { ops, z } = make(id, { ...o, bleed: B }), d = await L.PDFDocument.create(), seat = {}, num = L.PDFNumber.of; d.setTitle(o.title || ''); d.setCreator('막판');
    const col = (c, stroke) => { const [, css, k] = ink(c); if (rgb) { const v = [1, 3, 5].map(i => parseInt(css.slice(i, i + 2), 16) / 255); return stroke ? L.setStrokingRgbColor(...v) : L.setFillingRgbColor(...v); } const v = k.map(q => q / 100); return stroke ? L.setStrokingCmykColor(...v) : L.setFillingCmykColor(...v); };
    const fl = z.rtl ? [z.fx - z.flap, z.bx + z.w] : [z.fx + z.w, z.bx - z.flap];
    for (const [slot, x, w] of [['front', z.fx, z.w], ['spine', z.sx, z.s], ['back', z.bx, z.w], ['flapFront', fl[0], z.flap], ['flapBack', fl[1], z.flap]]) {
      if (w <= 0) continue; const pg = d.addPage([(w + 2 * B) * MM, (z.h + 2 * B) * MM]), X = v => r4((v - x + B) * MM), Y = v => r4((z.h + B - v) * MM), out = []; pg.setTrimBox(B * MM, B * MM, w * MM, z.h * MM); seat[slot] = d.getPageCount();
      for (const q of ops) {
        out.push(col(q.f || q.s, !q.f)); if (!q.f) out.push(L.setLineWidth(q.w * MM));
        for (const [k, ...a] of q.d) { const n = a.map((v, i) => i % 2 ? Y(v) : X(v)); out.push(k === 'M' ? L.moveTo(...n) : k === 'L' ? L.lineTo(...n) : k === 'C' ? L.appendBezierCurve(...n) : L.closePath()); }
        out.push(q.f ? L.fill() : L.stroke());
      }
      pg.pushOperators(L.pushGraphicsState(), ...out, L.popGraphicsState());
    }
    return { bytes: await d.save(), seat };
  }
  const r4 = v => Math.round(v * 1000) / 1000;

  /* ---------- 고르는 칸 ---------- */
  const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), ORDER = ['tmb', 'sml', 'lrb', 'lc'], TONES = ['blue', 'green', 'k', 'w', 'gray', 'pink', 'orange', 'yellow'];
  /* now: { id, author, publisher, colors, look }, size: 표지 크기, change(바뀐 값), pick(누른 단추, 지금 색, 고른 뒤): 색상판. 모양이 바뀌지 않았으면 다시 그리지 않는다 */
  function panel(el, now, size, change, pick) {
    const sign = JSON.stringify([now, size]); if (el.dataset.sign === sign && el.firstChild) return; const focus = document.activeElement?.dataset?.cv; el.dataset.sign = sign;
    const t = find(now.id), [bg, fg] = inks(LIST[0], now.colors), look = looks(now.look), own = t && !INK[bg], art = (c, f) => `<i style="aspect-ratio:${size.w}/${size.h}">${svg('note', { ...size, ...now, colors: [c, f], spine: 0, flap: 0, part: 'front' }).replace(/ width="[^"]*" height="[^"]*"/, ' aria-hidden="true"')}</i>`;
    const sw = (k, css, n, sel) => `<button type="button" class="sw" style="--c:${css}" data-cv="ink-${k}" aria-label="${n}" title="${n}" aria-pressed="${sel}"></button>`;
    el.innerHTML = `<h3>표지 템플릿</h3><div class="cvlist" role="radiogroup" aria-label="표지 바탕색">${TONES.map(c => `<button type="button" role="radio" data-cv="bg-${c}" aria-checked="${!!t && bg === c}">${art(c, t && bg === c ? fg : '')}${INK[c][0].replace(/네온|옅은 /, '')}</button>`).join('')}<button type="button" role="radio" data-cv="own" aria-checked="${!!own}">${own ? art(bg, fg) : `<i class="cvown" style="aspect-ratio:${size.w}/${size.h}"></i>`}직접</button><button type="button" role="radio" data-cv="none" aria-checked="${!t}"><i class="cvnone" style="aspect-ratio:${size.w}/${size.h}"></i>비움</button></div>`
      + (t ? `<div class="card"><label class="row"><span>제목</span><span class="ctl long"><input data-cv="title" value="${esc(now.title)}" maxlength="120"></span></label>${LOOK.map(([n, o], i) => `<div class="row" role="group" aria-label="${n}"><span>${n}</span><span class="cvseg">${Object.entries(o).sort((a, b) => ORDER[i].indexOf(a[0]) - ORDER[i].indexOf(b[0])).map(([k, v]) => `<button type="button" data-cv="look-${i}-${k}" aria-pressed="${look[i] === k}">${v}</button>`).join('')}</span></div>`).join('')}<div class="row" role="group" aria-label="글자 색"><span>글자 색</span><span class="cvinks">${[on(bg), ...TONES].filter((c, i, l) => c !== bg && l.indexOf(c) === i).map(c => sw(c, ink(c)[1], INK[c][0], (fg || on(bg)) === c)).join('')}${sw('own', fg && !INK[fg] ? fg : 'conic-gradient(red,#ff0,#0f0,#0ff,#00f,#f0f,red)', '직접 고르기', !!fg && !INK[fg])}</span></div><label class="row"><span>지은이</span><span class="ctl long"><input data-cv="author" value="${esc(now.author)}" maxlength="80"></span></label><label class="row"><span>펴낸 곳</span><span class="ctl long"><input data-cv="publisher" value="${esc(now.publisher)}" maxlength="80"></span></label></div>` : '');
    el.onclick = e => {
      const b = e.target.closest('button'), k = b?.dataset.cv; if (!k) return; const [w, x, y] = k.split('-');
      if (k === 'none') return change({ id: '' });
      if (w === 'bg') return change({ id: 'note', colors: [x] });
      if (k === 'own') return pick?.(b, ink(bg)[1], c => change({ id: 'note', colors: [c] }));
      if (w === 'look') { look[x] = y; return change({ look: look.join('-') }); }
      if (w === 'ink') return x === 'own' ? pick?.(b, ink(fg || on(bg))[1], c => change({ colors: [bg, c] })) : change({ colors: [bg, x] });
    };
    el.onchange = e => { const k = e.target.dataset.cv; e.stopPropagation(); if (k === 'author' || k === 'publisher' || (k === 'title' && e.target.value.trim())) change({ [k]: e.target.value.trim() }); };
    if (focus) el.querySelector(`[data-cv="${focus}"]`)?.focus();
  }
  const api = { list: LIST.map(({ id, name, need }) => ({ id, name, need })), INK, svg, pdf, panel, face: () => null, neon: (id, colors) => !!find(id) && inks(find(id), colors).some(c => ['green', 'blue', 'pink', 'orange', 'yellow'].includes(c) || (c[0] === '#' && (([a, b, d]) => Math.max(a, b, d) - Math.min(a, b, d) > 180)([1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))))) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.HKCovers = api;
})(typeof window !== 'undefined' ? window : globalThis);
