// 각주: 번호 매기기, 같은 쪽 아래에 놓기, 넘치면 다음 영역과 쪽으로 잇기, 겹치지 않기, PDF·IDML·글 파일
const T = require('../app/type.js'), K = require('../app/book.js'), X = require('../app/idml.js'), R = require('../app/rich.js'), N = require('../app/note.js'), A = require('assert');
const face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, b = K.newBook('t', 148, 210, '2027-01-01', {}), M = b.masters[0], str = c => c.pages.map(p => p.lines);
const go = (it, o = {}, m = M) => T.compose(it.text, { ps: it.ps, ...R.opts(b, it), masterAt: () => m, sideAt: k => k % 2 ? 'L' : 'R', faceOf: () => face, w: b.w, ...o });
const txt = ls => ls.map(l => l.segs.map(s => s.t).join(' ')).join(' '), S = T.styleOf(M, 'foot');
/* 모든 쪽에서: 본문은 주의 선 위, 주는 영역 안, 주 줄은 순서대로. 돌려주는 값은 주 글 전체 */
function check(c, m = M) {
  let all = []; c.pages.forEach((p, k) => { const fr = T.areas(m, k % 2 ? 'L' : 'R', b.w); fr.forEach((f, i) => {
    const l = p.lines.filter(q => q.f === i), body = l.filter(q => !q.fn), fn = l.filter(q => q.fn), rule = fn.filter(q => q.rule), note = fn.filter(q => !q.rule); if (!fn.length) return;
    A.equal(rule.length, 1); A(note.length); A(l.indexOf(fn[0]) >= body.length); if (body.length) A(Math.max(...body.map(q => q.y + q.size * T.PT * .14)) <= rule[0].y + 1e-6, '본문과 선이 겹침');
    note.reduce((y, q) => { A(q.y > y); return q.y; }, rule[0].y); A(note.at(-1).y <= f.h + 1e-6); all.push(...note);
  }); }); return all;
}
// 없는 번호는 보통 글자
{ const it = { text: '가나다[^1] 라마' }; A.deepEqual(R.opts(b, it), {}); A.deepEqual(R.opts(b, { ...it, fn: { 2: 'x' } }), {}); A(txt(str(go(it))[0]).includes('[^1]')); }
// 번호는 나온 차례대로, 주는 번호가 있는 쪽에
{ const it = { text: '첫 문장[^7]. 둘째 문장[^3]\n---\n다음 쪽[^9] 글', fn: { 3: '둘째 주', 7: '첫 주', 9: '셋째 주', 5: '쓰지 않음' }, ps: {} }, c = go(it); check(c);
  A.equal(c.pages.length, 2); const [p, q] = c.pages.map(p => txt(p.lines.filter(l => l.fn && !l.rule))); A.equal(p, '1) 첫 주 2) 둘째 주'); A.equal(q, '3) 셋째 주');
  const seg = c.pages[0].lines[0].segs, r = seg.find(s => s.t === '1)'); A(r.up > 0 && r.size < c.pages[0].lines[0].size); A(!JSON.stringify(c).includes(N.MARK)); const nx = seg[seg.indexOf(r) + 1]; A.equal(nx.t, '.'); A(Math.abs(nx.x - r.x - (1 * N.SMALL) * c.pages[0].lines[0].size * T.PT) < .2);
  b.fnote = { tail: '' }; A.equal(txt(go(it).pages[0].lines.filter(l => l.fn && !l.rule)), '1 첫 주 2 둘째 주'); delete b.fnote; }
