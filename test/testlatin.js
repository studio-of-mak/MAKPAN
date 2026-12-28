const L = require('pdf-lib'), A = require('assert'), N = require('../app/latin.js'), H = require('../app/impose.js');
(async () => {
  const d = await L.PDFDocument.create(), f = await N.embed(L, d), h = await d.embedFont(L.StandardFonts.Helvetica);
  for (const t of ['0123456789', 'SIG 1  P 1-16 A', 'x-y (z)']) A(Math.abs(f.widthOfTextAtSize(t, 100) - h.widthOfTextAtSize(t, 100)) < .5, t); // 너비가 Helvetica와 같다
  A.equal(f.encodeText('A–€가').asString(), '4196803f');
  for (const b of [await H.sample(L, 2), await H.sampleCover(L)]) { const q = await L.PDFDocument.load(b); let n = 0; for (const [, o] of q.context.enumerateIndirectObjects()) { const g = o instanceof L.PDFDict && o.get(L.PDFName.of('BaseFont')); if (g) { n++; A.equal(g.asString(), '/HKLATN+HKLatin'); } } A.equal(n, 1); }
  console.log('라틴 글꼴 ok');
})().catch(e => { console.error(e); process.exit(1); });
