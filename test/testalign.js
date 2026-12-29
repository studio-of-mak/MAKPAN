/* 정렬 방식, 영어 하이픈, 글의 세로 자리 */
const A = require('assert'), fs = require('fs'), path = require('path'), T = require('../app/type.js'), H = require('../app/hyphen.js'), K = require('../app/book.js');
const f = { font: null, adv: () => .5, has: () => true, missing: new Set() }, m = o => ({ font: 'nm', size: 10, lead: 15, track: 0, hs: 100, align: 'justify', indent: 0, left: 0, right: 0, gap: 0, after: 0, brk: 'char', mirror: true, R: [{ x: 0, y: 0, w: 50, h: 100 }], L: [], styles: {}, ...o });
const lay = (text, o, side = () => 'R', x = {}) => T.compose(text, { masterAt: () => m(o), sideAt: side, faceOf: () => f, w: 100, ...x }).pages, em = 10 * T.PT;
const ends = l => { const s = l.segs.at(-1); return [l.segs[0].x, s.x + s.t.length * em * .5 + (s.t.length - 1) * (l.tc * T.PT)]; }, near = (a, b) => A(Math.abs(a - b) < .02, `${a} ${b}`);
const long = '가나다라마바사 아자차카타파하 거너더러머버서 어저처 커터퍼허 고노';
const last = al => ends(lay(long, { align: al })[0].lines.at(-1)), first = al => ends(lay(long, { align: al })[0].lines[0]);
for (const al of ['justify', 'jcenter', 'jright', 'jall']) { near(first(al)[0], 0); near(first(al)[1], 50); }
near(last('justify')[0], 0); A(last('justify')[1] < 49); { const [a, b] = last('jcenter'); near(a, 50 - b); A(a > 1); } near(last('jright')[1], 50); A(last('jright')[0] > 1); near(last('jall')[0], 0); near(last('jall')[1], 50);
near(ends(lay('가', { align: 'in' })[0].lines[0])[0], 0); near(ends(lay('가', { align: 'in' }, () => 'L')[0].lines[0])[1], 50); near(ends(lay('가', { align: 'out' })[0].lines[0])[1], 50);
A(T.spineward(m({ align: 'in' })) && T.spineward(m({ styles: { head: { align: 'out' } } })) && !T.spineward(m({})));
/* 하이픈 */
A.deepEqual(H.points('hyphenation'), [2, 6]); A.deepEqual(H.points('book'), []); A.deepEqual(H.points('project'), []); A.deepEqual(H.cuts('well-known'), []); A.deepEqual(H.cuts('“hyphenation,”'), [3, 7]); A.deepEqual(H.cuts('가나다'), []);
const en = 'The photographer considered international typography and extraordinary architecture throughout independent publishing', text = p => p.flatMap(q => q.lines).map(l => l.segs.map(s => s.t).join(' '));
const off = text(lay(en, { align: 'left' })), on = text(lay(en, { align: 'left', hyph: 'on' })); A(!off.some(l => l.includes('-'))); A(on.some(l => l.endsWith('-'))); A(on.length <= off.length);
A.equal(on.join(' ').replace(/- /g, ''), en); for (const l of lay(en, { align: 'left', hyph: 'on' })[0].lines) A(ends(l)[1] <= 50.01);
{ let n = 0; for (const l of text(lay('internationalization '.repeat(30).trim(), { align: 'left', hyph: 'on', R: [{ x: 0, y: 0, w: 28, h: 300 }] }))) { n = l.endsWith('-') ? n + 1 : 0; A(n <= 3); } }
/* 각주가 든 줄이 다음 상자로 밀려도 나눈 낱말이 하이픈 없이 끊기지 않는다 */
{ const N = 'extraordinary architecture international[^1] typography photographer '.repeat(6).trim(); for (let h = 20; h < 60; h += 1.5) { const p = lay(N, { align: 'left', hyph: 'on', R: [{ x: 0, y: 0, w: 40, h }] }, () => 'R', { rich: { fn: { 1: '주 '.repeat(20) }, cs: [], styles: [], tail: ')' }, limit: 60 }), t = p.flatMap(q => q.lines.filter(l => !l.fn)).map(l => l.segs.map(s => s.t).join('')).join('').replace(/-/g, '').replace(/\d+\)/g, '').replace(/ /g, ''); A.equal(t.slice(0, 300), N.replace(/\[\^1\]/g, '').replace(/ /g, '').slice(0, 300)); for (const l of p.flatMap(q => q.lines.filter(l => !l.fn))) { const s = l.segs.map(s => s.t).join(' ').trim().split(' ').pop().replace(/\d+\)/, ''); A(s.endsWith('-') || N.replace(/\[\^1\]/g, '').split(' ').some(w => w.endsWith(s)), s); } } }
/* 세로 자리 */
const ys = va => lay('가\n나', { va })[0].lines.map(l => l.y), size = 10 * T.PT; near(ys('top')[0], size * .86); near(ys('bottom')[1], 100 - size * .14); near(ys('center')[0] - size * .86, 100 - size * .14 - ys('center')[1]);
{ const p = lay('가\n'.repeat(30), { va: 'justify', R: [{ x: 0, y: 0, w: 50, h: 58 }] }); near(p[0].lines.at(-1).y, 58 - size * .14); near(p.at(-1).lines[0].y, size * .86); if (p.at(-1).lines.length > 1) near(p.at(-1).lines[1].y - p.at(-1).lines[0].y, 15 * T.PT); }
A.deepEqual(lay('가\n나', { va: 'bottom' }, () => 'R', { holes: () => [{ x: 0, y: 80, w: 5, h: 5 }] })[0].lines.map(l => l.y), ys('top'));
/* 저장했다 열어도 남고, 모르는 값은 버린다 */
const b = K.newBook('x', 148, 210, '2027-04-01', {}); Object.assign(b.masters[0], { align: 'jcenter', hyph: 'on', va: 'center', styles: { head: { align: 'in', hyph: 'off' }, quote: { align: '?', hyph: 1 } } });
const z = K.clean(JSON.parse(JSON.stringify(b))).masters[0]; A.deepEqual([z.align, z.hyph, z.va, z.styles.head, z.styles.quote], ['jcenter', 'on', 'center', { align: 'in', hyph: 'off' }, {}]); A(!('va' in K.clean(JSON.parse(JSON.stringify({ ...b, masters: [{ ...b.masters[0], va: 'x' }] }))).masters[0]));
console.log('정렬·하이픈·세로 자리 ok');