// 어디에 몇 개를 달아도 본문 글자는 그대로이고 주는 빠짐없이, 겹치지 않게
let seed = 7; const rnd = n => (seed = seed * 48271 % 2147483647) % n, word = () => '가나다라마바사아자차'.slice(0, 1 + rnd(6)); let cases = 0, split = 0;
for (let t = 0; t < 150; t++) {
  const fn = {}; let id = 1; const text = Array.from({ length: 5 + rnd(25) }, () => Array.from({ length: 1 + rnd(90) }, () => { if (rnd(rnd(3) ? 60 : 12)) return word(); fn[id] = Array.from({ length: rnd(5) ? rnd(30) : rnd(t < 75 ? 60 : 700) }, word).join(' '); return `${word()}[^${id++}]`; }).join(' ')).join('\n');
  const it = { text, fn, ps: {} }, m = { ...M, align: ['left', 'justify', 'center'][t % 3], brk: t % 2 ? 'char' : 'word' }, c = go(it, {}, m), notes = check(c, m); if (id === 1) continue; cases++;
  A.equal(c.over, false); A.equal(txt(notes).replace(/ /g, ''), Object.values(fn).map((v, i) => `${i + 1})${v}`).join('').replace(/ /g, ''));
  const plain = l => l.filter(q => !q.fn).flatMap(q => q.segs.filter(s => !s.up).map(s => s.t)).join(''); A.equal(plain(str(c).flat()), text.replace(/\[\^\d+\]|\s/g, ''));
  c.pages.forEach((p, k) => { const nos = p.lines.filter(l => !l.fn).flatMap(l => l.segs.filter(s => s.up).map(s => s.t)), f = txt(p.lines.filter(l => l.fn)); for (const no of nos) if (t < 75 && !f.includes(no + ' ') && !f.endsWith(no)) split++; });
}
A(cases > 100); A(split === 0, `주가 번호와 다른 쪽에서 시작: ${split}`);
// 한 쪽보다 긴 주는 여러 쪽으로 잇고, 본문도 매 쪽 한 줄은 간다
{ const it = { text: '가나다 '.repeat(900) + '끝[^1] ' + '라마 '.repeat(300), fn: { 1: '긴 주 '.repeat(4000) }, ps: {} }, c = go(it); check(c); const w = c.pages.filter(p => p.lines.some(l => l.fn)); A(w.length > 2); A(c.pages.slice(0, -1).every((p, k) => p.lines.some(l => !l.fn) || k > 3)); A(/주$/.test(txt(w.at(-1).lines.filter(l => l.fn)))); }
// 단이 둘이면 번호가 있는 단 아래에. 폭이 달라져도 이어진다
{ const R2 = [{ x: 15, y: 20, w: 50, h: 150 }, { x: 72, y: 20, w: 60, h: 100 }], m = { ...M, R: R2, L: [], mirror: true }, it = { text: '가나다라 '.repeat(200) + '여기[^1] ' + '마바 '.repeat(500), fn: { 1: '주의 글 '.repeat(300) }, ps: {} }, c = go(it, {}, m); check(c, m); A([0, 1].every(i => c.pages[2].lines.some(l => l.fn && l.f === i))); }
// 곁 상자(m.sb): 본문은 곁 상자로 흐르지 않고, 그 쪽의 주는 곁 상자 위에서부터 앉는다. 넘치면 다음 쪽 곁 상자로
{ const R2 = [{ x: 15, y: 20, w: 30, h: 150 }, { x: 50, y: 20, w: 80, h: 150 }], m = { ...M, R: R2, L: [], mirror: true, sb: 0 }, fn = {}; let text = '';
  for (let n = 1; n <= 12; n++) { text += '가나다라 '.repeat(40) + `주${n}[^${n}] `; fn[n] = '곁에 앉는 주의 글 '.repeat(n % 4 ? 3 : 25); }
  const it = { text, fn, ps: {} }, c = go(it, {}, m); A.equal(c.over, false);
  for (const p of c.pages) { for (const l of p.lines) { if (l.fn) A.equal(l.f, 0, '주는 곁 상자에'); else A.equal(l.f, 1, '본문은 곁 상자 밖에'); } A(!p.lines.some(l => l.rule), '곁 상자에는 선 없음');
    const fl = p.lines.filter(l => l.fn); fl.reduce((y, q) => { A(q.y > y); return q.y; }, 0); if (fl.length) A(fl.at(-1).y <= 150 + 1e-6); }
  A.equal(txt(c.pages.flatMap(p => p.lines.filter(l => l.fn))).replace(/ /g, ''), Object.values(fn).map((v, i) => `${i + 1})${v}`).join('').replace(/ /g, ''));
  const plain = l => l.filter(q => !q.fn).flatMap(q => q.segs.filter(s => !s.up).map(s => s.t)).join(''); A.equal(plain(c.pages.flatMap(p => p.lines)), text.replace(/\[\^\d+\]|\s/g, ''));
  const m2 = { ...m, sb: 1 }, c2 = go(it, {}, m2); for (const p of c2.pages) for (const l of p.lines) A.equal(l.f, l.fn ? 1 : 0);
  const one = { ...M, sb: 0 }; A.deepEqual(go(it, {}, one).pages.length, go(it).pages.length, '영역이 하나면 곁 상자를 쓰지 않음');
  const z = K.clean(JSON.parse(JSON.stringify({ ...b, masters: [{ ...M, sb: 1 }] }))); A.equal(z.masters[0].sb, 1); }
