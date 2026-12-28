// 자동 차례: 제목을 모으고, 쪽수가 바뀌면 따라 바뀌고, 쪽번호가 오른쪽 끝에 놓이는지
const T = require('../app/type.js'), K = require('../app/book.js'), X = require('../app/idml.js'), R = require('../app/rich.js'), C = require('../app/toc.js'), A = require('assert');
const face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, b = K.exampleBook('2026-12-28'), items = () => b.parts.flatMap(p => p.items);
function flow() { let comps, n = 0; do { comps = new Map(); for (const it of items()) if (it.text) { const c = T.compose(it.text, { ps: it.ps, ...R.opts(b, it), masterAt: k => K.masterOf(b, it, k), sideAt: k => k % 2 ? 'L' : 'R', faceOf: () => face, w: b.w }); comps.set(it.id, c); it.n = c.pages.length; } } while (C.fill(b, comps, K.planSeq(b)) && ++n < 6); A(n < 6); return comps; }
const it = C.put(b); A.equal(it.name, '차례'); A.equal(it.pages, ''); let comps = flow();
const page = (i, k = 0) => K.folio(b, K.planSeq(b).indexOf(`${i.id}:${k}`) + 1), rows = () => it.text.split('\n').map(l => l.split('\t')), ch = items().filter(i => i.type === 'title'), body = items().find(i => i.name === '글 하나');
A.deepEqual(rows()[0], ['차례']); A.deepEqual(rows()[1], ['1 첫째 묶음', page(ch[0])]); A.equal(rows().length, 8); A.deepEqual(rows().at(-1), ['2 둘째 묶음', page(ch[1])]); A.deepEqual(rows()[2], ['작은 제목', page(body)]);
A.deepEqual([it.ps[0].s, it.ps[1].s, it.ps[2].s], ['head', 'toc', 'toc2']);
// 앞에 쪽이 늘면
const was = rows(); items()[0].pages = 5; comps = flow(); rows().slice(1).forEach((r, i) => A.equal(+r[1], +was[i + 1][1] + 4));
// 쪽을 옮기면 책 순서대로, 시작 번호를 바꾸면 번호도
b.folio = { from: 5, start: 1, before: 'roman' }; flow(); A.equal(rows()[1][1], page(ch[0])); b.folio = { from: 1, start: 1, before: 'none' };
{ const s = K.planSeq(b), i = s.indexOf(`${ch[1].id}:0`); K.setPlan(b, K.move(s, [i], 0)); flow(); A.deepEqual(rows()[1], ['2 둘째 묶음', '1']); b.flow.plan = null; }
// 차례가 길어져 스스로 쪽을 늘려도 맞는다
body.text = Array.from({ length: 80 }, (_, i) => `# 소제목 ${i + 1}\n짧은 글`).join('\n'); body.ps = {}; comps = flow(); A(it.n > 1); A.equal(rows().find(r => r[0] === '소제목 80')[1], page(body, comps.get(body.id).starts[158]));
// 자리: 번호의 오른쪽 끝이 글 영역 끝
const end = l => { const s = l.segs.at(-1); return s.x + [...s.t].length * .5 * l.size * T.PT; }, f = T.areas(b.masters[0], 'R', b.w)[0], ls = comps.get(it.id).pages.flatMap(p => p.lines).slice(1); A(ls.every(l => Math.abs(end(l) - f.w) < 1e-6 && l.segs.length >= 2));
it.toc.dots = 1; comps = flow(); const d = comps.get(it.id).pages[0].lines[2]; A(/^\.+$/.test(d.segs.at(-2).t)); A(d.segs.at(-2).x > d.segs[0].x);
// 긴 제목은 번호 자리를 피해 줄이 바뀌고 번호는 마지막 줄에
body.text = '# ' + '아주 긴 제목 '.repeat(20) + '\n글'; comps = flow(); { const l = comps.get(it.id).pages[0].lines, k = l.findIndex(q => q.segs[0].t === '아주'); A(l[k].segs.at(-1).x < f.w - 3); A(l.some((q, i) => i > k && /^\d+$/.test(q.segs.at(-1).t))); }
// 고르기, 저장, 글로 바꾸기
it.toc.hd = 0; flow(); A.equal(rows().length, 3); it.toc.nm = 1; flow(); A.equal(rows().length, 7);
const z = K.clean(JSON.parse(JSON.stringify(b))); A.deepEqual(z.parts.flatMap(p => p.items).find(i => i.toc).toc, it.toc); A(!K.clean(JSON.parse(JSON.stringify(K.exampleBook('2026-12-28')))).parts.some(p => p.items.some(i => 'toc' in i)));
it.toc.fix = 1; it.text = '고친 차례\t7'; it.ps = { 0: { s: 'toc' } }; comps = flow(); A.equal(it.text, '고친 차례\t7'); A.equal(comps.get(it.id).pages[0].lines[0].segs.at(-1).t, '7');
// 보통 원고의 탭은 예전처럼 띄어쓰기
A.equal(T.compose('가\t나', { ps: { 0: { s: 'toc' } }, masterAt: () => b.masters[0], sideAt: () => 'R', faceOf: () => face, w: b.w }).pages[0].lines[0].segs.length, 2);
const fs = new Map(X.files({ w: b.w, h: b.h, title: 't', masters: b.masters.map(q => ({ ...q, letter: 'A' })), styles: K.styles(b), fonts: new Map([['nm', { family: 'N', style: 'R', ps: 'N' }]]), pages: [{ side: 'R', master: { ...b.masters[0], letter: 'A' }, item: it.id, k: 0, label: '1' }], items: [{ id: it.id, name: 'n', text: it.text, ps: it.ps, ...R.opts(b, it), starts: [0] }] }));
const s = fs.get('Stories/Story_hkS0.xml'); A(s.includes('<Content>고친 차례</Content>') && s.includes('<Content>\t7</Content>') && s.includes('RightAlign</Alignment>') && s.includes('<Leader type="string">.</Leader>'), s);
console.log('toc ok');
