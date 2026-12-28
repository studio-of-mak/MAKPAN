const as = require('assert'), fs = require('fs/promises'), os = require('os'), path = require('path'), make = require('../mac/app/swatch.js');
(async () => {
  const T = await fs.mkdtemp(path.join(os.tmpdir(), 'sw-')), from = path.join(T, 'swatches'), data = path.join(T, 'data'); await fs.mkdir(from);
  as.deepEqual(await make({ from, data }).list(), []); // 견본 없이 만든 앱
  const put = (v, chips) => Promise.all([fs.writeFile(path.join(from, 'a.ai'), v), fs.writeFile(path.join(from, 'swatches.json'), JSON.stringify({ libs: [{ name: '가', file: 'a.ai', chips }, { name: '나쁨', file: '../x.ai', chips }] }))]);
  await put('하나', [{ n: 'x' }]); let s = make({ from, data }); as.equal((await s.list()).length, 1); as.equal(String(await s.file('a.ai')), '하나'); as.equal(await s.file('../x.ai'), null); as.equal(await s.file('swatches.json'), null);
  s = make({ from: path.join(T, '없음'), data }); as.equal((await s.list())[0].name, '가'); as.equal(String(await s.file('a.ai')), '하나'); // 견본이 없는 설치 파일로 바꿔도 남는다
  await put('둘', [{ n: 'y' }]); s = make({ from, data }); as.equal((await s.list())[0].chips[0].n, 'y'); as.equal(String(await s.file('a.ai')), '둘');
  await fs.rm(T, { recursive: true }); console.log('담아 준 견본 ok');
})().catch(e => { console.error(e); process.exit(1); });
