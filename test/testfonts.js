/* 글꼴 이름 읽기와 ttc에서 하나 꺼내기. node test/testfonts.js [글꼴 폴더] */
const A = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), root = path.join(__dirname, '..'), F = require('../app/fontfile.js');
A.equal(fs.readFileSync(root + '/app/fontfile.js', 'utf8'), fs.readFileSync(root + '/mac/app/fontfile.js', 'utf8'), '두 fontfile.js가 다릅니다');
const load = f => { const s = fs.readFileSync(root + '/app/vendor/fonts.js', 'utf8'), m = {}; new Function('window', 'self', 'globalThis', s + '\n;Object.assign(arguments[3], typeof HK_FONTS === "undefined" ? window.HK_FONTS : HK_FONTS)')(m, m, m, f); return f; };
const read = b => async (o, n) => b.subarray(o, o + n);
/* 글꼴 둘을 ttc 하나로 묶는다 */
function ttc(list) {
  const head = Buffer.alloc(12 + list.length * 4); head.write('ttcf'); head.writeUInt32BE(0x10000, 4); head.writeUInt32BE(list.length, 8); let at = head.length; const parts = [head];
  list.forEach((b, i) => { while (at % 4) { parts.push(Buffer.alloc(1)); at++; } head.writeUInt32BE(at, 12 + i * 4); const c = Buffer.from(b), n = c.readUInt16BE(4); for (let k = 0; k < n; k++) { const r = 12 + k * 16 + 8; c.writeUInt32BE(c.readUInt32BE(r) + at, r); } parts.push(c); at += c.length; }); return Buffer.concat(parts);
}
(async () => {
  const H = load({}), nm = Buffer.from(H.nm, 'base64'), pl = Buffer.from(H.pl, 'base64'), [a] = await F.info(read(nm)), [b] = await F.info(read(pl));
  A(a.ko && b.ko); A(/나눔명조|Nanum/.test(a.family)); A(a.usable && !a.vari);
  const T = ttc([nm, pl]), two = await F.info(read(T)); A.equal(two.length, 2); A.equal(two[0].ps, a.ps); A.equal(two[1].ps, b.ps);
  const out = Buffer.from(F.pull(T, 1)), [c] = await F.info(read(out)); A.equal(c.ps, b.ps); A.equal(F.pull(nm), nm);
  A.deepEqual(await F.info(read(Buffer.from('not a font at all'))), []); A.deepEqual(await F.info(read(T.subarray(0, 40))), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hkf-')); fs.mkdirSync(dir + '/sub'); fs.writeFileSync(dir + '/a.ttf', nm); fs.writeFileSync(dir + '/sub/b.ttc', T); fs.writeFileSync(dir + '/x.txt', 'x'); fs.writeFileSync(dir + '/bad.otf', 'broken');
  const S = require('../mac/app/fontdir.js')({ home: '/', dirs: [dir, '/no/such'] }), l = await S.list(); A.equal(l.length, 2, '같은 글꼴은 한 번만'); const q = l.find(f => f.ps === b.ps); A.equal((await F.info(read(Buffer.from(await S.read(q.id)))))[0].ps, b.ps); await A.rejects(S.read('../etc/passwd'));
  fs.rmSync(dir, { recursive: true });
  if (process.argv[2]) { const R = require('../mac/app/fontdir.js')({ home: '/', dirs: [process.argv[2]] }), t = Date.now(), all = await R.list(); console.log(all.length, '개', Date.now() - t, 'ms', all.slice(0, 5)); }
  console.log('fonts ok', a.family, b.family, b.style);
})().catch(e => { console.error(e); process.exit(1); });
