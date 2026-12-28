/* 시작 화면: 획으로 만든 ‘막판’ 위를 네온그린 점이 옮겨 다니고, 점을 따라 글자가 휘고 뒤집혔다가 돌아온다.
   글자 뼈대는 직접 그린 것이다. 한 글자는 1×1 칸이고, 점 [x, y] 또는 다른 두 점 사이의 자리 { a, b, t } */
(function (root) {
  const at = (a, b, t) => ({ a, b, t });
  const LETTERS = [
    { p: [[.06, .08], [.52, .08], [.52, .47], [.06, .47], [.76, 0], [.76, .56], at(4, 5, .48), [1, .27], [.14, .68], [.78, .68], [.78, 1.02]], s: [[0, 1, 2, 3, 0, 1], [4, 5], [6, 7], [8, 9, 10]] },
    { p: [[.02, .08], [.6, .08], [.02, .47], [.6, .47], at(0, 1, .28), at(2, 3, .28), at(0, 1, .72), at(2, 3, .72), [.78, 0], [.78, .56], at(8, 9, .48), [1.02, .27], [.16, .66], [.16, 1], [.84, 1]], s: [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13, 14]] },
  ];
  const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
  /* 자세: 흔들림, 기울기, 가로와 세로 늘림(음수는 뒤집힘) */
  const POSES = [[{ j: .13, k: -.18, x: .92, y: .9 }, { j: .13, k: .16, x: .9, y: 1.04 }], [{ j: .05, k: .3, x: .72, y: 1.42 }, { j: .09, k: -.1, x: -1.16, y: .8 }], [{ j: .1, k: -.12, x: 1.12, y: -.86 }, { j: .05, k: .26, x: .74, y: 1.4 }], [{ j: .035, k: -.05, x: 1, y: 1 }, { j: .035, k: .04, x: 1, y: 1 }]];
  const CUES = [[.3, 1.05], [1.15, 1.95], [2.05, 2.9]], END = 3.5;
  function posed(l, i, n) { const [x, y] = LETTERS[l].p[i], q = POSES[n][l], s = l * 40 + i + n * 97, u = x - .52 + (hash(s) - .5) * 2 * q.j, v = y - .52 + (hash(s + .5) - .5) * 2 * q.j; return [.52 + u * q.x + v * q.k, .52 + v * q.y]; }
  function nodes(l, t) {
    const L = LETTERS[l].p, out = L.map((p, i) => { if (!Array.isArray(p)) return null; let q = posed(l, i, 0); CUES.forEach(([a, b], n) => { const lag = (hash(i * 3 + l * 11 + n) * .5 + (l === n % 2 ? 0 : .12)) * (b - a), k = ease((t - a - lag * .6) / ((b - a) * .62)); if (k) { const z = posed(l, i, n + 1); q = [mix(q[0], z[0], k), mix(q[1], z[1], k)]; } }); return q; });
    L.forEach((p, i) => { if (!out[i]) out[i] = [0, 1].map(k => mix(out[p.a][k], out[p.b][k], p.t)); }); return out;
  }
  const DOTS = [[0, 0], [0, 2], [0, 4], [0, 7], [0, 8], [0, 10], [1, 0], [1, 3], [1, 5], [1, 6], [1, 8], [1, 11], [1, 12], [1, 14]];
  /* box: [왼쪽, 위, 한 글자 크기, 글자 사이] */
  function draw(g, [x0, y0, S, gap], t, o = {}) {
    const N = [nodes(0, t), nodes(1, t)], P = (l, i) => [x0 + l * (S + gap) + N[l][i][0] * S, y0 + N[l][i][1] * S], grow = o.still ? 1 : ease((t + .05) / .4);
    g.lineWidth = S * (o.weight || .135); g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'butt'; g.strokeStyle = o.ink || '#fff';
    LETTERS.forEach((L, l) => (o.only === undefined || o.only === l) && L.s.forEach(s => { g.beginPath(); s.forEach((i, k) => { const p = P(l, i); if (!k) return g.moveTo(...p); const q = P(l, s[k - 1]); g.lineTo(mix(q[0], p[0], grow), mix(q[1], p[1], grow)); }); g.stroke(); }));
    g.fillStyle = '#39ff14'; const r = S * (o.dot || .043);
    DOTS.forEach((q, d) => { if (o.only !== undefined && o.only !== q[0]) return; const seat = n => DOTS[(d * [1, 3, 9, 1][n] + [0, 5, 2, 0][n]) % DOTS.length]; let p = P(...seat(0)); CUES.forEach(([a, b], n) => { const k = ease((t - a - d / DOTS.length * .22) / (b - a - .22)); if (k) { const z = P(...seat(n + 1)); p = [mix(p[0], z[0], k), mix(p[1], z[1], k)]; } }); g.beginPath(); g.arc(p[0], p[1], r * (o.still ? 1 : ease((t - d * .012) / .25)), 0, 7); g.fill(); });
  }
  /* 화면을 덮고 한 번 보여 준다. 누르거나 아무 키나 치면 바로 끝난다 */
  function play() {
    return new Promise(done => {
      const c = document.createElement('canvas'), g = c.getContext('2d'), from = performance.now(); let over = 0; c.id = 'intro'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
      const stop = () => { over ||= performance.now(); }, key = e => { e.preventDefault(); e.stopPropagation(); stop(); }; c.addEventListener('pointerdown', stop); addEventListener('keydown', key, true);
      (function frame(now) {
        const t = Math.max(0, (now - from) / 1000), d = devicePixelRatio, W = innerWidth, H = innerHeight; if (t > END) stop(); const f = over ? (now - over) / 380 : 0;
        if (f >= 1 || t > END + 3) { removeEventListener('keydown', key, true); c.remove(); return done(); }
        if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); c.style.opacity = f > 0 ? 1 - f : 1;
        const S = Math.min(W * .3, H * .46), gap = S * .24; draw(g, [(W - 2 * S - gap) / 2, (H - S) / 2, S, gap], t); requestAnimationFrame(frame);
      })(from);
    });
  }
  root.HKIntro = { play, draw, END };
})(window);
