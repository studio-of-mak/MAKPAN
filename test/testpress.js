// 인쇄용 색(CMYK)과 PDF/X: 색 표, CMYK JPEG, 이미지와 색 명령 바꾸기, 규격의 뼈대, 만들 수 없을 때, 펼침 그림 붙들기
const X = require('../app/press.js'), P = require('../app/photo.js'), K = require('../app/book.js'), L = require('pdf-lib'), A = require('assert'), { PDFName: N, PDFDocument } = L;
const near = (a, b, e, m = '') => a.forEach((v, i) => A(Math.abs(v - b[i]) <= e, `${m} ${a} ≠ ${b}`));
(async () => {
  // LittleCMS(상대 색도, 검은점 보정)로 같은 프로파일을 거친 값
  const c = X.profile('coated'), u = X.profile('uncoated'); near(c.cmyk(0, 0, 0).map(v => v * 100), [79, 70, 53, 98], 1.5); near(u.cmyk(0, 0, 0).map(v => v * 100), [82, 53, 44, 98], 1.5); A.deepEqual(c.cmyk(1, 1, 1), [0, 0, 0, 0]);
  A.throws(() => X.icc(Buffer.from('x'.repeat(200))), /icc/); const t = X.table(c), o = new Uint8ClampedArray(4); for (const v of [[200, 30, 40], [12, 90, 160], [240, 230, 20], [77, 77, 80]]) { t(...v, o, 0); near([...o], c.cmyk(...v.map(x => x / 255)).map(x => x * 255), 5, 'table'); }

  // 화면에 보일 색도 LittleCMS로 갔다 온 값과 같다
  const d = new Uint8ClampedArray([255, 255, 255, 9, 0, 0, 0, 9, 255, 0, 0, 9, 0, 0, 255, 9, 128, 128, 128, 9, 255, 70, 40, 9]); X.proof(c, d); near([...d], [255, 255, 255, 9, 7, 8, 8, 9, 229, 28, 24, 9, 13, 76, 155, 9, 127, 128, 128, 9, 232, 66, 38, 9], 4, 'proof');

  // RGB 이미지(압축 없는 것, JPEG), 팔레트 이미지, 색 명령, 반투명 이미지를 담은 PDF
  const J = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABQf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCGABUB/9k=', 'base64');
  async function sample({ alpha, all } = {}) {
    const d = await PDFDocument.create({ updateMetadata: false }), p = d.addPage([200, 200]), x = d.context; p.setTrimBox(10, 10, 180, 180); p.setBleedBox(2, 2, 196, 196);
    const flat = (w, h, v, more) => x.register(x.flateStream(Uint8Array.from({ length: w * h * v.length }, (_, i) => v[i % v.length]), { Type: 'XObject', Subtype: 'Image', Width: w, Height: h, BitsPerComponent: 8, ...more }));
    const im = { A: flat(4, 4, [200, 30, 40], { ColorSpace: 'DeviceRGB', ...(alpha ? { SMask: flat(4, 4, [128], { ColorSpace: 'DeviceGray' }) } : {}) }), I: flat(4, 4, [0, 1], { ColorSpace: ['Indexed', 'DeviceRGB', 1, L.PDFHexString.of('ff0000ffffff')] }), J: x.register(L.PDFRawStream.of(x.obj({ Type: 'XObject', Subtype: 'Image', Width: 8, Height: 8, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', Filter: 'DCTDecode' }), J)) };
    const spot = x.obj(['Separation', 'PANTONE 806 C', 'DeviceRGB', { FunctionType: 2, Domain: [0, 1], C0: [1, 1, 1], C1: [1, .2, .6], N: 1 }]);
    p.node.set(N.of('Resources'), x.obj({ XObject: im, ColorSpace: { S: spot } })); p.node.set(N.of('Contents'), x.register(x.flateStream(`q 0 0 0 rg 0 0 9 9 re f 1 0 0 RG 0 0 9 9 re S .2 .3 .4 .5 k 1 1 2 2 re f /S cs 1 scn 3 3 4 4 re f Q q 50 0 0 50 20 20 cm /A Do Q q 50 0 0 50 80 20 cm /I Do Q ${all ? '' : 'q 50 0 0 50 20 80 cm /J Do Q'}`))); return d.save();
  }
  const decode = async () => ({ w: 8, h: 8, px: new Uint8Array(192).fill(128) }), look = async b => { const d = await PDFDocument.load(b, { updateMetadata: false }), p = d.getPage(0), res = p.node.Resources(), g = (o, k) => d.context.lookup(o.get(N.of(k))), text = Buffer.from(L.decodePDFRawStream(p.node.Contents()).decode()).toString(); return { d, p, res, g, text, im: k => g(g(res, 'XObject'), k) }; };
  let r = await X.apply(L, await sample(), { color: 'keep', x: '' }); A.equal(r.images + r.colors, 0);
  r = await X.apply(L, await sample(), { color: 'coated', x: '', decode }); A.equal(r.images, 3); A.equal(r.left, 0); A.equal(r.colors, 2); let q = await look(r.data);
  A(/ 0 0 0 1 k /.test(q.text), q.text); A(!/\brg\b|\bRG\b/.test(q.text)); A(q.text.includes('.2 .3 .4 .5 k')); A(q.text.includes('/S cs 1 scn')); // 검정은 먹 1도, CMYK와 별색은 그대로
  for (const k of ['A', 'J']) A.equal(String(q.im(k).dict.get(N.of('ColorSpace'))), '/DeviceCMYK'); near([...L.decodePDFRawStream(q.im('A')).decode().slice(0, 4)], c.cmyk(200 / 255, 30 / 255, 40 / 255).map(v => v * 255), 4, 'A');
  A.equal(String(q.im('J').dict.get(N.of('Decode'))), '[ 1 0 1 0 1 0 1 0 ]'); A.equal(P.jpeg(q.im('J').contents).n, 4); A(String(q.im('I').dict.get(N.of('ColorSpace'))).includes('DeviceCMYK'));
  // PDF/X
  for (const [x, ver, head] of [['x4', 'PDF/X-4', '1.6'], ['x1a', 'PDF/X-1a:2003', '1.4']]) {
    r = await X.apply(L, await sample(), { color: 'coated', x, title: '책 <1>', decode }); A.deepEqual(r.why, []); A.equal(Buffer.from(r.data.slice(0, 8)).toString(), `%PDF-${head}`); q = await look(r.data); const cat = q.d.catalog, oi = q.d.context.lookup(q.g(cat, 'OutputIntents').get(0)), info = q.d.context.lookup(q.d.context.trailerInfo.Info);
    A.equal(String(oi.get(N.of('S'))), '/GTS_PDFX'); A.equal(oi.get(N.of('OutputConditionIdentifier')).decodeText(), 'FOGRA39'); A(q.g(oi, 'DestOutputProfile')); A.equal(info.get(N.of('GTS_PDFXVersion')).decodeText(), ver); A.equal(info.get(N.of('Trapped')).toString(), '/False'); A.equal(q.d.context.trailerInfo.ID.size(), 2); A.equal(q.p.getTrimBox().width, 180); A.equal(q.p.getBleedBox().width, 196);
    const xmp = Buffer.from(q.g(cat, 'Metadata').contents).toString(); A(xmp.includes(ver)); A(xmp.includes('책 &lt;1&gt;')); const s = q.g(q.g(q.res, 'ColorSpace'), 'S'); A.equal(s.get(1).decodeText(), 'PANTONE 806 C'); A.equal(String(s.get(2)), '/DeviceCMYK'); if (x === 'x1a') A(!Buffer.from(r.data).toString('latin1').includes('/ObjStm'));
  }
  // 투명이 있으면 X-4는 되고 X-1a는 안 된다. 바꾸지 못한 이미지가 있어도 X-1a는 안 된다. 그때도 색은 바꾼 일반 PDF를 준다
  r = await X.apply(L, await sample({ alpha: true }), { color: 'coated', x: 'x4', decode }); A.deepEqual(r.why, []); r = await X.apply(L, await sample({ alpha: true }), { color: 'coated', x: 'x1a', decode }); A.deepEqual(r.why, ['투명한 이미지나 효과']); q = await look(r.data); A(!q.d.catalog.get(N.of('OutputIntents'))); A(X.said(r).includes('PDF/X'));
  r = await X.apply(L, await sample(), { color: 'coated', x: 'x1a', decode: async () => { throw 0; } }); A.equal(r.left, 1); A.equal(r.why.length, 1);

  // 별색 판(spot.js)을 나눈 뒤에 바꾼다. 별색 판은 이름 그대로 남고 나머지만 CMYK가 된다. 겹쳐 찍는 별색은 X-4만 된다
  const Sp = require('../app/spot.js'), neon = { p: [1, .4, .8], y: [1, 1, 0], c: [0, .8, 1] }, rule = (v, to, name) => ({ from: { k: 'rgb', v }, to, tint: true, on: true, name });
  const one = await PDFDocument.create(), pg = one.addPage([100, 100]); pg.drawRectangle({ x: 0, y: 0, width: 50, height: 50, color: L.rgb(1, 0, 0) }); pg.drawRectangle({ x: 50, y: 0, width: 50, height: 50, color: L.rgb(0, 0, 1) }); pg.drawRectangle({ x: 0, y: 50, width: 50, height: 50, color: L.rgb(0, .5, 0) }); const raw = await one.save();
  const inks = async (to, x) => { const s = await Sp.apply(L, raw, Sp.live([rule([1, 0, 0], to, 'PANTONE Test 1 C')], 'fs2', neon)), v = await X.apply(L, s.data, { color: 'uncoated', x, decode }), q = await look(v.data); return { v, q, all: q.d.context.enumerateIndirectObjects().map(o => String(o[1])).join('\n') }; };
  for (const x of ['', 'x4', 'x1a']) { const { v, q, all } = await inks({ n: 'Test 1 C', lab: [50, 60, -20] }, x); A.deepEqual(v.why, [], x); A(/Separation/.test(all), x); A(/ scn/.test(q.text)); A(!/\brg\b/.test(q.text)); A.equal((q.text.match(/ k /g) || []).length, 2); if (x) A(/\[ \/Separation \S+ \/DeviceCMYK/.test(all), x); }
  { const mix = { n: 'FM80 C10', neon: { p: .8 }, cmyk: [.1, 0, 0, 0] }, a = await inks(mix, 'x4'), b = await inks(mix, 'x1a'); A.deepEqual(a.v.why, []); A(/DeviceN/.test(a.all)); A.deepEqual(b.v.why, ['겹쳐 찍는 별색']); }

  // 작업 색은 책에 남고, 모르는 값과 옛 책은 RGB다
  const e = K.exampleBook('2026-12-28'); A(!('space' in K.clean(JSON.parse(JSON.stringify(e))))); A.equal(K.clean({ ...e, space: 'uncoated' }).space, 'uncoated'); A(!('space' in K.clean({ ...e, space: 'x' })));

  // 두 쪽 그림: 앞 글이 한 쪽 늘면 이어지는 글을 당겨 오거나 빈 쪽을 넣어 늘 마주 보게 한다
  const b = K.newBook ? K.exampleBook('2026-12-28') : null, w = b.w, items = b.parts.flatMap(p => p.items).slice(0, 3), full = (k, s) => P.make({ f: 'phx' + k, x: s === 'L' ? -3 : 0, y: -3, w: w + 3, h: b.h + 6, k });
  b.set = { ...(b.set || {}), binding: 'sewn' }; const [i1, i2] = items; i1.text = '글'; i1.pics = []; i2.text = ''; i2.pics = [full(0, 'L'), full(1, 'R')]; const T = (i, k) => `${i.id}:${k}`;
  const ok = [0, T(i2, 0), T(i2, 1), 0], cut = [T(i1, 0), T(i1, 1), T(i2, 0), T(i2, 1)]; // 1쪽은 오른쪽 면이라 2쪽(1번 자리)부터 마주 본다
  A.deepEqual(K.splits(b, ok), []); A.deepEqual(K.hold(b, ok).seq, ok); A.deepEqual(K.splits(b, cut), [2]);
  for (const s of [[T(i1, 0), T(i2, 0), T(i2, 1), T(i1, 1), 0], [T(i1, 0), T(i1, 1), T(i2, 0), T(i2, 1), T(i1, 2)], [T(i1, 0), 0, T(i2, 0), T(i2, 1)]]) { const h = K.hold(b, s); A.deepEqual(K.splits(b, h.seq), [], h.seq.join()); A.deepEqual(h.seq.filter(Boolean).sort(), s.filter(Boolean).sort()); }
  // 반대 면에 온 쪽 가득 그림은 도련이 바깥으로
  A.equal(P.turn(full(0, 'L'), 'R', w).x, 0); A.equal(P.turn(full(0, 'L'), 'L', w).x, -3); A.equal(P.turn(full(0, 'R'), 'L', w).x, -3); const free = P.make({ f: 'phz', x: 10, y: 10, w: 40, h: 40, k: 0 }); A.equal(P.turn(free, 'R', w), free);
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
