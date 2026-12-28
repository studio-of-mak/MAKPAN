// 글자 스타일: 손대지 않은 원고의 조판은 그대로이고, 준 글자만 모양이 바뀌는지
const T = require('../app/type.js'), K = require('../app/book.js'), X = require('../app/idml.js'), R = require('../app/rich.js'), A = require('assert');
// 자리 계산
let cs = R.edit([], 2, 6, o => ({ ...o, b: 1 })); A.deepEqual(cs, [[2, 6, { b: 1 }]]);
cs = R.edit(cs, 4, 8, o => ({ ...o, ink: 'red' })); A.deepEqual(cs, [[2, 4, { b: 1 }], [4, 6, { b: 1, ink: 'red' }], [6, 8, { ink: 'red' }]]);
A.deepEqual(R.edit(cs, 0, 9, ({ ink, ...o }) => o), [[2, 6, { b: 1 }]]); A.deepEqual(R.wipe(cs, 3, 7), [[2, 3, { b: 1 }], [7, 8, { ink: 'red' }]]);
const S = (a, b, was, now) => R.shift([[a, b, { b: 1 }]], was, now).map(c => now.slice(c[0], c[1]))[0];
A.equal(S(2, 4, '가나다라마바', '새가나다라마바'), '다라'); A.equal(S(2, 4, '가나다라마바', '가나다새라마바'), '다새라'); A.equal(S(2, 4, '가나다라마바', '가나다라새마바'), '다라'); A.equal(S(2, 4, '가나다라마바', '가나새다라마바'), '다라');
A.equal(S(2, 4, '가나다라마바', '가나다락마바'), '다락'); A.equal(S(2, 4, '가나다라마바', '가나달라마바'), '달라'); A.equal(S(2, 4, '가나다라마바', '가나마바'), undefined); A.equal(S(2, 4, '가나다라마바', '가나다바'), '다');
// 조판
const face = w => ({ adv: c => /[가-힣]/.test(c) ? w : .5 }), faces = { nmb: face(1.1), plb: face(1.1) }, faceOf = s => faces[s.font] || face(1), b = K.exampleBook('2026-12-28'), m = b.masters[0], it = b.parts.flatMap(p => p.items).find(i => i.text.length > 500);
const o = { masterAt: () => m, sideAt: k => k % 2 ? 'L' : 'R', faceOf, w: b.w }, plain = T.compose(it.text, o); A.deepEqual(R.opts(b, it), {}); A(!JSON.stringify(plain).includes('"at"'));
const text = l => l.segs.map(s => s.t).join(' '), at = it.text.indexOf('본문이'); b.cstyles = [{ id: 'k1', name: '강조', b: 1, ink: 'blue' }];
it.cs = [[at, at + 2, { s: 'k1', dot: 'dot' }]]; const c = T.compose(it.text, { ...o, ...R.opts(b, it) }), hit = c.pages.flatMap(p => p.lines).flatMap(l => l.segs).filter(s => s.ink);
A.equal(hit.length, 1); A.equal(hit[0].t, '본문'); A.equal(hit[0].font, 'plb'); A.equal(hit[0].ink, 'blue'); A.equal(hit[0].dot.at.length, 2);
// 색만 주면 줄바꿈이 한 글자도 바뀌지 않고, 조각을 이으면 원래 자리에 온다
it.cs = [[0, it.text.length, { ink: 'red' }]]; let d = T.compose(it.text, { ...o, ...R.opts(b, it) }); A.deepEqual(d.pages.map(p => p.lines.map(l => [text(l), l.y, l.segs.map(s => +s.x.toFixed(6))])), plain.pages.map(p => p.lines.map(l => [text(l), l.y, l.segs.map(s => +s.x.toFixed(6))])));
for (const align of ['justify', 'center']) { const M = { ...m, align, brk: 'char' }, q = { ...o, masterAt: () => M }, p0 = T.compose(it.text, q); it.cs = Array.from({ length: 100 }, (_, i) => [i * 7, i * 7 + 3, { ink: 'red' }]); const p1 = T.compose(it.text, { ...q, ...R.opts(b, it) });
  p0.pages.forEach((p, k) => p.lines.forEach((l, i) => { const n = p1.pages[k].lines[i]; A.equal(n.segs.map(s => s.t).join(''), l.segs.map(s => s.t).join('')); A(Math.abs(n.segs[0].x - l.segs[0].x) < 1e-9); for (const s of l.segs) A(n.segs.some(z => Math.abs(z.x - s.x) < 1e-6)); })); }
// 굵은 짝이 없는 글꼴은 테두리로
{ const M = { ...m, font: 'u:x' }, q = T.compose('가나다', { ...o, masterAt: () => M, rich: { cs: [[1, 2, { b: 1 }]], styles: [] } }).pages[0].lines[0].segs; A.deepEqual(q.map(s => [s.t, !!s.heavy, s.font]), [['가', false, undefined], ['나', true, undefined], ['다', false, undefined]]); }
// 저장했다 읽기
it.cs = [[at, at + 2, { s: 'k1', dot: 'dot' }]]; const J = x => JSON.parse(JSON.stringify(x)), z = K.clean(J(b)); A.deepEqual(z.cstyles, b.cstyles); A.deepEqual(z.parts.flatMap(p => p.items).find(i => i.id === it.id).cs, it.cs);
const bad = J(b); bad.parts.flatMap(p => p.items).find(i => i.id === it.id).cs = [[5, 9, { b: 1, ink: '<x>' }], [8, 12, { dot: 'dot' }], [1e9, 2e9, { b: 1 }], 'x', [3, 1, {}]]; A.deepEqual(K.clean(bad).parts.flatMap(p => p.items).find(i => i.id === it.id).cs, [[5, 9, { b: 1 }], [9, 12, { dot: 'dot' }]]);
A(!('cstyles' in K.clean(J(K.exampleBook('2026-12-28')))));
// IDML
const files = () => new Map(X.files({ w: b.w, h: b.h, title: 't', masters: b.masters.map(q => ({ ...q, letter: 'A' })), styles: K.styles(b), cstyles: b.cstyles, fonts: new Map([['nm', { family: 'N', style: 'Regular', ps: 'N' }], ['pl', { family: 'P', style: 'Light', ps: 'P' }], ['plb', { family: 'P', style: 'SemiBold', ps: 'PB' }]]), pages: c.pages.map((_, k) => ({ side: k % 2 ? 'L' : 'R', master: { ...m, letter: 'A' }, item: it.id, k, label: String(k + 1) })), items: [{ id: it.id, name: 'n', text: it.text, ps: it.ps, ...R.opts(b, it), starts: c.starts }] }));
const st = files().get('Stories/Story_hkS0.xml'), run = st.match(/<CharacterStyleRange AppliedCharacterStyle="CharacterStyle\/hk-c-k1"[^>]*>.*?<\/CharacterStyleRange>/)[0]; for (const w of ['FontStyle="SemiBold"', 'FillColor="Color/hk-blue"', 'KentenKind="KentenSmallBlackCircle"', '<Content>본문</Content>']) A(run.includes(w), run);
A(files().get('Resources/Styles.xml').includes('Self="CharacterStyle/hk-c-k1"')); const words = s => [...s.matchAll(/<Content>([^<]*)/g)].map(q => q[1]).join(''); const with1 = words(st); delete it.cs; A.equal(with1, words(files().get('Stories/Story_hkS0.xml')));
R.dropStyle(b, 'k1'); A(!b.cstyles); console.log('rich ok');
