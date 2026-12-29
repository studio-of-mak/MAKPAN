const R = require('../app/riso.js'), K = require('../app/book.js'), H = require('../app/impose.js'), as = require('assert'), hex = n => R.INKS.find(i => i.name === n).hex;
const set = (...n) => n.map(hex).map(R.rgbOf), near = (a, b, d = .06) => a.every((v, i) => Math.abs(v - b[i]) <= d);
{ // 색 나누기
  const I = set('Black', 'Blue', 'Fluorescent Pink', 'Yellow');
  as.ok(near(R.split([1, 1, 1], I), [0, 0, 0, 0], 1e-9)); as.ok(near(R.split([0, 0, 0], I), [1, 0, 0, 0], .01)); as.ok(near(R.split([.5, .5, .5], I), [.5, 0, 0, 0], .01));
  I.forEach((k, i) => { if (i) as.ok(near(R.split(k, I), I.map((_, j) => +(i === j)), .08), `잉크 색 그대로 ${i} ${R.split(k, I)}`); });
  for (const t of [[.9, .5, .4], [.4, .6, .5], [.95, .85, .3], [.45, .3, .6]]) as.ok(near(R.mix(I, R.split(t, I)), t, .08), `${t} → ${R.mix(I, R.split(t, I))}`);
  as.ok(near(R.split([.3, .3, .3], [R.rgbOf(hex('Blue'))]), [.7], 1e-6)); const tone = R.split([0, 0, 0], I, { mode: 'tone' }); as.ok(tone[0] === 1 && tone.every(v => v >= .75)); console.log('색 나누기 ok');
}
{ // 화소를 판으로: 흰색은 비고, 자리 밖은 건드리지 않고, 농도 한도를 지킨다
  const W = 6, px = new Uint8ClampedArray(W * 2 * 4).fill(255); for (let x = 1; x < 5; x++) px.set([0, 0, 0, 255], x * 4); const out = [new Uint8Array(12), new Uint8Array(12)]; R.separate(px, W, [2, 0, 6, 2], R.table([hex('Black'), hex('Fluorescent Pink')], { key: true, cap: 85 }), out);
  as.deepEqual([...out[0]], [0, 0, 217, 217, 217, 0, 0, 0, 0, 0, 0, 0]); as.ok(out[1].every(v => !v));
  const o = R.overprint([{ p: new Uint8Array([255, 255, 0, 0]), hex: '#ffe800' }, { p: new Uint8Array([0, 255, 255, 0]), hex: '#0078bf' }], 4, 1); as.deepEqual([...o.slice(0, 16)], [255, 232, 0, 255, 0, 109, 0, 255, 0, 120, 191, 255, 255, 255, 255, 255]); console.log('판과 곱하기 ok');
}
{ // 돌려 앉힌 뒷면의 자리, 인쇄 가능 영역
  const base = { binding: 'saddle', sheetPages: 4, nest: 4, direction: 'ltr', bleed: 3, spineGap: 0, creep: 0, paperW: 420, paperH: 297, gripper: 0, turn: false, fill: false, duplex: true, arrange: 'repeat', flip: 'long' }, sh = H.plan(base, 4, 148, 210).sheets[0], back = sh.sides[1]; as.ok(sh.tumble);
  const a = R.rects(sh, back, 1, sh.W, sh.H), b = R.rects({ ...sh, tumble: false }, back, 1, sh.W, sh.H); a.forEach((q, i) => as.ok(near(q, [sh.W - b[i][2], sh.H - b[i][3], sh.W - b[i][0], sh.H - b[i][1]], 1))); // 반올림 한 칸까지
  as.equal(R.spill(sh, 404, 281).over, false); as.equal(R.spill(sh, 290, 200).over, true); console.log('자리 ok');
}
{ // 저장: 옛 책은 종류만 하나 늘고, 지운 종류는 돌아오지 않고, 이상한 값은 버린다
  const old = K.newBook('t', 148, 210); delete old.riso; old.kinds = old.kinds.filter(k => k.name !== '리소'); const c = K.clean(JSON.parse(JSON.stringify(old))); as.equal(c.riso, null); as.equal(c.kinds.filter(k => k.name === '리소').length, 1);
  c.kinds = c.kinds.filter(k => k.name !== '리소'); as.ok(!K.clean(JSON.parse(JSON.stringify(c))).kinds.some(k => k.name === '리소'));
  const it = c.parts[1].items[1].id, bad = R.clean({ inks: [{ id: 'a', name: '<b>', hex: 'red' }, { id: 'a' }, { id: 'B!' }, { id: 'b', name: 'x', hex: '#112233' }], base: ['zz', 'b'], pages: [{ t: `${it}:3`, inks: ['b', 'b', 'q'] }, { t: 'cover:front', inks: ['a'] }, { t: '../x', inks: ['a'] }, { t: 2, inks: [] }], cap: 3, dpi: 9999, aw: 'x' });
  as.deepEqual(bad.inks.map(i => i.id), ['a', 'b']); as.equal(bad.inks[0].hex, '#000000'); as.deepEqual(bad.base, ['b']); as.deepEqual(bad.pages, [{ t: `${it}:3`, inks: ['b'] }, { t: 'cover:front', inks: ['a'] }]); as.deepEqual([bad.cap, bad.dpi, bad.aw], [100, 300, 404]); as.deepEqual(R.clean(bad), bad); as.deepEqual(R.clean({}), R.fresh());
  // 원고 쪽이 늘면 정해 둔 잉크도 그 쪽을 따라간다
  const b = K.clean({ ...c, riso: bad }); K.growPlan(b, K.planSeq(b).indexOf(`${it}:1`)); as.equal(b.riso.pages[0].t, `${it}:4`); console.log('저장 ok');
}
{ const f = R.fresh(), v = show => R.clean({ ...f, show }).show; as.deepEqual([f.show, v(false), v(true), v('x')], ['', false, true, '']); console.log('인쇄판에 보이기 ok'); }
