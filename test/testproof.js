// 교정 메모: 쪽을 늘리고 빼도 따라가고, 쪽이 없어져도 메모는 남는다
const P = require('../app/proof.js'), K = require('../app/book.js'), A = require('assert'), copy = x => JSON.parse(JSON.stringify(x));
A.deepEqual(P.clean(), { list: [] }); A.deepEqual(P.clean({ list: 3 }), { list: [] });
const c = P.clean({ list: [{ id: 'a', t: 'x1:2', x: .5, y: 2, text: '가', r: 2, n: 1, done: true, near: '본문' }, { id: 'a', t: '<b>', x: 'q', y: -1, text: '나', r: 9 }, { t: 3, text: '다', r: 2, n: 1 }, { t: 'x1:1', text: '  ' }, null] });
A.deepEqual(c.list[0], { id: 'a', t: 'x1:2', x: .5, y: 1, text: '가', r: 2, n: 1, done: true, near: '본문' }); A.equal(c.list.length, 3); A.notEqual(c.list[1].id, 'a'); A.deepEqual([c.list[1].t, c.list[1].x, c.list[1].y, c.list[1].r], ['', .5, 0, 1]); A.deepEqual([c.list[2].t, c.list[2].n], [3, 2]); // 같은 번호는 다시 매긴다
// 책에 저장되고, 옛 책에는 빈 목록이 생긴다
const b = K.newBook('t', 148, 210), it = K.item ? K.item({ name: '글', pages: 4 }) : null, item = b.parts.flatMap(p => p.items)[0] || it; A(b.proof);
const old = copy(b); delete old.proof; A.deepEqual(K.clean(old).proof, { list: [] });
const B = K.clean({ ...copy(b), parts: [{ id: 'p1', name: '묶음', items: [{ id: 'i1', type: 'text', name: '글', pages: 4 }] }], proof: { list: [0, 1, 2, 3].map(k => ({ id: 'm' + k, t: `i1:${k}`, x: .1, y: .1 * k, text: `메모 ${k}`, r: 1, n: k + 1 })).concat({ id: 'pdf', t: 7, text: '파일 쪽', r: 1, n: 9 }) } }), t = () => B.proof.list.map(m => m.t);
A.deepEqual(t(), ['i1:0', 'i1:1', 'i1:2', 'i1:3', 7]); K.growPlan(B, 1); A.deepEqual(t(), ['i1:0', 'i1:1', 'i1:3', 'i1:4', 7]);
K.removePlan(B, [3]); A.deepEqual(t(), ['i1:0', 'i1:1', '', 'i1:3', 7]); A.equal(B.proof.list[2].text, '메모 2'); A.deepEqual(K.clean(copy(B)).proof, B.proof);
// 목록 글: 남은 것 먼저, 앞 교에서 넘어온 것, 처리한 것은 고를 때만
const L = P.clean({ list: [{ id: 'a', t: 2, x: .9, y: .9, text: '둘째 쪽\n두 줄', r: 2, n: 1, near: '가나다' }, { id: 'b', t: 1, x: .5, y: .5, text: '첫 쪽', r: 2, n: 2 }, { id: 'c', t: 1, x: .1, y: .1, text: '끝난 것', r: 2, n: 3, done: true }, { id: 'd', t: 1, x: .5, y: .1, text: '앞에서 온 것', r: 1, n: 1 }, { id: 'e', t: '', text: '갈 곳 없음', r: 2, n: 4 }, { id: 'f', t: 1, text: '다음 교', r: 3, n: 1 }] }).list;
const o = { title: '책 제목', r: 2, at: m => m.t ? m.t - 1 : undefined, page: m => `${m.t}쪽` }, s = P.text(L, o);
A.equal(s, `책 제목 교정 메모\n2교: 남은 메모 3개, 처리한 메모 1개\n\n[2교에서 남은 메모] 3개\n- 1쪽 한가운데 (2번)\n  첫 쪽\n- 2쪽 오른쪽 아래 (1번) ‘가나다’\n  둘째 쪽\n  두 줄\n- 쪽을 찾지 못함 (4번)\n  갈 곳 없음\n\n[1교에서 넘어온 메모] 1개\n- 1쪽 가운데 위 (1번)\n  앞에서 온 것\n`);
A(P.text(L, { ...o, all: true }).endsWith('[2교에서 처리한 메모] 1개\n- 1쪽 왼쪽 위 (3번)\n  끝난 것\n')); A(!s.includes('다음 교')); console.log('교정 메모 ok');
