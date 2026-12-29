/* 별색 판. 책에 쓰인 색 하나를 팬톤이나 형광 별색에 맡기고, 판마다 나눠 보고, 저장하는 PDF에 그 이름의 별색 판을 넣는다. 세 부분이다.
   짝    PDF에 적힌 색값과 별색을 잇는다. 화면색이 아니라 적힌 값 그대로 견주므로 비슷한 다른 색은 건드리지 않는다
   쓰기  만들어진 PDF의 색 명령을 별색 명령으로 바꾼다. 사진과 그러데이션은 그대로 둔다
   화면  app.js가 건넨 문(A)으로 고르고 그린다
   팬톤과 바인엑스트라컬러의 색값은 여기 담지 않는다. 이 기기에서 불러온 견본에서만 읽는다 */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports, Check = () => node ? require('./check.js') : root.HKCheck, S = () => node ? require('./stock.js') : root.HKStock;
  const EPS = .003, PROCESS = ['Cyan', 'Magenta', 'Yellow', 'Black'], r4 = v => String(Math.round(v * 1e4) / 1e4);

  /* ---------- 짝 ----------
     rule: { from: { k: cmyk|rgb, v }, to: 견본 { n, lab } 또는 { n, neon, cmyk }, name: 판 이름(팬톤만), tint: 같은 색을 옅게 쓴 곳도 } */
  const norm = c => c.k === 'gray' ? { k: 'cmyk', v: [0, 0, 0, 1 - (c.v[0] ?? 0)] } : { k: c.k, v: c.v };
  const amounts = c => c.k === 'rgb' ? c.v.map(v => 1 - v) : c.v, empty = c => amounts(norm(c)).every(v => v < EPS);
  const keyOf = c => { const q = norm(c); return q.k + q.v.map(v => Math.round(v * 1000)).join(); };
  /* 이 색이 rule의 색이면 1, 그 색을 옅게 쓴 것이면 농도, 아니면 0 */
  function share(rule, c) {
    c = norm(c); if (c.k !== rule.from.k || c.v.length !== rule.from.v.length) return 0; const a = amounts(rule.from), b = amounts(c); if (a.every((v, i) => Math.abs(v - b[i]) <= EPS)) return 1; if (!rule.tint) return 0;
    const m = a.indexOf(Math.max(...a)), t = b[m] / a[m]; return t > .005 && t < 1 && a.every((v, i) => Math.abs(v * t - b[i]) <= EPS) ? t : 0;
  }
  /* 색 하나에 맞는 것. 꼭 같은 색이 옅은 색보다 먼저다 */
  function match(rules, c) { if (c.k !== 'cmyk' && c.k !== 'rgb' && c.k !== 'gray') return null; let best = null; for (const r of rules) { const t = share(r, c); if (t && (!best || t > best.t)) best = { r, t }; } return best; }

  /* 바인엑스트라컬러가 받는 이름. t5는 형광이 하나라 두 색이 같은 이름을 쓰고, i6는 색마다 이름이 있다 */
  const VINE = { fsp: { p: 'SpotColor_White' }, fsy: { y: 'SpotColor_White' }, fs2: { p: 'FL_Magenta', y: 'FL_Yellow' } };
  const neonKeys = rules => [...new Set(rules.flatMap(r => Object.keys(r.to.neon || {}).filter(k => r.to.neon[k])))];
  /* 고른 형광을 모두 찍을 수 있는 방식. 지금 방식으로 되면 그대로 둔다 */
  const wayFor = (keys, way) => { const ok = w => VINE[w] && keys.every(k => VINE[w][k]); return !keys.length || ok(way) ? way : ['fsp', 'fsy', 'fs2'].find(ok) || way; };
  /* 견본 이름을 판 이름으로. 견본 파일마다 앞의 PANTONE이 있기도 없기도 하다 */
  const plateName = n => { n = String(n).replace(/\s+/g, ' ').trim(); return /^pantone\b/i.test(n) ? n.replace(/^pantone\s*/i, 'PANTONE ') : /\s(C|U|CP|UP)$/.test(n) ? `PANTONE ${n}` : n; };
  const cleanName = n => { n = String(n ?? '').replace(/[\0-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); return /^(all|none|cyan|magenta|yellow|black|)$/i.test(n) ? '' : n; };
  /* rule이 찍는 잉크: [{ name, amt, lab | rgb }]. 지금 방식에 없는 형광이면 null */
  function inks(rule, way, neon) {
    const c = rule.to; if (c.lab) return [{ name: rule.name || plateName(c.n), amt: 1, lab: c.lab }];
    const out = []; for (const k of ['p', 'y', 'c']) if (c.neon?.[k]) { const name = VINE[way]?.[k]; if (!name) return null; out.push({ name, amt: c.neon[k], rgb: neon[k], key: k }); }
    if (!out.length) return null; (c.cmyk || []).forEach((v, i) => { if (v) out.push({ name: PROCESS[i], amt: v, rgb: BASE()[i], process: i }); }); return out;
  }
  const BASE = () => ['#009fe3', '#e5007d', '#ffed00', '#1d1d1b'].map(rgbOf), rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  /* 켜진 rule을 판 이름까지 정해서. 이름이 같은 판에는 색도 하나만 둔다 */
  function live(list, way, neon) { const seen = new Map(); return list.filter(r => r.on !== false).map(r => { const l = inks(r, way, neon); if (!l) return null; return { ...r, inks: l.map(k => { if (k.lab && seen.has(k.name)) return { ...k, lab: seen.get(k.name) }; if (k.lab) seen.set(k.name, k.lab); return k; }) }; }).filter(Boolean); }

  /* 저장된 내용을 믿고 쓸 수 있는 꼴로. chip은 stock.js의 견본 다듬기 */
  function clean(l, chip) {
    const seen = new Set(); return (Array.isArray(l) ? l : []).slice(0, 24).map(r => {
      const k = r?.from?.k, v = r?.from?.v, to = chip(r?.to); if (!['cmyk', 'rgb'].includes(k) || !Array.isArray(v) || v.length !== (k === 'rgb' ? 3 : 4) || !v.every(q => Number.isFinite(q) && q >= 0 && q <= 1) || !to || !(to.lab || to.neon)) return null;
      const from = { k, v: [...v] }, key = keyOf(from); if (empty(from) || seen.has(key)) return null; seen.add(key); return { from, to, name: to.lab ? cleanName(r.name) || plateName(to.n) : '', tint: r.tint !== false, on: r.on !== false };
    }).filter(Boolean);
  }

  /* ---------- 쓰기 ----------
     색 명령의 흐름을 따라가며 맞는 색만 바꾼다. put(짝, 선인지) → 대신 적을 명령 */
  function recolor(L, doc, rules, put, pages = doc.getPages()) {
    const { PDFName: N, PDFDict, PDFArray, PDFRawStream, PDFContentStream, PDFRef } = L, ctx = doc.context, look = v => ctx.lookup(v), get = (d, k) => d instanceof PDFDict ? look(d.get(N.of(k))) : undefined, nm = v => v instanceof N ? v.decodeText() : '', enc = new TextEncoder(), done = new Set(); let n = 0;
    const bytes = s => s instanceof PDFRawStream ? L.decodePDFRawStream(s).decode() : s instanceof PDFContentStream ? s.getUnencodedContents() : null;
    function space(v, res, deep = 0) { // 기본색과 ICC색만 견준다. 이미 별색인 것과 그러데이션은 두고 지나간다
      v = look(v); if (deep > 5 || !v) return ''; if (v instanceof N) { const t = nm(v), z = { DeviceGray: 'gray', CalGray: 'gray', DeviceRGB: 'rgb', CalRGB: 'rgb', DeviceCMYK: 'cmyk' }[t]; if (z) return z; const w = get(get(res, 'ColorSpace'), t); return w && w !== v ? space(w, res, deep + 1) : ''; }
      if (!(v instanceof PDFArray)) return ''; const t = nm(look(v.get(0))); return t === 'ICCBased' ? { 1: 'gray', 3: 'rgb', 4: 'cmyk' }[get(look(v.get(1))?.dict, 'N')?.asNumber?.()] || '' : t === 'CalRGB' ? 'rgb' : t === 'CalGray' ? 'gray' : '';
    }
    const first = match(rules, { k: 'gray', v: [0] }); // 색을 정하지 않은 글자는 검정이다
    /* top: 앉힌 쪽(폼)이 아니라 종이에 바로 적은 명령. 재단선과 색 띠는 언제나 맨 뒤에 /All로 시작하므로 거기서 멈춘다 */
    function run(b, res, top, start, forms) {
      const out = [], one = () => ({ s: '', cs: '', off: false }); let at = 0, g = { f: one(), l: one() }, stop = false, hit = start && first ? 1 : 0; const stack = []; if (hit) out.push(enc.encode(`${put(first, false)} ${put(first, true)}\n`));
      const swap = (a, z, t) => { out.push(b.subarray(at, a), enc.encode(` ${t} `)); at = z; hit++; };
      Check().read(b, (op, a, s, e) => {
        if (op === 'Do') { forms.add(a[0]?.name || ''); return; } if (stop) return;
        const line = op === op.toUpperCase(), q = line ? g.l : g.f;
        switch (op) {
          case 'q': stack.push({ f: { ...g.f }, l: { ...g.l } }); return; case 'Q': if (stack.length) g = stack.pop(); return;
          case 'g': case 'G': case 'rg': case 'RG': case 'k': case 'K': { const k = { g: 'gray', rg: 'rgb', k: 'cmyk' }[op.toLowerCase()], m = match(rules, { k, v: a }); q.off = false; q.s = k; q.cs = ''; if (m) swap(s, e, put(m, line)); return; }
          case 'cs': case 'CS': if (top && a[0]?.name === 'All') { stop = true; return; } q.cs = a[0]?.name || ''; q.s = space(N.of(q.cs), res); q.off = false; return;
          case 'sc': case 'scn': case 'SC': case 'SCN': {
            const v = a.filter(x => typeof x === 'number'), m = q.cs && q.s && v.length === a.length ? match(rules, { k: q.s, v }) : null; if (m) { swap(s, e, put(m, line)); q.off = true; return; }
            if (q.off && q.cs) { out.push(b.subarray(at, s), enc.encode(` ${N.of(q.cs)} ${line ? 'CS' : 'cs'} `)); at = s; q.off = false; } // 바꾼 뒤에 다른 색이 오면 원래 색 공간으로 돌려놓는다
          }
        }
      });
      if (!hit) return null; out.push(b.subarray(at)); const u = new Uint8Array(out.reduce((x, p) => x + p.length, 0)); let i = 0; for (const p of out) { u.set(p, i); i += p.length; } n += hit; return u;
    }
    const join = l => { const u = new Uint8Array(l.reduce((x, p) => x + p.length + 1, 0)).fill(10); let i = 0; for (const p of l) { u.set(p, i); i += p.length + 1; } return u; };
    function inside(res, names, start, deep) {
      const xo = get(res, 'XObject'); if (!(xo instanceof PDFDict) || deep > 14) return;
      for (const name of names) {
        const ref = xo.get(N.of(name)), x = look(ref); if (!(ref instanceof PDFRef) || nm(get(x?.dict, 'Subtype')) !== 'Form' || done.has(ref.toString())) continue; done.add(ref.toString());
        let own = get(x.dict, 'Resources'); if (!own) { own = res; x.dict.set(N.of('Resources'), res); } const b = bytes(x); if (!b) continue; const kids = new Set(), u = run(b, own, false, start, kids);
        if (u) { put.need(own); const d = {}; for (const [k, v] of x.dict.entries()) if (!['Filter', 'DecodeParms', 'Length'].includes(nm(k))) d[nm(k)] = v; ctx.assign(ref, ctx.flateStream(u, d)); }
        inside(own, kids, false, deep + 1);
      }
    }
    for (const p of pages) {
      const c = p.node.Contents(); if (!c) continue; let res = p.node.Resources(); if (!res) { res = ctx.obj({}); p.node.set(N.of('Resources'), res); }
      const list = c instanceof PDFArray ? c.asArray().map(look) : [c], b = join(list.map(bytes).filter(Boolean)), kids = new Set(), sheet = put.sheet, u = run(b, res, sheet, !sheet, kids);
      if (u) { put.need(res); p.node.set(N.of('Contents'), ctx.register(ctx.flateStream(u))); } inside(res, kids, sheet, 0);
    }
    return n;
  }

  /* 별색의 색 공간. 팬톤은 견본의 Lab, 형광은 화면값. 4도와 겹친 색은 한 번에 두 판을 찍는 DeviceN으로 적는다 */
  function writer(L, doc, rules) {
    const { PDFName: N, PDFDict } = L, ctx = doc.context, name = t => N.of(String.fromCharCode(...new TextEncoder().encode(t))), made = new Map(), keys = new Map(); let lab = null;
    function space(l) {
      const id = l.map(k => k.name).join('\n'); if (made.has(id)) return made.get(id); let cs;
      if (l.length === 1 && l[0].lab) { lab ||= ctx.register(ctx.obj(['Lab', { WhitePoint: [.9642, 1, .8249], Range: [-128, 127, -128, 127] }])); cs = ['Separation', name(l[0].name), lab, { FunctionType: 2, Domain: [0, 1], Range: [0, 100, -128, 127, -128, 127], C0: [100, 0, 0], C1: l[0].lab, N: 1 }]; }
      else if (l.length === 1) cs = ['Separation', name(l[0].name), 'DeviceRGB', { FunctionType: 2, Domain: [0, 1], C0: [1, 1, 1], C1: l[0].rgb, N: 1 }];
      else { // 겹친 잉크는 곱한 색으로 보인다. 값 t1…tn 위에 r g b를 차례로 쌓고, 아래에 깔린 t를 걷어 낸다
        const n = l.length, one = c => ['1', ...l.map((k, i) => `${n - i + c} index ${r4(1 - k.rgb[c])} mul 1 exch sub mul`)].join(' '), code = `{ ${[0, 1, 2].map(one).join(' ')} ${n + 3} 3 roll ${'pop '.repeat(n)}}`;
        const f = ctx.register(ctx.stream(code, { FunctionType: 4, Domain: l.flatMap(() => [0, 1]), Range: [0, 1, 0, 1, 0, 1] })), spots = l.filter(k => k.process === undefined);
        cs = ['DeviceN', l.map(k => name(k.name)), 'DeviceRGB', f, { Subtype: 'DeviceN', Colorants: Object.fromEntries(spots.map(k => [k.name, space([k]).ref])) }];
      }
      const q = { key: `HKS${made.size}`, ref: ctx.register(ctx.obj(cs)) }; made.set(id, q); return q;
    }
    for (const r of rules) keys.set(r, space(r.inks).key);
    const real = new Map(rules.map(r => [r.from, r])), put = ({ r, t }, line) => `/${keys.get(real.get(r.from))} ${line ? 'CS' : 'cs'} ${r.inks.map(k => r4(k.amt * t)).join(' ')} ${line ? 'SCN' : 'scn'}`;
    put.need = res => { const K = N.of('ColorSpace'); let d = ctx.lookup(res.get(K)); if (!(d instanceof PDFDict)) { d = ctx.obj({}); res.set(K, d); } for (const q of made.values()) d.set(N.of(q.key), q.ref); }; return put;
  }
  /* 다 만든 PDF에 별색 판을 넣는다. 바꿀 것이 없으면 받은 그대로 돌려준다 */
  async function apply(L, data, rules) {
    if (!rules.length) return { data, n: 0 }; const doc = await L.PDFDocument.load(data, { updateMetadata: false }), put = writer(L, doc, rules); put.sheet = true; const n = recolor(L, doc, rules, put); return n ? { data: await doc.save(), n } : { data, n };
  }

  /* ---------- 인디자인 ----------
     정한 별색을 IDML의 견본으로. 이름은 PDF의 판 이름과 같다. 한 판만 쓰면 별색(옅으면 농도 견본), 여러 판을 겹치면 혼합 잉크 견본이다.
     colors: 앱의 글자색 { 열쇠: [이름, 화면색, CMYK %] } → { ref: { 열쇠: 견본 }, xml }. xml의 차례(색, 잉크, 혼합 잉크, 농도)는 IDML 규격이 정한 것 */
  function idml(rules, colors, x) {
    const P = platesOf(rules), pct = v => Math.round(v * 1e4) / 100, tail = 'ColorEditable="true" ColorRemovable="true" Visible="true" SwatchCreatorID="7937"/>', code = s => x(s.replace(/[%\s]/g, encodeURIComponent)), inkOf = k => (k.process === undefined ? '' : '$ID/Process ') + k.name, made = new Map(), mixed = [], tints = [], ref = {};
    const color = k => `<Color Self="Color/${x(k.name)}" Model="Spot" Space="${k.lab ? 'LAB' : 'RGB'}" ColorValue="${(k.lab || k.rgb.map(v => Math.round(v * 255))).join(' ')}" ColorOverride="Normal" SpotInkAliasSpotColorReference="n" AlternateSpace="NoAlternateColor" AlternateColorValue="" Name="${x(k.name)}" ${tail}`;
    const ink = (k, i) => `<Ink Self="Ink/${x(inkOf(k))}" Name="${x(inkOf(k))}" Angle="${k.process === undefined ? 45 : [75, 15, 0, 45][k.process]}" ConvertToProcess="false" Frequency="70" NeutralDensity="${k.process === undefined ? 1 : [.61, .76, .16, 1.7][k.process]}" PrintInk="true" TrapOrder="${i + 1}" InkType="Normal"/>`;
    function swatch(l, t) {
      const list = l.map(k => ({ ...k, v: pct(k.amt * t) })).filter(k => k.v > 0), one = list.length === 1 && list[0].process === undefined, name = one ? `${list[0].name} ${list[0].v}%` : list.map(k => `${k.name} ${k.v}`).join(' + '); if (!list.length) return ''; if (made.has(name)) return made.get(name); let id;
      if (one && list[0].v === 100) id = `Color/${list[0].name}`;
      else if (one) { id = `Tint/${name}`; tints.push(`<Tint Self="${x(id)}" TintValue="${list[0].v}" BaseColor="Color/${x(list[0].name)}" Name="${x(name)}" ColorOverride="Normal" SpotInkAliasSpotColorReference="n" AlternateSpace="NoAlternateColor" AlternateColorValue="" ${tail}`); }
      else { const s = list.filter(k => k.process === undefined).map(k => k.name), all = (l, p = '') => l.map(n => p + code(n)).join(' '), names = list.map(inkOf); id = `MixedInk/${name}`; mixed.push(`<MixedInk Self="${x(id)}" Model="Mixedinkmodel" Space="MixedInk" InkList="${all(names, 'Ink/')}" InkPercentages="${list.map(k => k.v).join(' ')}" BaseColor="n" InkNameList="${all(names)}" MixedInkSpotColorNameList="${all(s)}" MixedInkSpotColorList="${all(s, 'Color/')}" Name="${x(name)}" ${tail}`); }
      made.set(name, id); return id;
    }
    for (const r of rules) swatch(r.inks, 1); // 글자에 안 쓰인 별색도 견본에는 넣는다
    for (const [i, [, , c]] of Object.entries(colors)) { const v = { k: 'cmyk', v: c.map(q => q / 100) }, m = !empty(v) && match(rules, v), id = m && swatch(m.r.inks, m.t); if (id) ref[i] = id; }
    return { ref, xml: P.map(color).join('') + [...PROCESS.map((name, process) => ({ name, process })), ...P].map(ink).join('') + mixed.join('') + tints.join('') };
  }

  /* ---------- 판 나눠 보기 ----------
     같은 쪽을 세 가지로 그려 견준다. rest: 별색을 뺀 나머지, none: 별색 자리를 비운 것, 판마다: 그 판의 농도만큼 검게. none과 판의 차이가 그 판의 농도다 */
  const platesOf = rules => { const m = new Map(); for (const r of rules) for (const k of r.inks) if (k.process === undefined && !m.has(k.name)) m.set(k.name, k); return [...m.values()]; };
  const proof = async (...a) => (await proofs(...a)).data;
  async function proofs(L, src, no, rules, what) { // n은 별색으로 바뀐 곳의 수
    const doc = await L.PDFDocument.create(), pages = await doc.copyPages(src, no); pages.forEach(p => doc.addPage(p));
    const put = ({ r, t }, line) => { const op = l => line ? l.toUpperCase() : l; if (what === 'rest') { const v = [0, 0, 0, 0]; r.inks.forEach(k => { if (k.process !== undefined) v[k.process] = k.amt * t; }); return `${v.map(r4).join(' ')} ${op('k')}`; } return `${r4(1 - (r.inks.find(k => k.name === what)?.amt || 0) * t)} ${op('g')}`; };
    put.need = () => { }; const n = recolor(L, doc, rules, put); return { data: await doc.save(), n };
  }
  /* 바탕(나머지)에 별색을 얹는다. rest, none, plates[i]는 같은 크기의 화소. color(r, g, b, out)는 바탕색을 찍은 색으로, ink는 판의 색(0~1), paper는 종이 */
  function compose(rest, none, plates, { color, paper = [1, 1, 1], base = true, white = false }) {
    const out = new Uint8ClampedArray(rest.length), v = [1, 1, 1];
    for (let i = 0; i < rest.length; i += 4) {
      if (base) color(rest[i], rest[i + 1], rest[i + 2], v); else v[0] = v[1] = v[2] = 1;
      if (white) { let a = 0; for (const { px } of plates) a += Math.max(none[i] - px[i], none[i + 1] - px[i + 1], none[i + 2] - px[i + 2]) / 255; if (a > .004) { a = Math.min(1, a * 2) * Math.min(none[i], none[i + 1], none[i + 2]) / 255; for (let c = 0; c < 3; c++) v[c] += (.97 - v[c]) * a; } } // 별색 밑에 까는 흰색
      for (const { px, ink } of plates) { const a = Math.max(none[i] - px[i], none[i + 1] - px[i + 1], none[i + 2] - px[i + 2]) / 255; if (a > .004) for (let c = 0; c < 3; c++) v[c] *= 1 - a * (1 - ink[c]); }
      for (let c = 0; c < 3; c++) out[i + c] = v[c] * paper[c] * 255; out[i + 3] = 255;
    }
    return out;
  }

  /* 일러스트 파일에 적힌 별색의 화면값. 바인엑스트라컬러 원본에서 형광값을 읽을 때 쓴다 → { 이름: #rrggbb } */
  function readCustom(bytes) {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), t = new TextDecoder('latin1').decode(u.subarray(0, 4e6)), at = t.indexOf('%%RGBCustomColor:'), out = {}; if (at < 0) return out;
    for (const line of t.slice(at, at + 4000).split(/\r\n|\r|\n/)) { const m = line.match(/^%%(?:RGBCustomColor:|\+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+\(([^)]+)\)/); if (m) out[m[4]] = '#' + m.slice(1, 4).map(v => Math.round(Math.min(1, +v) * 255).toString(16).padStart(2, '0')).join(''); else if (!/^%%RGB/.test(line)) break; }
    return out;
  }
  /* 바인 원본 여러 개에서 분홍과 노랑의 값. t5 파일은 두 색의 이름이 같아 색으로 가른다 */
  const vineHex = list => { const o = {}; for (const m of list) for (const [n, h] of Object.entries(m)) { const c = rgbOf(h), k = n === 'FL_Magenta' ? 'p' : n === 'FL_Yellow' ? 'y' : n === 'SpotColor_White' ? (c[1] > c[2] ? 'y' : 'p') : ''; if (k) o[k] ||= h; } return o; };

  /* C와 U. 코팅지에는 C, 아니면 U */
  const coat = type => ['snow', 'art'].includes(type) ? 'C' : 'U', suffix = n => /\s([CU])$/.exec(n)?.[1] || '', bare = n => plateName(n).replace(/\s[CU]$/, '').toLowerCase();
  const twin = (chip, chips) => { const s = suffix(chip.n); return s ? chips.find(c => c.lab && suffix(c.n) && suffix(c.n) !== s && bare(c.n) === bare(chip.n)) || null : null; };
  /* 넘기기 전에 볼 것 */
  function warn(list, way) {
    const on = list.filter(r => r.on !== false), out = [], keys = neonKeys(on), lost = on.filter(r => r.to.neon && !inks(r, way, {}));
    if (lost.length) out.push(`지금 인쇄 방식에는 ${keys.filter(k => !VINE[way]?.[k]).map(k => S().NNAME[k]).join(', ')} 판이 없어 ${lost.map(r => r.to.n).join(', ')}이 PDF에 들어가지 않습니다.`);
    const m = new Map(); for (const r of on) if (r.to.lab) { const k = bare(r.name), s = m.get(k) || new Set(); s.add(r.name); m.set(k, s); } for (const s of m.values()) if (s.size > 1) out.push(`${[...s].join(', ')}: 같은 잉크인데 이름이 달라 판이 따로 나옵니다. 이름을 하나로 맞추세요.`);
    return out;
  }
  /* 인쇄소에 보낼 글에 보탤 줄 */
  const say = c => c.k === 'rgb' ? `R${Math.round(c.v[0] * 255)} G${Math.round(c.v[1] * 255)} B${Math.round(c.v[2] * 255)}` : c.v.map((v, i) => 'CMYK'[i] + Math.round(v * 100)).join(' ');
  const brief = (list, way) => { const l = live(list, way, {}); return l.length ? [`- 별색 판: ${platesOf(l).map(k => k.name).join(', ')}`, ...l.map(r => `  ${say(r.from)} → ${r.inks.map(k => `${k.name}${k.amt < 1 || k.process !== undefined ? ` ${Math.round(k.amt * 100)}%` : ''}`).join(' + ')}`)] : []; };

  /* ---------- 화면 ----------
     별색 화면. 종이 화면의 미리보기도 여기서 그려 두 화면의 색이 늘 같다. A는 app.js가 넘긴 것: B, st, jobs, stock(견본), esc, opt, hint, update, name, list, cover, book, INK */
  function mount(A) {
    const $ = id => document.getElementById(id), T = S(), { esc, opt } = A, W = A.stock.view, V = { get cover() { return W.cover; }, set cover(v) { W.cover = v; W.side = v ? 'cover' : 'body'; }, get pos() { return W.pos; }, set pos(v) { W.pos = v; }, pure: false, from: '', lib: '', q: '', more: 0, near: false, off: new Set() }; // 보는 쪽은 종이 화면과 함께 쓴다
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    document.querySelector('#mode input[value=stock]').closest('label').insertAdjacentHTML('afterend', '<label><input class="vh" type="radio" name="tab" value="spot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5a5 5 0 1 0 0 10A5 5 0 0 0 9 5zM15 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>별색</label>');
    $('mid').insertAdjacentHTML('beforeend', `<section class="pane" id="spotpane" aria-label="별색"><div class="ph"><div><h2>별색</h2><p>책에 쓰인 색을 팬톤이나 바인 형광으로 정합니다. 오른쪽에서 색을 고르고 아래에서 번호를 누르면 저장하는 PDF에 그 이름의 별색 판이 들어갑니다.</p></div></div>
      <div id="sptools"></div><div id="spplates" role="group" aria-label="볼 판"></div><canvas id="spview" aria-label="별색을 입힌 모습"></canvas><p id="spsay" class="note" role="status"></p><div id="sptray"></div><div class="stkh"><h3>별색 고르기</h3></div><div id="splib"></div><div id="spchips"></div></section>`);
    $('stkside').insertAdjacentHTML('afterend', '<div id="spside"></div>');
    const cfg = () => A.B.stock || T.fresh(), spots = () => cfg().spots || [], edit = f => { const s = A.B.stock ||= T.fresh(); s.spots ||= []; f(s); A.update(); };

    /* 형광값: 책에서 맞춘 색, 바인 원본 파일의 화면값, 어림값 차례 */
    let vine = {}, vined = null; const readVine = async () => { await (vined ||= bundled()); vine = { ...inApp, ...await A.stock.vine() }; }; let inApp = {}; const bundled = async () => { try { const l = []; for (const q of await A.stock.libs()) if (q.file) { const b = await root.harikomiApp.swatches.file(q.file); if (b) l.push(readCustom(b)); } inApp = vineHex(l); } catch (e) { console.warn(e); } };
    const neonHex = () => { const s = cfg(); return Object.fromEntries(['p', 'y', 'c'].map((k, i) => [k, s.neon[i] || vine[k] || T.p3Hex(T.neonOf({ neon: ['', '', ''] })[k])])); };
    const neonRgb = () => Object.fromEntries(Object.entries(neonHex()).map(([k, h]) => [k, rgbOf(h)])), rules = () => live(spots(), cfg().way, neonRgb()), tuned = () => { const h = neonHex(); return { ...cfg(), neon: [h.p, h.y, h.c] }; };
    const chipP3 = c => T.chipP3(c, tuned()), sw = c => T.p3css(chipP3(c)), inkP3 = k => k.lab ? T.labP3(k.lab) : T.hexP3('#' + k.rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')), seat = () => (views()[V.pos] || []).find(Boolean), paperOf = () => V.cover ? cfg().cover : A.stock.paperAt(seat()?.i ?? 0);

    /* ---------- 책에 쓰인 색 ---------- */
    let used = [], scanned = null;
    async function scan(my) {
      const W = A.jobs.body, C = A.cover().length ? A.jobs.cover.doc : null; if (scanned && scanned[0] === W.doc && scanned[1] === C) return true; const still = () => my === job, a = await Check().scans(W.doc, still), b = a && C ? await Check().scans(C, still) : []; if (!a || !b) return false;
      const m = new Map(), add = (l, side) => l.forEach((p, i) => { for (const c of p.paints || []) { if (!['cmyk', 'rgb', 'gray'].includes(c.k) || !c.v.length || empty(c)) continue; const k = keyOf(c); if (!m.has(k)) m.set(k, { key: k, c: norm(c), body: new Set(), cover: false }); if (side) m.get(k).cover = true; else m.get(k).body.add(i); } });
      add(a, false); add(b, true); used = [...m.values()].sort((x, y) => y.body.size - x.body.size); await tint(used); if (!still()) return false; scanned = [W.doc, C]; return true;
    }
    /* 이 색들이 쪽 그림에서 어떤 화면색으로 보이는지. 같은 그리개로 한 줄 그려 읽는다 */
    async function tint(l) {
      if (!l.length) return; const d = await PDFLib.PDFDocument.create(), p = d.addPage([l.length * 4, 4]); l.forEach((q, i) => p.drawRectangle({ x: i * 4, y: 0, width: 4, height: 4, color: q.c.k === 'rgb' ? PDFLib.rgb(...q.c.v) : PDFLib.cmyk(...q.c.v) }));
      const f = await pdfjsLib.getDocument({ data: await d.save(), isEvalSupported: false }).promise; try { const g = await f.getPage(1), c = document.createElement('canvas'); c.width = l.length * 4; c.height = 4; const x = c.getContext('2d', { willReadFrequently: true }); await g.render({ canvasContext: x, viewport: g.getViewport({ scale: 1 }) }).promise; const px = x.getImageData(0, 0, c.width, 4).data; l.forEach((q, i) => { const o = (c.width + i * 4 + 1) * 4; q.rgb = [px[o], px[o + 1], px[o + 2]]; }); } finally { f.destroy(); }
    }
    const inkName = c => { const own = c.k === 'cmyk' && Object.values(A.INK).find(q => q[2].every((v, i) => Math.abs(v / 100 - c.v[i]) < .006)); return own ? own[0] : c.k === 'rgb' ? 'RGB 색' : c.v.slice(0, 3).every(v => v < EPS) ? '먹' : 'CMYK 색'; };
    const ruleOf = key => spots().find(r => keyOf(r.from) === key);

    /* ---------- 미리보기 ---------- */
    let job = 0, shot = null, seen = null; const hex3 = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    function views() { if (V.cover) { const c = A.cover(); return c.length ? [c] : []; } const l = A.list().map((no, i) => ({ no, i })); if (A.st.binding === 'nup') return l.map(q => [q]); const out = []; for (let i = -1; i < l.length; i += 2) { const p = [l[i] || null, l[i + 1] || null]; out.push(A.st.direction === 'rtl' ? p.reverse() : p); } return out; }
    async function raster(bytes, place, W, Hh) {
      const f = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, Hh);
      try { for (const q of place) { const p = await f.getPage(q.n), v = p.getViewport({ scale: q.scale }), b = q.src.box, [ax, ay, bx, by] = v.convertToViewportRectangle([b.x, b.y, b.x + b.width, b.y + b.height]), t = document.createElement('canvas'); t.width = q.w; t.height = Hh; await p.render({ canvasContext: t.getContext('2d'), viewport: p.getViewport({ scale: q.scale, offsetX: (q.w - Math.abs(bx - ax)) / 2 - Math.min(ax, bx), offsetY: (Hh - Math.abs(by - ay)) / 2 - Math.min(ay, by) }) }).promise; g.drawImage(t, q.x, 0); } } finally { f.destroy(); }
      return g.getImageData(0, 0, W, Hh).data;
    }
    /* 지금 펼친 쪽을 판별로 그려 둔다. 별색 판과 원본은 같은 크기의 화소다 */
    async function shoot(room, live) {
      const now = views()[V.pos] || [], J = V.cover ? A.jobs.cover : A.jobs.body; if (!now.length || !J.doc) return null;
      const R = rules(), P = platesOf(R), { w, h } = A.book(), size = now.map(q => q?.w || w), W0 = size.reduce((a, b) => a + b, 0), H0 = now.find(q => q?.h)?.h || h, k = Math.min(1600, room * Math.min(2, devicePixelRatio)) / W0, W = Math.round(W0 * k), Hh = Math.round(H0 * k);
      const key = JSON.stringify([V.cover, now.map(q => q?.no), W, Hh, R.map(r => [r.from, r.tint, r.inks])]); if (shot && shot.key === key && shot.doc === J.doc) return shot;
      const phys = [...new Set(now.filter(q => q?.no).map(q => J.src[q.no - 1].no - 1))]; let x = 0; const place = []; now.forEach((q, i) => { const pw = Math.round(size[i] * k); if (q?.no) { const src = J.src[q.no - 1]; place.push({ n: phys.indexOf(src.no - 1) + 1, src, x: Math.round(x), w: pw, scale: Math.min(size[i] / src.w, H0 / src.h) * k / (72 / 25.4) }); } x += size[i] * k; });
      const pic = async what => phys.length ? raster(await proof(PDFLib, J.doc, phys, what === 'orig' ? [] : R, what), place, W, Hh) : new Uint8ClampedArray(W * Hh * 4).fill(255), rest = await pic('rest'); if (!live()) return null;
      const none = R.some(r => r.inks.some(q => q.process !== undefined)) ? await pic('none') : rest, px = {}; for (const q of P) { if (!live()) return null; px[q.name] = await pic(q.name); } if (!live()) return null;
      const s = { key, doc: J.doc, rest, none, px, P, W, Hh, H: Hh, k, now, size, orig: R.length ? null : rest }; s.raw = async () => s.orig ||= await pic('orig'); return shot = s;
    }
    /* 쪽마다 그 쪽의 종이에 찍은 모습. 별색은 그 위에 판마다 얹는다 */
    async function onPaper(s, { off = new Set(), pure = false } = {}) {
      const S = tuned(), base = off.has('4') ? new Uint8ClampedArray(s.rest.length).fill(255) : s.rest, full = new Uint8ClampedArray(base.length); let at = 0;
      for (let i = 0; i < s.now.length; i++) {
        const x0 = Math.round(at), x1 = i === s.now.length - 1 ? s.W : Math.round(at += s.size[i] * s.k), w = x1 - x0, one = new Uint8ClampedArray(w * s.Hh * 4), q = s.now[i], p = V.cover ? S.cover : A.stock.paperAt(q?.i ?? (s.now.find(Boolean)?.i ?? 0)); for (let y = 0; y < s.Hh; y++) one.set(base.subarray((y * s.W + x0) * 4, (y * s.W + x1) * 4), y * w * 4);
        const o = T.print(one, w, s.Hh, S, p, s.k, await A.stock.tileOf(p).catch(() => null), pure); for (let y = 0; y < s.Hh; y++) full.set(o.subarray(y * w * 4, (y + 1) * w * 4), (y * s.W + x0) * 4);
      }
      return compose(full, s.none, s.P.filter(q => !off.has(q.name)).map(q => ({ px: s.px[q.name], ink: inkP3(q) })), { white: S.under && !pure, color: (r, g, b, o) => { o[0] = r / 255; o[1] = g / 255; o[2] = b / 255; } });
    }
    /* ---------- 인쇄판과 3D에 쓰는 쪽 그림 ----------
       쪽 하나를 종이, 별색, 리소까지 찍은 모습으로. at은 원본 쪽, k는 1mm의 화소 수, m은 둘레에 더 그릴 mm, inks는 리소 잉크.
       bare면 종이 없이 잉크만(3D는 종이 색을 따로 입힌다). 별색을 나눈 PDF는 여덟 쪽씩 만들어 두고 다시 쓴다 */
    const parts = new Map(), CH = 8;
    async function part(J, no, R, what) {
      const from = Math.floor((no - 1) / CH) * CH, key = JSON.stringify([from, what, R.map(r => [r.from, r.tint, r.inks])]); let own = parts.get(J.doc); if (!own) { for (const [d, m] of parts) if (d !== A.jobs.body.doc && d !== A.jobs.cover.doc) { parts.delete(d); for (const q of m.values()) q.then(v => v.f.destroy(), () => { }); } parts.set(J.doc, own = new Map()); }
      if (!own.has(key)) own.set(key, (async () => { const list = Array.from({ length: Math.min(CH, J.doc.getPageCount() - from) }, (_, i) => from + i), { data, n } = await proofs(PDFLib, J.doc, list, R, what); return { f: await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise, n }; })().catch(e => { own.delete(key); throw e; }));
      const p = own.get(key); own.delete(key); own.set(key, p); for (const k of [...own.keys()].slice(0, Math.max(0, own.size - 24))) { own.get(k).then(v => v.f.destroy(), () => { }); own.delete(k); } const v = await p; return { page: await v.f.getPage(no - from), n: v.n };
    }
    async function art(J, at, o) { // 흰색을 깔 때는 크게 찍어 줄인다. 작게 찍으면 글자 가장자리까지 흰색이 깔려 글자가 묻힌다
      const z = cfg().under && !o.bare && !o.inks?.length ? Math.min(3, Math.ceil(6 / o.k)) : 1; if (z < 2) return shootArt(J, at, o);
      const big = await shootArt(J, at, { ...o, k: o.k * z }), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((at.w + 2 * (o.m || 0)) * o.k)); c.height = Math.max(1, Math.round((at.h + 2 * (o.m || 0)) * o.k));
      const g = c.getContext('2d', wide ? { colorSpace: 'display-p3' } : {}); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height); big.width = 0; return c;
    }
    async function shootArt(J, at, { k, m = 0, paper, inks = [], bare = false }) {
      await readVine(); const W = Math.max(1, Math.round((at.w + 2 * m) * k)), h = Math.max(1, Math.round((at.h + 2 * m) * k)), S = tuned(), R = inks.length ? [] : rules(), P = platesOf(R), tile = bare ? null : await A.stock.tileOf(paper).catch(() => null);
      const px = async page => { const c = document.createElement('canvas'); c.width = W; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), scale = k * 25.4 / 72, b = at.box, [ax, ay, bx, by] = page.getViewport({ scale }).convertToViewportRectangle([b.x, b.y, b.x + b.width, b.y + b.height]); g.fillStyle = '#fff'; g.fillRect(0, 0, W, h); await page.render({ canvasContext: g, viewport: page.getViewport({ scale, offsetX: m * k - Math.min(ax, bx), offsetY: m * k - Math.min(ay, by) }) }).promise; return g.getImageData(0, 0, W, h).data; };
      const c = document.createElement('canvas'); c.width = W; c.height = h; const p3 = !inks.length && !bare && wide, g = c.getContext('2d', { willReadFrequently: true, ...(p3 ? { colorSpace: 'display-p3' } : {}) }), lay = d => new ImageData(d, W, h, { colorSpace: 'display-p3' });
      if (inks.length) { const l = A.riso().press(await px(await J.js.getPage(at.no)), W, h, inks); if (bare) { g.putImageData(new ImageData(l, W, h), 0, 0); return c; } g.putImageData(lay(T.print(new Uint8ClampedArray(W * h * 4).fill(255), W, h, S, paper, k, tile)), 0, 0); const t = document.createElement('canvas'); t.width = W; t.height = h; t.getContext('2d').putImageData(new ImageData(l, W, h), 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(t, 0, 0); return c; }
      const first = R.length || J.isSample ? await part(J, at.no, R, R.length ? 'rest' : 'orig') : null, spot = first?.n, rest = await px(first ? first.page : await J.js.getPage(at.no)); // 앱이 만든 책은 화면용과 인쇄용 PDF의 색이 달라 인쇄용을 쓴다
      let out = T.print(rest, W, h, S, paper, k, tile, bare);
      if (spot) { const none = R.some(r => r.inks.some(q => q.process !== undefined)) ? await px((await part(J, at.no, R, 'none')).page) : rest, l = []; for (const q of P) l.push({ px: await px((await part(J, at.no, R, q.name)).page), ink: inkP3(q) }); out = compose(out, none, l, { white: S.under && !bare, color: (r, g, b, o) => { o[0] = r / 255; o[1] = g / 255; o[2] = b / 255; } }); }
      g.putImageData(lay(out), 0, 0); return c;
    }
    /* 책등 바탕처럼 PDF가 아니라 화면에서 칠하는 CMYK 색(%)을 찍은 색. 별색으로 정했으면 그 별색 */
    function dye(v) { const c = { k: 'cmyk', v: v.map(q => q / 100) }, m = !empty(c) && match(rules(), c); if (!m) return T.p3css(T.chipP3({ cmyk: c.v }, tuned())); const o = [1, 1, 1]; for (const k of m.r.inks) { const ink = k.process === undefined ? inkP3(k) : [0, 1, 2].map(i => k.process === 3 || k.process === i ? 0 : 1), a = k.amt * m.t; for (let i = 0; i < 3; i++) o[i] *= 1 - a * (1 - ink[i]); } return T.p3css(o); }
    const wide = matchMedia('(color-gamut: p3)').matches;
    function put2(cv, s, data, p3) { cv.width = s.W; cv.height = s.Hh; const g = cv.getContext('2d', p3 && wide ? { colorSpace: 'display-p3' } : {}); g.putImageData(new ImageData(data, s.W, s.Hh, p3 ? { colorSpace: 'display-p3' } : {}), 0, 0); let x = 0; s.now.forEach((q, i) => { if (!q) g.clearRect(x, 0, s.size[i] * s.k, s.Hh); x += s.size[i] * s.k; }); }
    /* 종이 화면의 미리보기: 찍은 모습과, 나란히 볼 때는 원본까지 */
    async function paintTo(cv, first, live) {
      await readVine(); if (!live()) return null; const s = await shoot(cv.closest('.pane').clientWidth - 40 || 700, live); if (!live()) return null; if (!s) { cv.width = cv.height = 0; if (first) first.width = first.height = 0; return null; }
      const out = await onPaper(s), raw = first && await s.raw(); if (!live()) return null; put2(cv, s, out, true); if (first) put2(first, s, raw, false); return s;
    }
    async function paint(my) {
      const cv = $('spview'), live = () => my === job, s = await shoot($('spotpane').clientWidth - 40 || 700, live); if (!live()) return; if (!s) { cv.width = cv.height = 0; seen = null; return; }
      const out = await onPaper(s, { off: V.off, pure: V.pure }); if (!live()) return; put2(cv, s, out, true); seen = s; if (photoInks(s)) side();
    }
    /* 글자와 도형의 색이 아닌데 쪽에 넓게 보이는 색. 별색 판은 못 되고 미리보기에서만 바꿔 본다 */
    let had = [];
    function photoInks(s) {
      if (s.had) { const same = had === s.had; had = s.had; return !same; } const n = new Map(), d = s.rest; for (let i = 0; i < d.length; i += 28) { if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) continue; const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4, v = n.get(k) || [0, 0, 0, 0]; v[0]++; v[1] += d[i]; v[2] += d[i + 1]; v[3] += d[i + 2]; n.set(k, v); }
      const far = used.filter(u => u.rgb).map(u => T.hexLab(hex3(u.rgb))), l = []; for (const v of [...n.values()].sort((a, b) => b[0] - a[0]).slice(0, 80)) { const x = hex3([v[1], v[2], v[3]].map(q => q / v[0])), lab = T.hexLab(x); if (v[0] > 40 && lab[0] < 88 && [...far, ...l.map(q => q.lab)].every(q => T.deltaE(q, lab) > 14)) l.push({ x, lab }); if (l.length > 3) break; }
      had = s.had = l; return true;
    }

    /* ---------- 고르기 ---------- */
    let libs = [], shown = [], pool = null; const VLIB = [['v:one', '바인 형광 단색'], ...Object.entries(T.MIXES).filter(([k]) => /^mix:[py]/.test(k)).map(([k, m]) => [k, `바인 ${m.name}`])], singles = [...T.NEONS.filter(c => c.neon.p && c.neon.y && !c.neon.c), ...['p', 'y'].flatMap(k => [1, .9, .8, .7, .6, .5, .4, .3, .2, .1].map(v => ({ n: `${T.NNAME[k]} ${v * 100}`, neon: { [k]: v } })))];
    /* 견본 파일이 여럿이면 같은 번호가 겹친다. 소수까지 적힌 쪽을 남긴다 */
    const merged = () => pool ||= (() => { const m = new Map(), fine = c => c.lab.some(v => v % 1); for (const l of libs) for (const c of l.chips) { if (!c.lab) continue; const k = plateName(c.n).toLowerCase(), was = m.get(k); if (!was || (!fine({ lab: was.lab.slice(1) }) && fine({ lab: c.lab.slice(1) }))) m.set(k, c); } return [...m.values()]; })();
    const labs = () => libs.filter(l => l.chips.some(c => c.lab)), chipsOf = id => id === 'all' ? merged() : id === 'v:one' ? singles : T.MIXES[id] ? T.MIXES[id].chips : (libs.find(l => l.key === id)?.chips || []).filter(c => c.lab || c.neon);
    /* 앱에 들어 있지 않은 것은 직접 불러와야 한다. 이미 있는 것은 말하지 않는다 */
    const need = () => { const l = [labs().length ? '' : '팬톤 견본(.acb, .ase)', vine.p && vine.y ? '' : '바인엑스트라컬러 형광 견본(.ai)'].filter(Boolean); return l.length ? `<p class="note spneed">${l.join('과 ')}은 앱에 들어 있지 않습니다. 가지고 있는 파일을 직접 불러와 주세요. 파일은 이 기기에만 저장됩니다.${vine.p && vine.y ? '' : ' 형광 견본을 불러오기 전에는 어림한 형광색으로 보입니다.'}</p>` : ''; };
    function lib() {
      const L = labs(); if (!V.lib || (V.lib === 'all' ? !L.length : !VLIB.some(v => v[0] === V.lib) && !libs.some(l => l.key === V.lib))) V.lib = L.length ? 'all' : 'v:one';
      $('splib').innerHTML = `<select data-sp="lib" aria-label="견본">${opt([...(L.length ? [['all', `불러온 견본 모두 (${merged().length})`]] : []), ...(L.length > 1 ? L.map(l => [l.key, `${l.name} (${l.chips.length})`]) : []), ...VLIB], V.lib)}</select><input type="search" data-sp="q" placeholder="번호로 찾기, 예: 185" value="${esc(V.q)}" aria-label="별색 번호"><label class="chip"><input class="vh" type="file" id="spfile" multiple accept=".ase,.acb,.aco,.ai">견본 파일 불러오기</label><label class="stkck"><input type="checkbox" data-sp="near"${V.near ? ' checked' : ''}${fromHex() ? '' : ' disabled'}>고른 색에 가까운 순</label>${libs.some(l => l.key === V.lib) ? `<button type="button" class="link" data-sp="${libs.find(l => l.key === V.lib).file ? 'orig' : 'forget'}">${libs.find(l => l.key === V.lib).file ? '원본 일러스트 파일 저장' : '이 견본 지우기'}</button>` : ''}${need()}`; chips();
    }
    function chips() {
      const q = V.q.trim().toLowerCase(), want = coat(paperOf().type), now = chosen(), hexNow = fromHex(), near = V.near && hexNow, mix = !q && !near && T.MIXES[V.lib], D = new Map(); let l = chipsOf(V.lib); if (q) l = l.filter(c => plateName(c.n).toLowerCase().includes(q));
      if (mix) { shown = l; const tens = [...Array(11).keys()]; $('spchips').innerHTML = `<div class="stkmix" role="group" aria-label="${mix.name}"><span></span>${tens.map(v => `<b>${v ? '' : mix.ink + ' '}${v * 10}</b>`).join('')}${tens.slice(1).map(s => `<b>${s * 10}</b>${tens.map(v => { const i = (s - 1) * 11 + v, c = l[i]; return `<button type="button" data-sp="put:${i}" class="${now && T.sameChip(now, c) ? 'on' : ''}" style="--c:${sw(c)}" title="${c.n}" aria-label="${c.n}"></button>`; }).join('')}`).join('')}</div><p class="note">세로는 ${T.NNAME[mix.key]}, 가로는 그 위에 겹치는 ${mix.ink}의 양(%)입니다. PDF에는 두 판에 나뉘어 들어갑니다.</p>`; return; }
      if (near) { l = T.nearest(T.hexLab(hexNow), l, tuned(), 60).map(x => { D.set(x.c, x.d); return x.c; }); shown = l; } else {
      const fit = c => !suffix(c.n) || suffix(c.n) === want; const rank = c => (q && !(' ' + plateName(c.n).toLowerCase() + ' ').includes(` ${q} `) ? 2 : 0) + (fit(c) ? 0 : 1); l = l.map(c => [rank(c), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); shown = l.slice(0, 60 + V.more); }
      $('spchips').innerHTML = (shown.length ? `<div class="stkgrid">${shown.map((c, i) => `<div class="stkchip${now && T.sameChip(now, c) ? ' on' : ''}"><button type="button" data-sp="put:${i}" style="--c:${sw(c)}"><i></i><span>${esc(c.lab ? plateName(c.n) : c.n)}</span>${D.has(c) ? `<small>ΔE ${D.get(c).toFixed(1)}</small>` : ''}</button><button type="button" class="stkadd" data-sp="add:${i}" aria-label="${esc(c.n)} 대조에 더하기" title="대조에 더하기">+</button></div>`).join('')}</div>` : '<p class="note">맞는 별색이 없습니다.</p>') + (l.length > shown.length ? `<button type="button" class="add" data-sp="more">${l.length - shown.length}개 더 보기</button>` : '');
    }
    const trial = () => V.from.startsWith('x:') ? V.from.slice(2) : '', trialRule = () => cfg().rules.find(r => r.from === trial()), chosen = () => trial() ? trialRule()?.to : V.from && ruleOf(V.from)?.to, fromHex = () => { const u = used.find(q => q.key === V.from); return trial() || (u?.rgb ? hex3(u.rgb) : ''); };
    const fitWay = f => { const was = cfg().way; edit(s => { f(s); s.way = wayFor(neonKeys([...s.spots, ...s.rules.filter(r => r.on)]), s.way); }); if (cfg().way !== was) A.hint(`인쇄 방식을 맞췄습니다: ${wayName(cfg().way)}`); };
    function tray() {
      const S = tuned(), l = S.tray || [], p = paperOf(), base = fromHex() ? T.hexLab(fromHex()) : l[0] && T.p3Lab(chipP3(l[0])); $('sptray').hidden = !l.length; if (!l.length) return;
      $('sptray').innerHTML = `<div class="stkh"><h3>나란히 대조</h3><small>숫자는 ${fromHex() ? '고른 색' : '첫 견본'}과의 차이(ΔE)입니다. 2 아래면 거의 같아 보입니다.</small></div><div class="stkcmp" style="--p:${p.color}">${l.map((c, i) => `<div><button type="button" class="stkbig" data-sp="tput:${i}" style="--c:${sw(c)}" aria-label="${esc(c.n)} 입히기"></button><b>${esc(c.lab ? plateName(c.n) : c.n)}</b><small>${T.deltaE(base, T.p3Lab(chipP3(c))).toFixed(1)}</small><button type="button" class="stkx" data-sp="tdrop:${i}" aria-label="${esc(c.n)} 빼기">×</button></div>`).join('')}</div>`;
    }
    function put(c) {
      if (trial()) { if (!trialRule() && cfg().rules.length >= 24) return A.hint('바꿔 볼 색은 24개까지입니다.'); return fitWay(s => { const r = s.rules.find(r => r.from === trial()), to = JSON.parse(JSON.stringify(c)); if (r) { r.to = to; r.on = true; } else s.rules.push({ from: trial(), tol: 12, on: true, to }); }); }
      const u = used.find(q => q.key === V.from), r = ruleOf(V.from); if (!u && !r) return A.hint('오른쪽 ‘책에 쓰인 색’에서 별색으로 찍을 색을 먼저 고르세요.'); if (!r && spots().length >= 24) return A.hint('별색은 24개까지 지정합니다.');
      const from = r ? r.from : { k: u.c.k, v: u.c.v.map(v => Math.round(v * 1e5) / 1e5) }, next = { from, to: JSON.parse(JSON.stringify(c)), name: c.lab ? plateName(c.n) : '', tint: r ? r.tint : true, on: true };
      fitWay(s => { if (r) s.spots[s.spots.indexOf(r)] = next; else s.spots.push(next); });
    }

    /* ---------- 옆 칸 ---------- */
    const WAY = { fsp: 't5, 형광 분홍 한 판', fsy: 't5, 형광 노랑 한 판', fs2: 'i6, 형광 분홍과 노랑 두 판' }, wayName = k => WAY[k] ? `바인 ${WAY[k]}` : T.WAYS[k][0], css3 = c => `rgb(${c.join()})`;
    function side() {
      const s = cfg(), R = spots(), lost = R.filter(r => !used.some(u => u.key === keyOf(r.from) || share(r, u.c))), rows = [...used.slice(0, 40)], one = V.from && ruleOf(V.from), w = warn(R, s.way), p = paperOf(), photos = [...new Set([...had.map(q => q.x), ...s.rules.map(r => r.from)])];
      const row = u => { const m = match(R.filter(r => r.on), u.c); return `<li><button type="button" data-sp="from:${u.key}" aria-pressed="${u.key === V.from}"><i style="--c:${css3(u.rgb || [128, 128, 128])}"></i><span>${esc(inkName(u.c))}<small>${say(u.c)}</small></span>${m ? `<em><i style="--c:${sw(m.r.to)}"></i>${esc(m.r.to.lab ? m.r.name : m.r.to.n)}${m.t < 1 ? ` ${Math.round(m.t * 100)}%` : ''}</em>` : `<em>${[u.body.size ? `${u.body.size}쪽` : '', u.cover ? '표지' : ''].filter(Boolean).join(', ')}</em>`}</button></li>`; };
      let box = ''; if (one) {
        const a = chipP3(one.to), pc = T.hexP3(p.color), b = a.map((v, i) => v * pc[i]), d = T.deltaE(T.p3Lab(a), T.p3Lab(b)), sf = suffix(one.to.n), want = coat(p.type), t = sf && sf !== want ? twin(one.to, merged()) : null, vineOn = one.to.neon && Object.keys(one.to.neon).every(k => vine[k] && !s.neon['pyc'.indexOf(k)]);
        box = `<div class="spone"><div class="sppair"><div style="--c:${T.p3css(a)}"><b>${one.to.lab ? '공식 색' : vineOn ? '바인 원본의 색' : '어림한 색'}</b></div><div style="--c:${T.p3css(b)}"><b>${esc(T.nameOf(p))}에서</b></div></div><p class="note">${one.to.lab ? `Lab ${one.to.lab.map(v => Math.round(v * 10) / 10).join(', ')}. ` : ''}종이 색 때문에 달라지는 정도는 ΔE ${d.toFixed(1)}입니다.${d < 1 ? ' 눈으로는 거의 같습니다.' : ''}</p>
          ${one.to.lab ? `<div class="row"><span>판 이름</span><span class="ctl long"><input type="text" data-sp="name" value="${esc(one.name)}" maxlength="60"></span></div>` : `<div class="row"><span>판 이름</span><span>${esc((inks(one, s.way, neonRgb()) || []).map(k => k.name).join(' + ') || '없음')}</span></div>`}
          ${t ? `<p class="note">이 종이는 ${want === 'C' ? '코팅지라 C' : '비코팅지라 U'} 색표로 보는 편이 맞습니다. <button type="button" class="link" data-sp="twin">${esc(plateName(t.n))}로 바꾸기</button></p>` : ''}
          <label class="check"><input type="checkbox" data-sp="tint"${one.tint ? ' checked' : ''}>같은 색을 옅게 쓴 곳도 이 별색으로</label><p><button type="button" class="link" data-sp="drop">별색 지정 풀기</button></p></div>`;
      } else if (trial()) { const r = trialRule(); box = r ? `<div class="spone"><div class="sppair"><div style="--c:${trial()}"><b>원래 색</b></div><div style="--c:${sw(r.to)}"><b>바꿔 본 색</b></div></div><label class="stktol">비슷한 색까지<input type="range" data-sp="tol" min="2" max="60" value="${r.tol}"></label><p><button type="button" class="link" data-sp="untry">원래 색으로 되돌리기</button></p></div>` : '<p class="note spone">아래 ‘별색 고르기’에서 번호를 누르면 이 색을 그 별색으로 바꾼 모습을 보여 줍니다.</p>'; }
      else if (V.from) box = '<p class="note spone">아래 ‘별색 고르기’에서 번호를 찾아 누르면 이 색이 그 별색으로 바뀝니다.</p>'; tray();
      $('spside').innerHTML = `<h3>책에 쓰인 색<small>${used.length ? `${used.length}가지` : ''}</small></h3>${used.length ? `<ul class="splist">${rows.map(u => row(u) + (u.key === V.from ? `<li>${box}</li>` : '')).join('')}</ul>` : '<p class="note">글자나 도형에 쓰인 색이 아직 없습니다.</p>'}${used.length > 40 ? '<p class="note">많이 쓰인 40가지만 보입니다.</p>' : ''}
        ${lost.length ? `<h3>지금 책에 없는 색</h3><ul class="splist">${lost.map(r => `<li><button type="button" data-sp="lose:${keyOf(r.from)}"><i style="--c:${sw(r.to)}"></i><span>${esc(r.name || r.to.n)}<small>${say(r.from)}</small></span><em>지우기</em></button></li>`).join('')}</ul>` : ''}
        ${photos.length ? `<h3>사진 속 색<small>미리보기만</small></h3><ul class="splist">${photos.map(x => { const r = s.rules.find(q => q.from === x); return `<li><button type="button" data-sp="from:x:${x}" aria-pressed="${trial() === x}"><i style="--c:${x}"></i><span>${x.toUpperCase()}</span>${r ? `<em><i style="--c:${sw(r.to)}"></i>${esc(r.to.lab ? plateName(r.to.n) : r.to.n)}</em>` : ''}</button></li>${trial() === x ? `<li>${box}</li>` : ''}`; }).join('')}</ul><p class="note">사진은 별색 판이 되지 않습니다. 별색으로 찍으면 어떨지 여기서만 보고, 저장하는 PDF에는 원래 색이 들어갑니다.</p>` : ''}
        <h3>인쇄 방식</h3><select data-sp="way" class="stkway" aria-label="인쇄 방식">${opt(Object.keys(T.WAYS).map(k => [k, wayName(k)]), s.way)}</select><p class="note">${T.WAYS[s.way][1]}.${VINE[s.way] ? ` 판 이름은 바인엑스트라컬러 안내를 따라 ${s.way === 'fs2' ? 'FL_Magenta와 FL_Yellow' : 'SpotColor_White'}입니다.` : ''}</p>
        ${s.way === 'cmyk' ? '' : `<div class="stkneon">${T.WAYS[s.way][3].map(k => { const i = 'pyc'.indexOf(k); return `<button type="button" data-sp="neon:${i}" title="실물 컬러칩을 보며 맞추기"><i style="--c:${T.p3css(T.neonOf(tuned())[k])}"></i>${T.NNAME[k]}${s.neon[i] ? ' •' : ''}</button>`; }).join('')}</div><p class="note">화면의 형광은 ${T.WAYS[s.way][3].every(k => s.neon['pyc'.indexOf(k)]) ? '직접 맞춘 색' : T.WAYS[s.way][3].every(k => vine[k]) ? '바인 원본 파일에 적힌 화면값' : '어림값'}입니다. 실제 형광 잉크는 더 밝게 보일 수 있으니 컬러칩을 보며 맞추세요.${s.neon.some(Boolean) ? ' <button type="button" class="link" data-sp="unneon">처음 색으로</button>' : ''}</p>`}
        <label class="check"><input type="checkbox" data-sp="under"${s.under ? ' checked' : ''}>흰색을 먼저 깔고 찍기 (색지)</label>
        ${w.map(t => `<p class="note spbad">${esc(t)}</p>`).join('')}<h3>저장할 때</h3><p class="note">${rules().length ? `저장하는 PDF에 ${platesOf(rules()).map(k => esc(k.name)).join(', ')} 판이 들어갑니다. ` : ''}글자와 도형의 색만 별색이 됩니다. 사진과 그러데이션은 원래 색 그대로 둡니다. 마지막 색은 실물 컬러칩으로 확인하세요.</p>`;
    }
    function tools() {
      const all = views(), now = (all[V.pos] || []).filter(Boolean), P = platesOf(rules()), n = now.map(q => q.i === undefined ? q.name : A.name(q.i)).join(', ');
      $('sptools').innerHTML = `<div class="stl two"><button type="button" data-sp="cover:" aria-pressed="${!V.cover}">본문</button><button type="button" data-sp="cover:1" aria-pressed="${V.cover}">표지</button></div>${V.cover ? '' : `<div class="stknav"><button type="button" class="round" data-sp="turn:-1" aria-label="앞 펼침면"${V.pos > 0 ? '' : ' disabled'}>←</button><span>${n ? `${esc(n)}쪽` : '빈 면'}</span><button type="button" class="round" data-sp="turn:1" aria-label="다음 펼침면"${V.pos < all.length - 1 ? '' : ' disabled'}>→</button></div>`}<div class="stl two"><button type="button" data-sp="pure:" aria-pressed="${!V.pure}">종이에 찍은 색</button><button type="button" data-sp="pure:1" aria-pressed="${V.pure}">공식 색</button></div>`;
      $('spplates').innerHTML = P.length ? [['4', '4도', ''], ...P.map(k => [k.name, k.name, T.p3css(inkP3(k))])].map(([k, t, c]) => `<label><input type="checkbox" data-plate="${esc(k)}"${V.off.has(k) ? '' : ' checked'}><i style="--c:${c || 'conic-gradient(#009fe3 0 33%,#e5007d 0 66%,#ffed00 0)'}"></i>${esc(t)}</label>`).join('') : ''; $('spsay').textContent = V.cover && !all.length ? '표지가 없습니다. 표지 탭에서 템플릿을 고르거나 PDF를 넣으면 여기서 별색을 지정합니다.' : '';
    }
    async function draw() {
      const my = ++job; if (V.cover) { await A.ready(); if (my !== job) return; } await readVine(); libs = await A.stock.libs(); pool = null; if (my !== job) return; const n = views().length; if (V.pos < 0) V.pos = Math.min(n - 1, 2); V.pos = Math.max(0, Math.min(V.pos, n - 1));
      const f = document.activeElement?.closest?.('#spotpane,#spside')?.id && document.activeElement.dataset.sp; tools(); lib(); if (!await scan(my).catch(e => { console.error(e); return true; })) return; side(); if (f) document.querySelector(`:is(#spotpane,#spside) [data-sp="${root.CSS.escape(f)}"]`)?.focus({ preventScroll: true });
      await paint(my).catch(e => { if (my !== job) return; console.error(e); $('spsay').textContent = '이 쪽을 그리지 못했습니다.'; });
    }
    const repaint = () => { tools(); return paint(++job).catch(console.error); };
    const DO = {
      cover: v => { V.cover = !!v; V.pos = v ? 0 : -1; draw(); }, turn: v => { V.pos += +v; repaint(); }, pure: v => { V.pure = !!v; repaint(); }, from: v => { V.from = V.from === v ? '' : v; side(); lib(); }, put: v => put(shown[v]), add: v => { const c = shown[v]; if ((cfg().tray || []).some(q => T.sameChip(q, c))) return; if (cfg().tray.length >= 24) return A.hint('대조에는 24개까지 놓습니다.'); edit(s => { s.tray.push(JSON.parse(JSON.stringify(c))); }); }, tput: v => put(cfg().tray[v]), tdrop: v => edit(s => { s.tray.splice(+v, 1); }),
      untry: () => edit(s => { s.rules = s.rules.filter(r => r.from !== trial()); }), neon: (v, b) => A.pick.open(b, { value: neonHex()['pyc'[v]], swatches: [], done: x => edit(s => { s.neon[v] = x; }) }), unneon: () => edit(s => { s.neon = ['', '', '']; }),
      forget: async () => { const l = libs.find(q => q.key === V.lib); if (!l || l.file) return; await A.stock.drop(l); V.lib = ''; A.hint('견본을 지웠습니다. 책에 이미 정한 별색은 남아 있습니다.'); draw(); }, orig: async () => { const l = libs.find(q => q.key === V.lib); try { const b = await root.harikomiApp.swatches.file(l.file); if (!b) throw new Error('없음'); await root.harikomiApp.save(l.file, b); } catch (e) { console.warn(e); A.hint('원본 파일을 꺼내지 못했습니다.'); } },
      more: () => { V.more += 300; chips(); },
      drop: () => edit(s => { s.spots = s.spots.filter(r => keyOf(r.from) !== V.from); }), lose: v => edit(s => { s.spots = s.spots.filter(r => keyOf(r.from) !== v); }), twin: () => { const r = ruleOf(V.from), t = r && twin(r.to, merged()); if (t) put(t); },
    };
    for (const id of ['spotpane', 'spside']) {
      $(id).addEventListener('click', e => { const b = e.target.closest('button[data-sp]'); if (!b) return; const [k, ...v] = b.dataset.sp.split(':'); DO[k]?.(v.join(':'), b); });
      $(id).addEventListener('change', async e => {
        e.stopPropagation(); const t = e.target, k = t.dataset.sp; if (t.dataset.plate !== undefined) { V.off[t.checked ? 'delete' : 'add'](t.dataset.plate); repaint(); return; }
        if (t.id === 'spfile') { await A.stock.bring([...t.files]); V.lib = ''; return draw(); } if (k === 'lib') { V.lib = t.value; V.q = ''; V.more = 0; lib(); } if (k === 'way') edit(s => { s.way = t.value; }); if (k === 'under') edit(s => { s.under = t.checked; }); if (k === 'near') { V.near = t.checked; chips(); } if (k === 'tol') edit(s => { s.rules.find(r => r.from === trial()).tol = +t.value; });
        if (k === 'tint') edit(s => { s.spots.find(r => keyOf(r.from) === V.from).tint = t.checked; }); if (k === 'name') { const v = cleanName(t.value); if (!v) { t.value = ruleOf(V.from).name; return A.hint('이 이름은 별색 판에 쓸 수 없습니다.'); } edit(s => { s.spots.find(r => keyOf(r.from) === V.from).name = v; }); }
      });
      $(id).addEventListener('input', e => { if (e.target.dataset.sp !== 'q') return; e.stopPropagation(); V.q = e.target.value; V.more = 0; chips(); });
    }
    /* 쪽에서 색을 누르면 책에 쓰인 색 가운데 그 색을 고른다 */
    $('spview').addEventListener('click', async e => {
      if (!shot || !seen) return; const r = e.target.getBoundingClientRect(), s = shot, x = Math.min(s.W - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * s.W))), y = Math.min(s.Hh - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * s.Hh))); const px = await s.raw(), o = (y * s.W + x) * 4, c = [px[o], px[o + 1], px[o + 2]];
      if (c.every(v => v > 250)) return A.hint('흰 자리입니다. 색이 있는 곳을 누르세요.'); const near = used.filter(u => u.rgb).map(u => [Math.hypot(...u.rgb.map((v, i) => v - c[i])), u]).sort((a, b) => a[0] - b[0])[0]; if (!near || near[0] > 22) { const x = hex3(c), old = cfg().rules.find(r => T.deltaE(T.hexLab(r.from), T.hexLab(x)) < 3), h = had.find(q => T.deltaE(q.lab, T.hexLab(x)) < 8); V.from = 'x:' + (old?.from || h?.x || x); if (!old && !h) had = seen.had = [...had, { x, lab: T.hexLab(x) }]; } else V.from = near[1].key; side(); lib(); $('spside').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    });
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (A.st.tab === 'spot') repaint(); }, 250); });
    /* 저장할 때: 지정한 별색이 있으면 판을 넣는다. 실패하면 별색이 빠진 파일을 내주지 않고 저장을 멈춘다 */
    let last = null;
    /* 인디자인으로 보낼 때: 켜진 별색을 지금 형광값까지 채워서 */
    const ready = async () => { await readVine(); return rules(); };
    return { draw, art, dye, sign: () => { const s = cfg(); return JSON.stringify([s.rules, s.way, s.neon, s.under, s.spots, vine]); }, plates: ready, views, paintTo, ready: () => A.ready(), show: id => { V.lib = id; V.q = ''; V.more = 0; }, begin: () => { last = null; }, async apply(data) { if (!spots().some(r => r.on)) return data; await readVine(); const R = rules(), r = await apply(PDFLib, data, R); last ||= { names: new Set(), warn: warn(spots(), cfg().way) }; if (r.n) platesOf(R).forEach(k => last.names.add(k.name)); return r.data; },
      said: () => !last ? '' : last.names.size ? ` 별색 판: ${[...last.names].join(', ')}.${last.warn.length ? ' ' + last.warn[0] : ''}` : ` ${last.warn[0] || '지정한 별색이 이 파일에는 쓰이지 않아 별색 판은 없습니다.'}` };
  }
  const CSS = `[data-tab=spot] :is(#stagebox,#side,#over),body:not([data-tab=spot]) :is(#spotpane,#spside){display:none}
#sptools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:12px}#sptools .stl{width:220px;margin:0}#sptools .stl:first-child{width:150px}#spview{display:block;max-width:100%;max-height:54vh;width:auto;height:auto;cursor:crosshair}
#spplates{display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:12px}#spplates:empty,#spsay:empty{display:none}#spplates label{display:flex;align-items:center;gap:7px;font-size:13px;cursor:pointer}#spplates input,#spside input[type=checkbox]{accent-color:#f5f5f7}
#spside i{flex:none;display:inline-block;width:16px;height:16px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}
:is(#splib,#stklib){display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:12px}:is(#splib,#stklib) .chip{position:relative;cursor:pointer;background:var(--card)}:is(#splib,#stklib) select{max-width:300px}:is(#splib,#stklib) .spneed{flex-basis:100%;margin:0;max-width:60em}:is(#splib,#stklib) input[type=search]{min-height:34px;width:200px;padding:0 12px;border:0;border-radius:6px;background:var(--card)}:is(#splib,#stklib) .note{flex-basis:100%;margin:0;max-width:60em}
.splist{list-style:none;margin:0 -8px;padding:0}.splist button[data-sp^=from],.splist button[data-sp^=lose],.stkbook button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:4px 8px;border-radius:6px;text-align:left;font-size:13px}.splist button:hover{background:var(--card)}.splist button[aria-pressed=true]{background:var(--sel)}.splist span{flex:1;min-width:0}.splist small{display:block;color:var(--mute);font-size:12px}.splist em{display:flex;align-items:center;gap:6px;max-width:54%;font-style:normal;font-size:12px;color:var(--mute)}
.spone{padding:8px 8px 16px}.sppair{display:grid;grid-template-columns:1fr 1fr}.sppair div{height:84px;background:var(--c);display:flex;align-items:flex-end}.sppair b{margin:6px;padding:2px 6px;border-radius:4px;background:#ffffffe0;color:#111;font-size:12px;font-weight:500}#spside .note{margin:8px 0}.spbad{color:var(--ink)!important}#spside h3:first-child{margin-top:0}`;

  const api = { norm, keyOf, share, match, inks, live, wayFor, neonKeys, plateName, cleanName, clean, recolor, apply, idml, proof, platesOf, compose, readCustom, vineHex, coat, twin, suffix, warn, brief, say, VINE, rgbOf, mount };
  if (node) module.exports = api; else root.HKSpot = api;
})(typeof window === 'undefined' ? globalThis : window);
