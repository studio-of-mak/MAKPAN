// 외톨이 줄 막기: 문단의 첫 줄이나 끝 줄 하나만 다른 상자에 떨어지지 않는다
const T = require('../app/type.js'), K = require('../app/book.js'), A = require('assert');
const face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, faceOf = () => face, M = o => ({ font: 'nm', size: 10, lead: 15, track: 0, hs: 100, align: 'justify', indent: 1, left: 0, right: 0, gap: 0, after: 0, brk: 'char', mirror: true, R: [{ x: 0, y: 0, w: 50, h: 60 }, { x: 60, y: 0, w: 40, h: 50 }], L: [], m: {}, styles: {}, ...o });
let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n, words = n => Array.from({ length: n }, () => '가나다라마바사'.slice(0, 1 + rnd(6))).join(' ');
/* 문단마다 상자별 줄 수 */
const runs = (text, m, x = {}) => { const c = T.compose(text, { masterAt: () => m, sideAt: () => 'R', faceOf, w: 100, trace: 'src', ...x }), by = new Map(); c.pages.forEach((p, k) => p.lines.forEach(l => { if (l.fn) return; const q = by.get(l.src) || by.set(l.src, new Map()).get(l.src), b = k * 10 + l.f; q.set(b, (q.get(b) || 0) + 1); })); return { c, by: [...by.values()].map(q => [...q.values()]) }; };
const str = c => c.pages.flatMap(p => p.lines).filter(l => !l.fn).flatMap(l => l.segs).map(s => s.t).join('').replace(/\s/g, ''); let before = 0;
for (let t = 0; t < 60; t++) {
  const text = Array.from({ length: 40 }, () => words(1 + rnd(40))).join('\n'), off = runs(text, M({})), on = runs(text, M({ lone: 'on' }));
  before += off.by.filter(q => q.length > 1 && (q[0] === 1 || q.at(-1) === 1)).length; for (const q of on.by) A(!(q.length > 1 && (q[0] === 1 || q.at(-1) === 1)), `${t}: ${q}`); A.equal(str(on.c), text.replace(/\s/g, '')); // 글은 하나도 빠지지 않는다
  for (const p of on.c.pages) for (const f of [0, 1]) { const y = p.lines.filter(l => l.f === f).map(l => l.y); for (let i = 1; i < y.length; i++) A(y[i] > y[i - 1]); if (y.length) A(y.at(-1) <= [60, 50][f]); }
}
A(before > 50);
// 소제목 뒤의 문단이 두 줄로 넘어가면 소제목도 함께 간다
for (let n = 1; n < 40; n++) { const text = words(n * 3) + '\n# 소제목\n' + words(60), { c } = runs(text, M({ lone: 'on' })), at = text.indexOf('소제목'), bx = src => { for (const [k, p] of c.pages.entries()) for (const l of p.lines) if (l.src === src) return k * 10 + l.f; }; A.equal(bx(at), bx(at + 4)); }
// 한 줄짜리 상자나 좁은 상자에서도 끝난다
A.equal(str(runs(words(200), M({ lone: 'on', R: [{ x: 0, y: 0, w: 50, h: 5 }] })).c).length > 0, true); runs(words(200), M({ lone: 'on', R: [{ x: 0, y: 0, w: 50, h: 10 }] }));
// 각주가 든 글도 빠짐이 없다
{ const text = Array.from({ length: 12 }, (_, i) => words(25) + (i < 9 ? `[^${i + 1}] ` : '') + words(12)).join('\n'), fn = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, '주 글입니다 ' + words(6)])), o = require('../app/rich.js').opts(K.newBook('x', 148, 210, '2027-04-01', {}), { text, fn }), a = runs(text, M({ lone: 'on' }), o).c, b = runs(text, M({}), o).c, notes = c => c.pages.flatMap(p => p.lines).filter(l => l.fn).length; A.equal(str(a), str(b)); A(notes(a) > 8); }
const b = K.newBook('x', 148, 210, '2027-04-01', {}); b.masters[0].lone = 'on'; b.masters[1] && (b.masters[1].lone = 'x'); const z = K.clean(JSON.parse(JSON.stringify(b))).masters; A.equal(z[0].lone, 'on'); A(!('lone' in (z[1] || {})));
console.log('외톨이 줄 ok', before);