// 쪽 수가 정해져 있으면 넘침을 알린다
A.equal(go({ text: '글[^1]', fn: { 1: '긴 주 '.repeat(5000) }, ps: {} }, { limit: 2 }).over, true);
// 저장, 붙이기, 글 파일
{ const x = K.newBook('t', 148, 210, '2027-01-01', {}); A(!('fnote' in x)); const i = x.parts[0].items[0]; i.text = '하나[^4] 둘[^1]'; i.fn = { 4: '넷', 9: '없는 번호' }; x.fnote = { tail: '' }; const z = K.clean(JSON.parse(JSON.stringify(x))), j = z.parts[0].items[0]; A.deepEqual(j.fn, { 4: '넷' }); A.deepEqual(z.fnote, { tail: '' }); A.equal(N.next(z), 5);
  const o = { text: '옮김[^4]' }; z.parts[0].items.push(o); N.adopt(z, o, o.text); A.deepEqual(o.fn, { 4: '넷' });
  A.deepEqual(N.plain(z, j, [{ t: j.text, s: 'body' }]).map(l => l.t), ['하나1 둘[^1]', '', '1 넷']); R.strip(j); A(!j.fn); }
// 낱말 스타일과 함께 써도 자리가 밀리지 않는다
{ const it = { text: '가나[^1] 다라 마바', fn: { 1: '주' }, cs: [[7, 9, { b: 1 }]], ps: {} }; A.equal(go(it, { faceOf: S => S.font === M.font ? face : { ...face, b: 1 } }).pages[0].lines[0].segs.find(s => s.font || s.heavy)?.t, '다라'); }
// 인디자인
{ const it = { text: '가[^2] 나 & 다[^5]', fn: { 2: '첫 <주>', 5: '둘째' }, ps: {} }, d = { w: b.w, h: b.h, title: 't', masters: b.masters.map(q => ({ ...q, letter: 'A' })), styles: K.styles(b), fonts: new Map([['nm', { family: 'N', style: 'R', ps: 'N' }]]), pages: [{ side: 'R', master: { ...M, letter: 'A' }, item: 'a', k: 0, label: '1' }] };
  const f = new Map(X.files({ ...d, items: [{ id: 'a', name: 'n', text: it.text, ps: {}, ...R.opts(b, it), starts: [0] }] })), s = f.get('Stories/Story_hkS0.xml'); A.equal(s.match(/<Footnote>/g).length, 2); A(s.includes('<?ACE 4?> 첫 &lt;주&gt;</Content>') && s.includes('<Content> 나 &amp; 다</Content>') && !s.includes('[^') && !s.includes(N.MARK), s); A(f.get('Resources/Preferences.xml').includes('<FootnoteOption')); A(f.get('Resources/Styles.xml').includes('-foot"'));
  A(!new Map(X.files({ ...d, items: [{ id: 'a', name: 'n', text: '가', ps: {}, starts: [0] }] })).get('Resources/Preferences.xml').includes('Footnote')); }
console.log('foot ok', cases);
