const S = require('../app/stock.js'), K = require('../app/book.js'), as = require('assert'), near = (a, b, d) => a.every((v, i) => Math.abs(v - b[i]) <= d);
const wide = s => { const b = Buffer.alloc(s.length * 2); [...s].forEach((c, i) => b.writeUInt16BE(c.charCodeAt(0), i * 2)); return b; }, u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 65535, i * 2)); return b; }, u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }, f32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeFloatBE(x, i * 4)); return b; }, J = (...l) => Buffer.concat(l);
{ // 색 바꾸기와 색 차이. 색 차이의 값은 Sharma 외(2005)의 확인표
  as.ok(near(S.hexLab('#ffffff'), [100, 0, 0], .02)); as.ok(near(S.hexLab('#ff0000'), [54.29, 80.81, 69.89], .1)); for (const h of ['#39ff14', '#1700f2', '#ff2fa8', '#7f8081']) { as.equal(S.p3Hex(S.hexP3(h)), h); as.equal(S.p3Hex(S.labP3(S.hexLab(h))), h); }
  for (const [a, b, d] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373], [[90.8027, -2.0831, 1.441], [91.1528, -1.6435, .0447], 1.4441], [[2.0776, .0795, -1.135], [.9033, -.0636, -.5514], .9082]]) as.ok(Math.abs(S.deltaE(a, b) - d) < 1e-4, `${S.deltaE(a, b)} ${d}`); console.log('색 ok');
}
{ // 견본 파일
  const col = (n, m, ...v) => { const b = J(u16(n.length + 1), wide(n + '\0'), Buffer.from(m), f32(...v), u16(1)); return J(u16(1), u32(b.length), b); }, g = J(u16(3), wide('묶음')), ase = J(Buffer.from('ASEF'), u16(1, 0), u32(6), u16(0xC001), u32(g.length), g, col('빨강', 'RGB ', 1, 0, 0), col('Test 1 C', 'LAB ', .5, 40, -30), col('먹', 'CMYK', 0, 0, 0, 1), col('회색', 'Gray', .5), u16(0xC002), u32(0));
  const a = S.readSwatches(new Uint8Array(ase), 'my.ase'); as.equal(a.name, 'my'); as.deepEqual(a.chips.map(c => c.n), ['빨강', 'Test 1 C', '먹', '회색']); as.ok(near(a.chips[0].lab, S.hexLab('#ff0000'), .01)); as.deepEqual(a.chips[1].lab, [50, 40, -30]); as.ok(a.chips[2].lab[0] < 15);
  const str = s => J(u32(s.length), wide(s)), acb = J(Buffer.from('8BCB'), u16(1, 3000), str('$$$/colorbook/x/title=시험 책'), str('$$$/colorbook/x/prefix=TEST '), str(' C'), str(''), u16(3, 7, 0, 7), str('100'), Buffer.from('000100'), Buffer.from([128, 168, 98]), str(''), Buffer.from('      '), Buffer.from([0, 0, 0]), str('200'), Buffer.from('000200'), Buffer.from([255, 128, 128]));
  const b = S.readSwatches(new Uint8Array(acb), 'x.acb'); as.equal(b.name, '시험 책'); as.deepEqual(b.chips, [{ n: 'TEST 100 C', lab: [50.2, 40, -30] }, { n: 'TEST 200 C', lab: [100, 0, 0] }]);
  const one = u16(0, 65535, 0, 0, 0), lab = u16(7, 5000, 4000, -3000, 0), aco = J(u16(1, 2), one, lab, u16(2, 2), one, u32(3), wide('빨강\0'), lab, u32(2), wide('보\0')), c = S.readSwatches(new Uint8Array(aco), 'x.aco'); as.deepEqual(c.chips.map(q => q.n), ['빨강', '보']); as.deepEqual(c.chips[1].lab, [50, 40, -30]);
  const T = s => new TextEncoder().encode(s); as.deepEqual(S.readSwatches(T('GIMP Palette\nName: 내 색\n#\n255 0 0\t빨강\n'), 'a.gpl').chips[0].n, '빨강'); const t = S.readSwatches(T('이름,값\n분홍,#ff2fa8\nLab 색,50,40,-30\n'), 'a.csv').chips; as.deepEqual(t.map(q => q.n), ['분홍', 'Lab 색']); as.deepEqual(t[1].lab, [50, 40, -30]);
  for (const bad of [T(''), T('%PDF-1.7'), ase.subarray(0, 40), T('ASEF'), new Uint8Array([56, 66, 67, 66, 0])]) as.throws(() => S.readSwatches(new Uint8Array(bad), 'x.ase')); as.equal(S.nearest(S.hexLab('#ff0505'), a.chips, S.fresh(), 1)[0].c.n, '빨강'); console.log('견본 파일 ok');
}
{ // 인쇄 방식: 보통 4도는 낼 수 있는 색을 지키고 네온은 탁해진다. 형광으로 바꾸면 분홍이 더 밝다
  const f = S.fresh(), one = (hex, s = f, p = s.body) => { const n = parseInt(hex.slice(1), 16), d = new Uint8ClampedArray([n >> 16, n >> 8 & 255, n & 255, 255]); return [...S.print(d, 1, 1, { ...s }, { ...p, type: 'art' }, 4, null, true)].slice(0, 3).map(v => v / 255); }, E = (a, b) => S.deltaE(S.p3Lab(a), S.p3Lab(b));
  for (const h of ['#d8a27a', '#7c9a5e', '#8c2f39', '#5a6f94', '#808080', '#ffffff']) as.ok(E(one(h), S.hexP3(h)) < 4, `${h} ${E(one(h), S.hexP3(h))}`); as.ok(E(one('#39ff14'), S.hexP3('#39ff14')) > 12); as.ok(S.p3Lab(one('#000000'))[0] < 14);
  const m = one('#e5007d', { ...f, way: 'fcc2' }); as.ok(S.p3Lab(m)[0] > S.p3Lab(one('#e5007d'))[0] + 5); as.deepEqual(one('#000000', { ...f, way: 'fcc3' }), one('#000000'));
  const chip = { n: '초록', lab: [60, -60, 40] }, r = { ...f, rules: [{ from: '#e5007d', tol: 12, on: true, to: chip }] }, to = S.labP3(chip.lab); as.ok(near(one('#e5007d', r), to, .01)); as.ok(near(one('#f280be', r), to.map(v => 1 - .5 * (1 - v)), .02), '절반 농도'); as.deepEqual(one('#009fe3', r), one('#009fe3')); as.deepEqual(one('#ffffff', r), [1, 1, 1]);
  as.ok(S.chipFits(S.NEONS[0], { ...f, way: 'fsp' }) && !S.chipFits(S.NEONS[1], { ...f, way: 'fsp' }) && !S.chipFits(S.NEONS[0], f)); as.equal(S.GRID.length, 124); console.log('인쇄 방식 ok');
}
{ // 형광 별색에 4도 잉크를 겹친 표
  const M = S.MIXES, f = { ...S.fresh(), way: 'fsp' }; as.deepEqual(Object.keys(M), ['mix:pC', 'mix:pY', 'mix:yC', 'mix:yM']); for (const m of Object.values(M)) { as.equal(m.chips.length, 110); as.equal(new Set(m.chips.map(c => c.n)).size, 110); }
  const at = (k, s, v) => M[k].chips[(s / 10 - 1) * 11 + v / 10], c = at('mix:pC', 80, 30); as.deepEqual(c, { n: '형광 분홍 80 + C 30', neon: { p: .8 }, cmyk: [.3, 0, 0, 0] }); as.deepEqual(at('mix:yM', 10, 100), { n: '형광 노랑 10 + M 100', neon: { y: .1 }, cmyk: [0, 1, 0, 0] });
  const a = S.chipP3({ n: '', neon: { p: .8 } }, f), b = S.chipP3({ n: '', cmyk: [.3, 0, 0, 0] }, f); as.ok(near(S.chipP3(c, f), a.map((v, i) => v * b[i]), 1e-12)); as.ok(S.chipFits(c, f) && !S.chipFits(c, { ...f, way: 'fsy' }) && S.chipFits(c, { ...f, way: 'fs2' }));
  const g = S.clean({ way: 'fsp', tray: Object.values(M).map(m => m.chips[25]), rules: [{ from: '#e5007d', to: c }] }); as.deepEqual(g.rules[0].to, c); as.deepEqual(g.tray[3], M['mix:yM'].chips[25]); as.equal(S.clean({ tray: [{ n: 'x' }] }).tray.length, 0);
  as.ok(S.brief(g, { title: 'T' }, S.weigh({ pages: 8, w: 148, h: 210, binding: 'saddle' }, g)).includes('SpotColor_White')); console.log('겹친 표 ok');
}
{ // 종이: 무게, 두께, 색
  const f = S.fresh(), W = S.weigh({ pages: 200, w: 148, h: 210, binding: 'perfect' }, f); as.equal(W.leaves, 100); as.ok(Math.abs(W.body - 310.8) < .01); as.ok(Math.abs(W.inner - 11.4) < 1e-9); as.ok(Math.abs(W.cover - (296 + 11.4) * 210 / 1e6 * 250) < 1e-9); as.ok(W.own && W.guess);
  as.equal(S.weigh({ pages: 16, w: 148, h: 210, binding: 'saddle' }, f).cover, 0); as.ok(S.weigh({ pages: 16, w: 148, h: 210, binding: 'saddle' }, { ...f, own: true }).cover > 15); as.equal(S.weigh({ pages: 2, w: 90, h: 50, binding: 'nup' }, f).leaves, 1);
  for (const [t, g, lo, hi] of [['mojo', 80, .09, .095], ['mojo', 100, .113, .115], ['art', 100, .08, .09], ['snow', 120, .109, .117], ['rough', 130, .17, .18], ['bulk', 80, .13, .131]]) { const v = S.mmOf(S.paper(t, { gsm: g })); as.ok(v >= lo && v <= hi, `${t} ${g} ${v}`); }
  const p = S.readPaper('제품명: 시험지 크림\nhttps://example.com/a?b=1\n평량 90g/㎡, 120g/㎡ 두께 115㎛\n788×1091mm'); as.deepEqual(p, { name: '시험지 크림', gsm: [90, 120], mm: [.115], link: 'https://example.com/a?b=1' }); as.deepEqual(S.readPaper('').gsm, []);
  const w = new Uint8ClampedArray(64 * 64 * 4).fill(255), o = S.print(w, 64, 64, f, S.paper('kraft'), 4); let m = [0, 0, 0]; for (let i = 0; i < 4096; i++) for (let c = 0; c < 3; c++) m[c] += o[i * 4 + c] / 4096 / 255; as.ok(near(m, S.hexP3('#c39a6b'), .03)); for (const t in S.TYPES) { const G = S.grain(S.TYPES[t][2]); as.ok(Math.abs(G.reduce((a, v) => a + v, 0) / G.length - 1) < .02, t); }
  const ph = new Uint8ClampedArray(S.SIZE ** 2 * 4); for (let i = 0; i < ph.length; i += 4) ph.set([200, 150, i % 8 ? 90 : 110, 255], i); as.equal(S.fromPhoto(ph).hex, '#c89664'); console.log('종이 ok');
}
{ // 저장
  as.equal(S.clean(undefined), null); as.deepEqual(S.clean({}), S.fresh()); const bad = S.clean({ way: '__proto__', own: 1, neon: ['x', '#FF00aa'], body: { type: 'constructor', gsm: 'a', color: 'red', link: 'javascript:1', tile: 'data:text/html,x' }, rules: [{ from: '#e5007d', to: { n: 'x\0y', lab: [500, 0, NaN] } }, { from: '#e5007d', tol: 999, to: { n: 'x', lab: [500, 0, 0] } }], tray: [null, 3] });
  as.deepEqual(bad, { ...S.fresh(), neon: ['', '#ff00aa', ''], rules: [{ from: '#e5007d', tol: 60, on: true, to: { n: 'x', lab: [100, 0, 0] } }] }); as.deepEqual(S.clean(bad), bad); const b = K.newBook('t', 148, 210); as.ok(!('stock' in K.clean(b))); b.stock = bad; as.deepEqual(K.clean(JSON.parse(JSON.stringify(b))).stock, bad);
  const t = S.brief(bad, { title: 'T' }, S.weigh({ pages: 8, w: 148, h: 210, binding: 'saddle' }, bad)); as.ok(t.includes('#e5007d → x') && t.includes('어림') && !t.includes('표지 종이')); console.log('저장 ok');
}
{ // 종이 목록 파일: 회사가 공개한 이름, 평량, 색 이름. 앱에는 담지 않고 불러온다
  const raw = { kind: 'makpan-papers', name: '두성종이', made: '2026-12-29', from: 'https://www.doosungpaper.co.kr/goods/goods_list.php', papers: [
    { id: '12', n: '시험지', t: 'rough', c0: '#F1EBDC', g: [122, 151, 'x', 151, 2000], c: [['내츄럴', '#f1ebdc'], ['07'], ['', '#000000']] }, { id: '12', n: '같은 번호' }, { id: 'a1', n: '나쁜 번호' }, { id: '13', n: '합성지', t: 'nope', m: [.11, .3, 9] }] };
  const c = S.readCatalog(JSON.stringify(raw)); as.equal(c.papers.length, 2); const [a, b] = c.papers;
  as.deepEqual(a, { id: '12', n: '시험지', t: 'rough', c0: '#f1ebdc', g: [122, 151], m: [], c: [['내츄럴', '#f1ebdc'], ['07']], link: 'https://www.doosungpaper.co.kr/goods/goods_view.php?goodsNo=12' });
  as.equal(b.t, 'mojo'); as.deepEqual(b.m, [.11, .3]); as.equal(S.readCatalog({ ...raw, from: 'https://evil.example/' }).papers[0].link, '');
  for (const bad of ['{}', '[1]', JSON.stringify({ kind: 'makpan-papers', papers: [{ id: 'x' }] }), 'not json']) as.throws(() => S.readCatalog(bad));
  const p = S.fromCatalog(a, S.paper('mojo', { gsm: 140 }), 0); as.deepEqual([p.type, p.gsm, p.name, p.color, p.ds], ['rough', 151, '시험지 내츄럴', '#f1ebdc', '12']); as.equal(S.fromCatalog(a, S.paper(), 1).color, '#f1ebdc');
  const q = S.fromCatalog(b, S.paper('snow', { gsm: 250 })); as.deepEqual([q.gsm, q.mm], [250, .11]); as.deepEqual(S.clean({ body: p }).body, { ...p }); as.equal(S.clean({ body: { ...p, ds: 'x<' } }).body.ds, '');
  as.ok(S.TYPES.hanji && S.TYPES.trace); console.log('종이 목록 ok');
}
{ // 장마다 다른 종이: 5쪽의 종이를 바꾸면 뒷면인 6쪽도 바뀐다
  const at = new Map(['a:0', 'b:0', 'c:0', 'd:0', 'e:0', 'f:0'].map((t, i) => [t, i])), kraft = S.paper('kraft', { gsm: 120 }), snow = S.paper('snow', { gsm: 150 }), s = S.fresh(); as.deepEqual(s.leaves, []);
  S.setLeaves(s, ['e:0', 'f:0'], kraft); as.deepEqual([...S.leafMap(s, at, false)], [[2, 0]]); as.deepEqual([...S.leafMap(s, at, true).keys()], [4, 5]); // 낱장은 쪽마다
  S.setLeaves(s, ['a:0'], kraft); as.equal(s.leaves.length, 1, '같은 종이는 한 묶음'); S.setLeaves(s, ['e:0', 'f:0'], snow); as.deepEqual([...S.leafMap(s, at, false)], [[0, 0], [2, 1]]);
  as.deepEqual([...S.leafMap(s, new Map([['e:0', 0]]), false)], [[0, 1]], '없어진 쪽은 건너뛰고 옮긴 쪽은 따라간다');
  const c = S.clean(JSON.parse(JSON.stringify(s))); as.deepEqual(c.leaves, s.leaves); as.deepEqual(S.clean({ leaves: 'x' }).leaves, []); as.equal(S.clean({ leaves: [{ at: ['a:0'], paper: null }, { at: ['x<'] }, null] }).leaves.length, 1);
  const b = { pages: 6, w: 100, h: 100, binding: 'saddle' }, one = S.weigh(b, s), two = S.weigh({ ...b, more: [{ paper: snow, n: 3 }] }, s); as.equal(one.main, 3); as.equal(two.main, 0); as.equal(Math.round(two.body * 100), Math.round(3 * 150 * 1)); as.ok(Math.abs(two.inner - 3 * S.mmOf(snow)) < 1e-9);
  S.setLeaves(s, ['a:0', 'e:0', 'f:0'], null); as.deepEqual(s.leaves, []); console.log('장마다 종이 ok');
}
{ // 종이 고르기: 내 종이, 기본 용지, 불러온 목록을 한 번에 찾는다
  const cat = S.readCatalog(JSON.stringify({ kind: 'makpan-papers', name: '시험', papers: [{ id: '1', n: '시험 색지', t: 'color', g: [120], c: [['하늘', '#aaccff'], ['바다', '#0044aa']] }] })), l = S.shelf(cat, [S.paper('kraft', { name: '아끼는 종이' })]), k = q => S.findPapers(l, ...q).map(e => e.key);
  as.equal(l.length, Object.keys(S.TYPES).length + 2); as.deepEqual([l[0].key, l.at(-1).key], ['mine:0', 'ds:1']); as.deepEqual(k(['크라프트']), ['mine:0', 'kind:kraft']); as.deepEqual(k(['', 'cat']), ['ds:1']); as.deepEqual(k(['색 지']), ['kind:color', 'ds:1']); as.deepEqual(k(['없는 이름']), []);
  const e = S.findPapers(l, '바다')[0]; as.deepEqual([e.ci, e.c, e.n], [1, '#0044aa', '시험 색지 바다']); as.equal(S.shelf(null).length, Object.keys(S.TYPES).length); console.log('종이 고르기 ok');
}
{ // 가공에 적은 글에서 종이를 짐작한다
  const g = S.guess('크라프트지 120g'); as.deepEqual([g.type, g.gsm], ['kraft', 120]); as.equal(S.guess('트레싱지 90g').type, 'trace'); as.equal(S.guess('모르는 이름'), null); as.equal(S.guess(''), null); console.log('종이 짐작 ok');
}
{ // 색상, 종류, 질감, 평량으로 거르기
  const H = { white: ['#ffffff', '#fafaf6', '#fdfdfd', '#fbf9f3'], ivory: ['#f6edd8', '#f1e8d3', '#f3eee2'], gray: ['#808080', '#c8c8c8'], black: ['#000000', '#1c1c1e'], brown: ['#c39a6b', '#6b4423'], red: ['#d0021b', '#8b0000'], pink: ['#f6b7c9', '#ff69b4'], orange: ['#ff8c1a'], yellow: ['#ffe100', '#f7e27a'], green: ['#2e8b57', '#a8d8a0'], blue: ['#0044aa', '#aaccff', '#1b2a5c'], purple: ['#6a2c91', '#c9b3e6'] };
  for (const [k, l] of Object.entries(H)) for (const c of l) as.equal(S.hueOf(c), k, `${c}은 ${S.HUES[k]}`);
  const cat = S.readCatalog({ kind: 'makpan-papers', papers: [{ id: '1', n: '시험 색지', t: 'color', c0: '#ffffff', g: [120, 300], c: [['하늘', '#aaccff'], ['바다', '#0044aa'], ['장미', '#f6b7c9'], ['모름']] }, { id: '2', n: '색값 없음', t: 'laid', c0: '#f6edd8', g: [90], c: [['가'], ['나']] }] }), l = S.shelf(cat), k = f => S.sift(l, f).map(e => e.key + (e.ci ?? ''));
  as.equal(k({}).length, l.length); as.deepEqual(k({ c: 'blue' }), ['ds:10', 'ds:11']); as.ok(k({ c: 'ivory' }).includes('ds:2')); as.deepEqual(k({ t: 'laid', x: 'laid' }), ['kind:laid', 'ds:2']); as.deepEqual(k({ t: 'color', g: 'e' }), ['ds:1']); as.deepEqual(k({ t: 'mojo', x: 'pearl' }), []);
  as.deepEqual(S.sift(S.findPapers(l, '바다'), { c: 'blue' }).map(e => e.ci), [1]); for (const t of Object.values(S.TYPES)) as.ok(S.FEELS[t[2]], t[2]); console.log('종이 거르기 ok');
}
{ /* 두성종이 제품 화면을 저장한 파일. 지어낸 종이 */
  const S = require('../app/stock.js'), as = require('assert'), it = (w, d) => `detailKeyID[1] = "<img data-info=\\"${Buffer.from(JSON.stringify({ weight: w, itemNmDetail: d, color: { hex: '#FFFFFF' } })).toString('base64')}\\" />";`;
  const N = '\u00a0\u00a0', page = (id, ...l) => `<a href="https://www.doosungpaper.co.kr/goods/goods_view.php?goodsNo=999"></a><meta property="og:title" content="시험 &amp; 종이"><meta property="og:url" content="https://www.doosungpaper.co.kr/goods/goods_view.php?goodsNo=${id}"><dt>분류/상태</dt><dd> 컬러플레인 / 정규</dd>${l.join('\n')}`;
  const p = S.readPage(page(12, it(250, `시험 & 종이${N}250g${N}클래식블랙${N}[ 11 ]`), it('79.6', `시험 & 종이${N}79.6g${N}91${N}인디고${N}블루${N}[ 12 ]`), it(120, `시험 & 종이${N}120g${N}클래식블랙${N}[ 13 ]`), it(120, `시험 &amp; 종이&nbsp;&nbsp;120g&nbsp;&nbsp;도레미&nbsp;&nbsp;[&nbsp;14&nbsp;]`)));
  as.deepEqual([p.id, p.n, p.t, p.g], ['12', '시험 & 종이', 'color', [80, 120, 250]]); as.deepEqual(p.c.map(c => c[0]), ['클래식블랙', '인디고 블루', '도레미']); as.ok(p.c[0][1] && p.c[0][1] !== '#ffffff'); as.equal(p.c[2].length, 1);
  as.equal(S.readPage('<html></html>'), null); as.deepEqual(S.readPage(page(13, it(270, `시험 & 종이${N}270g${N}[ 15 ]`))).c, []);
  const old = S.readCatalog({ kind: 'makpan-papers', name: '내 목록', papers: [{ id: '12', n: '옛 이름', t: 'felt', g: [100], c: [['클래식 블랙', '#111213'], ['없어진 색', '#ffffff']] }, { id: '7', n: '다른 종이' }] }), m = S.mergePapers(old, [p]);
  as.deepEqual([m.papers.length, m.papers[0].n, m.papers[0].t, m.papers[0].g, m.papers[0].c[0], m.name], [2, '옛 이름', 'felt', [80, 120, 250], ['클래식블랙', '#111213'], '내 목록']); as.equal(S.mergePapers(null, [p]).papers[0].link.endsWith('=12'), true);
}
