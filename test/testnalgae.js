const A = require('assert'), K = require('../app/book.js'), N = require('../app/nalgae.js');
const J = x => JSON.parse(JSON.stringify(x)), b = N.make(K, '2026-12-29'), items = b.parts.flatMap(p => p.items), ids = items.map(i => i.id);
A.deepEqual(K.clean(J(b)), b); A.equal(b.sample, 'nalgae'); // 저장했다 열어도 그대로
A(!('sample' in K.clean({ ...J(b), sample: '' }))); A(!('sample' in K.clean(J(K.exampleBook('2026-12-29'))))); // 복제한 책과 다른 책에는 표시가 없다
// 가공, 삽지, 교정은 있는 쪽에만 붙는다
for (const t of [...b.marks, ...b.inserts, ...b.proof.list].map(m => m.t)) { const [id, k] = t.split(':'); A(id === 'cover' || (ids.includes(id) && +k < (items.find(i => i.id === id).n || 1)), t); }
// 각주는 본문의 표시와 짝이 맞는다
let n = 0; for (const it of items) for (const id of Object.keys(it.fn || {})) { n++; A.equal(it.text.split(`[^${id}]`).length, 2, it.id + id); A(it.fn[id].trim()); } A.equal(n, 35);
A.equal(N.PAGES.length, 6); items.filter(i => i.type === 'text').forEach((it, i) => { A.equal(it.n, N.PAGES[i]); A(it.text.replace(/\[\^\w+\]/g, '').startsWith(N.TEXT[i].first)); });
// 그림은 책이 부르는 것과 같고, 글꼴에 없는 한자는 없다
const used = items.flatMap(i => (i.pics || []).map(p => p.f)).sort(); A.deepEqual(N.pics.map(p => p.f).sort(), used); for (const p of N.pics) { const u = new Uint8Array(p.bytes()); A(u[0] === 0x89 && u[1] === 0x50 && u.length > 1000 && u.length < 3e5, p.f); }
A(!/[\u4e00-\u9fff]/.test(items.map(i => i.text || '').join('')));
A(b.due > '2026-12-29' && N.make(K, '2027-06-01').due > '2027-06-01'); A.deepEqual(K.warnings({ ...J(b), parts: J(b.parts).map(p => ({ ...p, items: p.items.map(i => i.toc ? { ...i, n: 1, text: '차례' } : i) })) }, '2026-12-29', 0).filter(w => !w.includes('차례')), []);
console.log('nalgae ok');
