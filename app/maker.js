/* 만든 사람: 크기가 같은 네온그린 점이 가운데 띠에 모여 떠다니고, 커서가 다가오면 비켜난다 */
(function () {
  /* 가장자리가 번지는 점. 빛 반사는 넣지 않는다 */
  function sprite(d) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = d; const h = d / 2, q = g.createRadialGradient(h, h, 0, h, h, h);
    q.addColorStop(0, '#5cff3b'); q.addColorStop(.5, '#39ff14'); q.addColorStop(.66, '#2ff00bd9'); q.addColorStop(.82, '#29e00559'); q.addColorStop(1, '#29e00500'); g.fillStyle = q; g.fillRect(0, 0, d, d); return c;
  }
  function start(canvas) {
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches, g = canvas.getContext('2d'), mouse = { x: -1e4, y: -1e4 }, box = canvas.parentElement; let W = 0, H = 0, R = 0, ball, list = [], raf = 0, last = 0;
    function lay() {
      const d = devicePixelRatio, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === W && h === H && canvas.width === Math.round(w * d))) return; W = w; H = h; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
      R = Math.max(4, Math.min(9, Math.sqrt(W * H) * .0092)); ball = sprite(Math.ceil(R * 2.7 * d)); let s = 11; const rnd = () => (s = Math.imul(s, 48271) & 0x7fffffff, (s % 100003) / 100003), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
      const n = Math.round(Math.min(1440, W * H / (R * R) * .18)); list = Array.from({ length: n }, (_, i) => {
        const loose = i % 6 === 0, x = loose ? rnd() * W : W / 2 + bell() * W * .98, y = loose ? H / 2 + bell() * H * .95 : H * .5 + bell() * H * .66 + Math.sin(x / W * 7) * H * .04;
        return { hx: x, hy: y, x, y, vx: 0, vy: 0, a: rnd() * 7, b: rnd() * 7, k: .6 + rnd() * .8 };
      }); paint();
    }
    function step(t) {
      const reach = Math.max(90, Math.min(190, W * .16)), near = R * 1.25;
      for (const b of list) {
        const dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.hypot(dx, dy) || 1; let ax = (b.hx + (still ? 0 : Math.sin(t * .0005 * b.k + b.a) * R * 2.6) - b.x) * .007, ay = (b.hy + (still ? 0 : Math.cos(t * .00043 * b.k + b.b) * R * 2.6) - b.y) * .007;
        if (d < reach) { const f = (1 - d / reach) * 3.2; ax += dx / d * f; ay += dy / d * f; } b.vx = (b.vx + ax) * .88; b.vy = (b.vy + ay) * .88;
      }
      list.sort((a, b) => a.x - b.x);
      for (let i = 0; i < list.length; i++) { const a = list[i]; for (let j = i + 1; j < list.length; j++) { const b = list[j], dx = b.x - a.x; if (dx > near) break; const dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < near) { const f = (near - d) * .018 / d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; } } }
      for (const b of list) { b.x += b.vx; b.y += b.vy; }
    }
    function paint() { const d = devicePixelRatio, r = R * 1.35; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); for (const b of list) g.drawImage(ball, b.x - r, b.y - r, 2 * r, 2 * r); }
    function frame(t) { raf = requestAnimationFrame(frame); if (!canvas.clientWidth) return; let n = Math.min(3, Math.max(1, Math.round((t - last) / 16.7))); last = t; while (n--) step(t); paint(); }
    const move = e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, away = () => { mouse.x = mouse.y = -1e4; }, watch = new ResizeObserver(lay);
    box.addEventListener('pointermove', move); box.addEventListener('pointerdown', move); box.addEventListener('pointerleave', away); watch.observe(canvas); lay(); for (let i = 0; i < 40; i++) step(0); raf = requestAnimationFrame(frame);
    return { stop() { cancelAnimationFrame(raf); watch.disconnect(); box.removeEventListener('pointermove', move); box.removeEventListener('pointerdown', move); box.removeEventListener('pointerleave', away); } };
  }
  window.HKMaker = { start };
})();
