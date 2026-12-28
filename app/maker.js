/* 만든 사람: 네온그린 알갱이가 가운데 띠에 모여 떠다닌다. 커서가 다가오면 끝까지 버티다 미끄러져 비켜나고, 검은 사각형은 끌어서 옮긴다 */
(function () {
  const SPOT = 'makpan-maker', MANY = 5;

  /* ---------- 그리기 ----------
     알갱이마다 자리 x, y와 늘어난 방향·정도 ex, ey를 받는다. WebGL이 없으면 2D로 그린다 */
  const VERT = `attribute vec4 p;uniform vec2 box;uniform float d,r;varying vec2 dir,ab;varying float half_;
void main(){float e=length(p.zw);dir=e>.001?p.zw/e:vec2(1.,0.);ab=vec2(r*(1.+e),r/sqrt(1.+e));half_=ab.x+1.;gl_Position=vec4(p.x/box.x*2.-1.,1.-p.y/box.y*2.,0.,1.);gl_PointSize=2.*half_*d;}`;
  const FRAG = `precision mediump float;varying vec2 dir,ab;varying float half_;
void main(){vec2 q=(gl_PointCoord*2.-1.)*half_;q=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));float a=smoothstep(-.35,.75,(1.-length(q/ab))*ab.y);gl_FragColor=vec4(.224,1.,.078,1.)*a;}`;
  function glPen(canvas) {
    const g = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' }); if (!g) return null; let box, dd, rr;
    function ready() {
      const pr = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); g.attachShader(pr, o); }
      g.bindAttribLocation(pr, 0, 'p'); g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) return; g.useProgram(pr);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      box = g.getUniformLocation(pr, 'box'); dd = g.getUniformLocation(pr, 'd'); rr = g.getUniformLocation(pr, 'r');
    }
    ready();
    return { ready, draw(a, W, H, d, r) { if (g.isContextLost()) return; g.viewport(0, 0, canvas.width, canvas.height); g.uniform2f(box, W, H); g.uniform1f(dd, d); g.uniform1f(rr, r); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.bufferData(g.ARRAY_BUFFER, a, g.DYNAMIC_DRAW); g.drawArrays(g.POINTS, 0, a.length / 4); } };
  }
  function flatPen(canvas) {
    const g = canvas.getContext('2d');
    return { ready() {}, draw(a, W, H, d, r) {
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#39ff14'; g.beginPath();
      for (let i = 0; i < a.length; i += 4) { const e = Math.hypot(a[i + 2], a[i + 3]), t = e > .001 ? Math.atan2(a[i + 3], a[i + 2]) : 0, l = r * (1 + e); g.moveTo(a[i] + Math.cos(t) * l, a[i + 1] + Math.sin(t) * l); g.ellipse(a[i], a[i + 1], l, r / Math.sqrt(1 + e), t, 0, 7); } g.fill();
    } };
  }

  /* ---------- 사각형 옮기기 ----------
     자리는 왼쪽 %와 가운데에서 떨어진 cqw로 적어, 창 크기가 바뀌어도 글자와의 관계가 이어진다 */
  function tags(box, signal, held) {
    const list = [...box.querySelectorAll('#does li')], back = document.createElement('button'); let spot = {};
    try { const v = JSON.parse(localStorage.getItem(SPOT)); if (v && typeof v === 'object') for (const [k, q] of Object.entries(v)) if (Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)) spot[k] = q; } catch { /* 처음 자리에서 시작한다 */ }
    back.type = 'button'; back.id = 'mkback'; back.textContent = '제자리로'; box.append(back);
    const keep = () => { try { if (Object.keys(spot).length) localStorage.setItem(SPOT, JSON.stringify(spot)); else localStorage.removeItem(SPOT); } catch { /* 저장하지 못해도 옮기기는 된다 */ } back.hidden = !Object.keys(spot).length; };
    const rim = 10, clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
    function put(li, x, y) { // 배너 안쪽으로 맞춰 놓고 실제로 놓인 자리를 돌려준다
      const W = box.clientWidth, H = box.clientHeight; x = clamp(x, rim, W - li.offsetWidth - rim); y = clamp(y, rim, H - li.offsetHeight - rim); const q = [x / W * 100, (y - H / 2) / W * 100]; li.style.left = q[0] + '%'; li.style.top = `calc(50% + ${q[1]}cqw)`; return q;
    }
    const place = () => { const W = box.clientWidth, H = box.clientHeight; if (W) for (const li of list) { const q = spot[li.textContent]; if (q) put(li, q[0] / 100 * W, H / 2 + q[1] / 100 * W); } };
    const home = li => { delete spot[li.textContent]; li.style.left = li.style.top = ''; };
    for (const li of list) {
      li.tabIndex = 0; li.title = '끌어서 옮기기, 두 번 누르면 제자리로'; li.setAttribute('aria-description', '끌거나 화살표 키로 옮깁니다'); let from = null;
      li.addEventListener('pointerdown', e => { if (e.button || from) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, l: li.offsetLeft, t: li.offsetTop, go: false }; li.setPointerCapture(e.pointerId); li.classList.add('held'); held(li); }, { signal });
      li.addEventListener('pointermove', e => { if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (!from.go && Math.hypot(dx, dy) < 3) return; from.go = true; spot[li.textContent] = put(li, from.l + dx, from.t + dy); }, { signal });
      const drop = e => { if (!from || e.pointerId !== from.id) return; if (from.go) keep(); from = null; li.classList.remove('held'); held(null); };
      li.addEventListener('pointerup', drop, { signal }); li.addEventListener('lostpointercapture', drop, { signal });
      li.addEventListener('dblclick', () => { home(li); keep(); }, { signal });
      li.addEventListener('keydown', e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); const s = e.shiftKey ? 40 : 8; spot[li.textContent] = put(li, li.offsetLeft + m[0] * s, li.offsetTop + m[1] * s); keep(); }, { signal });
    }
    back.addEventListener('click', () => { list.forEach(home); keep(); }, { signal }); back.hidden = !Object.keys(spot).length; place();
    return { place, stop() { back.remove(); list.forEach(li => li.classList.remove('held')); } };
  }

  function start(canvas) {
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches, pen = glPen(canvas) || flatPen(canvas), box = canvas.parentElement, off = new AbortController(), signal = off.signal;
    const mouse = { on: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 }; let W = 0, H = 0, r = 0, n = 0, raf = 0, last = 0, clock = 0, grip = null, gx = 0, gy = 0;
    let hx, hy, x, y, vx, vy, pa, pb, pk, nerve, slip, out, head, next; // 알갱이 하나마다 값 하나
    let cols = 0, rows = 0, fu, fv, fm; const CELL = 26; // 옆 알갱이를 끌고 가는 흐름의 격자
    function lay() {
      const d = devicePixelRatio, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === W && h === H && canvas.width === Math.round(w * d))) return;
      const same = w === W && h === H; W = w; H = h; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); if (same) return paint();
      const R = Math.max(4, Math.min(9, Math.sqrt(W * H) * .0092)); r = R * .37; n = MANY * Math.round(Math.min(1440, W * H / (R * R) * .18));
      let s = 11; const rnd = () => (s = Math.imul(s, 48271) & 0x7fffffff, (s % 100003) / 100003), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2, F = () => new Float32Array(n);
      hx = F(); hy = F(); x = F(); y = F(); vx = F(); vy = F(); pa = F(); pb = F(); pk = F(); nerve = F(); slip = new Uint8Array(n); out = new Float32Array(n * 4); next = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const loose = i % 6 === 0; x[i] = hx[i] = loose ? rnd() * W : W / 2 + bell() * W * .98; y[i] = hy[i] = loose ? H / 2 + bell() * H * .95 : H * .5 + bell() * H * .66 + Math.sin(hx[i] / W * 7) * H * .04;
        pa[i] = rnd() * 7; pb[i] = rnd() * 7; pk[i] = .6 + rnd() * .8; nerve[i] = .5 + rnd() * .5;
      }
      cols = Math.ceil(W / CELL) + 3; rows = Math.ceil(H / CELL) + 3; fu = new Float32Array(cols * rows); fv = new Float32Array(cols * rows); fm = new Float32Array(cols * rows);
      for (let i = 0; i < 30; i++) step(1); paint();
    }

    /* 가까운 알갱이끼리 살짝 밀어내, 많아도 한 덩어리로 뭉개지지 않는다 */
    function apart(h) {
      const near = r * 2.3, c = Math.ceil(W / near) + 2, q = Math.ceil(H / near) + 2; if (!head || head.length !== c * q) head = new Int32Array(c * q); head.fill(-1);
      for (let i = 0; i < n; i++) {
        const cx = Math.max(0, Math.min(c - 1, x[i] / near | 0)), cy = Math.max(0, Math.min(q - 1, y[i] / near | 0));
        for (let v = Math.max(0, cy - 1); v <= Math.min(q - 1, cy + 1); v++) for (let u = Math.max(0, cx - 1); u <= Math.min(c - 1, cx + 1); u++) for (let j = head[v * c + u]; j >= 0; j = next[j]) {
          const dx = x[i] - x[j], dy = y[i] - y[j], dd = dx * dx + dy * dy; if (dd >= near * near || dd < 1e-6) continue; const d = Math.sqrt(dd), f = (near - d) * .05 * h / d; vx[i] += dx * f; vy[i] += dy * f; vx[j] -= dx * f; vy[j] -= dy * f;
        }
        const k = cy * c + cx; next[i] = head[k]; head[k] = i;
      }
    }
    /* 둘레의 평균 속도를 조금 따라가, 하나가 미끄러지면 옆도 끌려간다 */
    function drag(h) {
      fu.fill(0); fv.fill(0); fm.fill(0); const mix = 1 - Math.pow(.9, h);
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
        const gx = Math.max(0, Math.min(cols - 2.01, x[i] / CELL + .5)), gy = Math.max(0, Math.min(rows - 2.01, y[i] / CELL + .5)), u = gx | 0, v = gy | 0, a = gx - u, b = gy - v, k = v * cols + u, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
        if (!pass) { const X = vx[i], Y = vy[i]; fm[k] += w0; fm[k + 1] += w1; fm[k + cols] += w2; fm[k + cols + 1] += w3; fu[k] += X * w0; fu[k + 1] += X * w1; fu[k + cols] += X * w2; fu[k + cols + 1] += X * w3; fv[k] += Y * w0; fv[k + 1] += Y * w1; fv[k + cols] += Y * w2; fv[k + cols + 1] += Y * w3; continue; }
        const m = fm[k] * w0 + fm[k + 1] * w1 + fm[k + cols] * w2 + fm[k + cols + 1] * w3; if (m < .01) continue;
        vx[i] += ((fu[k] * w0 + fu[k + 1] * w1 + fu[k + cols] * w2 + fu[k + cols + 1] * w3) / m - vx[i]) * mix; vy[i] += ((fv[k] * w0 + fv[k + 1] * w1 + fv[k + cols] * w2 + fv[k + cols + 1] * w3) / m - vy[i]) * mix;
      }
    }
    /* h는 1/60초를 1로 센 시간. 주사율이 달라도 같은 빠르기로 움직인다 */
    function step(h) {
      clock += h * 16.7; const damp = Math.pow(.93, h), sway = still ? 0 : r * 5, core = Math.max(34, Math.min(64, W * .056));
      const sx = mouse.x - mouse.px, sy = mouse.y - mouse.py, sl = sx * sx + sy * sy, ease = 1 - Math.pow(.6, h); mouse.vx += (sx / h - mouse.vx) * ease; mouse.vy += (sy / h - mouse.vy) * ease;
      const speed = Math.min(60, Math.hypot(mouse.vx, mouse.vy)), wide = core * (1.65 + speed * .018), ring = wide * 1.5, live = mouse.on && !grip;
      let bx = 0, by = 0, bw = 0, bh = 0, bu = 0, bv = 0; if (grip) { bw = grip.offsetWidth / 2; bh = grip.offsetHeight / 2; bx = grip.offsetLeft + bw; by = grip.offsetTop + bh; bu = Math.max(-40, Math.min(40, (bx - gx) / h)); bv = Math.max(-40, Math.min(40, (by - gy) / h)); gx = bx; gy = by; }
      for (let i = 0; i < n; i++) {
        /* 제자리로: 멀수록 세지지 않아 천천히 돌아오고, 다 와서는 한 번 출렁인다 */
        let dx = hx[i] + Math.sin(clock * .0005 * pk[i] + pa[i]) * sway - x[i], dy = hy[i] + Math.cos(clock * .00043 * pk[i] + pb[i]) * sway - y[i], d = Math.sqrt(dx * dx + dy * dy), f = .0085 / (1 + d / 30), ax = dx * f, ay = dy * f, slow = 1, ex = 0, ey = 0;
        if (live) {
          let t = sl > .01 ? ((x[i] - mouse.px) * sx + (y[i] - mouse.py) * sy) / sl : 1; t = t < 0 ? 0 : t > 1 ? 1 : t; dx = x[i] - mouse.px - sx * t; dy = y[i] - mouse.py - sy * t; d = Math.sqrt(dx * dx + dy * dy) || 1;
          if (d < ring) {
            const nx = dx / d, ny = dy / d, hold = core * nerve[i];
            if (!slip[i] && d < hold) { // 더 못 버티는 순간. 빠른 커서에는 진행 방향의 양옆으로 갈라진다
              slip[i] = 1; const side = mouse.vx * dy - mouse.vy * dx < 0 ? -1 : 1, q = speed > 1 ? side * Math.min(9, speed * .22) / speed : 0, kick = 1.6 + speed * .05; vx[i] += nx * kick - mouse.vy * q; vy[i] += ny * kick + mouse.vx * q;
            }
            if (slip[i]) { if (d > wide * .97) slip[i] = 0; else { f = (wide - d) * .042; ax += nx * f; ay += ny * f; } }
            else { // 버티는 동안은 끈끈하게 느려지고, 커서 쪽으로 몸이 늘어난다
              const w = 1 - (d - hold) / (ring - hold); ax -= nx * w * .075; ay -= ny * w * .075; slow = 1 - w * .13; ex = nx * w * w * .9; ey = ny * w * w * .9;
            }
            const pull = (1 - d / ring) * .035; ax += mouse.vx * pull; ay += mouse.vy * pull;
          } else slip[i] = 0;
        } else slip[i] = 0;
        if (grip) { // 끄는 사각형이 알갱이를 밀고 간다
          const px = x[i] - bx, py = y[i] - by, qx = Math.abs(px) - bw, qy = Math.abs(py) - bh, sd = qx > 0 && qy > 0 ? Math.hypot(qx, qy) : Math.max(qx, qy);
          if (sd < 26) { let nx = 0, ny = 0; if (qx > 0 && qy > 0) { nx = qx / sd * Math.sign(px); ny = qy / sd * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py) || 1; f = Math.min(2.6, (26 - sd) * .07); ax += nx * f + bu * .05; ay += ny * f + bv * .05; }
        }
        const q = damp * Math.pow(slow, h); vx[i] = (vx[i] + ax * h) * q; vy[i] = (vy[i] + ay * h) * q;
        /* 움직이는 쪽으로 늘어났다가 멈추면 다시 동그래진다. 방향이 뒤집혀도 모양은 같으므로 부호를 맞춘다 */
        let tx = vx[i] * .19, ty = vy[i] * .19; if (tx * ex + ty * ey < 0) { ex = -ex; ey = -ey; } tx += ex; ty += ey; const l = Math.sqrt(tx * tx + ty * ty), z = l > 1.5 ? 1.5 / l : 1, k = i * 4, w = 1 - Math.pow(.72, h); if (tx * out[k + 2] + ty * out[k + 3] < 0) { out[k + 2] = -out[k + 2]; out[k + 3] = -out[k + 3]; } out[k + 2] += (tx * z - out[k + 2]) * w; out[k + 3] += (ty * z - out[k + 3]) * w;
      }
      mouse.px = mouse.x; mouse.py = mouse.y; drag(h); apart(h); for (let i = 0; i < n; i++) { x[i] += vx[i] * h; y[i] += vy[i] * h; }
    }
    function paint() { for (let i = 0, k = 0; i < n; i++, k += 4) { out[k] = x[i]; out[k + 1] = y[i]; } pen.draw(out, W, H, devicePixelRatio, r); }
    function frame(t) {
      raf = requestAnimationFrame(frame); if (!canvas.clientWidth) return; const h = Math.min(3, Math.max(.05, (t - last) / 16.7)), k = Math.ceil(h / 1.5); last = t;
      const { x: mx, y: my, px, py } = mouse; for (let i = 1; i <= k; i++) { mouse.x = px + (mx - px) * i / k; mouse.y = py + (my - py) * i / k; step(h / k); } mouse.x = mx; mouse.y = my; paint();
    }
    const move = e => { const q = canvas.getBoundingClientRect(); mouse.x = e.clientX - q.left; mouse.y = e.clientY - q.top; if (!mouse.on) { mouse.on = true; mouse.px = mouse.x; mouse.py = mouse.y; mouse.vx = mouse.vy = 0; } }, away = () => { mouse.on = false; }, watch = new ResizeObserver(() => { lay(); tag.place(); });
    box.addEventListener('pointermove', move, { signal }); box.addEventListener('pointerdown', move, { signal }); box.addEventListener('pointerleave', away, { signal }); box.addEventListener('pointercancel', away, { signal });
    canvas.addEventListener('webglcontextlost', e => e.preventDefault(), { signal }); canvas.addEventListener('webglcontextrestored', () => pen.ready(), { signal });
    const tag = tags(box, signal, li => { grip = li; if (li) { gx = li.offsetLeft + li.offsetWidth / 2; gy = li.offsetTop + li.offsetHeight / 2; } }); lay(); watch.observe(canvas); raf = requestAnimationFrame(t => { last = t - 16.7; frame(t); });
    return { stop() { cancelAnimationFrame(raf); watch.disconnect(); off.abort(); tag.stop(); } };
  }
  window.HKMaker = { start };
})();
