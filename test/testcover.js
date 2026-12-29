// 내지와 따로 넘기는 펼친 표지: 표시 없이 판만, 도련과 재단 정보. 표지 없는 책의 사양에는 표지 줄이 없다
const L = require('pdf-lib'), H = require('../app/impose.js'), S = require('../app/spec.js'), A = require('assert'), mm = v => Math.round(v / 72 * 254) / 10;
(async () => {
  const doc = await L.PDFDocument.load(await H.sampleCover(L, 148, 210)), src = H.readSource(doc, null), list = [1, 2];
  for (const bleed of [3, 0]) for (const inside of [false, true]) {
    const slots = { front: 1, back: 2, ...(inside ? { frontIn: 2, backIn: 1 } : {}) }, cover = { w: 148, h: 210, spine: 5, flap: 60, slots };
    const { o, ok } = H.auto({ binding: 'cover', noPaper: true, paperW: 0, paperH: 0, direction: 'ltr', flip: 'auto', cover, duplex: inside, turn: false, fill: false, gripper: 0, bleed, thick: .1, flat: true }, 2, 148, 210); A(ok);
    const d = await L.PDFDocument.load(await H.write(L, doc, src, list, o, H.plan(o, 2, 148, 210), '책 표지')); A.equal(d.getPageCount(), inside ? 2 : 1); A.equal(d.getTitle(), '책 표지');
    for (const p of d.getPages()) { A.equal(mm(p.getWidth()), 421 + 2 * bleed); A.equal(mm(p.getHeight()), 210 + 2 * bleed); const t = p.getTrimBox(); A.deepEqual([mm(t.x), mm(t.width), mm(t.height)], [bleed, 421, 210]); }
  }
  const R = S.rows(S.clean(), {}, 'saddle', true); A(!R.some(g => g[0] === '표지')); A(S.rows(S.clean(), {}, 'saddle', false).some(g => g[0] === '표지'));
  console.log('표지 따로 ok');
})().catch(e => { console.error(e); process.exit(1); });
