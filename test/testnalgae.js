const A = require('assert'), K = require('../app/book.js'), N = require('../app/nalgae.js'), T = require('../app/type.js'), Rich = require('../app/rich.js'), kit = require('../app/vendor/fontkit.umd.min.js'), ART = require('../app/vendor/art.js');
const J = x => JSON.parse(JSON.stringify(x)), b = N.make(K, '2026-12-29'), items = b.parts.flatMap(p => p.items), ids = items.map(i => i.id), of = i => items.find(x => x.id === i);
A.deepEqual(K.clean(J(b)), b); A.equal(b.sample, N.SIGN); A.equal(new Set(ids).size, ids.length); // 저장했다 열어도 그대로
A(!('sample' in K.clean({ ...J(b), sample: '' }))); A(!('sample' in K.clean(J(K.exampleBook('2026-12-29'))))); // 복제한 책과 다른 책에는 표시가 없다
// 실제로 앉혀 본 쪽수가 적어 둔 것과 같고, 빈 글자가 없다
const faces = Object.fromEntries(Object.entries(ART.fonts).map(([k, v]) => ['u:' + k, T.face(kit, new Uint8Array(Buffer.from(v, 'base64')))])), faceOf = m => faces[m.font] || A.fail(m.font);
const comps = new Map(items.filter(i => i.text).map(it => [it.id, T.compose(it.text, { ps: it.ps, ...Rich.opts(b, it), masterAt: k => K.masterOf(b, it, k), sideAt: k => k % 2 ? 'L' : 'R', faceOf: f => faces[f.font || f] || A.fail(String(f)), w: b.w })]));
for (const [id, c] of comps) { A(!c.over, id); A.equal(c.pages.length, of(id).n, id); }
for (const it of items) for (const c of (it.text || '') + Object.values(it.fn || {}).join('')) if (c.charCodeAt(0) > 32) A(faces['u:Noto Serif KR'].has(c), it.id + ' ' + c);
// 72쪽. 배열에 모든 쪽이 한 번씩 있고, 펼침면 그림은 짝수 쪽에서 시작하고, 왼쪽 그림은 짝수 쪽, 오른쪽 그림은 홀수 쪽에 온다
const b2 = J(b); b2.parts.flatMap(p => p.items).find(i => i.toc).text = '차례'; // 자동 차례는 앱이 앉힐 때 채워진다
const seq = K.planSeq(b2); A.equal(seq.length, 72); A.deepEqual(seq, b.flow.plan); A.equal(new Set(seq).size, 72); A.deepEqual([...seq].sort(), K.natural(b2).sort());
seq.forEach((t, i) => { const [id, k] = t.split(':'); for (const q of of(id).pics || []) if (q.k === +k) A.equal(q.x < 0, i % 2 === 1, t); });
for (const it of items.filter(i => i.type === 'text' && /^t\d/.test(i.id))) { const at = seq.filter(t => t.startsWith(it.id + ':')); A.deepEqual(at, at.map((_, k) => `${it.id}:${k}`)); } // 글의 차례는 바뀌지 않는다
// 가공, 삽지, 교정, 리소는 있는 쪽에만 붙는다
for (const t of [...b.marks, ...b.inserts, ...b.proof.list, ...b.riso.pages].map(m => m.t)) A(t.startsWith('cover:') || seq.includes(t), t);
A(comps.get('t6').starts.findIndex((k, i) => of('t6').text.split('\n')[i].includes('아달린')) >= 0); A.equal(+b.inserts[0].t.split(':')[1], comps.get('t6').starts[of('t6').text.split('\n').findIndex(l => l.includes('아달린'))]);
// 각주는 본문의 표시와 짝이 맞고, 글은 원고 그대로 이어진다
let n = 0; for (const it of items) for (const id of Object.keys(it.fn || {})) { n++; A.equal(it.text.split(`[^${id}]`).length, 2, it.id + id); A(it.fn[id].trim()); } A.equal(n, 35);
const flat = s => s.replace(/――/g, '——').replace(/\s/g, ''); A.equal(flat(['t1', 't2', 't3', 't4', 't5', 't6', 't7', 'l1', 'l2', 'l3'].map(i => of(i).text).join('')), flat(N.TEXT.map(t => t.text).join('')));
N.TEXT.forEach((t, i) => A(of('t' + (i + 1)).text.replace(/\[\^\w+\]/g, '').startsWith(t.first)));
// 그림은 책이 부르는 것과 같다
const used = [...new Set([...items.flatMap(i => (i.pics || []).map(p => p.f)), ...b.inserts.flatMap(s => [s.fa, s.ba])])].sort(); A.deepEqual(N.pics().map(p => p.f).sort(), used); for (const p of N.pics()) { const u = new Uint8Array(p.bytes()); A(u[0] === 0x89 && u[1] === 0x50 && u.length > 500, p.f); }
A(b.due > '2026-12-29' && N.make(K, '2027-06-01').due > '2027-06-01'); A.deepEqual(K.warnings({ ...J(b), parts: J(b.parts).map(p => ({ ...p, items: p.items.map(i => i.toc ? { ...i, n: 1, text: '차례' } : i) })) }, '2026-12-29', 0).filter(w => !w.includes('차례')), []);
// 표지 PDF: 앞뒤 두 쪽, 재단선 165×220에 도련 3mm. 인쇄용은 CMYK, 화면용은 RGB
(async () => {
  const L = require('../app/vendor/pdf-lib.min.js');
  for (const vivid of [false, true]) { const buf = await N.cover(L, vivid), d = await L.PDFDocument.load(buf), mm = v => Math.round(v / 72 * 254) / 10, t = d.getPage(0).getTrimBox(); A.equal(d.getPageCount(), 2); A.deepEqual([t.x, t.y, t.width, t.height].map(mm), [3, 3, 165, 220]); const raw = Buffer.from(buf).toString('latin1'); A.equal(raw.includes('/DeviceCMYK'), !vivid); A.equal(raw.includes('/DeviceRGB'), vivid); }
  console.log('nalgae ok');
})();
