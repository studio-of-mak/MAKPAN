/* 만든 사람: 네온그린 구체가 떠다니다가 커서가 다가오면 비켜난다. 글자와 알약은 움직이지 않는다 */
(function () {
  let ball = null;
  function sprite() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.clip();
    let q = g.createRadialGradient(185, 160, 10, 256, 256, 262); q.addColorStop(0, '#e9ffe2'); q.addColorStop(.13, '#a4ff8f'); q.addColorStop(.38, '#39ff14'); q.addColorStop(.74, '#22c908'); q.addColorStop(.94, '#0d6b02'); q.addColorStop(1, '#1f9a0c'); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
    q = g.createRadialGradient(330, 400, 0, 330, 400, 190); q.addColorStop(0, '#8dff7080'); q.addColorStop(1, '#8dff7000'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); return c;
  }
  /* box 안의 canvas에 구체를 띄운다. calm()은 가운데 글자가 차지한 자리 [x, y, w, h] */
  function start(canvas, calm) {
    ball ||= sprite(); const still = matchMedia('(prefers-reduced-motion:reduce)').matches, g = canvas.getContext('2d'), mouse = { x: -1e4, y: -1e4 }; let W = 0, H = 0, list = [], raf = 0, last = 0;
    function lay() {
      const d = devicePixelRatio; W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
      const n = Math.round(Math.min(64, Math.max(20, W * H / 17000))), s = Math.sqrt(W * H); let r = 7; const rnd = () => (r = Math.imul(r, 48271) % 2147483647, (r >>> 0) % 10007 / 10007), [cx, cy, cw, ch] = calm(); list = [];
      for (let i = 0; i < n; i++) { const big = i < n * .16 ? .078 : i < n * .5 ? .044 : .021, R = s * big * (.75 + rnd() * .5); let x, y, t = 0; do { x = rnd() * W; y = rnd() * H; } while (++t < 60 && (Math.abs(x - cx - cw / 2) < cw / 2 + R * .8 && Math.abs(y - cy - ch / 2) < ch / 2 + R * .8 || list.some(b => Math.hypot(b.hx - x, b.hy - y) < (b.R + R) * .92))); list.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, R, a: rnd() * 7, b: rnd() * 7, k: .5 + rnd() }); }
      paint();
    }
    function step(t) {
      for (const b of list) {
        const dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.hypot(dx, dy) || 1, reach = b.R + 170; let ax = (b.hx + (still ? 0 : Math.sin(t * .00031 * b.k + b.a) * 26) - b.x) * .006, ay = (b.hy + (still ? 0 : Math.cos(t * .00027 * b.k + b.b) * 30) - b.y) * .006;
        if (d < reach) { const f = (1 - d / reach) ** 1.4 * 3.4; ax += dx / d * f; ay += dy / d * f; } b.vx = (b.vx + ax) * .9; b.vy = (b.vy + ay) * .9;
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = (a.R + b.R) * .96 - d; if (over > 0) { const m = a.R * a.R, n = b.R * b.R, f = over * .035, u = dx / d * f, v = dy / d * f; a.vx -= u * 2 * n / (m + n); a.vy -= v * 2 * n / (m + n); b.vx += u * 2 * m / (m + n); b.vy += v * 2 * m / (m + n); } }
      for (const b of list) { b.x += b.vx; b.y += b.vy; }
    }
    function paint() { const d = devicePixelRatio; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); for (const b of list) g.drawImage(ball, b.x - b.R, b.y - b.R, 2 * b.R, 2 * b.R); }
    function frame(t) { raf = requestAnimationFrame(frame); if (!canvas.clientWidth) return; let n = Math.min(4, Math.max(1, Math.round((t - last) / 16.7))); last = t; while (n--) step(t); paint(); }
    const move = e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }, away = () => { mouse.x = mouse.y = -1e4; }, box = canvas.parentElement, watch = new ResizeObserver(lay);
    box.addEventListener('pointermove', move); box.addEventListener('pointerdown', move); box.addEventListener('pointerleave', away); watch.observe(canvas); raf = requestAnimationFrame(frame);
    return { stop() { cancelAnimationFrame(raf); watch.disconnect(); box.removeEventListener('pointermove', move); box.removeEventListener('pointerdown', move); box.removeEventListener('pointerleave', away); }, get list() { return list; } };
  }
  window.HKMaker = { start };
})();
