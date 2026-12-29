// 단락 스타일을 넣어도 손대지 않은 책의 조판은 그대로인지, IDML의 이음과 구역이 맞는지
const T = require('../app/type.js'), K = require('../app/book.js'), X = require('../app/idml.js'), A = require('assert');
const face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, b = K.exampleBook('2026-12-28'), m = b.masters[0], it = b.parts.flatMap(p => p.items).find(i => i.text.length > 500);
const o = { masterAt: () => m, sideAt: k => k % 2 ? 'L' : 'R', faceOf: () => face, w: b.w }, c = T.compose(it.text, o);
A.equal(T.styleOf(m, 'head').size, m.size); A.equal(T.styleOf(m, 'head').font, 'plb'); m.font = 'ng'; A.equal(T.styleOf(m, 'quote').font, 'nm'); m.font = 'nm';
A.equal(c.starts.length, it.text.split('\n').length); A(c.starts.every((k, i) => !i || k >= c.starts[i - 1]));
const r = T.compose('가나다', { ...o, ps: { 0: { align: 'right', size: 20 } } }).pages[0].lines[0]; A.equal(r.size, 20); A(r.segs[0].x > 50);
const wide = T.compose(it.text, { ...o, ps: { 1: { hs: 50 } } }).pages.flatMap(p => p.lines).length; A(wide < c.pages.flatMap(p => p.lines).length);
// 글을 고쳐도 스타일이 문단을 따라간다
const ps = { 1: { s: 'quote' }, 3: { size: 9 } }; A.deepEqual(K.shift(ps, 'a\nb\nc\nd', 'x\na\nb\nc\nd'), { 2: { s: 'quote' }, 4: { size: 9 } }); A.deepEqual(K.shift(ps, 'a\nb\nc\nd', 'a\nb1\nb2\nc\nd'), { 1: { s: 'quote' }, 2: { s: 'quote' }, 4: { size: 9 } }); A.deepEqual(K.shift(ps, 'a\nb\nc\nd', 'a\nc\nd'), { 2: { size: 9 } });
// 저장했다 읽어도 남고, 이상한 값은 버린다
it.ps = { 1: { s: 'quote', size: 9 }, x: { s: 'quote' }, 2: { s: '없음', align: 'diagonal' } }; const nid = K.addStyle(b, '편지', q => ({ size: 8 })), z = K.clean(JSON.parse(JSON.stringify(b)));
A.deepEqual(z.parts.flatMap(p => p.items).find(i => i.id === it.id).ps, { 1: { s: 'quote', size: 9 } }); A.equal(z.masters[1].styles[nid].size, 8);
it.ps = { 1: { s: 'quote', size: 9 } };
const pages = c.pages.map((_, k) => ({ side: k % 2 ? 'L' : 'R', master: { ...m, letter: 'A' }, item: it.id, k, label: k < 2 ? '' : String(k - 1), head: '', part: '1장' }));
const fs = new Map(X.files({ w: b.w, h: b.h, title: 'A & <B>', masters: b.masters.map(q => ({ ...q, letter: K.letter(b, q) })), styles: K.styles(b), fonts: new Map([['nm', { family: 'NanumMyeongjo', style: 'Regular', ps: 'NanumMyeongjo' }]]), pages, items: [{ id: it.id, name: it.name, text: it.text + '\n---\n새 쪽', ps: it.ps, starts: c.starts }] }));
A.equal([...fs.keys()][0], 'mimetype'); const all = [...fs.values()].join('\n'), ids = new Set([...all.matchAll(/ Self="([^"]+)"/g)].map(q => q[1]));
for (const [, k, v] of all.matchAll(/ (ParentStory|PreviousTextFrame|NextTextFrame|AppliedMaster|AppliedParagraphStyle|PageStart|ItemLayer)="([^"]+)"/g)) A(v === 'n' || ids.has(v), `${k} ${v}`);
A.equal([...all.matchAll(/<Section /g)].length, 2); A(all.includes('A &amp; &lt;B&gt;')); A(all.includes('StartParagraph="NextPage"')); A(all.includes(`hk-${m.id}-quote" `) || all.includes(`hk-${m.id}-quote"`));
// 별색: 지정한 색만 별색 견본을 가리키고, 규격의 차례대로 적힌다 (색값은 지어낸 것)
const S = require('../app/spot.js'), neon = { p: [1, .2, .6], y: [.9, 1, .1] }, cm = v => ({ k: 'cmyk', v }), spots = way => S.live([{ from: cm([0, 0, 0, 1]), to: { n: '1 U', lab: [40, 50, -20] }, name: 'PANTONE 1 U', tint: true }, { from: cm([0, .85, 0, 0]), to: { n: '분홍 80 C 40', neon: { p: .8 }, cmyk: [.4, 0, 0, 0] } }, { from: cm([1, .9, 0, 0]), to: { n: 'A&B', lab: [30, 0, 0] }, name: 'A&B', on: false }], way, neon);
const mk = (l, ps) => new Map(X.files({ w: b.w, h: b.h, title: 't', masters: b.masters.map(q => ({ ...q, letter: 'A' })), styles: K.styles(b), fonts: new Map([['nm', { family: 'NanumMyeongjo', style: 'Regular', ps: 'NanumMyeongjo' }]]), pages, items: [{ id: it.id, name: it.name, text: it.text, ps, starts: c.starts }], spots: l }));
{ const f = mk(spots('fs2'), { 1: { ink: 'pink' }, 2: { ink: 'k3' }, 3: { ink: 'navy' } }), g = f.get('Resources/Graphic.xml'), all = [...f.values()].join('\n'), own = new Set([...all.matchAll(/ Self="([^"]+)"/g)].map(q => q[1]));
  A(g.includes('<Color Self="Color/PANTONE 1 U" Model="Spot" Space="LAB" ColorValue="40 50 -20"')); A(g.includes('Self="Tint/PANTONE 1 U 30%" TintValue="30" BaseColor="Color/PANTONE 1 U"')); A(g.includes('InkList="Ink/FL_Magenta Ink/$ID/Process%20Cyan" InkPercentages="80 40"')); A(g.includes('MixedInkSpotColorList="Color/FL_Magenta"')); A(!g.includes('A&amp;B') && !g.includes('Color/hk-pink"') && g.includes('Color/hk-navy"'));
  const used = new Set([...all.matchAll(/ (?:FillColor|StrokeColor)="([^"]+)"/g)].map(q => q[1])); for (const u of used) A(own.has(u), u); for (const u of ['Color/PANTONE 1 U', 'Tint/PANTONE 1 U 30%', 'MixedInk/FL_Magenta 80 + Cyan 40', 'Color/hk-navy']) A(used.has(u), u);
  const seq = [...g.matchAll(/<(Color|Ink|MixedInk|Tint|Swatch|StrokeStyle) /g)].map(q => ['Color', 'Ink', 'MixedInk', 'Tint', 'Swatch', 'StrokeStyle'].indexOf(q[1])); A.deepEqual(seq, [...seq].sort((p, q) => p - q));
  A.deepEqual(mk([], {}), mk(undefined, {})); A(!mk([], {}).get('Resources/Graphic.xml').includes('Spot')); A(!mk(spots('cmyk'), {}).get('Resources/Graphic.xml').includes('MixedInk')); }
console.log('idml ok');
