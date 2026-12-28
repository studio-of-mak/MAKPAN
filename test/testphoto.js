// 이미지: 자리 계산, 옛 책, 글 피하기, 캡션, 책 값 읽기, PDF와 IDML
const P = require('../app/photo.js'), T = require('../app/type.js'), K = require('../app/book.js'), X = require('../app/idml.js'), PDFLib = require('pdf-lib'), A = require('assert'), zlib = require('zlib');
const near = (a, b, e = .02) => A(Math.abs(a - b) <= e, `${a} ≠ ${b}`), face = { adv: c => /[가-힣]/.test(c) ? 1 : .5 }, faceOf = () => face;
// 채움, 맞춤, 직접과 해상도
const q = P.make({ f: 'phabc', name: 'a.jpg', x: 10, y: 20, w: 50, h: 50, pw: 2000, ph: 1000, k: 0 });
let i = P.inner(q); near(i.w, 100); near(i.x, -15); A.equal(q.ppi, 508); P.set(q, { fit: 'fit' }); i = P.inner(q); near(i.w, 50); near(i.h, 25); near(i.y, 32.5); A.equal(q.ppi, 1016);
P.set(q, { fit: 'fill', cx: 0 }); near(P.inner(q).x, 10); P.set(q, { fit: 'free', z: 2, cx: .5 }); near(P.inner(q).w, 200); A.equal(q.ppi, 254); P.set(q, { fit: 'fill', z: 1 });
// 옛 책은 값이 하나도 바뀌지 않고, 이상한 값은 버린다
const old = K.exampleBook('2026-12-28'), js = JSON.stringify(K.clean(JSON.parse(JSON.stringify(old)))); A(!js.includes('"pics"'));
const b = K.clean(JSON.parse(js)), m = b.masters[0], it = b.parts.flatMap(p => p.items).find(t => t.text.length > 500); it.pics = [q, { ...q, f: '../x' }, { ...q, w: 'NaN', cst: '없음', fit: 'x', cap: 5 }]; m.mirror = true; m.pics = [P.make({ f: 'phlogo', side: 'R', x: 100, y: 5, w: 10, h: 10, pw: 100, ph: 100 })];
const z = K.clean(JSON.parse(JSON.stringify(b))), zt = z.parts.flatMap(p => p.items).find(t => t.id === it.id); A.equal(zt.pics.length, 2); A.notEqual(zt.pics[0].id, zt.pics[1].id); A.equal(zt.pics[1].cst, 'note'); A.equal(zt.pics[1].w, 50); A.equal(zt.pics[1].fit, 'fill'); A.deepEqual(zt.pics[0], q); A.equal(z.masters[0].pics.length, 1);
it.pics = [q]; A.equal(P.list(b).length, 2); A.equal(P.list(b)[1].ppi, 508); A.equal(P.list(b)[1].at, `${it.id}:0`); A.deepEqual(P.list(b)[1].mm, [100, 50]);
// 뒤집어 쓰는 마스터와 책등을 넘는 이미지
near(P.onMaster(m, 'L', b.w)[0].x, b.w - 110); const span = { ...q, x: -20 }, a = P.around({ it: null, k: 0, m: { ...m, pics: [] }, side: 'L' }, { it: { pics: [span] }, k: 0, m: { ...m, pics: [] }, side: 'R' }, b.w); A.equal(a.length, 1); A(a[0].far); near(a[0].x, b.w - 20);
// 글이 이미지를 피한다. 이미지가 없으면 조판이 그대로다
const o = { masterAt: () => m, sideAt: () => 'R', faceOf, w: b.w }, c0 = T.compose(it.text, o), c1 = T.compose(it.text, { ...o, holes: () => [] }); A.deepEqual(c0, c1);
const f = T.areas(m, 'R', b.w)[0], hole = { x: f.x, y: f.y + 40, w: f.w / 2, h: 40 }, wide = { x: f.x - 1, y: f.y + 100, w: f.w + 2, h: 30 }, c2 = T.compose(it.text, { ...o, holes: k => k ? [] : [hole, wide] }); let beside = 0;
for (const l of c2.pages[0].lines) { const y = f.y + l.y, x = f.x + l.segs[0].x; if (y > hole.y + 1 && y < hole.y + hole.h) { beside++; A(x >= hole.x + hole.w - .1, `x ${x}`); } A(!(y > wide.y + 1 && y < wide.y + wide.h), `y ${y}`); } A(beside > 2); A(c2.pages.length >= c0.pages.length);
const str = c => c.pages.flatMap(p => p.lines).flatMap(l => l.segs).map(s => s.t).join('').replace(/\s/g, ''); A.equal(str(c2), str(c0));
// 각주가 있는 쪽: 아래에 걸친 이미지 위에 주를 놓고, 글과 주가 이미지에 닿지 않는다
{ const low = { x: f.x - 1, y: f.y + f.h - 40, w: f.w + 2, h: 60 }, n = { ...it, ps: {}, text: it.text.slice(0, 60) + '[^1]' + it.text.slice(60), fn: { 1: '주 글입니다' } }, c = T.compose(n.text, { ...o, ...require('../app/rich.js').opts(b, n), holes: k => k ? [] : [low] }), l = c.pages[0].lines, note = l.filter(q => q.fn); A(note.length > 1); A(l.every(q => f.y + q.y <= low.y + .1), '이미지에 닿음'); A(l.filter(q => !q.fn).every(q => q.y < note[0].y)); }
// 캡션은 그림 폭 안에 들어가고, 피할 자리에 함께 든다
const cq = P.make({ ...q, cap: '그림 하나. ' + '길게 이어 쓴 캡션입니다 '.repeat(6) }), c = P.caption(cq, m, faceOf); A(c.lines.length > 1); near(c.y, 72); A(P.holes([{ ...cq, cm: m }], faceOf)[0].h > 58 + c.h - .1);
// JPEG에서 찍은 정보를 빼고, PDF에는 다시 누르지 않고 넣는다
const J = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AP//Z', 'base64'), exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0, 34]), Buffer.from('Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0SPOT', 'latin1')]), j = P.jpeg(new Uint8Array(Buffer.concat([J.subarray(0, 2), exif, J.subarray(2)])));
A.equal(j.turn, 6); A.equal(j.cs, 'gray'); A(!Buffer.from(j.bytes).includes('Exif')); A.equal(P.jpeg(j.bytes).turn, 1);
(async () => {
  const d = await PDFLib.PDFDocument.create(), ref = await P.embed(PDFLib, d, j.bytes), im = d.context.lookup(ref); A(Buffer.from(im.contents).equals(Buffer.from(j.bytes)));
  const at = (x, y) => `${x} ${y}`, op = P.ops(q, 'P1', at, v => +v.toFixed(3) + ''); A(/^q .* re W n .* cm \/P1 Do Q$/.test(op));
  // 인디자인: 쪽의 이미지, 캡션, 마스터의 이미지. id가 겹치지 않고 상자 크기가 맞는다
  const fc = { adv: face.adv, font: {} }, files = X.files({ w: b.w, h: b.h, title: 'x', masters: b.masters.map(x => ({ ...x, letter: K.letter(b, x) })), styles: K.styles(b), fonts: new Map([['nm', { family: 'N', style: 'Regular', ps: 'N' }]]), items: [{ id: it.id, name: it.name, text: it.text, ps: {} }], pages: c0.pages.map((_, k) => ({ side: k % 2 ? 'L' : 'R', master: { ...m, letter: 'A' }, item: it.id, k, label: String(k + 1), head: '', part: '', pics: k ? [] : [cq] })), photo: new Map([['phabc', Buffer.from(j.bytes).toString('base64')], ['phlogo', Buffer.from(j.bytes).toString('base64')]]), capOf: (x, y) => P.caption(x, y, faceOf) });
  const all = files.map(x => String(x[1])).join('\n'), ids = [...all.matchAll(/ Self="([^"]+)"/g)].map(x => x[1]); A.equal((all.match(/<Rectangle /g) || []).length, 3); A.equal(new Set(ids).size, ids.length, 'id 겹침'); A(all.includes('BoundingBoxTextWrap')); A(all.includes('그림 하나.')); for (const [, v] of all.matchAll(/ ParentStory="([^"]+)"/g)) A(ids.includes(v), v);
  console.log('이미지 ok');
})().catch(e => { console.error(e); process.exit(1); });
