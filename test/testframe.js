// 쪽에 바로 놓는 글상자와, 앉힌 글에서 원고 자리 찾기
const P = require('../app/photo.js'), T = require('../app/type.js'), K = require('../app/book.js'), R = require('../app/rich.js'), A = require('assert');
const face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, faceOf = () => face, b = K.clean(JSON.parse(JSON.stringify(K.exampleBook('2026-12-28')))), m = b.masters[0], it = b.parts.flatMap(p => p.items).find(t => t.text.length > 500);
const q = P.makeBox({ k: 0, x: 20, y: 30, w: 60, h: 40, cap: '상자 안의 글입니다.\n둘째 문단' });
// 저장했다 열어도 그대로이고 이상한 속성은 버린다. 이미지 목록에는 들지 않는다
it.pics = [q, { ...q, id: 'zz', own: { size: 14, align: 'jall', bad: 1 }, va: '없음' }]; const z = K.clean(JSON.parse(JSON.stringify(b))).parts.flatMap(p => p.items).find(t => t.id === it.id).pics;
A.deepEqual(z[0], q); A.deepEqual(z[1].own, { size: 14, align: 'jall' }); A.equal(z[1].va, 'top'); A.equal(P.list(b).length, 0); A.equal(P.boxes(b).length, 2); A.equal(P.fileIds(b).size, 0);
// 글은 상자 안에만 앉고, 넘치면 알린다. 아래 맞춤은 줄을 내린다
const c = P.caption(q, m, faceOf); A(!c.over); A(c.lines.length >= 2); A(c.lines.every(l => l.y <= q.h)); A(P.caption({ ...q, cap: '긴 글 '.repeat(500) }, m, faceOf).over); A.equal(P.caption({ ...q, cap: ' ' }, m, faceOf), null); A(P.caption({ ...q, va: 'bottom' }, m, faceOf).lines[0].y > c.lines[0].y + 5);
// 본문은 상자를 피한다
const h = P.holes([{ ...q, cm: m }], faceOf)[0]; A.deepEqual([h.x, h.y, h.w, h.h], [16, 26, 68, 48]); A.equal(P.holes([{ ...q, cm: m, wrap: false }], faceOf).length, 0);
// 줄마다 적은 자리(src, at)가 원고의 글자와 맞는다. 자리를 적어도 조판은 같다
const o = { masterAt: () => m, sideAt: () => 'R', faceOf, w: b.w, ps: { 1: { hyph: 'on' } } }, text = '# 소제목 하나\n가나다 라마바 extraordinary 사아자 '.repeat(1) + it.text, a = T.compose(text, { ...o, trace: 'src' }), a0 = T.compose(text, o); let n = 0;
for (const l of a.pages.flatMap(p => p.lines)) for (const s of l.segs) { const t = s.t.replace(/-$/, ''); A.equal(text.substr(l.src + s.at, t.length), t); n++; } A(n > 50);
const bare = JSON.parse(JSON.stringify(a)); bare.pages.forEach(p => p.lines.forEach(l => { delete l.src; delete l.at; l.segs.forEach(s => delete s.at); })); A.deepEqual(bare, JSON.parse(JSON.stringify(a0)));
console.log('글상자와 자리 찾기 ok');
