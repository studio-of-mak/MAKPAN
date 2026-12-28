// 인쇄소 사양과 견적 메일: 없는 값은 빈칸, 직접 적은 값이 먼저, 한 장짜리 PDF
const S = require('../app/spec.js'), K = require('../app/book.js'), A = require('assert'), fs = require('fs'), path = require('path');
const auto = { title: '책 제목', size: '148×210mm (A5)', pages: '64쪽 (맞춤 빈 쪽 3쪽 포함)', bind: '무선 제본', spine: '3.2mm (어림값, 제본소 확인 필요)', dir: '왼쪽 묶음', fx: '', slip: '' }, flat = R => R.flatMap(g => g[1]);
let p = S.clean(), R = S.rows(p, auto, 'perfect'), t = S.text(R), m = S.mail(R, p.mail);
for (const n of ['부수', '납기', '본문 종이', '표지 종이', '별색·후가공', '삽지']) A(t.includes(`- ${n}:\n`), n); // 모르는 값은 빈칸
A(t.includes('- 판형: 148×210mm (A5)')); A(!/undefined|null|NaN/.test(t + m.subj + m.body)); A(!m.body.includes('- 부수:')); A(/부수도 아직/.test(m.body)); A(/책등 두께/.test(m.body)); A.equal(m.subj, '[견적 문의] 책 제목, 148×210mm (A5), 본문 64쪽'); A(m.body.startsWith('안녕하세요.\n'));
p = S.clean({ v: { qty: '500부', spine: '4mm', size: '', x: '버림', paper: 3 }, mail: { to: '가나다', who: '라마 님', from: '바사', body: 7 } }); A.deepEqual(p, { v: { qty: '500부', spine: '4mm', size: '' }, mail: { to: '가나다', who: '라마 님', from: '바사' } });
R = S.rows(p, auto, 'perfect'); m = S.mail(R, p.mail); A(m.body.startsWith('가나다 라마님, 안녕하세요.')); A(m.body.includes('- 부수: 500부')); A(!/부수도 아직|책등 두께를|정확한 책등/.test(m.body)); A(m.body.endsWith('감사합니다.\n\n바사')); A(!m.body.includes('판형')); // 일부러 비운 값
A(!flat(S.rows(p, auto, 'nup')).some(r => ['spine', 'end', 'cpaper'].includes(r.k))); A(!flat(S.rows(p, auto, 'saddle')).some(r => r.k === 'spine'));
const set = (...a) => new Set(a), runs = l => l.join(); A.equal(S.inks([], runs), ''); A.equal(S.inks([{ i: 0, set: set('K') }, { i: 1, set: set() }], runs), '먹 1도'); A.equal(S.inks([{ i: 0, set: set('K') }, { i: 1, set: set('C', 'K') }], runs), '4도 (CMYK) 1쪽: 1\n나머지는 먹 1도'); A.equal(S.inks([{ i: 0, set: set('K', 'SPOT') }], runs), '먹 1도 + 별색 1도 (SPOT)');
// 저장했다 읽어도 남고, 옛 책에는 빈 사양이 생긴다
const b = K.newBook('t', 148, 210); b.press.v.qty = '10부'; b.press.mail.body = '고친 글'; const c = K.clean(JSON.parse(JSON.stringify(b))); A.deepEqual(c.press, b.press); delete b.press; A.deepEqual(K.clean(JSON.parse(JSON.stringify(b))).press, S.clean());
(async () => {
  const L = require('pdf-lib'), kit = require('@pdf-lib/fontkit'), box = {}; new Function('window', 'globalThis', 'self', fs.readFileSync(path.join(__dirname, '../app/vendor/fonts.js'), 'utf8') + ';Object.assign(window,{F:HK_FONTS})')(box, box, box); const f = ['pl', 'plb'].map(k => Buffer.from(box.F[k], 'base64'));
  const make = async v => { const o = await S.pdf(L, kit, f, S.rows(S.clean({ v }), auto, 'perfect'), { date: '2026. 12. 29.' }); return [(await L.PDFDocument.load(o)).getPageCount(), o]; };
  const [n, o] = await make({ qty: '500부', etc: '납품 전에 견본 한 권을 먼저 보고 싶습니다. '.repeat(6) }); A.equal(n, 1); if (process.argv[2]) fs.writeFileSync(process.argv[2], o);
  { // 심은 글꼴에 윤곽이 살아 있어야 한다. 줄여 심으면 빈칸으로 찍힌다
    const d = await L.PDFDocument.load(o), N = L.PDFName.of, files = d.context.enumerateIndirectObjects().map(q => q[1]).filter(q => q instanceof L.PDFDict && q.get(N('Type')) === N('FontDescriptor')).map(q => d.context.lookup(q.get(N('FontFile2')) || q.get(N('FontFile3'))));
    A.equal(files.length, 2); for (const q of files) { const g = kit.create(Buffer.from(L.decodePDFRawStream(q).decode())); for (const c of '제작사양서책목본문쪽수0123456789') A(g.glyphForCodePoint(c.codePointAt(0)).path.commands.length, `빈 글자 ${c}`); }
  }
  const [n2, o2] = await make({ etc: '긴 글입니다. '.repeat(300), fx: Array.from({ length: 60 }, (_, i) => `${i + 1}쪽: 박`).join('\n') }); A(n2 > 1 && n2 < 6, n2); if (process.argv[3]) fs.writeFileSync(process.argv[3], o2);
  A.equal((await make({ title: '' }))[0], 1); console.log('사양 ok', n2);
})().catch(e => { console.error(e); process.exit(1); });
