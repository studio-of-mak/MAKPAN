// 인쇄 전 점검: 만든 PDF에서 이미지 해상도, 색, 도련, 글꼴을 바르게 찾는지
const L = require('pdf-lib'), C = require('../app/check.js'), H = require('../app/impose.js'), T = require('../app/type.js'), A = require('assert'), zlib = require('zlib');
const near = (a, b, e = 1) => A(Math.abs(a - b) <= e, `${a} ≠ ${b}`), MM = 72 / 25.4, b = 3, W = 100, Hh = 150;
function png(w, h) { const raw = Buffer.alloc((w * 3 + 1) * h, 90), crc = B => { let c = ~0; for (const x of B) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, ch = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; }; for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0; const q = Buffer.alloc(13); q.writeUInt32BE(w); q.writeUInt32BE(h, 4); q[8] = 8; q[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', q), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]); }
(async () => {
  const d = await L.PDFDocument.create(), im = await d.embedPng(png(300, 300)), helv = await d.embedFont('Helvetica');
  const add = f => { const p = d.addPage([(W + 2 * b) * MM, (Hh + 2 * b) * MM]); p.setTrimBox(b * MM, b * MM, W * MM, Hh * MM); p.setBleedBox(0, 0, (W + 2 * b) * MM, (Hh + 2 * b) * MM); f?.(p); return p; }, raw = (p, t) => p.node.addContentStream(d.context.register(d.context.flateStream(t)));
  add(p => p.drawImage(im, { x: 72, y: 72, width: 72, height: 72 }));                                   // 0: 300dpi, 안쪽
  add(p => p.drawImage(im, { x: b * MM, y: 72, width: 216, height: 216 }));                              // 1: 100dpi, 왼쪽 재단선에 딱 맞음
  add(p => p.drawImage(im, { x: 0, y: 72, width: 72, height: 72 }));                                     // 2: 도련까지 나감
  add(p => { p.drawText('a', { x: 50, y: 50, size: 10, font: helv, color: L.rgb(0, 0, 0) }); });          // 3: RGB 검정 글자, 글꼴 안 넣음
  add(p => { p.drawText('a', { x: 50, y: 50, size: 10, font: helv, color: L.cmyk(.6, .4, .4, 1) }); p.drawText('b', { x: 80, y: 50, size: 10, font: helv, color: L.cmyk(0, 0, 0, 1) }); }); // 4
  add(p => p.drawRectangle({ x: 60, y: 60, width: 40, height: 40, color: L.rgb(0x17 / 255, 0, 0xf2 / 255) }));  // 5: 네온블루
  add(p => p.drawRectangle({ x: 60, y: 60, width: 40, height: 40, color: L.cmyk(.9, .8, .8, .9) }));      // 6: 340%
  add();                                                                                                  // 7: 빈 쪽
  add(p => raw(p, `q 40 100 60 60 re W n q 300 0 0 300 ${b * MM} 60 cm /Q Do Q Q`)).node.setXObject(L.PDFName.of('Q'), im.ref); // 8: 틀에 잘린 이미지. 이미지는 재단선에 걸리지만 보이는 곳은 안쪽
  { const p = add(p => raw(p, `/S cs 1 scn 50 50 30 30 re f (x) pop BI /W 2 /H 2 /CS /G /BPC 8 ID \x01EIx EI q 0 0 0 1 k Q`)), fn = d.context.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: [0, .9, 0, 0], N: 1 }); p.node.Resources().set(L.PDFName.of('ColorSpace'), d.context.obj({ S: [L.PDFName.of('Separation'), L.PDFName.of('SPOT 1'), L.PDFName.of('DeviceCMYK'), fn] })); } // 9: 별색
  add(p => p.drawRectangle({ x: 0, y: 0, width: 100, height: 100, color: L.cmyk(0, 0, 0, 0) }));           // 10: 흰 바탕은 도련을 보지 않는다
  { const p = add(p => p.drawImage(im, { x: 72, y: (Hh + b) * MM - 72, width: 72, height: 72 })); p.setRotation(L.degrees(90)); } // 11: 돌린 쪽. 쪽의 위가 보기에는 오른쪽
  const doc = await L.PDFDocument.load(await d.save()), src = H.readSource(doc, null), S = doc.getPages().map(p => C.scan(L, p)), pg = (i, inner = '') => ({ i, src: src[i], scan: S[i], inner, kind: '' });
  near(S[0].images[0].dpi, 300); near(S[1].images[0].dpi, 100); A.equal(S[0].images[0].k, 'rgb'); A.equal(S[7].n, 0);
  A.equal(C.short(pg(0), 3), null); near(C.short(pg(1), 3), 0, .01); A.equal(C.short(pg(1, 'l'), 3), null); A.equal(C.short(pg(2), 3), null); A.equal(C.short(pg(8), 3), null); A.equal(C.short(pg(10), 3), null);
  near(C.short(pg(11), 3), 0, .01); A.equal(C.short(pg(11, 'r'), 3), null); near(C.short(pg(11, 'l'), 3), 0, .01);
  A.equal(S[8].images.length, 1); near(S[8].images[0].box[0], 40, .01); A.equal(S[9].paints[0].k, 'spot'); A.equal(S[9].images.length, 1); A.deepEqual(S[3].fonts, [{ name: 'Helvetica', in: false }]);
  const base = { sample: false, binding: 'perfect', need: 3, pages: S.map((_, i) => pg(i)), cover: { sample: true, pages: [] }, over: [], lost: [], missing: [], plate: { ok: true, sizes: [16, 4], groups: 2, sheets: 2 }, spine: { mm: 3.2, guess: true, thick: .1 }, inks: [[65, 0, 100, 0]], spot: () => false };
  const R = C.rules(base), at = t => R.find(q => q.t === t)?.at, lv = (t, l = R) => l.find(q => q.t.startsWith(t))?.lv;
  A.deepEqual(at('이미지 해상도가 낮음'), [1, 8]); A.deepEqual(at('도련 부족'), [1, 11]); A.deepEqual(at('네온색'), [5]); A.deepEqual(at('검은 글자가 먹 1도가 아님'), [3, 4]); A.deepEqual(at('잉크가 많은 색'), [6]); A.deepEqual(at('PDF에 빠진 글꼴'), [3, 4]); A.deepEqual(at('별색 1개'), [9]);
  A.equal(lv('책등이 어림값'), 'warn'); A.equal(lv('쪽수와 대수'), 'warn'); A.equal(lv('표지'), 'none'); A.equal(R[0].lv, 'bad');
  const R2 = C.rules({ ...base, spot: i => i === 5, spine: { mm: 9, guess: false }, spineText: [50, 50, 50, 100], over: [{ id: 'a', name: '글', pages: 2, at: [1] }] }); A.equal(lv('네온색', R2), undefined); A.equal(lv('별색으로 표시한', R2), 'warn'); A.equal(lv('책등', R2), 'bad'); A.equal(lv('‘글’의 글이 넘침', R2), 'bad');
  // 앱이 가진 잉크: 이름이 네온인 것만 네온으로, 나머지는 아니다
  const inks = Object.values(T.INK).filter(q => q[0].startsWith('네온')).map(q => q[2]); for (const [n, , v] of Object.values(T.INK)) A.equal(C.neon({ k: 'cmyk', v: v.map(x => x / 100) }, inks), n.startsWith('네온'), n);
  A(!C.neon({ k: 'rgb', v: [1, 0, 0] })); A(!C.neon({ k: 'rgb', v: [.2, .3, .5] })); A.equal(C.black({ k: 'cmyk', v: [0, 0, 0, .3] }), '');
  // 앉힌 것이 하나도 없어도 멈추지 않는다
  A(C.rules({ ...base, pages: [], plate: null, spine: null }).length); console.log('점검 ok');
})().catch(e => { console.error(e); process.exit(1); });
