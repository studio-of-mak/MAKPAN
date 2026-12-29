// 3D 책의 단면: 종이가 처지지 않고, 층이 뒤바뀌지 않고, 넘어가는 종이가 늘 두 더미 위에 있는지
require('../app/view3d.js'); const V = globalThis.HKView3D, assert = require('assert'), mix = (a, b, t) => a + (b - a) * t;
const kinds = { 무선: (T, tl, w) => V.glued(T, tl, w, 1.9, Math.min(7, 1.2 + T * .32) * (w / 148)), 사철: (T, tl, w) => V.glued(T, tl, w, 1.15, Math.min(7, 1.2 + T * .32) * (w / 148)), 중철: V.folded, 낱장: V.loose };
/* x 자리의 높이. 책등 가까이 말린 곳은 높이가 여럿이라 바깥쪽에서만 잰다 */
const at = (c, x) => { for (let i = c.x.length - 1; i; i--) { const [a, b] = [c.x[i - 1], c.x[i]]; if ((x - a) * (x - b) <= 0 && a !== b) return mix(c.h[i - 1], c.h[i], (x - a) / (b - a)); } return null; };
let n = 0;
for (const [name, book] of Object.entries(kinds)) for (const w of [120, 148, 210]) for (const [T, leaves] of name === '중철' ? [[.4, 4], [1.2, 12], [3, 30]] : [[.12, 2], [1.2, 12], [4.2, 42], [10, 100], [25, 250]]) {
  for (let k = 0; k <= leaves; k += .25) { // 넘기는 도중의 두께까지
    const tl = T * k / leaves, tr = T - tl, G = book(T, tl, w), say = `${name} ${w}mm 책등 ${T}mm ${k}/${leaves}장`;
    for (const [side, q] of [['left', tl], ['right', tr]]) { if (q < 1e-4) continue; let under = null;
      for (let i = 0; i <= 8; i++) { const c = G[side](q * i / 8); n++;
        if (name !== '중철') assert(Math.min(...c.h) > Math.min(c.h[0], c.h.at(-1)) - .3, `${say} ${side} ${i}층이 처짐`);
        assert(Math.max(...c.h) < Math.max(c.h[0], c.h.at(-1)) + 8, `${say} ${side} ${i}층이 솟음`);
        if (under) for (const f of [.2, .4, .6, .8, .97]) { const x = w * f * (side === 'left' ? -1 : 1), a = at(c, x), b = at(under, x); if (a !== null && b !== null) assert(a > b - .03, `${say} ${side} ${i}층이 아래층 밑으로 들어감`); }
        under = c; } }
  }
  for (const lo of [0, 1, Math.floor(leaves / 2), leaves - 1]) for (let u = 0; u <= 1.0001; u += .05) { const tl = T * (lo + u) / leaves, tr = T - tl, G = book(T, tl, w), A = G.right(tr), B = G.left(tl), c = V.lifting(A, B, Math.min(1, u), .55, w);
    for (let i = 1; i < c.x.length; i++) { const x = c.x[i], y = x > A.x[0] ? at(A, x) : x < B.x[0] ? at(B, x) : null; n++; if (y !== null) assert(c.h[i] > y - .01, `${name} ${w}mm 책등 ${T}mm ${lo}장 ${u.toFixed(2)}: 넘어가는 종이가 더미를 ${(y - c.h[i]).toFixed(2)}mm 뚫음`); } }
}
// 삽지: 곡선 위 자리 찾기가 점과 맞고, 더미 위에 띄운 삽지가 더미 밑으로 들어가지 않는지
for (const [name, book] of Object.entries(kinds)) for (const w of [120, 148]) for (const T of name === '중철' ? [.4, 1.2] : [.12, 1.2, 10]) for (const k of [.25, .5, .75]) {
  const G = book(T, T * k, w), A = G.right(T * (1 - k)), B = G.left(T * k);
  for (const c of [A, B]) for (let i = 0; i <= 40; i++) { const [x, h] = V.along(c, c.s[i]); assert(Math.abs(x - c.x[i]) < 1e-9 && Math.abs(h - c.h[i]) < 1e-9, `${name} 자리 찾기 ${i}`); }
  for (const [c, d] of [[A, .1], [B, -.1]]) for (let s = w * .05; s <= w; s += w / 37) { const [x, h, a] = V.along(c, s), px = x - Math.sin(a) * d, ph = h + Math.cos(a) * d, y = at(c, px); n++; if (y !== null) assert(ph > y, `${name} ${w}mm ${T}mm 삽지가 더미 밑으로 들어감 (${s.toFixed(1)}mm)`); }
}
console.log('3D 단면', n, '곳 통과');
