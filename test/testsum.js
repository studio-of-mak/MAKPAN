// 요약 문장의 숫자를 계획과 따로 세어 맞춰 본다
const H = require('../app/impose.js'), A = require('assert');
const P = id => H.PAPERS.find(q => q.id === id), say = (pid, n, w, h, more) => { const q = P(pid), raw = { binding: 'perfect', paperW: q.w, paperH: q.h, digital: q.group !== '국전 계열', direction: 'ltr', thick: .1, duplex: true, arrange: 'repeat', flip: 'long', ...more }, r = H.auto(raw, n, w, h), p = H.plan(r.o, n, w, h); return [H.describe(p, r.o, q.name), p, r.o]; };
for (const [t, ...a] of [['한 벌', 'sra4', 84, 148, 210], ['여러 벌', 'sra3', 84, 105, 148], ['섞임', 'guk1', 68, 148, 210], ['섞임2', 'guk1', 65, 26, 37], ['돈땡', 'guk1', 68, 182, 257], ['돈땡 강제', 'guk1', 64, 148, 210, { turn: true }], ['중철', 'a4', 16, 148, 210, { binding: 'saddle' }],
  ['낱장', 'a3', 1, 90, 50, { binding: 'nup', duplex: false }], ['낱장 여러 종류', 'a3', 6, 90, 50, { binding: 'nup' }], ['낱장 쌓기', 'a3', 60, 90, 50, { binding: 'nup', arrange: 'stack' }]]) {
  const [s, p, o] = say(...a); console.log(t, '|', s, '|', p.sheets.map(q => q.up).join(), p.plates);
  const m = s.match(/(\d+)권에 모두 (\d+)장/); if (m) { const k = o.turn ? 2 : 1; for (const q of p.sheets) A.equal(+m[1] % (q.up * k), 0); A.equal(+m[2], p.sheets.reduce((x, q) => x + m[1] / (q.up * k), 0)); }
}
