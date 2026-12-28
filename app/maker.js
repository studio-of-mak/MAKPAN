/* 만든 사람: 크기가 같은 납작한 네온그린 원들이 눈높이에 원반처럼 모여, 세로축을 두고 천천히 돈다.
   깊이는 도는 움직임과 겹치는 순서로만 보인다. 음영, 원근에 따른 크기 변화, 늘어남은 쓰지 않는다 */
(function () {
  const SPOT = 'makpan-maker';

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

  /* 길이는 배너 너비를 1로 센다. 원반은 얇고 넓게, 가운데 무리는 도톰하게, 나머지는 드문드문 흩어진다 */
  const ROUND = .0158, DISC = 420, CORE = 340, LOOSE = 360, EYE = 2.4, TURN = .000085, TITLE = .1;
  function start(canvas) {
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches, box = canvas.parentElement, off = new AbortController(), signal = off.signal, mouse = { on: false, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0 };
    let front = box.querySelector('#ballsnear'); if (!front) { front = document.createElement('canvas'); front.id = 'ballsnear'; front.setAttribute('aria-hidden', 'true'); box.querySelector('#makername').after(front); } // 글자 앞을 지나는 원
    const back = canvas.getContext('2d'), near = front.getContext('2d'); let W = 0, H = 0, r = 0, raf = 0, last = 0, angle = .4, lean = 0, grip = null, gx = 0, gy = 0, dot, list = [];
    function lay() {
      const d = devicePixelRatio, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === W && h === H && canvas.width === Math.round(w * d))) return; W = w; H = h; for (const c of [canvas, front]) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
      const U = Math.max(W, H * 1.35), tall = H / U; r = Math.max(8, U * ROUND); dot = document.createElement('canvas'); dot.width = dot.height = Math.ceil((r + 1) * 2 * d); const g = dot.getContext('2d'); g.scale(d, d); g.translate(dot.width / 2 / d, dot.width / 2 / d); g.beginPath(); g.arc(0, 0, r - .4, 0, 7); g.fillStyle = '#39ff14'; g.fill(); g.lineWidth = .8; g.strokeStyle = '#063d00'; g.stroke();
      if (!list.length) {
        let s = 29; const rnd = () => (s = Math.imul(s, 48271) & 0x7fffffff, (s % 100003) / 100003), bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 1.15; // 대략 -1.7에서 1.7, 가운데가 많다
        const add = (far, y) => list.push({ far, y, a: rnd() * 6.2832, nerve: rnd(), show: rnd(), wob: rnd() * 6.28, ox: 0, oy: 0, vx: 0, vy: 0, slip: false, x: 0, sy: 0, z: 0 });
        for (let i = 0; i < DISC; i++) add(.08 + Math.sqrt(rnd()) * .6, bell() * .026); for (let i = 0; i < CORE; i++) { const f = Math.abs(bell()) * .27; add(f, bell() * .135 * Math.max(.2, 1 - f * 1.3)); } for (let i = 0; i < LOOSE; i++) add(.1 + Math.sqrt(rnd()) * .62, (rnd() - .5) * 1.06);
      }
      for (const b of list) b.home = Math.abs(b.y) > .2 || b.far > .5 && Math.abs(b.y) > .06 ? b.y * (tall / .5556) : b.y; step(.01); paint();
    }
    /* h는 1/60초를 1로 센 시간. 주사율이 달라도 같은 빠르기로 움직인다 */
    function step(h) {
      const U = Math.max(W, H * 1.35), damp = Math.pow(.86, h), ease = 1 - Math.pow(.6, h), mx = mouse.x - mouse.px, my = mouse.y - mouse.py, sl = mx * mx + my * my, live = mouse.on && !grip; if (!still) angle += TURN * 16.7 * h; lean += ((mouse.on && !still ? (mouse.y / H - .5) * .07 : 0) - lean) * (1 - Math.pow(.96, h)); mouse.vx += (mx / h - mouse.vx) * ease; mouse.vy += (my / h - mouse.vy) * ease;
      const speed = Math.min(60, Math.hypot(mouse.vx, mouse.vy)), room = Math.max(22, Math.min(40, W * .035)); let bx = 0, by = 0, bw = 0, bh = 0, bu = 0, bv = 0; if (grip) { bw = grip.offsetWidth / 2; bh = grip.offsetHeight / 2; bx = grip.offsetLeft + bw; by = grip.offsetTop + bh; bu = Math.max(-40, Math.min(40, (bx - gx) / h)); bv = Math.max(-40, Math.min(40, (by - gy) / h)); gx = bx; gy = by; }
      for (const b of list) {
        const t = b.a + angle, z = Math.sin(t) * b.far, k = EYE / (EYE - z); b.z = z; b.x = W / 2 + Math.cos(t) * b.far * k * U; b.sy = H / 2 + (b.home + z * lean) * k * U + (still ? 0 : Math.sin(angle * 5 + b.wob) * r * .25);
        const X = b.x + b.ox, Y = b.sy + b.oy; let d = Math.hypot(b.ox, b.oy), f = .01 / (1 + d / 60), ax = -b.ox * f, ay = -b.oy * f, slow = 1; // 멀수록 세지지 않아 천천히 돌아온다
        if (live) {
          let q = sl > .01 ? ((X - mouse.px) * mx + (Y - mouse.py) * my) / sl : 1; q = q < 0 ? 0 : q > 1 ? 1 : q; const dx = X - mouse.px - mx * q, dy = Y - mouse.py - my * q; d = Math.hypot(dx, dy) || 1; const hold = r + 2 + b.nerve * room * .4, wide = r + room * (1.25 + speed * .006), ring = wide * 1.4;
          if (d < ring) {
            const nx = dx / d, ny = dy / d;
            if (!b.slip && d < hold) { // 커서가 닿기 직전까지 버티다 미끄러진다. 빠른 커서에는 양옆으로 갈라진다
              b.slip = true; const side = mouse.vx * dy - mouse.vy * dx < 0 ? -1 : 1, p = speed > 1 ? side * Math.min(1.2, speed * .04) / speed : 0, kick = .5 + speed * .008; b.vx += nx * kick - mouse.vy * p; b.vy += ny * kick + mouse.vx * p;
            }
            if (b.slip) { if (d > wide * .97) b.slip = false; else { f = (wide - d) * .026; ax += nx * f; ay += ny * f; } } else { const w = Math.min(1, 1 - (d - hold) / (ring - hold)); ax -= nx * w * .04; ay -= ny * w * .04; slow = 1 - w * .12; }
            const pull = (1 - d / ring) * .006; ax += mouse.vx * pull; ay += mouse.vy * pull;
          } else b.slip = false;
        } else b.slip = false;
        if (grip) { // 끄는 사각형이 원을 밀고 간다
          const px = X - bx, py = Y - by, qx = Math.abs(px) - bw, qy = Math.abs(py) - bh, sd = qx > 0 && qy > 0 ? Math.hypot(qx, qy) : Math.max(qx, qy), gap = r + 10;
          if (sd < gap) { let nx = 0, ny = 0; if (qx > 0 && qy > 0) { nx = qx / sd * Math.sign(px); ny = qy / sd * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py) || 1; f = Math.min(1.6, (gap - sd) * .06); ax += nx * f + bu * .015; ay += ny * f + bv * .015; }
        }
        const q = damp * Math.pow(slow, h); b.vx = (b.vx + ax * h) * q; b.vy = (b.vy + ay * h) * q; b.ox += b.vx * h; b.oy += b.vy * h;
      }
      mouse.px = mouse.x; mouse.py = mouse.y; list.sort((a, b) => a.z - b.z);
    }
    /* 먼 원부터 그린다. 글자 높이에 있는 원은 거의 글자 뒤로 보내 글자가 늘 읽히고, 몇 개만 앞을 스친다 */
    function paint() {
      const d = devicePixelRatio, q = dot.width / d / 2; for (const g of [back, near]) { g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); }
      for (const b of list) { const x = b.x + b.ox, y = b.sy + b.oy; if (x < -q || y < -q || x > W + q || y > H + q) continue; (b.z > .05 && (Math.abs(b.home) > TITLE + ROUND * 1.6 || b.show < .012) ? near : back).drawImage(dot, x - q, y - q, dot.width / d, dot.height / d); }
    }
    function frame(t) {
      raf = requestAnimationFrame(frame); if (!canvas.clientWidth) return; const h = Math.min(3, Math.max(.05, (t - last) / 16.7)), k = Math.ceil(h / 1.5); last = t;
      const { x: mx, y: my, px, py } = mouse; for (let i = 1; i <= k; i++) { mouse.x = px + (mx - px) * i / k; mouse.y = py + (my - py) * i / k; step(h / k); } mouse.x = mx; mouse.y = my; paint();
    }
    const move = e => { const q = canvas.getBoundingClientRect(); mouse.x = e.clientX - q.left; mouse.y = e.clientY - q.top; if (!mouse.on) { mouse.on = true; mouse.px = mouse.x; mouse.py = mouse.y; mouse.vx = mouse.vy = 0; } }, away = () => { mouse.on = false; }, watch = new ResizeObserver(() => { lay(); tag.place(); });
    box.addEventListener('pointermove', move, { signal }); box.addEventListener('pointerdown', move, { signal }); box.addEventListener('pointerleave', away, { signal }); box.addEventListener('pointercancel', away, { signal });
    const tag = tags(box, signal, li => { grip = li; if (li) { gx = li.offsetLeft + li.offsetWidth / 2; gy = li.offsetTop + li.offsetHeight / 2; } }); lay(); watch.observe(canvas); raf = requestAnimationFrame(t => { last = t - 16.7; frame(t); });
    return { stop() { cancelAnimationFrame(raf); watch.disconnect(); off.abort(); tag.stop(); } };
  }
  window.HKMaker = { start };
})();
