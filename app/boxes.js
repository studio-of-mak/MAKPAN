/* 글상자 여럿을 한꺼번에 다루는 셈. 상자는 { x, y, w, h } mm이고 받은 상자는 고치지 않는다 */
(function (root) {
  const r2 = v => Math.round(v * 100) / 100, AX = { x: 'w', y: 'h' };
  const bounds = l => { const x = Math.min(...l.map(f => f.x)), y = Math.min(...l.map(f => f.y)); return { x, y, w: Math.max(...l.map(f => f.x + f.w)) - x, h: Math.max(...l.map(f => f.y + f.h)) - y }; };
  /* how: 축(x|y)과 자리(0 앞, 1 가운데, 2 뒤). to가 없으면 고른 상자들의 바깥 테두리에 맞춘다 */
  function align(l, how, to) {
    const a = how[0], s = AX[a], k = +how[1] / 2, b = to || bounds(l); return l.map(f => ({ ...f, [a]: r2(b[a] + (b[s] - f[s]) * k) }));
  }
  /* 맨 앞과 맨 뒤 상자는 두고 사이의 빈틈을 똑같이 한다 */
  function even(l, a) {
    const s = AX[a], o = l.map((f, i) => i).sort((p, q) => l[p][a] - l[q][a] || l[p][s] - l[q][s]), out = l.map(f => ({ ...f })); if (l.length < 3) return out;
    const first = l[o[0]], last = l[o.at(-1)], gap = (last[a] - first[a] - o.slice(0, -1).reduce((n, i) => n + l[i][s], 0)) / (l.length - 1);
    let at = first[a]; for (const i of o) { out[i][a] = r2(at); at += l[i][s] + gap; } return out;
  }
  /* 상자 하나를 단 n개로 나눈다. 단이 1mm보다 좁아지면 null */
  function split(f, n, gap) { const w = (f.w - gap * (n - 1)) / n; return n < 1 || w < 1 ? null : Array.from({ length: n }, (_, k) => ({ ...f, x: r2(f.x + k * (w + gap)), w: r2(w) })); }
  /* 붙일 자리에 똑같은 상자가 있으면 5mm씩 비켜 놓는다 */
  function clear(l, all) {
    const same = (a, b) => ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) < .05); let d = 0; while (d < 100 && l.some(f => all.some(q => same(q, { ...f, x: f.x + d, y: f.y + d })))) d += 5; return l.map(f => ({ ...f, x: r2(f.x + d), y: r2(f.y + d) }));
  }
  /* 상자 idx들을 지운다. 곁 상자 번호(sb)도 따라 옮긴 새 번호를 돌려준다 */
  function drop(l, idx, sb) { const gone = new Set(idx), keep = l.map((_, i) => i).filter(i => !gone.has(i)); const out = keep.map(i => l[i]); l.splice(0, l.length, ...out); const n = keep.indexOf(sb); return n < 0 ? undefined : n; }
  const api = { bounds, align, even, split, clear, drop }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.HKBoxes = api;
})(typeof window !== 'undefined' ? window : globalThis);
