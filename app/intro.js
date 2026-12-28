/* 시작 화면: 인쇄판의 쪽처럼 앉힌 토막과 곧은 가는 선으로 그린 ‘막판’. 네온그린 점 하나가 선을 타고 다니면, 지나간 자리의 선과 토막이
   가로세로로 미끄러져 흐트러졌다가 제자리에 앉는다. 글자는 직접 그린 것이다. h는 가는 선 [x1, y1, x2, y2], b는 토막 [가운데 x, 가운데 y, 너비, 높이] */
(function (root) {
  const W0 = 216, H0 = 264, LETTERS = [
    { h: [[9, 36, 57, 36], [9, 36, 9, 132], [57, 36, 57, 132], [9, 132, 57, 132], [87, 0, 87, 156], [87, 84, 108, 84], [9, 180, 87, 180], [87, 180, 87, 252]],
      b: [[9, 48, 18, 24], [9, 74, 18, 24], [57, 120, 18, 24], [33, 132, 18, 12], [87, 58, 18, 24], [87, 84, 18, 24], [87, 110, 18, 24], [108, 84, 9, 24], [9, 180, 18, 12], [29, 180, 18, 12], [87, 214, 18, 24], [87, 240, 18, 24]] },
    { h: [[120, 36, 180, 36], [135, 36, 135, 132], [165, 36, 165, 132], [120, 132, 180, 132], [201, 0, 201, 156], [201, 84, 222, 84], [129, 180, 129, 252], [129, 252, 207, 252]],
      b: [[135, 94, 18, 24], [135, 120, 18, 24], [165, 48, 18, 24], [165, 74, 18, 24], [129, 36, 18, 12], [171, 132, 18, 12], [201, 12, 18, 24], [201, 84, 18, 24], [201, 110, 18, 24], [201, 136, 18, 24], [222, 84, 9, 24], [129, 192, 18, 24], [167, 252, 18, 12], [187, 252, 18, 12], [207, 252, 18, 12]] },
  ];
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
  /* 흐트러진 자세들: [가로로 미는 폭, 세로로 미는 폭, 결]. 마지막은 그린 모양 그대로 */
  const POSES = [[.16, .2, 1], [.1, .16, 4.2], [.2, .1, 7.7], [0, 0, 0]], CUES = [[.35, 1.1], [1.2, 1.95], [2.05, 2.85]], END = 3.5;
  /* 점이 멈추는 자리. 마지막은 낱말의 마침표 */
  const STOPS = [[9, 36], [87, 180], [165, 132], [222, 258]];
  /* 가로 자리는 가로로만, 세로 자리는 세로로만 밀려 선이 늘 곧다. 토막은 선에서 떨어지지 않는다 */
  function shifted(l, x, y, n) { const [a, b, k] = POSES[n]; return [x + W0 * a * Math.sin(x * .19 + l * 2 + k), y + H0 * (b * Math.sin(y * .033 + l * 2.6 + k * 2) + b * .35 * Math.sin(y * .11 + l + k))]; }
  function warp(l, t) { return (x, y) => { let q = shifted(l, x, y, 0); CUES.forEach(([a, b], n) => { const lag = ((l * 114 + 60) / 230) * .3 * (b - a), k = ease((t - a - lag) / ((b - a) * .7)); if (k) { const z = shifted(l, x, y, n + 1); q = [mix(q[0], z[0], k), mix(q[1], z[1], k)]; } }); return q; }; }
  /* box: [왼쪽, 위, 배율] */
  function draw(g, [x0, y0, z], t, o = {}) {
    const grow = o.still ? 1 : ease((t + .05) / .6), away = o.still ? 0 : 1 - ease((t - CUES[2][0]) / .75), X = v => x0 + v * z, Y = v => y0 + v * z; g.lineCap = 'square'; g.strokeStyle = g.fillStyle = o.ink || '#fff'; g.lineWidth = Math.max(1, 1.35 * z);
    LETTERS.forEach((L, l) => { const P = warp(l, t);
      g.beginPath(); for (const [a, b, c, d] of L.h) { const p = P(a, b), q = P(c, d); g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(mix(p[0], q[0], grow)), Y(mix(p[1], q[1], grow))); } g.stroke();
      for (const [x, y, w, h] of L.b) { const p = P(x, y), k = (1 + .6 * away * Math.sin(x * 3 + y + t * 1.6)) * grow, W = h > w ? w : w * k, H = h > w ? h * k : h; g.fillRect(X(p[0] - W / 2), Y(p[1] - H / 2), W * z, H * z); } });
    /* 재단선: 글자가 자리에 앉을 때 나타난다 */
    const c = o.still ? 1 : ease((t - CUES[2][0] - .5) / .5); if (c) { g.globalAlpha = c * .6; g.lineCap = 'butt'; g.lineWidth = Math.max(1, .8 * z); g.beginPath(); for (const [x, y, i, j] of [[-8, -8, -1, -1], [W0 + 16, -8, 1, -1], [-8, H0 + 8, -1, 1], [W0 + 16, H0 + 8, 1, 1]]) { g.moveTo(X(x), Y(y + j * 4)); g.lineTo(X(x), Y(y + j * (4 + 12 * c))); g.moveTo(X(x + i * 4), Y(y)); g.lineTo(X(x + i * (4 + 12 * c)), Y(y)); } g.stroke(); g.globalAlpha = 1; }
    /* 점은 가로로 먼저, 이어서 세로로 가며 선을 타는 것처럼 움직인다 */
    let p = STOPS[0]; const seat = i => i === 3 ? STOPS[3] : warp(i === 2 ? 1 : 0, t)(...STOPS[i]); p = seat(0); CUES.forEach(([a, b], i) => { const k = (t - a) / (b - a); if (k > 0) { const n = seat(i + 1); p = [mix(p[0], n[0], ease(k / .55)), mix(p[1], n[1], ease((k - .45) / .55))]; } }); if (o.still) p = STOPS[3];
    g.fillStyle = '#39ff14'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 7.5 * z * (o.still ? 1 : ease(t / .3)), 0, 7); g.fill();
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
        const z = Math.min(W * .5 / W0, H * .6 / H0); draw(g, [(W - (W0 + 8) * z) / 2, (H - H0 * z) / 2, z], t); requestAnimationFrame(frame);
      })(from);
    });
  }
  root.HKIntro = { play, draw, END };
})(window);
