/* 3D로 보기: 완성된 책을 실제 비율로 세우고, 커서로 끄는 만큼만 돌리고 옮기며 책장을 넘긴다.
   앞쪽은 책의 모양(길이는 mm), 가운데는 화면과 조작, 맨 뒤 fromApp은 막판의 책을 이 화면이 읽는 꼴로 바꾸는 다리이다.
   three.js(MIT, vendor/three.min.js)를 쓴다. 인터넷은 쓰지 않는다 */
(function (root) {
  const U = .01, S = 40, ROWS = 8, TALL = 8, SX = 24, SY = 6, SB = .1, SG = .06, SK = .012, PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, cap = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
  const $e = (tag, more = {}) => Object.assign(document.createElement(tag), more), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  /* ---------- 책의 단면 ----------
     x는 책등에서 바깥으로, h는 종이가 쌓이는 쪽. 곡선은 {x, h, a}: 점들과 그 자리의 방향. 책등 가까이를 촘촘하게 나눈다 */
  const steps = w => Array.from({ length: S + 1 }, (_, k) => w * (k / S) ** 1.7);
  function run(x0, h0, s, turn, rise, curl = 0) {
    const x = [x0], h = [h0], a = [turn(0)];
    for (let k = 1; k <= S; k++) { const d = s[k] - s[k - 1], t = turn((s[k] + s[k - 1]) / 2); x.push(x[k - 1] + Math.cos(t) * d); h.push(h[k - 1] + Math.sin(t) * d); a.push(turn(s[k])); }
    /* 바깥 끝의 높이를 rise에 맞춘다. 어긋남은 책등 가까이 급히 휘는 자리(curl)를 띄엄띄엄 재서 생기므로 그 자리에서만 더한다.
       비율로 늘이면 안 된다: 얇은 더미는 잰 높이가 0에 가까워 배율이 수십 배가 되고, 종이가 아래로 크게 처진다 */
    if (rise !== undefined) { const off = rise - (h[S] - h0), l = Math.max(curl, s[1]); for (let i = 1; i <= S; i++) h[i] += off * Math.min(1, s[i] / l); }
    return { x, h, a, s, turn };
  }
  /* 무선·사철: 책등은 T만큼 넓은 띠이고, 펼친 만큼 눕는다. 두 쪽의 윗면은 늘 같은 높이에 온다.
     종이는 책등에서 곧게 나와 눕는데, 위에 있는 종이일수록 크게 휜다. 바깥 마구리가 비스듬해지는 것도 여기서 나온다 */
  function glued(T, Tl, w, pw, belly) {
    const sin = T > 0 ? cap(1 - 2 * Tl / T, -1, 1) : 0, psi = Math.asin(sin), cos = Math.cos(psi), s = steps(w), e = [-cos, sin], A = [T / 2 * cos, -T / 2 * sin], B = [-T / 2 * cos, T / 2 * sin];
    const half = (P, dir, sn, q) => { // 오른쪽 더미의 곡선. 왼쪽은 뒤집어 쓴다
      const a0 = PI / 2 - Math.asin(sn), rise = q * (1 - sn); let c = 0; for (let i = 0; i < 40; i++) c += Math.sin(a0 * (1 - (i + .5) / 40) ** pw) / 40;
      // 펼친 쪽은 판판하지 않고 책등 가까이에서 볼록하게 올랐다가 바깥으로 가며 가라앉는다. 위에 있는 종이일수록 더 볼록하다
      const l = Math.min(w * .9, c > 1e-6 ? rise / c : 0), up = belly * cos * (T > 0 ? q / T : 0) * 6.75, sag = v => { const t = v / w; return Math.atan(up * (1 - t) * (1 - 3 * t) / w); };
      return run(0, 0, s, v => (v < l ? a0 * (1 - v / l) ** pw : 0) + sag(v), rise, l);
    };
    return {
      psi, sin, e, A, B, n: [sin, cos],
      right(q) { const r = half(A, 1, sin, q); return { ...r, x: r.x.map(v => v + A[0] + e[0] * q), h: r.h.map(v => v + A[1] + e[1] * q) }; },
      left(q) { const r = half(B, -1, -sin, q); return { ...r, x: r.x.map(v => B[0] - e[0] * q - v), h: r.h.map(v => v + B[1] - e[1] * q), a: r.a.map(v => PI - v), turn: v => PI - r.turn(v) }; },
          };
  }
  /* 중철: 종이를 겹쳐 가운데를 박는다. 펼치지 않은 장들은 접힌 채 한쪽에 남고, 접힌 등은 둥글다 */
  function folded(T, Tl, w) {
    const s = steps(w), Tr = T - Tl, low = Math.min(Tl, Tr), hc = T / 2, rc = T / 2 - low, open = T ? low / hc : 0, lift = Math.min(1.6, w * .012) * Math.sqrt(open), z = 9;
    const half = (q, mine) => { // mine: 접힌 채 남은 장들이 있는 쪽인지
      const r = mine && q >= low - 1e-9 ? Math.abs(q - hc) : 0, up = q >= hc ? 1 : -1, l = PI / 2 * r, sag = v => Math.atan(lift / z * Math.exp(-v / z));
      const c = run(mine && q >= low - 1e-9 ? rc - r : 0, r ? hc : q, s, v => (v < l ? up * (PI / 2 - v / r) : 0) + sag(v)); return c;
    };
    return {
      hc, rc, low, right: q => half(q, Tl <= Tr), left(q) { const r = half(q, Tl > Tr); return { ...r, x: r.x.map(v => -v), a: r.a.map(v => PI - v), turn: v => PI - r.turn(v) }; },
    };
  }
  /* 낱장: 묶이지 않은 더미 둘 */
  function loose(T, Tl, w) {
    const s = steps(w), g = w * .04; return { right: q => run(g, q, s, () => 0), left: q => { const r = run(g, q, s, () => 0); return { ...r, x: r.x.map(v => -v), a: r.a.map(() => PI), turn: () => PI }; } };
  }
  /* 곡선이 x 자리에서 갖는 높이. 바깥 끝에서부터 찾는다. 닿지 않는 자리는 null */
  function level(c, x) { for (let i = S; i; i--) { const a = c.x[i - 1], b = c.x[i]; if (a !== b && (x - a) * (x - b) <= 0) return mix(c.h[i - 1], c.h[i], (x - a) / (b - a)); } return null; }
  /* 넘어가는 종이. 바깥 끝이 먼저 들리고 책등 쪽이 뒤따른다. 늘 양쪽 더미보다 위에 있다 */
  function lifting(R, L, u, lag, w) {
    const at = s => { const k = u * (1 + lag) - lag * (1 - s / w) ; return ease(cap(k, 0, 1)); }, x0 = mix(R.x[0], L.x[0], u), h0 = mix(R.h[0], L.h[0], u);
    const c = run(x0, h0, R.s, s => mix(R.turn(s), L.turn(s), at(s))), r = run(R.x[0], R.h[0], R.s, R.turn), l = run(L.x[0], L.h[0], L.s, L.turn);
    for (let i = 0; i <= S; i++) { c.x[i] += (R.x[i] - r.x[i]) * (1 - u) + (L.x[i] - l.x[i]) * u; c.h[i] += (R.h[i] - r.h[i]) * (1 - u) + (L.h[i] - l.h[i]) * u; }
    // 뿌리의 높이가 한쪽 더미보다 낮으면(중철) 아래 쪽이 뚫고 올라와 번갈아 보인다. 더미보다 낮은 곳은 더미 위에 얹는다
    for (let i = 1; i <= S; i++) { const x = c.x[i], y = x > R.x[0] ? level(R, x) : x < L.x[0] ? level(L, x) : null; if (y !== null && c.h[i] < y) c.h[i] = y; }
    return c;
  }
  /* 곡선에서 책등으로부터 s만큼 간 자리: [x, h, 방향]. 삽지처럼 쪽보다 작은 종이를 곡선 위에 얹을 때 쓴다 */
  function along(c, s) { let k = 1; while (k < S && c.s[k] < s) k++; const a = c.s[k - 1], b = c.s[k], t = b > a ? cap((s - a) / (b - a), 0, 1) : 0; return [mix(c.x[k - 1], c.x[k], t), mix(c.h[k - 1], c.h[k], t), mix(c.a[k - 1], c.a[k], t)]; }
  const slab = (P, c0, c1, w, lag, u) => run(P[0], P[1], steps(w), s => mix(c0, c1, ease(cap(u * (1 + lag) - lag * (1 - s / w), 0, 1))));

  /* ---------- 격자 면 ---------- */
  function surf(THREE, nx, ny, mat) {
    const g = new THREE.BufferGeometry(), n = (nx + 1) * (ny + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1), G2 = new Float32Array(n * 2), a = [], b = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; a.push(p, p + 1, q, q, p + 1, q + 1); b.push(p, q, p + 1, q, q + 1, p + 1); }
    const IA = new THREE.BufferAttribute(new Uint16Array(a), 1), IB = new THREE.BufferAttribute(new Uint16Array(b), 1); let now = null;
    for (const [k, v, z] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3], ['uv1', G2, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, z));
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    /* f(i, j) → [x, y, z, nx, ny, nz, u, v, 밝기]. 면의 앞뒤는 적어 준 법선에 맞춘다 */
    m.mm = [100, 100]; m.fill = (dir, f, round = false) => {
      let k = 0, face = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const [x, y, z, a, b, c, u, v, l = 1] = f(i, j), q = k * 3; P[q] = x * dir * U; P[q + 1] = y * U; P[q + 2] = z * U; N[q] = a * dir; N[q + 1] = b; N[q + 2] = c; T[k * 2] = u; T[k * 2 + 1] = v; G2[k * 2] = u * m.mm[0] / 32; G2[k * 2 + 1] = v * m.mm[1] / 32; C[q] = C[q + 1] = C[q + 2] = l; }
      if (round) for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { // 이웃한 점들로 법선을 구해 모서리가 둥글게 보이게 한다
        const at = (i, j) => (j * (nx + 1) + i) * 3, way = (p, q) => { const d = [P[q] - P[p], P[q + 1] - P[p + 1], P[q + 2] - P[p + 2]], l = Math.hypot(...d); return l > 1e-7 ? d.map(v => v / l) : [0, 0, 0]; }, sum = (a, b) => a.map((v, i) => v + b[i]), c = at(i, j), e = sum(i ? way(at(i - 1, j), c) : [0, 0, 0], i < nx ? way(c, at(i + 1, j)) : [0, 0, 0]), h = sum(j ? way(at(i, j - 1), c) : [0, 0, 0], j < ny ? way(c, at(i, j + 1)) : [0, 0, 0]);
        let v = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; const l = Math.hypot(...v); if (l < 1e-6) continue; const sg = v[0] * N[c] + v[1] * N[c + 1] + v[2] * N[c + 2] < 0 ? -1 : 1; for (let q = 0; q < 3; q++) N[c + q] = v[q] / l * sg;
      }
      for (let t = 0; t < a.length; t += 3) { const [p, q, r] = [a[t] * 3, a[t + 1] * 3, a[t + 2] * 3], e = [0, 1, 2].map(i => P[q + i] - P[p + i]), h = [0, 1, 2].map(i => P[r + i] - P[p + i]); face += (e[1] * h[2] - e[2] * h[1]) * N[p] + (e[2] * h[0] - e[0] * h[2]) * N[p + 1] + (e[0] * h[1] - e[1] * h[0]) * N[p + 2]; }
      const want = face >= 0 ? IA : IB; if (want !== now) g.setIndex(now = want); for (const n of ['position', 'normal', 'uv', 'color', 'uv1']) g.attributes[n].needsUpdate = true;
    };
    return m;
  }

  /* ---------- 재질 ---------- */
  const canvas = (w, h) => { const c = $e('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  /* 종이 결마다 [거칠기, 오톨도톨함]. 열쇠는 stock.js의 종이 결 이름 */
  const SURF = { fine: [.96, 1], soft: [1, 1.5], flat: [.62, .25], gloss: [.34, .12], felt: [1, 2.2], laid: [.96, 1.8], rough: [1, 2.6], pearl: [.45, .5], fiber: [1, 2.2] };
  const COATS = { none: ['코팅 없음', .88, 0], matte: ['무광 코팅', .56, 0], gloss: ['유광 코팅', .42, 1] };
  /* 표지를 만드는 방식. [이름, 두께, 책보다 나온 폭, 천인지] */
  const MAKES = { auto: ['제본에 맞춰'], soft: ['소프트커버', .32, 0, false], hard: ['하드커버 (종이)', 2.7, 3, false], cloth: ['하드커버 (천)', 2.7, 3, true] };
  const FOILS = { gold: ['금박', '#ffd06a'], silver: ['은박', '#eef0f3'], copper: ['동박', '#f5a878'], black: ['먹박', '#141416'], holo: ['홀로그램박', ''], green: ['네온그린박', '#39ff14'] };
  const WHERE = [['ink', '글자와 그림'], ['white', '흰 부분'], ['all', '전체'], ['file', '이미지로 지정']];
  /* 가공 이름으로 3D에서 보일 모양을 정한다. 어디를 따낼지 모르는 가공은 그리지 않는다 */
  function effect(k) {
    const n = k.name; if (/박/.test(n)) return 'foil'; if (/uv|유브이|에폭시/i.test(n)) return 'uv'; if (/형압|엠보/.test(n)) return 'emboss'; if (/형광/.test(n)) return 'fluo'; if (k.sort === '종이') return 'paper'; if (/^(별색|리소)/.test(n)) return 'ink'; return '';
  }
  /* 처음 고른 값은 가공 이름에서, 이름에 없으면 메모에서 읽는다(은박, 흰 부분) */
  const firstOf = f => { const t = f.note || ''; return { on: true, where: /흰 (부분|곳)/.test(t) ? 'white' : 'ink', foil: foilOf(foilOf(f.name) === 'gold' && !/금박/.test(f.name) ? t : f.name) }; };
  const foilOf = n => /은박/.test(n) ? 'silver' : /동박/.test(n) ? 'copper' : /먹박/.test(n) ? 'black' : /홀로/.test(n) ? 'holo' : 'gold';
  /* 흰 부분만 남긴 흑백 그림. 은박을 깔고 그 위에 색을 찍는 것처럼, 잉크가 덮은 자리는 빠진다 */
  const whiteMask = d => { const m = new Uint8Array(d.length / 4); for (let i = 0; i < m.length; i++) m[i] = Math.max(0, Math.min(255, (Math.min(d[4 * i], d[4 * i + 1], d[4 * i + 2]) - 165) * 3.4)); return m; };
  /* 바탕과 다른 곳만 남긴 흑백 그림. 바탕색은 가장자리에서 가장 흔한 색 */
  function inkMask(src) {
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, n = new Map(), see = i => { const k = d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4, q = n.get(k) || [0, 0, 0, 0]; q[0]++; q[1] += d[i]; q[2] += d[i + 1]; q[3] += d[i + 2]; n.set(k, q); };
    for (let x = 0; x < w; x += 3) { see(((h * .02 | 0) * w + x) * 4); see(((h * .98 | 0) * w + x) * 4); } for (let y = 0; y < h; y += 3) { see((y * w + (w * .02 | 0)) * 4); see((y * w + (w * .98 | 0)) * 4); }
    const q = [...n.values()].sort((a, b) => b[0] - a[0])[0] || [1, 255, 255, 255], b = [1, 2, 3].map(i => q[i] / q[0]), m = new Uint8Array(w * h), rim = Math.ceil(Math.max(w, h) * .004); // PDF 크기가 조금 어긋나 생긴 가장자리 실선은 뺀다
    for (let i = 0; i < m.length; i++) m[i] = i % w < rim || i % w >= w - rim || i < rim * w || i >= (h - rim) * w ? 0 : cap((Math.abs(d[i * 4] - b[0]) + Math.abs(d[i * 4 + 1] - b[1]) + Math.abs(d[i * 4 + 2] - b[2]) - 40) * 1.6, 0, 255);
    return m;
  }
  function fileMask(img, w, h) { const c = canvas(w, h), g = c.getContext('2d'), m = new Uint8Array(w * h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < m.length; i++) m[i] = 255 - (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; return m; }
  /* 이어 붙여도 표가 나지 않는 높이 그림 둘: 종이 섬유와 평직 천. 천은 한 칸이 16mm에 실 28올 */
  const noise = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function fibre() {
    const N = 512, c = canvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), rnd = noise(7), H = new Float32Array(N * N); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 4200; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 7, l = 5 + rnd() * 22, v = rnd() > .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${.05 + rnd() * .1})`; g.lineWidth = .7 + rnd() * 1.6; for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (x + ox < -30 || x + ox > N + 30 || y + oy < -30 || y + oy > N + 30) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 + 3, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
    const d = g.getImageData(0, 0, N, N).data; for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255 + (rnd() - .5) * .1; return { N, H };
  }
  function weave() {
    const N = 512, n = 28, H = new Float32Array(N * N), rnd = noise(31), wob = () => Array.from({ length: n }, () => [rnd() * 6.283, .82 + rnd() * .3, 1 + Math.floor(rnd() * 3), rnd() * .5]), A = wob(), B = wob();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * n, v = y / N * n, one = (T, a, b, way) => { const i = Math.floor(a) % n, [ph, wide, f, up] = T[i], c = (a % 1 - .5 + .1 * Math.sin(b / n * 6.283 * f + ph)) / (.5 * wide), round = Math.sqrt(Math.max(0, 1 - c * c)); return round * (.62 + .38 * Math.cos((b + (i % 2) + way) * PI)) * (1 - up * .3 * (1 + Math.sin(b / n * 6.283 * f * 2 + ph)) / 2); };
      H[y * N + x] = Math.max(one(A, u, v - .5, 0), one(B, v, u - .5, 1)) + (rnd() - .5) * .16;
    }
    return { N, H };
  }
  /* 높이 그림을 법선 그림으로. k는 기울기 배율 */
  function slopes(H, w, h, k, wrap) {
    const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
    for (let y = 0, p = 0; y < h; y++) { const up = (y ? y - 1 : wrap ? h - 1 : 0) * w, dn = (y < h - 1 ? y + 1 : wrap ? 0 : y) * w, yw = y * w; for (let x = 0; x < w; x++, p += 4) { const dx = (H[yw + (x ? x - 1 : wrap ? w - 1 : 0)] - H[yw + (x < w - 1 ? x + 1 : wrap ? 0 : x)]) * k, dy = (H[dn + x] - H[up + x]) * k, l = 127 / Math.sqrt(dx * dx + dy * dy + 1); d[p] = 128 + dx * l; d[p + 1] = 128 + dy * l; d[p + 2] = 128 + l; d[p + 3] = 255; } }
    g.putImageData(im, 0, 0); return c;
  }
  /* 실 사이의 그늘. 표지 그림에 옅게 곱한다 */
  function threads({ N, H }) { const c = canvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N); for (let i = 0; i < H.length; i++) { const v = cap(150 + H[i] * 120, 0, 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c; }
  /* 가장자리에서 가장 흔한 색. 면지 둘레에 접혀 들어온 표지 색으로 쓴다 */
  function rimColor(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, n = new Map(); for (let y = 0; y < h; y += 4) for (const x of [w * .03 | 0, w * .97 | 0]) { const i = (y * w + x) * 4, k = `${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`, q = n.get(k) || [0, d[i], d[i + 1], d[i + 2]]; q[0]++; n.set(k, q); } const q = [...n.values()].sort((a, b) => b[0] - a[0])[0]; return `rgb(${q[1]},${q[2]},${q[3]})`; }
  /* 마구리: 종이 한 장이 한 줄. 대가 바뀌는 자리는 조금 더 어둡다 */
  function edgeArt(leaves, cuts, end) {
    const n = cap(leaves * 2, 8, 2048), c = canvas(128, n), g = c.getContext('2d'); let r = 11; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
    for (let y = 0; y < n; y++) { const f = y / n * leaves, near = cuts.some(q => Math.abs(q - f) < .5), v = (y % 2 ? 222 : 246) + rnd() * 9 - (near ? 44 : 0); g.fillStyle = `rgb(${v},${v},${v - 3})`; if (end && (y < Math.max(1, n * .014) || y >= n - Math.max(1, n * .014))) g.fillStyle = end; g.fillRect(0, n - 1 - y, 128, 1); g.fillStyle = `rgba(0,0,0,${rnd() * .05})`; g.fillRect(rnd() * 128, n - 1 - y, rnd() * 80, 1); }
    return c;
  }

  const LIGHT = { power: 100, ambient: 60, az: 26, el: 50, shadow: 100, soft: 45 }, BASE = { ...LIGHT, make: 'auto', cloth: '#c8402b', end: '#ecd9a0', coat: 'matte', grain: 40, bg: 'black', color: '#2b6ff0', drop: true, glow: true, clear: true };
  let seat = { id: '', sp: 0 }; // 다른 화면에 다녀와도 펼친 곳을 기억한다
  const KEY = 'makpan-view3d', read = () => { try { return JSON.parse(localStorage[KEY] || '{}') || {}; } catch { return {}; } };

  const CSS = `#w-view3d{overflow:hidden}.v3{height:100%;display:grid;grid-template-columns:minmax(0,1fr) 300px}.v3s{position:relative;overflow:hidden;outline-offset:-3px}.v3s canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}.v3bg{position:absolute;inset:0}
.v3top{position:absolute;left:16px;top:12px;display:flex;align-items:center;gap:7px;padding:5px 6px 5px 14px;border-radius:16px;background:#141416d9;box-shadow:var(--rim2)}.v3top i{width:1px;height:18px;margin:0 5px;background:var(--line)}.v3top .chip{height:28px;line-height:28px;padding:0 10px}.v3say{position:absolute;left:0;right:0;top:64px;text-align:center;font-size:13px;color:#fff;pointer-events:none}
.v3nav{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;width:min(560px,calc(100% - 32px));padding:7px 16px 7px 8px;border-radius:16px;background:#141416d9;box-shadow:var(--rim2)}.v3nav input{flex:1;accent-color:#f5f5f7}.v3nav b{flex:none;min-width:104px;max-width:58%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;font-size:13px;font-weight:600}
.v3p{padding:4px 18px 100px!important}.v3p h3{margin:26px 0 10px}.v3p h3:first-child{margin-top:12px}.v3p p{font-size:13px;line-height:1.55;color:var(--mute)}.v3p input[type=range]{accent-color:#f5f5f7}.v3p input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:#f5f5f7}
.v3l{display:grid;grid-template-columns:92px 1fr;gap:14px;align-items:center;margin-bottom:12px}.v3d{position:relative;width:92px;height:92px;border-radius:50%;background:radial-gradient(#ffffff2e,#ffffff0a);box-shadow:inset 0 0 0 1px #ffffff38;cursor:crosshair;touch-action:none}.v3d::before{content:"";position:absolute;inset:32px 36px;border-radius:2px;box-shadow:inset 0 0 0 1.500px #ffffff80}.v3d i{position:absolute;width:14px;height:14px;margin:-7px;border-radius:50%;background:#fff}
.v3r{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:5px 0;font-size:13px}.v3r output{color:var(--mute);font-variant-numeric:tabular-nums}.v3r input{grid-column:1/3;width:100%;margin:0}.v3p>.chip{margin-top:8px}.v3f{display:grid;grid-template-columns:88px minmax(0,1fr);align-items:center;gap:8px;padding:4px 0;font-size:13px}.v3f select{height:34px;border:0;border-radius:10px;padding:0 9px;background-color:var(--card);color:var(--ink)}
.v3c{display:flex;align-items:center;gap:9px;min-height:32px;font-size:13px;cursor:pointer}.v3x{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;margin-top:10px;padding-top:6px;border-top:1px solid var(--line)}.v3x>:not(b,small,.v3c){grid-column:1/3}.v3x b{font-weight:600}.v3x.off{padding:10px 0 2px}.v3x .v3m{justify-self:start;margin:4px 0 6px}
.v3b{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:8px}.v3b .chip{padding:0;text-align:center}.v3w{display:flex;align-items:center;gap:9px;height:34px;font-size:13px;font-variant-numeric:tabular-nums}.v3w i{width:26px;height:26px;border-radius:10px;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff4d}.v3go{width:100%;height:42px;margin-top:8px;border-radius:99px;background:var(--pt);color:#000;font-size:15px;font-weight:700}
.v3p dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0 0 10px;font-size:13px}.v3p dt{color:var(--mute)}.v3p dd{margin:0;text-align:right}.v3no{padding:60px 28px;color:var(--mute)}
@media(max-width:1000px){.v3{height:auto;grid-template-columns:minmax(0,1fr)}.v3s{height:72vh}.v3nav{bottom:14px}.v3top{left:8px;right:8px;flex-wrap:wrap}}`;
  /* ---------- 화면 ----------
     o: { save(이름, bytes, type), hint(글), pick(기준, 옵션) } */
  function start(host, o) {
    const THREE = root.THREE, was = read(), set = { ...BASE }; for (const k in BASE) if (typeof was[k] === typeof BASE[k]) set[k] = was[k]; if (!COATS[set.coat]) set.coat = 'matte'; if (!MAKES[set.make]) set.make = 'auto'; for (const k of ['color', 'cloth', 'end']) if (!/^#[0-9a-f]{6}$/i.test(set[k])) set[k] = BASE[k]; if (set.bg === 'image') set.bg = 'black';
    const fxSet = was.fx && typeof was.fx === 'object' ? was.fx : {}, masks = new Map(), keep = () => { try { const ks = Object.keys(fxSet); if (ks.length > 200) for (const k of ks.slice(0, ks.length - 200)) delete fxSet[k]; localStorage[KEY] = JSON.stringify({ ...set, fx: fxSet }); } catch { } };
    if (!document.getElementById('v3css')) document.head.append($e('style', { id: 'v3css', textContent: CSS }));
    host.innerHTML = `<div class="v3"><div class="v3s" tabindex="0" role="application" aria-label="3D 책. 끌면 돌고, 왼쪽과 오른쪽 화살표로 책장을 넘깁니다"><div class="v3bg"></div><canvas></canvas><div class="v3top"><div class="seg" role="radiogroup" aria-label="끌 때 할 일"><label><input class="vh" type="radio" name="v3drag" value="turn" checked>돌리기</label><label><input class="vh" type="radio" name="v3drag" value="move">옮기기</label></div><i></i>${[['front', '정면'], ['tilt', '비스듬히'], ['spine', '책등'], ['back', '뒤']].map(([k, t]) => `<button type="button" class="chip" data-look="${k}">${t}</button>`).join('')}</div><p class="v3say" role="status"></p><div class="v3nav"><button type="button" class="round" data-go="-1" aria-label="이전 장">←</button><input type="range" min="0" step="1" aria-label="펼친 곳"><button type="button" class="round" data-go="1" aria-label="다음 장">→</button><b></b></div></div><aside class="v3p"></aside></div>`;
    const stage = host.querySelector('.v3s'), cv = stage.querySelector('canvas'), bgEl = stage.querySelector('.v3bg'), panel = host.querySelector('.v3p'), slide = stage.querySelector('.v3nav input'), where = stage.querySelector('.v3nav b'), say = stage.querySelector('.v3say');
    let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, premultipliedAlpha: true }); } catch (e) { console.error(e); host.innerHTML = '<p class="v3no">이 기기에서는 3D 화면을 켤 수 없습니다. 그래픽 가속이 꺼져 있는지 확인해 주세요.</p>'; return { show() { }, stop() { host.innerHTML = ''; } }; }
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setClearColor(0, 0);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 200), book = new THREE.Group(), body = new THREE.Group(), sun = new THREE.SpotLight(0xfffaf2, 3), sky = new THREE.DirectionalLight(0xf2f6ff, 1), floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .5 }));
    book.add(body); scene.add(book, sun, sun.target, sky, sky.target, floor); floor.receiveShadow = true; sun.castShadow = sky.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sky.shadow.mapSize.set(1024, 1024);
    /* 둘레에 비치는 것: 어두운 방에 네모난 조명 몇 개. 박과 코팅의 반짝임은 여기서 나온다 */
    { const room = new THREE.Scene(), put = (w, h, p, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); }; room.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, .3, .31), side: THREE.BackSide }))); put(12, 5, [-9, 9, 9], 6); put(4, 13, [13, 1, 6], 3.2); put(9, 3, [3, 12, -3], 4); put(16, 2, [0, -10, 9], 1.1); put(3, 9, [-14, -2, -2], 2.4); put(9, 7, [-4, 5, 15], 3.4); put(2.5, 16, [6, -2, 15], 2.6); put(8, 8, [10, 13, 3], 3.6); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(room, .025).texture; pm.dispose(); }
    const tex = (c, color, wrap) => { const t = new THREE.CanvasTexture(c); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const mmTex = (c, n) => { const t = tex(c, false, true); t.channel = 1; t.repeat.set(n, n); return t; }, F0 = fibre(), W0 = weave(), grain = mmTex(slopes(F0.H, F0.N, F0.N, 2.2, true), 1), cloth = mmTex(slopes(W0.H, W0.N, W0.N, 2.6, true), 1.4), shade0 = threads(W0), looks = new Map(); let M = null, sp = 0, meshes = {}, edge = null, dead = false, due = 0, moving = 0, size = [1, 1], zoom = 1, pan = [0, 0], over = null, bgImg = null, busy = false, state = { lo: 0, hi: 0, u: 0 }, offX = 0, band = null;
    const Y = new THREE.Vector3(0, 1, 0), seen = new THREE.Vector3(), ray = new THREE.Raycaster(), last = () => M.leaves + (M.wrap ? 2 : 0);
    /* 넘길 자리. 펼친 곳(k)마다 그 책등 사이에 낀 삽지 수만큼 자리가 더 있고, j는 그 가운데 넘긴 삽지 수이다. 삽지가 없으면 자리가 곧 펼친 곳이다.
       sp, state의 lo와 hi는 자리이고, 쪽과 책장은 kOf로 바꿔 펼친 곳으로 센다 */
    let seq = [[0, 0]], slipN = new Map(), slipLooks = [];
    const at3 = p => seq[cap(p, 0, seq.length - 1)], kOf = p => at3(p)[0], jOf = p => at3(p)[1], end = () => seq.length - 1, posOf = (k, j) => { const i = seq.findIndex(q => q[0] === k && q[1] >= Math.min(j, slipN.get(k) || 0)); return i < 0 ? 0 : i; };
    function seats() { slipN = new Map(); for (const q of M.slips) { q.i = slipN.get(q.g) || 0; slipN.set(q.g, q.i + 1); } seq = []; for (let k = 0; k <= last(); k++) for (let j = 0; j <= (slipN.get(k) || 0); j++) seq.push([k, j]); }
    const paint = () => { if (!due && !dead) due = requestAnimationFrame(() => { due = 0; draw(); }); };

    /* 지금 표지를 만드는 방식과 치수. 하드커버는 합지가 책보다 사방으로 조금 크다 */
    let Mk = {}; const making = () => { const k = !M.wrap || M.binding === 'saddle' ? 'soft' : set.make === 'auto' ? M.binding === 'sewn' ? 'cloth' : 'soft' : set.make, [, c, over, isCloth] = MAKES[k]; Mk = { c, over, cloth: isCloth, hard: over > 0, w: M.cover.w + over, h: M.cover.h + 2 * over, r: over ? .8 : .1 }; };
    /* ---------- 쪽 그림 ---------- */
    const fxOf = key => (M.fx.get(key) || []).map(f => ({ ...f, set: { ...firstOf(f), ...(fxSet[`${M.id}/${f.kind}`] || {}) }, mask: masks.get(`${M.id}/${f.kind}`) }));
    const isCover = key => key[0] === 'c' || (!M.wrap && M.binding === 'saddle' && [0, 1, M.pages - 2, M.pages - 1].includes(+key.slice(1)));
    function dress(q) { // 종이와 코팅 값만 다시 입힌다
      const m = q.mat, cover = isCover(q.key), inside = /In$/.test(q.key) || q.key === `p1` || q.key === `p${M.pages - 2}`, [tint, rough, bump] = M.paper(q.key), out = cover && !inside && M.binding !== 'nup', isCloth = out && Mk.cloth, coated = out && !isCloth && set.coat !== 'none', [, cr, coat] = COATS[set.coat], k = set.grain / 40;
      m.color.set(coated || isCloth || (Mk.hard && inside && q.key[0] === 'c') ? '#ffffff' : tint); q.rough = isCloth ? .92 : coated ? cr : rough; q.coat = coated ? coat : 0; q.cloth = isCloth;
      if (!q.orm) { m.roughness = q.rough; m.clearcoat = q.coat; } m.clearcoatRoughness = .07; m.specularIntensity = isCloth ? .12 : coated ? .7 : rough < .7 ? .6 : .3; m.sheen = isCloth ? .16 : 0; m.sheenRoughness = .5; m.sheenColor.set(set.cloth).lerp(new THREE.Color('#ffffff'), .35);
      m.normalMap = q.slope || (isCloth ? cloth : grain); const v = q.slope ? 1 : isCloth ? 1.35 * k : (coated ? .12 : .3 * bump) * k; m.normalScale.set(v, v);
    }
    // 박은 둘레의 밝은 것을 비춰야 금속으로 보인다. 금속인 자리만 둘레 빛을 더 크게 받는다
    const shine = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#ifdef RE_IndirectSpecular\nradiance *= 1. + 1.8 * metalnessFactor;\n#endif'); };
    function look(key) {
      if (!key) return meshes.plain; let q = looks.get(key); if (q) { looks.delete(key); looks.set(key, q); return q.mat; }
      q = { key, mat: new THREE.MeshPhysicalMaterial({ color: '#fff', vertexColors: true, metalness: 0, roughness: .95 }), px: 0 }; q.mat.onBeforeCompile = shine; looks.set(key, q); q.fx = fxOf(key).map(f => ({ ...f, does: effect(f) })); dress(q); return q.mat;
    }
    const drop = q => { for (const t of [q.map, q.orm, q.slope, q.glow]) t?.dispose(); q.mat.dispose(); };
    /* 하드커버의 안쪽: 표지가 접혀 들어온 둘레와 그 위에 붙인 면지 */
    async function lining(key, art) {
      const outer = await M.art(key.replace('In', ''), 300, set.cloth), c = canvas(art.width, art.height), g = c.getContext('2d', { willReadFrequently: true }), k = c.width / Mk.w, e = 3.2 * k, left = (key === 'c:frontIn') === (M.dir > 0); g.fillStyle = outer ? rimColor(outer) : set.cloth; g.fillRect(0, 0, c.width, c.height);
      const x = left ? e : 0, w = c.width - e, h = c.height - 2 * e; g.shadowColor = '#0008'; g.shadowBlur = .5 * k; g.fillStyle = set.end; g.fillRect(x, e, w, h); g.shadowColor = '#0000'; if (M.lined) g.drawImage(art, 0, 0, art.width, art.height, x, e, w, h); return c;
    }
    async function fill(q, px) {
      const mine = M; let art = null; try { art = await M.art(q.key, px, set.cloth); if (art && Mk.hard && /^c:.*In$/.test(q.key)) art = await lining(q.key, art); if (art && q.cloth) { const g = art.getContext('2d'), k = art.height / Mk.h * 22.86 / shade0.width, p = g.createPattern(shade0, 'repeat'); p.setTransform(new DOMMatrix().scale(k)); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .45 * Math.min(1, set.grain / 40); g.fillStyle = p; g.fillRect(0, 0, art.width, art.height); g.restore(); } } catch (e) { console.error(e); } if (dead || M !== mine || looks.get(q.key) !== q) return; q.px = px; if (!art) return;
      const w = art.width, h = art.height, on = q.fx.filter(f => f.set.on && f.does && f.does !== 'paper' && f.does !== 'ink'), m = q.mat; for (const k of ['map', 'orm', 'slope', 'glow']) { q[k]?.dispose(); q[k] = null; }
      if (on.length) {
        const g = art.getContext('2d', { willReadFrequently: true }), ink = inkMask(art), img = g.getImageData(0, 0, w, h), d = img.data, orm = g.createImageData(w, h), z = orm.data, up = on.some(f => f.does === 'emboss' || f.does === 'foil') ? new Float32Array(w * h) : null, flat = up ? new Float32Array(w * h).fill(1) : null, glow = on.some(f => f.does === 'fluo') ? g.createImageData(w, h) : null, pale = on.some(f => f.set.where === 'white') ? whiteMask(d) : null; let mets = false;
        for (let i = 0; i < z.length; i += 4) { z[i] = q.coat * 255; z[i + 1] = q.rough * 255; z[i + 3] = 255; }
        for (const f of on) {
          const a = f.set.where === 'all' ? null : f.set.where === 'file' && f.mask ? fileMask(f.mask, w, h) : f.set.where === 'white' ? pale : ink, col = new THREE.Color(FOILS[f.set.foil]?.[1] || '#fff'), rgb = [col.r, col.g, col.b].map(v => (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055) * 255), holo = f.set.foil === 'holo';
          for (let i = 0, p = 0; i < w * h; i++, p += 4) {
            const k = a ? a[i] / 255 : 1; if (!k) continue; const x = i % w, y = (i - x) / w;
            if (f.does === 'foil') { let c = rgb; if (holo) { const t = (x * .9 + y * 1.3) / w * 9; c = [0, 2.1, 4.2].map(v => 175 + 80 * Math.sin(t + v)); } for (let j = 0; j < 3; j++) d[p + j] = mix(d[p + j], c[j], k); z[p] = mix(z[p], 0, k); z[p + 1] = mix(z[p + 1], f.set.foil === 'black' ? 62 : 46, k); z[p + 2] = Math.max(z[p + 2], 255 * k); up[i] -= .5 * k; flat[i] *= 1 - .8 * k; mets = true; }
            if (f.does === 'uv') { z[p] = Math.max(z[p], 255 * k); z[p + 1] = mix(z[p + 1], 90, k); for (let j = 0; j < 3; j++) d[p + j] *= 1 - .1 * k; }
            if (f.does === 'emboss') up[i] += 1.6 * k;
            if (f.does === 'fluo') { for (let j = 0; j < 3; j++) glow.data[p + j] = d[p + j] * k; glow.data[p + 3] = 255; }
          }
        }
        g.putImageData(img, 0, 0); const c = canvas(w, h); c.getContext('2d').putImageData(orm, 0, 0); q.orm = tex(c); Object.assign(m, { roughnessMap: q.orm, metalnessMap: q.orm, clearcoatMap: q.orm, roughness: 1, metalness: mets ? 1 : 0, clearcoat: 1 });
        if (up) { // 눌리거나 솟은 자리를 부드럽게 하고, 그 위에 천이나 종이의 결을 얹는다
          const R0 = Math.max(1, Math.round(w / 700)), T0 = q.cloth ? W0 : F0, mm = (q.key === 'c:spine' ? Mk.h : Mk.h) / h, N = T0.N, step = N / (q.cloth ? 22.86 : 32) * mm, amp = (q.cloth ? .42 : .12) * set.grain / 40, tmp = new Float32Array(w * h);
          for (const [a, b, n, m, sx, sy] of [[up, tmp, h, w, w, 1], [tmp, up, w, h, 1, w]]) for (let i = 0; i < n; i++) { let v = 0; for (let j = -R0; j <= R0; j++) v += a[i * sx + cap(j, 0, m - 1) * sy]; for (let j = 0; j < m; j++) { b[i * sx + j * sy] = v / (2 * R0 + 1); v += a[i * sx + Math.min(m - 1, j + R0 + 1) * sy] - a[i * sx + Math.max(0, j - R0) * sy]; } }
          for (let y = 0, i = 0; y < h; y++) { const ty = (y * step | 0) % N * N; for (let x = 0; x < w; x++, i++) up[i] += T0.H[ty + (x * step | 0) % N] * amp * flat[i]; }
          q.slope = tex(slopes(up, w, h, 1.5));
        }
        if (glow) { const c = canvas(w, h); c.getContext('2d').putImageData(glow, 0, 0); q.glow = tex(c, true); m.emissiveMap = q.glow; m.emissive.set('#fff'); m.emissiveIntensity = .55; }
      }
      q.map = tex(art, true); m.map = q.map; dress(q); m.needsUpdate = true; paint();
    }
    /* 지금 펼친 곳과 앞뒤 한 장까지만 그린다. 멀어진 그림은 버린다 */
    const pageKey = i => i >= 0 && i < M.pages ? 'p' + i : '', leftOf = k => { if (M.wrap) return k === 0 ? '' : k === 1 ? 'c:frontIn' : k === last() ? 'c:back' : pageKey(2 * (k - 1) - 1); return pageKey(2 * k - 1); }, rightOf = k => { if (M.wrap) return k === last() ? '' : k === 0 ? 'c:front' : k === last() - 1 ? 'c:backIn' : pageKey(2 * (k - 1)); return pageKey(2 * k); };
    async function feed() {
      if (busy || dead || !M) return; busy = true;
      try {
        for (; ;) {
          if (dead || !M) break; const px = cap(Math.ceil(Math.max(...size) * devicePixelRatio * Math.max(1, zoom) / 700) * 700, 1400, 2800), K0 = kOf(sp), near = [kOf(state.lo), kOf(state.hi), K0, K0 + 1, K0 - 1], want = [...new Set([...near.flatMap(k => k < 0 || k > last() ? [] : [leftOf(k), rightOf(k)]), ...(M.wrap ? ['c:front', 'c:back', 'c:spine', ...(Mk.hard ? ['c:frontIn', 'c:backIn'] : [])] : [pageKey(0), pageKey(M.pages - 1)])])].filter(Boolean);
          const next = want.map(k => { look(k); return looks.get(k); }).find(q => q.px < (q.key === 'c:spine' ? 1400 : px)); if (!next) { for (const [k, q] of looks) if (looks.size > 22 && !want.includes(k)) { looks.delete(k); drop(q); } break; }
          const p = q => q.key === 'c:spine' ? 1400 : px; if (!say.textContent && !next.px) say.textContent = '쪽을 그리는 중'; await fill(next, p(next)); next.px = Math.max(next.px, p(next));
        }
      } finally { busy = false; say.textContent = ''; }
    }

    /* ---------- 책 세우기 ---------- */
    function build() {
      making(); body.clear(); edge?.dispose(); for (const m of Object.values(meshes)) m.geometry?.dispose(); band?.dispose(); band = null; const plain = new THREE.MeshPhysicalMaterial({ color: '#fff', vertexColors: true, roughness: .95, specularIntensity: .25 }); edge = tex(edgeArt(M.leaves, M.cuts, Mk.hard ? set.end : ''), true);
      const side = new THREE.MeshPhysicalMaterial({ color: M.paper('p0')[3], map: edge, roughness: .95, specularIntensity: .2 }), core = new THREE.MeshPhysicalMaterial({ color: '#f1efe9', roughness: .9 }), steel = new THREE.MeshPhysicalMaterial({ color: '#c9ccd2', metalness: 1, roughness: .28 }), add = (k, nx, ny, m) => { const s = surf(THREE, nx, ny, m); meshes[k] = s; body.add(s); return s; };
      meshes = { plain, side, core }; for (const k of ['R', 'L']) { add('top' + k, S, 1, plain); add('low' + k, S, 1, plain); add('head' + k, S, ROWS, side); add('tail' + k, S, ROWS, side); add('fore' + k, ROWS, 1, side); }
      add('liftF', S, TALL, plain); add('liftB', S, TALL, plain);
      if (M.wrap) for (const k of ['front', 'back']) { add(k, S + 4, 9, plain); add(k + 'In', S, 1, plain); add(k + 'E', S, 1, core); add(k + 'T', S, 1, core); add(k + 'O', 1, 1, core); } if (M.wrap) { add('spine', 18, 9, plain); add('spineIn', 1, 1, plain); add('spineE', 18, 1, core); add('spineT', 18, 1, core); }
      for (const [k, m] of Object.entries(meshes)) if (m.fill) m.mm = /^spine/.test(k) ? [M.T + 2 * Mk.c, Mk.h] : /^(front|back)/.test(k) ? [Mk.w, Mk.h] : [M.w, M.h];
      // 삽지: 앞면과 뒷면을 따로 그린다. 트레싱지처럼 비치는 종이는 반투명으로
      for (const l of slipLooks) { l.map?.dispose(); l.mat.dispose(); } slipLooks = [];
      for (const q of M.slips) for (const f of ['front', 'back']) { const mat = new THREE.MeshPhysicalMaterial({ color: '#fff', vertexColors: true, roughness: .92, specularIntensity: .3, normalMap: grain }); if (q.clear) Object.assign(mat, { transparent: true, opacity: .62 }); const m = add(`slip-${f}-${q.id}`, SX, SY, mat); m.mm = [q.w, q.h]; m.castShadow = !q.clear; q[f] = m; slipLooks.push({ mat, q, f }); }
      seats(); slipArt();
      if (Mk.hard) { // 책등 위아래의 꽃천
        const c = canvas(8, 64), g = c.getContext('2d'); g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 8, 64); g.fillStyle = set.end; g.fillRect(0, 0, 8, 32); const t = tex(c, true, true); t.repeat.set(1, Math.max(2, Math.round(M.T / 1.4))); band = t; meshes.bands = [1, -1].map(y => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.95 * U, .95 * U, M.T * .98 * U, 12), new THREE.MeshPhysicalMaterial({ map: t, roughness: .8 })); m.position.y = y * (M.h / 2 + .35) * U; m.castShadow = m.receiveShadow = true; body.add(m); return m; });
      }
      const wire = (r, l) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * U, r * U, l * U, 10), M.binding === 'saddle' ? steel : new THREE.MeshPhysicalMaterial({ color: '#f4f1e8', roughness: .9 })); m.castShadow = true; body.add(m); return m; };
      meshes.wires = M.binding === 'saddle' ? [-.27, .27].flatMap(y => [0, 1].map(k => ({ y: y * M.h, inner: !!k, m: wire(.32, 12) }))) : M.binding === 'sewn' ? [-.4, -.24, -.08, .08, .24, .4].map(y => ({ y: y * M.h, inner: true, m: wire(.28, M.h * .11) })) : [];
      paper();
    }
    function paper() { const c = M.paper('p0')[3]; meshes.plain.color.set(c); meshes.side.color.set(c); for (const q of looks.values()) dress(q); for (const l of slipLooks) l.mat.normalScale.setScalar(.3 * set.grain / 40); }
    /* 삽지 앞뒤 그림. 그림을 넣지 않았으면 이름과 크기만 적힌 종이 */
    async function slipArt() {
      const mine = M, list = slipLooks; for (const l of list) l.mat.normalScale.setScalar(.3 * set.grain / 40);
      for (const l of list) { let c = null; try { c = await M.slipArt?.(l.q, l.f); } catch (e) { console.error(e); } if (dead || M !== mine || slipLooks !== list) return; if (!c) continue; l.map = tex(c, true); l.mat.map = l.map; l.mat.needsUpdate = true; paint(); }
    }
    /* 삽지가 놓인 자리. 책등 사이 g에 낀 i번째 삽지는 넘기기 전이면 오른쪽 더미 위, 넘겼으면 왼쪽 더미 위에 얹히고,
       책장이 넘어가는 동안 그 책장에 얹힌 것은 함께 넘어간다. 더미 속에 묻힌 것은 보이지 않는다.
       높이는 모두 곡선의 바깥쪽(넘기기 전 면의 법선 nF) 방향으로 잰다: 오른쪽에서는 위, 왼쪽에서는 아래 */
    function slips(G, tl, tr, lo, hi, jl, jh, u, go, sheet, T) {
      if (!M.slips.length) return; const { w, h, dir } = M, A = G.right(tr), B = G.left(tl), bump = M.binding === 'nup' ? 0 : .09, row = (uu, r) => cap(uu + bump * Math.sin(PI * uu) * (.5 - r), 0, 1);
      const n = Math.min(24, hi - lo), crowd = Math.max(slipN.get(lo) || 0, slipN.get(hi) || 0), offS = .1 + n * .02 + (crowd ? SG * crowd + .05 : 0), lagS = M.binding === 'nup' ? 0 : .55, sheetAt = r => lifting(A, B, row(u, r), lagS, w);
      for (const q of M.slips) {
        const g = q.g, i = q.i, cnt = slipN.get(g) || 0, rL = jl, rR = cnt - jh, m = jh - jl; let mode = '';
        if (lo === hi) mode = g !== lo ? '' : i < jl ? 'L' : i >= jh ? 'R' : 'T'; else mode = g === lo ? (i < jl ? 'L' : sheet ? 'F' : '') : g === hi ? (i < jh ? (sheet ? 'K' : '') : 'R') : '';
        q.front.visible = mode !== '' && mode !== 'L'; q.back.visible = mode !== '' && mode !== 'R'; if (!mode) continue;
        // 쪽 위에 누운 삽지는 쪽과 거의 붙어 있어 깊이를 가리지 못하고 쪽 글씨가 비친다. 누운 동안만 화면 쪽으로 조금 당긴다.
        // 책장이 넘어가는 동안에는 거의 당기지 않는다. 막 들리기 시작한 책장은 삽지와 가까워, 많이 당기면 삽지가 그 책장을 뚫고 보인다
        for (const k of ['front', 'back']) Object.assign(q[k].material, { polygonOffset: mode === 'R' || mode === 'L', polygonOffsetFactor: sheet ? 0 : -1, polygonOffsetUnits: sheet ? -1 : -4 });
        const ys = Array.from({ length: SY + 1 }, (_, j) => (h / 2 - q.y - q.h + j / SY * q.h) / h + .5), lagT = q.how === 'loose' ? .25 : .55, offT = SB + SG * (Math.max(rL, rR) + (m - 1) / 2) + .05;
        const rows = ys.map(r => mode === 'R' ? { c: A, off: 0, d: SB + (cnt - 1 - i) * SG } : mode === 'L' ? { c: B, off: 0, d: -(SB + i * SG) } : mode === 'F' ? { c: sheetAt(r), off: offS, d: .02 + SB + (cnt - 1 - i) * SG } : mode === 'K' ? { c: sheetAt(r), off: offS, d: -(.02 + SB + i * SG) } : { c: lifting(A, B, row(u, r), lagT, w), off: offT, d: (jh - 1 - i - (m - 1) / 2) * SG });
        const sc = q.x + q.w / 2, yc = h / 2 - q.y - q.h / 2;
        for (const [k, f] of [['front', 1], ['back', -1]]) { if (!q[k].visible) continue; q[k].fill(dir, (a, j) => { const t = a / SX, R = rows[j], s0 = q.x + t * q.w, Y0 = h / 2 - q.y - q.h + j / SY * q.h, s = cap(s0 + (Y0 - yc) * q.tilt + q.shift, 0, w), Y = Y0 - (s0 - sc) * q.tilt, [x, z, an] = along(R.c, s), nx = -Math.sin(an), nz = Math.cos(an), d = R.d + f * SK; return [x + nx * d, Y, z + R.off + nz * d, nx * f, 0, nz * f, (f > 0) === (dir > 0) ? t : 1 - t, j / SY]; }); }
      }
    }
    /* lo쪽 펼침에서 hi쪽 펼침으로 u만큼 넘어간 모습 */
    function pose() {
      const { u } = state, lo = kOf(state.lo), hi = kOf(state.hi), jl = jOf(state.lo), jh = jOf(state.hi), { w, h, dir } = M, T = M.T, wrap = M.wrap, turned = k => wrap ? cap(k - 1, 0, M.leaves) : k, tl = T * mix(turned(lo), turned(hi), u) / M.leaves, tr = T - tl, pw = M.binding === 'sewn' ? 1.15 : 1.9;
      const G = M.binding === 'saddle' ? folded(T, tl, w) : M.binding === 'nup' ? loose(T, tl, w) : glued(T, tl, w, pw, Math.min(7, 1.2 + T * .32) * (w / 148)), fu = !wrap ? 0 : lo === 0 ? hi === 0 ? 0 : u : 1, bu = !wrap ? 0 : hi === last() ? lo === hi ? 1 : u : 0, go = lo !== hi, sheet = go && !(wrap && (lo === 0 || hi === last())), eps = .02;
      const flat = (m, c, side, dh, mat, dark = 1) => { m.visible = !!mat; if (!mat) return; m.material = mat; const sg = side === 'R' ? 1 : -1; m.fill(dir, (i, j) => { const a = c.a[i], nx = -Math.sin(a) * sg, nz = Math.cos(a) * sg, s = c.s[i] / w, ao = dark ? 1 - .2 * Math.exp(-c.s[i] / (2 + T * .1)) : 1; return [c.x[i] + nx * dh, (j - .5) * h, c.h[i] + nz * dh, nx, 0, nz, (side === 'R') === (dir > 0) ? s : 1 - s, j, ao]; }); };
      for (const k of ['R', 'L']) {
        const q = k === 'R' ? tr : tl, f = k === 'R' ? G.right : G.left, on = q > 1e-4, at = i => q * i / ROWS; for (const n of ['top', 'low', 'head', 'tail', 'fore']) meshes[n + k].visible = on; if (!on) continue;
        const cs = Array.from({ length: ROWS + 1 }, (_, i) => f(at(i))), sg = k === 'R' ? 1 : -1, v = i => k === 'R' ? 1 - at(i) / T : at(i) / T;
        flat(meshes['top' + k], cs[ROWS], k, eps, look(k === 'R' ? (wrap ? pageKey(2 * Math.max(0, hi - 1)) : rightOf(hi)) : wrap ? pageKey(2 * Math.min(lo, last() - 1) - 3) : leftOf(lo)));
        // 표지가 따로 없는 책은 더미의 맨 아래가 곧 앞뒤 표지이다
        const low = cs[0], m = meshes['low' + k], mat = wrap ? meshes.plain : look(k === 'R' ? pageKey(M.pages - 1) : pageKey(0)); m.material = mat; m.fill(dir, (i, j) => { const a = low.a[i], nx = Math.sin(a) * sg, nz = -Math.cos(a) * sg, s = low.s[i] / w; return [low.x[i] + nx * eps, (j - .5) * h, low.h[i] + nz * eps, nx, 0, nz, (k === 'R') === (dir > 0) ? 1 - s : s, j]; });
        for (const [n, y] of [['head', 1], ['tail', -1]]) meshes[n + k].fill(dir, (i, j) => [cs[j].x[i], y * h / 2, cs[j].h[i], 0, y, 0, i / S * 2, v(j)]);
        meshes['fore' + k].fill(dir, (i, j) => [cs[i].x[S], (j - .5) * h, cs[i].h[S], sg, 0, 0, j * 2, v(i)]);
      }
      const F = meshes.liftF, K = meshes.liftB; F.visible = K.visible = sheet;
      if (sheet) { // off는 늘 위로 띄우는 높이, skin은 앞뒤 면의 간격. 왼쪽에 누울 때 법선이 뒤집히므로 띄우는 높이를 법선에 곱하면 왼쪽 더미 밑으로 들어간다
        const A = G.right(tr), B = G.left(tl), n = Math.min(24, hi - lo), crowd = Math.max(slipN.get(lo) || 0, slipN.get(hi) || 0), off = .1 + n * .02 + (crowd ? SG * crowd + .05 : 0), skin = .02, lag = M.binding === 'nup' ? 0 : .55, cs = Array.from({ length: TALL + 1 }, (_, j) => lifting(A, B, cap(u + (M.binding === 'nup' ? 0 : .09) * Math.sin(PI * u) * (.5 - j / TALL), 0, 1), lag, w));
        F.material = look(rightOf(lo)); K.material = look(leftOf(hi)); const shade = c => 1 - .15 * Math.exp(-c / (2.2 + T * .16));
        F.fill(dir, (i, j) => { const c = cs[j], a = c.a[i], s = c.s[i] / w; return [c.x[i] - Math.sin(a) * skin, (j / TALL - .5) * h, c.h[i] + off + Math.cos(a) * skin, -Math.sin(a), 0, Math.cos(a), dir > 0 ? s : 1 - s, j / TALL, shade(c.s[i])]; });
        K.fill(dir, (i, j) => { const c = cs[j], a = c.a[i], s = c.s[i] / w; return [c.x[i] + Math.sin(a) * skin, (j / TALL - .5) * h, c.h[i] + off - Math.cos(a) * skin, Math.sin(a), 0, -Math.cos(a), dir > 0 ? 1 - s : s, j / TALL, shade(c.s[i])]; });
      }
      if (wrap) {
        const { w: cw, h: ch, c, r: rd, hard } = Mk, arc = j => { const f = (j < 5 ? j - 4 : j - 5) * PI / 8; return [Math.sin(f), 1 - Math.cos(f), j < 5 ? -1 : 1]; }, rowY = j => { const [sn, , sg] = arc(j); return sg * (ch / 2 - rd) + rd * sn; };
        const ss = hard ? Array.from({ length: S + 1 }, (_, i) => i <= 26 ? 16 * i / 26 : 16 + (cw - rd - 16) * (i - 26) / (S - 26)) : steps(cw - rd), groove = s => hard ? 1.15 * Math.exp(-(((s - 7) / 1.7) ** 2)) : 0, wall = hard ? null : meshes.core;
        const put = (k, P, u, out) => { // out: 바깥면이 진행 방향의 왼쪽(1)인지 오른쪽(-1)인지
          const lag = hard ? 0 : .16, C = run(P[0], P[1], ss, s => mix(0, PI, hard ? ease(u) : ease(cap(u * (1 + lag) - lag * (1 - s / cw), 0, 1)))), N = i => [-Math.sin(C.a[i]) * out, Math.cos(C.a[i]) * out], D = i => [Math.cos(C.a[i]), Math.sin(C.a[i])], fr = k === 'front', side = (s, back) => (fr !== back) === (dir > 0) ? s / cw : 1 - s / cw, m = meshes[k], n = meshes[k + 'In']; m.material = look('c:' + k); n.material = look(`c:${k}In`); for (const e of 'ETO') meshes[k + e].material = wall || m.material;
          m.fill(dir, (i, j) => { const q = Math.min(i, S), f = Math.max(0, i - S) * PI / 8, [a, b] = N(q), [tx, th] = D(q), [sn, lo, sg] = arc(j), go = rd * Math.sin(f), d = Math.max(0, c - groove(ss[q]) - rd * (1 - Math.cos(f)) - rd * lo), y = rowY(j); return [C.x[q] + tx * go + a * d, y, C.h[q] + th * go + b * d, a + tx * Math.sin(f), sn, b + th * Math.sin(f), side(ss[q] + go, false), y / ch + .5]; }, true);
          n.fill(dir, (i, j) => { const [a, b] = N(i), [tx, th] = D(i), g = i === S ? rd : 0; return [C.x[i] + tx * g, (j - .5) * ch, C.h[i] + th * g, -a, 0, -b, side(ss[i] + g, true), j]; });
          for (const [e, y] of [['E', 1], ['T', -1]]) meshes[k + e].fill(dir, (i, j) => { const [a, b] = N(i), d = Math.max(0, c - groove(ss[i]) - rd) * j; return [C.x[i] + a * d, y * ch / 2, C.h[i] + b * d, 0, y, 0, side(ss[i], false), y > 0 ? 1 : 0]; });
          meshes[k + 'O'].fill(dir, (i, j) => { const [a, b] = N(S), [tx, th] = D(S), d = (c - rd) * i; return [C.x[S] + tx * rd + a * d, (j - .5) * ch, C.h[S] + th * rd + b * d, tx, 0, th, side(cw, false), j]; });
        };
        put('front', G.B, fu, 1); put('back', G.A, bu, -1);
        const [ex, eh] = G.e, [nx, nh] = G.n, L = T + 2 * Math.abs(G.sin) * c, rs = Math.min(hard ? 2.2 : .12, L / 3), drop = c * Math.abs(G.sin), belly = hard ? T * .06 : 0, P = (t, d) => { const q = (t - .5) * L; return [ex * q - nx * d, eh * q - nh * d]; }, col = i => .5 - .5 * Math.cos(PI * i / 18), out = t => { const over = Math.max(0, Math.abs(t - .5) * L - (L / 2 - rs)) / rs; return c + belly * (1 - (2 * t - 1) ** 2) - drop * (1 - Math.sqrt(Math.max(0, 1 - over * over))); };
        // 책등은 뒤표지 쪽(t=0)에서 앞표지 쪽(t=1)으로. 바깥에서 보면 왼쪽 묶음 책의 왼쪽이 뒤표지이다
        const sm = look('c:spine'), su = t => dir > 0 ? t : 1 - t; meshes.spine.material = sm; if (hard) meshes.spineIn.material = sm; meshes.spineE.material = meshes.spineT.material = wall || sm;
        meshes.spine.fill(dir, (i, j) => { const t = col(i), [sn, lo] = arc(j), y = rowY(j), [a, b] = P(t, Math.max(0, out(t) - rd * lo)), w = (2 * t - 1) * .5; return [a, y, b, -nx + ex * w, sn, -nh + eh * w, su(t), y / ch + .5]; }, true); meshes.spineIn.fill(dir, (i, j) => { const [a, b] = P(i, 0); return [a, (j - .5) * ch, b, nx, 0, nh, i, j]; });
        for (const [e, y] of [['spineE', 1], ['spineT', -1]]) meshes[e].fill(dir, (i, j) => { const t = col(i), [a, b] = P(t, Math.max(0, out(t) - rd) * j); return [a, y * ch / 2, b, 0, y, 0, su(t), y > 0 ? 1 : 0]; });
        if (Mk.hard) for (const m of meshes.bands) { m.quaternion.setFromUnitVectors(Y, seen.set(ex * dir, 0, eh).normalize()); m.position.x = nx * .9 * dir * U; m.position.z = nh * .9 * U; }
      }
      for (const { y, inner, m } of meshes.wires) {
        let p = null; if (M.binding === 'saddle') { if (!inner) p = G.low < 1e-6 ? [-.12, G.hc] : [0, -.12]; else if (Math.abs(tl - tr) < 1e-6 && !go) p = [0, T / 2 + .12]; } else if (!go && M.mids.has(lo)) { const a = G.right(tr), b = G.left(tl); p = [(a.x[3] + b.x[3]) / 2, (a.h[3] + b.h[3]) / 2 + .2]; }
        m.visible = !!p; if (p) m.position.set(p[0] * dir * U, y * U, p[1] * U);
      }
      const openL = wrap ? fu : lo === 0 ? hi === 0 ? 0 : ease(u) : 1, openR = 1 - (wrap ? bu : hi === last() ? lo === hi ? 1 : ease(u) : 0); offX = (openR - openL) / 2 * w * dir; body.position.set(-offX * U, 0, (M.binding === 'saddle' || M.binding === 'nup' ? -T / 2 : 0) * U);
      slips(G, tl, tr, lo, hi, jl, jh, u, go, sheet, T);
      M.half = [w * (openL + openR) / 2 + T / 2 + Mk.over, h / 2 + Mk.over, T / 2 + (wrap ? Mk.c : 0) + (go ? w * .5 * Math.sin(PI * u) : 0) + .4];
    }

    /* ---------- 빛과 배경 ---------- */
    /* 한 번에 끝내지 않고 여러 장을 겹쳐 평균 낸다. 장마다 조명을 넓은 판 위의 다른 점에, 하늘빛을 다른 방향에 두면
       그림자 끝이 번지고 책장 사이와 책 밑이 저절로 어두워진다. 움직이는 동안은 몇 장만, 멈추면 이어서 곱게 */
    const half = (i, b) => { let f = 1, v = 0; for (i++; i; i = Math.floor(i / b)) v += (f /= b) * (i % b); return v; }, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
    const pass = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 p;${frag}`, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }), blend = pass({ a: { value: null }, b: { value: null }, k: { value: 1 } }, 'uniform sampler2D a,b;uniform float k;void main(){vec4 n=min(texture2D(b,p),vec4(12.));gl_FragColor=k>=1.?n:mix(texture2D(a,p),n,k);}');
    const develop = pass({ a: { value: null } }, `uniform sampler2D a;vec3 tone(vec3 c){float s=.76,d=.15,x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float m=max(c.r,max(c.g,c.b));if(m<s)return c;float e=1.-s,n=1.-e*e/(m+e-s);c*=n/m;float g=1.-1./(d*(m-n)+1.);return mix(c,vec3(n),g);}
      void main(){vec4 t=texture2D(a,p);if(t.a<.0005){gl_FragColor=vec4(0.);return;}vec3 c=tone(t.rgb/t.a);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(clamp(c,0.,1.)*t.a,t.a);}`);
    const film = (w, h, ms) => { const one = (type, depth, samples = 0) => new THREE.WebGLRenderTarget(w, h, { type, samples, depthBuffer: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); return { w, h, n: 0, one: one(THREE.HalfFloatType, true, ms), a: one(THREE.FloatType, false), b: one(THREE.FloatType, false), drop() { this.one.dispose(); this.a.dispose(); this.b.dispose(); } }; };
    let F = null, live = 2, pace = 2, later = 0, last0 = 0, shooting = false, key0 = [0, 0, 1], reach = 1, FINE = 72; const put = (l, d) => { const c = book.position; l.target.position.copy(c); l.position.set(c.x + d[0] * reach * 2.7, c.y + d[1] * reach * 2.7, d[2] * reach * 2.7); };
    function expose(f, count) {
      for (let q = 0; q < count; q++) {
        const i = f.n, wide = .015 + set.soft / 100 * .46, a = half(i, 2) * 2 * PI, d = Math.sqrt(half(i, 3)) * wide * (i < 6 ? .4 : 1), /* 움직이는 동안의 몇 장은 그림자가 갈라져 보이지 않게 모은다 */ [x, y, z] = key0, n = Math.hypot(x, y) || 1, e = n > 1e-3 ? [-y / n, x / n, 0] : [1, 0, 0], g = [y * e[2] - z * e[1], z * e[0] - x * e[2], x * e[1] - y * e[0]]; put(sun, [0, 1, 2].map(k => key0[k] + (e[k] * Math.cos(a) + g[k] * Math.sin(a)) * d));
        const u = half(i, 5) * .93, t = half(i, 7) * 2 * PI; put(sky, [Math.sqrt(u) * Math.cos(t), Math.sqrt(u) * Math.sin(t), Math.sqrt(1 - u)]);
        cam.setViewOffset(f.w, f.h, half(i, 11) - .5, half(i, 13) - .5, f.w, f.h); R.setRenderTarget(f.one); R.clear(); R.render(scene, cam);
        blend.uniforms.a.value = f.a.texture; blend.uniforms.b.value = f.one.texture; blend.uniforms.k.value = 1 / (i + 1); quad.material = blend; R.setRenderTarget(f.b); R.render(flat, eye); [f.a, f.b] = [f.b, f.a]; f.n++;
      }
      cam.clearViewOffset(); develop.uniforms.a.value = f.a.texture; quad.material = develop; R.setRenderTarget(null); R.render(flat, eye);
    }
    function stageUp() {
      const [W, H] = size, r = Math.hypot(M.w + 6, M.h / 2) * U * 1.04, fit = Math.max(M.h, 2 * M.w * H / Math.max(1, W) * 1.05) * U * .5 / Math.tan(cam.fov * PI / 360) * 1.3, D = fit / zoom; reach = r;
      cam.aspect = W / H; cam.position.set(0, 0, D); cam.near = Math.max(.02, D * .05, D - r * 1.4); /* 너무 가까이 잡으면 0.1mm 떨어진 종이의 앞뒤를 가리지 못해 두 쪽이 번갈아 비친다 */ cam.far = D + r * 6 + 40; cam.updateProjectionMatrix(); const per = 2 * D * Math.tan(cam.fov * PI / 360) / H; book.position.set(pan[0] * per, (27 - pan[1]) * per, 0); // 아래 막대에 가리는 만큼 위로
      const az = set.az * PI / 180, el = set.el * PI / 180; key0 = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)]; sun.intensity = 2.5 * set.power / 100 * 7.3 * r * r; sun.angle = .48; sun.penumbra = .25; sun.shadow.camera.near = r; sun.shadow.camera.far = r * 6; sky.intensity = 1 * set.ambient / 60; sun.shadow.intensity = sky.shadow.intensity = set.shadow / 100;
      scene.environmentIntensity = .3 * set.ambient / 60 * (.35 + .65 * set.power / 100); scene.environmentRotation.set(0, 0, -az - .66);
      for (const l of [sun, sky]) { const c = l.shadow.camera; if (l === sky) { Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: r * 1.4, far: r * 9 }); c.updateProjectionMatrix(); } l.shadow.bias = -.0005; l.shadow.normalBias = l === sun ? .0035 : .007; l.shadow.radius = 1.2; }
      let low = 0; for (let i = 0; i < 8; i++) { seen.set(...[0, 1, 2].map(k => M.half[k] * U * (i >> k & 1 ? 1 : -1))).applyQuaternion(book.quaternion); low = Math.min(low, seen.z); } floor.position.set(0, 0, low - .01); floor.visible = set.drop && set.bg !== 'black'; floor.material.opacity = set.shadow / 100 * .62; backdrop();
    }
    function draw() {
      if (dead || !M || shooting || !F) return; cancelAnimationFrame(later); const now = performance.now(), gap = now - last0; last0 = now; if (gap < 200) live = gap > 30 ? Math.max(1, live - 1) : gap < 19 ? Math.min(6, live + 1) : live; stageUp(); F.n = 0; expose(F, live); let was = now;
      const more = t => { if (dead || shooting) return; pace = t - was > 34 ? Math.max(1, pace - 1) : Math.min(8, pace + 1); was = t; expose(F, Math.min(pace, FINE - F.n)); if (F.n < FINE) later = requestAnimationFrame(more); }; later = requestAnimationFrame(more);
    }
    /* 색 배경은 빛이 오는 쪽이 조금 밝은 벽처럼. 색을 고르게 빼내야 하면 끌 수 있다 */
    const glowAt = () => { const a = set.az * PI / 180, r = Math.cos(set.el * PI / 180); return [.5 + Math.sin(a) * r * .55, .5 - Math.cos(a) * r * .55]; }; let bgNow = '';
    function backdrop() {
      const [x, y] = glowAt(), css = set.bg === 'color' ? `${set.glow ? `radial-gradient(circle farthest-corner at ${x * 100}% ${y * 100}%,#ffffff2b,#ffffff00 45%,#00000042),` : ''}${set.color}` : set.bg === 'image' && bgImg ? `center/cover url(${bgImg.src})` : set.bg === 'none' ? 'repeating-conic-gradient(#2b2b2e 0 25%,#1c1c1f 0 50%) 0 0/22px 22px' : '#000'; if (css !== bgNow) bgEl.style.background = bgNow = css;
    }
    function fitView() { const b = stage.getBoundingClientRect(); if (!b.width || !b.height) return; size = [Math.round(b.width), Math.round(b.height)]; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(...size, false); const b2 = [cv.width, cv.height]; if (!F || F.w !== b2[0] || F.h !== b2[1]) { F?.drop(); F = film(...b2, 4); } if (M) { feed(); draw(); } }
    const watch = new ResizeObserver(fitView); watch.observe(stage);

    /* ---------- 넘기기 ---------- */
    function names() {
      const n = end(); slide.max = n; slide.value = sp; slide.style.setProperty('--at', n ? sp / n : 0); const nm = k => !k ? '' : k[0] === 'p' ? M.label(+k.slice(1)) : ({ 'c:front': '앞표지', 'c:back': '뒤표지', 'c:frontIn': '앞표지 안쪽', 'c:backIn': '뒤표지 안쪽' })[k], K0 = kOf(sp), J0 = jOf(sp), l = [leftOf(K0), rightOf(K0)].filter(Boolean).map(nm), at = M.slips.filter(q => q.g === K0), short = t => t.length > 12 ? t.slice(0, 11) + '…' : t, ins = [J0 > 0 && `${short(at[J0 - 1].name)} 뒷면`, J0 < at.length && `${short(at[J0].name)} 앞면`].filter(Boolean).join(', ');
      where.textContent = (l.every(t => /^\d+$/.test(t)) ? l.join('–') + '쪽' : l.map(t => /^\d+$/.test(t) ? t + '쪽' : t).join(', ')) + (ins ? ` · ${ins}` : ''); where.title = where.textContent;
      stage.querySelector('[data-go="-1"]').disabled = sp <= 0; stage.querySelector('[data-go="1"]').disabled = sp >= n;
    }
    const rest = k => { sp = k; seat = { id: M.id, sp }; state = { lo: k, hi: k, u: 0 }; pose(); names(); feed(); paint(); };
    /* from에서 to까지 스스로 넘어간다. 돌리기와 옮기기에는 움직임이 이어지지 않고, 책장만 끝까지 눕는다 */
    function flow(to, from = null) {
      cancelAnimationFrame(moving); const s = state, a = from ?? s.u, dur = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 620 * Math.max(.35, Math.abs(to - a)), t0 = performance.now(); sp = to ? s.hi : s.lo; names(); feed();
      return new Promise(done => { const tick = now => { if (dead || state !== s) return done(false); const k = dur ? cap((now - t0) / dur, 0, 1) : 1; s.u = mix(a, to, from === null && a > 0 && a < 1 ? 1 - (1 - k) ** 2 : ease(k)); pose(); draw(); if (k < 1) moving = requestAnimationFrame(tick); else { rest(to ? s.hi : s.lo); done(true); } }; tick(t0); });
    }
    function turnTo(k) { k = cap(k, 0, end()); if (state.lo !== state.hi) rest(sp); if (k === sp) return; const fwd = k > sp; state = fwd ? { lo: sp, hi: k, u: 0 } : { lo: k, hi: sp, u: 1 }; return flow(fwd ? 1 : 0, fwd ? 0 : 1); }
    /* 책장 바깥 끝을 잡았는지. 잡았으면 어느 쪽인지 돌려준다 */
    function aim(e) { const b = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); }
    function edgeAt(e) {
      if (state.lo !== state.hi) return 0; aim(e); const hit = ray.intersectObjects(body.children.filter(m => m.visible), false)[0]; if (!hit) return 0; const local = body.worldToLocal(hit.point.clone()), n = hit.face.normal, x = local.x / U * M.dir; if (n.z < .3 || Math.abs(x) < M.w * .8) return 0;
      return x > 0 ? (sp < end() ? 1 : 0) : sp > 0 ? -1 : 0;
    }
    function edgeX(e) { aim(e); const o = body.worldToLocal(ray.ray.origin.clone()), d = body.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction)).sub(o); if (Math.abs(d.z) < 1e-5) return null; const t = (M.T / 2 * U - o.z) / d.z; return (o.x + d.x * t) / U * M.dir; }

    /* ---------- 커서 ---------- */
    let held = null, way = 'turn'; const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), spin = (axis, a) => book.quaternion.premultiply(Q.setFromAxisAngle(axis, a)), pts = new Map();
    const LOOKS = { front: [0, 0, 0], tilt: [-.6, .42, .22], spine: [-.16, 1.12, 0], back: [0, PI, 0] };
    function face(k) { const end = M && kOf(sp) === last(), shut = M && (kOf(sp) === 0 || end), [x, y, z] = end && k === 'back' ? LOOKS.front : LOOKS[k], way = end && k === 'spine' ? -1 : 1; // 끝까지 넘긴 책은 뒤표지가 이미 앞을 본다
      book.quaternion.setFromEuler(new THREE.Euler(x, y * way * (M?.dir ?? 1), z * (M?.dir ?? 1), 'XYZ')); pan = [0, 0]; zoom = shut ? 1.22 : 1; paint(); }
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      if (!M) return; stage.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size > 1) { if (held?.page) flow(held.page > 0 ? 0 : 1); held = { pinch: true }; return; }
      const move = way === 'move' || e.button === 2 || e.button === 1 || e.shiftKey, page = move ? 0 : edgeAt(e); held = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, move, page, far: false };
      if (page) state = page > 0 ? { lo: sp, hi: sp + 1, u: 0 } : { lo: sp - 1, hi: sp, u: 1 }; cv.style.cursor = 'grabbing';
    });
    cv.addEventListener('pointermove', e => {
      if (!M) return; if (!held) { const s = edgeAt(e); cv.style.cursor = way === 'move' ? 'move' : s ? 'pointer' : 'grab'; if (s !== over) { over = s; cv.title = s ? '끌거나 눌러서 넘기기' : ''; } return; }
      if (held.pinch) { const was = [...pts.values()]; if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const now = [...pts.values()]; if (now.length < 2) return; const d = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, c = (p, k) => (p[0][k] + p[1][k]) / 2; zoom = cap(zoom * d(now) / d(was), .3, 9); pan[0] += c(now, 0) - c(was, 0); pan[1] += c(now, 1) - c(was, 1); return paint(); }
      const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; if (Math.hypot(e.clientX - held.x0, e.clientY - held.y0) > 3) held.far = true; if (!held.far) return;
      if (held.page) { const x = edgeX(e); if (x !== null) { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, k = Math.cos(PI * m) * M.w; k > x ? a = m : b = m; } state.u = (a + b) / 2; pose(); feed(); paint(); } return; }
      if (held.move) { pan[0] += dx; pan[1] += dy; } else { const k = PI / Math.min(...size) * 1.15; if (e.altKey) spin(Z, -dx * k); else { spin(Y, dx * k); spin(X, dy * k); } } paint();
    });
    const release = e => { pts.delete(e.pointerId); if (held?.pinch) { if (!pts.size) held = null; return; } const q = held; held = null; cv.style.cursor = 'grab'; if (q?.page) flow(e.type === 'pointercancel' ? (q.page > 0 ? 0 : 1) : q.far ? +(state.u > .5) : +(q.page > 0), q.far ? null : q.page > 0 ? 0 : 1); };
    cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
    cv.addEventListener('wheel', e => { e.preventDefault(); const b = cv.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, z = cap(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), .3, 9), k = z / zoom; pan = [x - (x - pan[0]) * k, y - (y - pan[1]) * k]; zoom = z; paint(); clearTimeout(held0); held0 = setTimeout(feed, 200); }, { passive: false }); let held0 = 0;
    const keys = e => { if (!M || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || !(document.getElementById('shelf')?.hidden ?? true) || (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target !== slide)) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); turnTo(sp + d * M.dir); } }; addEventListener('keydown', keys);
    stage.addEventListener('click', e => { const g = e.target.dataset?.go, l = e.target.dataset?.look; if (g) turnTo(sp + +g); if (l) face(l); });
    slide.addEventListener('input', () => { cancelAnimationFrame(moving); rest(+slide.value); });

    /* ---------- 옆 칸 ---------- */
    const range = (k, name, a, b, unit = '%') => `<label class="v3r"><span>${name}</span><output>${set[k]}${unit}</output><input type="range" data-k="${k}" data-u="${unit}" min="${a}" max="${b}" value="${set[k]}"></label>`, sel = (at, name, list, v) => `<label class="v3f"><span>${name}</span><select ${at}>${Object.entries(list).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${Array.isArray(t) ? t[0] : t}</option>`).join('')}</select></label>`;
    const colour = (k, name) => `<div class="v3f"><span>${name}</span><button type="button" class="v3w" data-col="${k}" style="--c:${set[k]}"><i></i>${set[k].toUpperCase()}</button></div>`;
    function side() {
      const kinds = new Map(); for (const [key, l] of M.fx) for (const f of l) { const q = kinds.get(f.kind) || { ...f, does: effect(f), at: [] }; if (!q.at.includes(key)) q.at.push(key); kinds.set(f.kind, q); }
      const rows = [...kinds.values()].filter(f => f.does !== 'paper' && f.does !== 'ink').map(f => { const v = { ...firstOf(f), ...(fxSet[`${M.id}/${f.kind}`] || {}) }, n = f.at.length > 1 ? `${f.at.length}곳` : f.at[0][0] === 'p' ? M.label(+f.at[0].slice(1)) + '쪽' : ({ front: '앞표지', back: '뒤표지', spine: '책등', frontIn: '앞표지 안쪽', backIn: '뒤표지 안쪽' })[f.at[0].slice(2)] || '표지'; if (!f.does) return `<div class="v3x off"><b>${esc(f.name)}</b><small>${n}</small><p>자르거나 접는 자리를 알 수 없어 3D에는 나타나지 않습니다.</p></div>`;
        return `<div class="v3x" data-f="${esc(f.kind)}"><label class="v3c"><input type="checkbox" data-x="on"${v.on ? ' checked' : ''}><b>${esc(f.name)}</b></label><small>${n}</small>${f.does === 'foil' ? sel('data-x="foil"', '색', FOILS, v.foil) : ''}${sel('data-x="where"', '자리', Object.fromEntries(WHERE), v.where)}${v.where === 'file' ? `<label class="chip v3m"><input class="vh" type="file" accept="image/*" data-x="mask">${masks.has(`${M.id}/${f.kind}`) ? '이미지 바꾸기' : '이미지 고르기'}</label><p>검은 부분에 가공이 들어갑니다. 이미지는 앱을 닫으면 다시 골라야 합니다.</p>` : ''}</div>`; }).join('');
      panel.innerHTML = `<h3>조명</h3><div class="v3l"><div class="v3d" tabindex="0" role="slider" aria-label="빛의 방향. 화살표로 옮깁니다"><i></i></div><p>점을 끌어 빛이 오는 쪽을 정합니다. 가운데로 갈수록 책을 똑바로 비춥니다.</p></div>${range('power', '빛의 세기', 0, 220)}${range('ambient', '둘레 빛', 0, 160)}${range('shadow', '그림자 진하기', 0, 100)}${range('soft', '그림자 번짐', 0, 100)}<button type="button" class="chip" data-do="light">조명 처음 값으로</button>
        <h3>표지와 가공</h3><p>종이, 별색, 리소는 인쇄판에 보이는 그대로 들어갑니다.</p>${M.wrap && M.binding !== 'saddle' ? sel('data-s="make"', '표지', MAKES, set.make) : ''}${M.plain ? colour('cloth', '표지 색') : ''}${Mk.hard ? colour('end', '면지 색') : ''}${M.binding === 'nup' || Mk.cloth ? '' : sel('data-s="coat"', '표지 코팅', COATS, set.coat)}${range('grain', '종이 결', 0, 100)}${rows || '<p>‘가공’ 화면에서 박, 형압, 부분 UV를 쪽이나 표지에 붙이면 여기에 나타납니다.</p>'}
        <h3>배경</h3><div class="v3b">${[['black', '검정'], ['color', '색'], ['image', '이미지'], ['none', '없음']].map(([k, t]) => `<button type="button" class="chip" data-bg="${k}" aria-pressed="${set.bg === k}">${t}</button>`).join('')}</div>${set.bg === 'color' ? colour('color', '배경 색') + `<label class="v3c"><input type="checkbox" data-s="glow"${set.glow ? ' checked' : ''}>배경에 빛 번짐</label>` : ''}${set.bg === 'image' ? '<button type="button" class="chip" data-do="image">다른 이미지</button>' : ''}<input class="vh" type="file" accept="image/*" data-x="bg" tabindex="-1" aria-hidden="true"><label class="v3c"><input type="checkbox" data-s="drop"${set.drop ? ' checked' : ''}>배경에 그림자</label>
        <h3>그림으로 저장</h3><label class="v3c"><input type="checkbox" data-s="clear"${set.clear ? ' checked' : ''}>배경 없이 저장</label><button type="button" class="v3go" data-do="save">PNG 저장</button>
        <h3>책</h3><dl>${M.facts.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${M.note ? `<p>${esc(M.note)}</p>` : ''}`; dot();
    }
    const dot = () => { const d = panel.querySelector('.v3d'), a = set.az * PI / 180, r = Math.cos(set.el * PI / 180); d.firstChild.style.cssText = `left:${50 + Math.sin(a) * r * 50}%;top:${50 - Math.cos(a) * r * 50}%`; d.setAttribute('aria-valuetext', `방향 ${Math.round(set.az)}도, 높이 ${Math.round(set.el)}도`); };
    const relook = () => { for (const q of looks.values()) drop(q); looks.clear(); pose(); feed(); paint(); }, aimLight = (x, y) => { const r = Math.min(.97, Math.hypot(x, y)); set.az = Math.atan2(x, -y) * 180 / PI; set.el = Math.acos(r) * 180 / PI; dot(); paint(); };
    host.addEventListener('change', e => e.stopPropagation());
    panel.addEventListener('pointerdown', e => { const d = e.target.closest('.v3d'); if (!d) return; d.setPointerCapture(e.pointerId); const go = e => { const b = d.getBoundingClientRect(); aimLight((e.clientX - b.left) / b.width * 2 - 1, (e.clientY - b.top) / b.height * 2 - 1); }; go(e); d.onpointermove = go; d.onpointerup = d.onpointercancel = () => { d.onpointermove = null; keep(); }; });
    panel.addEventListener('keydown', e => { const d = e.target.closest('.v3d') && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const a = set.az * PI / 180, r = Math.cos(set.el * PI / 180); aimLight(Math.sin(a) * r + d[0] * .06, -Math.cos(a) * r + d[1] * .06); keep(); });
    panel.addEventListener('input', e => { const t = e.target, k = t.dataset.k; if (!k) return; e.stopPropagation(); set[k] = +t.value; t.previousElementSibling.textContent = t.value + t.dataset.u; if (k === 'grain') { paper(); clearTimeout(held0); if (Mk.cloth || [...looks.values()].some(q => q.slope)) held0 = setTimeout(relook, 250); } paint(); keep(); });
    const loadImg = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
    panel.addEventListener('change', async e => {
      const t = e.target, x = t.dataset.x, s = t.dataset.s, kind = t.closest('[data-f]')?.dataset.f; if (s) { set[s] = t.type === 'checkbox' ? t.checked : t.value; if (s === 'coat') relook(); if (s === 'make') { build(); relook(); side(); } keep(); return paint(); }
      if (x === 'bg' || x === 'mask') { const f = t.files[0]; t.value = ''; if (!f) return; let i; try { i = await loadImg(f); } catch { return o.hint('이미지를 읽지 못했습니다. PNG나 JPG 파일로 골라 주세요.'); } if (x === 'bg') { if (bgImg) URL.revokeObjectURL(bgImg.src); bgImg = i; set.bg = 'image'; backdrop(); } else { masks.set(`${M.id}/${kind}`, i); relook(); } side(); return paint(); }
      if (x && kind) { const k = `${M.id}/${kind}`; fxSet[k] = { ...fxSet[k], [x]: t.type === 'checkbox' ? t.checked : t.value }; keep(); relook(); if (x === 'where') side(); }
    });
    panel.addEventListener('click', e => {
      const t = e.target.closest('button'), d = t?.dataset.do, b = t?.dataset.bg; if (b) { if (b === 'image' && !bgImg) return panel.querySelector('[data-x=bg]').click(); set.bg = b; keep(); backdrop(); side(); paint(); }
      if (d === 'light') { Object.assign(set, LIGHT); keep(); side(); paint(); } if (d === 'image') panel.querySelector('[data-x=bg]').click(); if (d === 'save') shoot(); const c = t?.dataset.col; if (c) o.pick(t, { value: set[c], input: v => { set[c] = v; t.style.setProperty('--c', v); t.lastChild.textContent = v.toUpperCase(); if (c === 'color') paint(); }, done: () => { keep(); if (c !== 'color') { build(); relook(); } } });
    });
    /* 지금 보이는 구도 그대로, 긴 변 3200화소로 */
    async function shot(clear = set.clear, long = 3200, fine = Math.min(48, FINE)) {
      const [w, h] = size, z = long / Math.max(w, h), W = Math.round(w * z), H = Math.round(h * z), was = set.bg; let out, f = null; cancelAnimationFrame(later);
      try {
        if (clear && set.bg === 'black') set.bg = 'none'; stageUp(); set.bg = was; backdrop(); shooting = true; R.setPixelRatio(1); R.setSize(W, H, false); f = film(W, H, 0); while (f.n < fine) { expose(f, Math.min(4, fine - f.n)); if (f.n < fine) await new Promise(ok => setTimeout(ok)); if (dead) return null; }
        const c = canvas(W, H), g = c.getContext('2d'); if (!clear && was !== 'none') { g.fillStyle = was === 'color' ? set.color : '#000'; g.fillRect(0, 0, W, H); if (was === 'color' && set.glow) { const [x, y] = glowAt(), X = x * W, Y = y * H, q = g.createRadialGradient(X, Y, 0, X, Y, Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y))); q.addColorStop(0, '#ffffff2b'); q.addColorStop(.45, '#ffffff00'); q.addColorStop(1, '#00000042'); g.fillStyle = q; g.fillRect(0, 0, W, H); } if (was === 'image' && bgImg) { const k = Math.max(W / bgImg.width, H / bgImg.height); g.drawImage(bgImg, (W - bgImg.width * k) / 2, (H - bgImg.height * k) / 2, bgImg.width * k, bgImg.height * k); } } g.drawImage(cv, 0, 0); out = await new Promise(ok => c.toBlob(ok, 'image/png'));
      } finally { shooting = false; set.bg = was; f?.drop(); if (!dead) fitView(); }
      return out;
    }
    async function shoot() { say.textContent = '그림을 만드는 중'; try { const b = await shot(); if (b && await o.save(`${M.title || '책'} 3D.png`, new Uint8Array(await b.arrayBuffer()), 'image/png')) o.hint('3D 그림을 저장했습니다.'); } catch (e) { console.error(e); o.hint('저장하지 못했습니다. 다시 눌러 주세요.'); } say.textContent = ''; }

    /* 책을 새로 보여 준다. 같은 책이면 보던 자리와 각도를 그대로 둔다 */
    function show(m) {
      const same = M && M.id === m.id, first = !M, was = M ? [kOf(sp), jOf(sp)] : null; if (same && M.sign === m.sign) return; m.slips ||= []; cancelAnimationFrame(moving); held = null; M = m; for (const q of looks.values()) drop(q); looks.clear(); build(); if (!same) sp = seat.id === m.id ? seat.sp : 0; else sp = posOf(...was); if (first || !same) face('tilt'); side(); backdrop(); rest(cap(sp, 0, end())); fitView();
    }
    return { show, turnTo, reveal: i => { if (!M) return; const p = i === 'cover' ? 0 : seq.findIndex(q => leftOf(q[0]) === 'p' + i || rightOf(q[0]) === 'p' + i); if (p >= 0 && p !== sp) { cancelAnimationFrame(moving); held = null; rest(p); face('tilt'); } }, shot, get ready() { return !busy; }, get spread() { return sp; }, peek: { fine: () => F ? F.n / FINE : 0, limit: n => { FINE = n; }, set, face, rest: (lo, hi, u) => { state = { lo, hi, u }; pose(); feed(); paint(); }, draw, side, spin: (x, y) => { spin(Y, y); spin(X, x); paint(); }, zoom: v => { zoom = v; paint(); }, relook, backdrop, info: () => ({ zoom, pan: [...pan], q: book.quaternion.toArray(), state: { ...state }, looks: [...looks.keys()] }) },
      stop() { dead = true; cancelAnimationFrame(due); cancelAnimationFrame(moving); watch.disconnect(); removeEventListener('keydown', keys); if (bgImg) URL.revokeObjectURL(bgImg.src); for (const q of looks.values()) drop(q); for (const m of Object.values(meshes)) m.geometry?.dispose(); for (const l of slipLooks) { l.map?.dispose(); l.mat.dispose(); } edge?.dispose(); F?.drop(); cancelAnimationFrame(later); grain.dispose(); cloth.dispose(); band?.dispose(); scene.environment?.dispose(); R.dispose(); R.forceContextLoss(); host.innerHTML = ''; } };
  }

  /* ---------- 막판의 책 읽기 ----------
     app.js의 상태와 함수를 받아 위 화면이 읽는 꼴로 바꾼다. 책의 자료는 고치지 않는다 */
  function fromApp({ B, st, H, K, jobs, grid, spots, kindOf, coverModel, drawSpine, rgb, cmyk, spineNow, names, press, bare = false, slips: S0 = [], pic = async () => '' }) {
    const b = jobs.body, c = jobs.cover, src = b.src[(b.list.find(Boolean) || 1) - 1], pages = grid.length, leaves = Math.max(1, Math.ceil(pages / 2)), binding = st.binding, thick = Math.max(.02, +st.thick || .1), real = !bare && !!c.doc && (!c.isSample || !!c.seat), wrap = binding === 'perfect' || binding === 'sewn' || (binding === 'saddle' && real);
    const csrc = c.doc ? H.readSource(c.doc, st.cBleedIn === '' ? null : Math.max(0, +st.cBleedIn || 0)) : [], cm = csrc.length ? coverModel(csrc) : null, T = Math.max(.12, binding === 'perfect' || binding === 'sewn' ? spineNow() || leaves * thick : leaves * thick), { w, h } = src;
    /* PDF의 한 부분(mm, 재단선 기준)을 긴 변 px로 그린다 */
    async function paint(job, at, px, [x, y, cw, ch] = [0, 0, at.w, at.h], into, where = 0) {
      if (press) { const k = into ? into.k : px / Math.max(cw, ch), im = await press.art(job, at, k, where, job === c); if (!x && !y && cw === at.w && ch === at.h) return im; const cv = canvas(cw * k, ch * k); cv.getContext('2d', { willReadFrequently: true }).drawImage(im, -x * k, -y * k); return cv; }
      const page = await job.js.getPage(at.no), k = into ? into.k : px / Math.max(cw, ch), v = page.getViewport({ scale: k / H.MM }), q = v.convertToViewportRectangle([at.box.x, at.box.y, at.box.x + at.box.width, at.box.y + at.box.height]), cv = canvas(cw * k, ch * k), g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: g, viewport: page.getViewport({ scale: k / H.MM, offsetX: -Math.min(q[0], q[2]) - x * k, offsetY: -Math.min(q[1], q[3]) - y * k }) }).promise; return cv;
    }
    const blank = (where, cov) => press?.under ? press.paper(where, cov).color : '#fff'; // 흰색을 깔 때는 종이 색까지 그림에 담는다
    async function page(i, px) {
      const g = grid[i], at = g && g.no && b.src[g.no - 1], k = px / Math.max(w, h), out = canvas(w * k, h * k), t = out.getContext('2d', { willReadFrequently: true }); t.fillStyle = blank(i, false); t.fillRect(0, 0, out.width, out.height); if (!at) return out;
      const z = Math.abs(at.w - w) < .5 && Math.abs(at.h - h) < .5 ? 1 : st.fitPages ? Math.min(w / at.w, h / at.h) : 1, im = await paint(b, at, 0, undefined, { k: k * z }, i); t.drawImage(im, (out.width - im.width) / 2, (out.height - im.height) / 2); return out;
    }
    const cw = wrap && real && cm ? cm.spread ? w : cm.w : w, ch = wrap && real && cm ? cm.h : h, spineW = Math.max(T, .5);
    /* 표지를 아직 넣지 않았으면 제목만 얹은 흰 표지 */
    function plain(slot, px, color) {
      const sw = slot === 'spine' ? spineW : cw, k = px / Math.max(sw, ch), c = canvas(sw * k, ch * k), g = c.getContext('2d', { willReadFrequently: true }), font = z => `600 ${z}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`; const inside = /In$/.test(slot); g.fillStyle = inside ? '#fff' : color; g.fillRect(0, 0, c.width, c.height); g.fillStyle = [1, 3, 5].reduce((a, i, k) => a + parseInt(color.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) > 150 ? '#141414' : '#fff'; const text = B.title.trim() || '제목 없음';
      if (slot === 'front') { let z = c.width * .13; g.font = font(z); const line = [], words = text.split(/\s+/); let l = ''; for (const q of words) { if (l && g.measureText(`${l} ${q}`).width > c.width * .8) { line.push(l); l = q; } else l = l ? `${l} ${q}` : q; } line.push(l); const wide = Math.max(...line.map(q => g.measureText(q).width)); if (wide > c.width * .8) { z *= c.width * .8 / wide; g.font = font(z); } g.textBaseline = 'top'; line.slice(0, 6).forEach((q, i) => g.fillText(q, c.width * .1, c.height * .1 + i * z * 1.22)); }
      if (slot === 'spine' && spineW >= 3) { const z = Math.min(c.width * .55, 5 * k); g.font = font(z); g.translate(c.width / 2, c.height * .1); g.rotate(PI / 2); g.textBaseline = 'middle'; g.fillText(text, 0, 0, c.height * .8); }
      return c;
    }
    async function cover(slot, px, color) {
      if (!real || !cm) return plain(slot, px, color); const rtl = st.direction === 'rtl', inside = /In$/.test(slot), base = slot.replace('In', ''), sw = slot === 'spine' ? spineW : cw;
      if (cm.spread) { // 펼친 표지 한 장에서 자리만 잘라 낸다
        const no = cm.slots[inside ? 'frontIn' : 'front'], at = no && csrc[no - 1]; if (!at) return null; const mid = at.w / 2, s = cm.spine, first = (base === 'front') !== rtl !== inside; return paint(c, at, px, slot === 'spine' ? [mid - s / 2, 0, Math.max(.5, s), at.h] : [first ? mid + s / 2 : mid - s / 2 - w, 0, w, at.h], undefined, inside ? 'frontIn' : 'front');
      }
      const k = px / Math.max(sw, ch), out = canvas(sw * k, ch * k), g = out.getContext('2d', { willReadFrequently: true }), lay = async (no, x, ww) => { const at = csrc[no - 1], im = await paint(c, at, 0, undefined, { k }, slot); g.save(); g.beginPath(); g.rect(x * k, 0, ww * k, out.height); g.clip(); g.drawImage(im, (x + ww / 2) * k - im.width / 2, (out.height - im.height) / 2); g.restore(); }; g.fillStyle = blank(slot, true); g.fillRect(0, 0, out.width, out.height);
      if (slot === 'spine') { if (cm.slots.spine) await lay(cm.slots.spine, 0, sw); else { const bg = cmyk(st.spineBg), text = st.spineText.trim(); if (bg) { g.fillStyle = press?.dye(bg) || rgb(bg); g.fillRect(0, 0, out.width, out.height); } if (text) g.drawImage(drawSpine(sw, ch, k, press?.dye(cmyk(st.spineInk) || [0, 0, 0, 100]) || rgb(cmyk(st.spineInk) || [0, 0, 0, 100])), 0, 0, out.width, out.height); } return out; }
      if (cm.slots[slot]) await lay(cm.slots[slot], 0, cw);
      if (inside && cm.flap) { // 날개는 접혀 안쪽 바깥 끝에 얹힌다
        const f = Math.min(cm.flap, cw), x = (base === 'front') !== rtl ? 0 : cw - f, no = cm.slots[base === 'front' ? 'flapFront' : 'flapBack']; g.fillStyle = '#fff'; g.fillRect(x * k, 0, f * k, out.height); if (no) await lay(no, x, f); const e = (x ? x : f) * k, d = 2.2 * k * (x ? -1 : 1), s = g.createLinearGradient(e, 0, e + d, 0); s.addColorStop(0, '#0006'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(Math.min(e, e + d), 0, Math.abs(d), out.height);
      }
      return out;
    }
    const fx = new Map(), note = (key, m) => { const k = kindOf(m); if (!k) return; const l = fx.get(key) || []; if (!l.some(f => f.kind === k.id)) l.push({ kind: k.id, name: k.name, sort: k.sort, note: m.note || '' }); fx.set(key, l); };
    for (const m of B.marks) { if (typeof m.t === 'string' && m.t.startsWith('cover:')) { if (wrap && ['front', 'back', 'spine', 'frontIn', 'backIn'].includes(m.t.slice(6))) note('c:' + m.t.slice(6), m); else if (binding === 'saddle' && !wrap && { front: 1, back: 1 }[m.t.slice(6)]) note(m.t === 'cover:front' ? 'p0' : `p${pages - 1}`, m); continue; } const i = spots.get(m.t); if (i === undefined) continue; note('p' + i, m); if (kindOf(m)?.sort === '종이' && binding !== 'nup') note('p' + (i ^ 1), m); }
    /* 삽지. n쪽 뒤(짝수)는 n-1쪽과 n쪽이 마주 보는 펼친 곳의 책등 사이이다. 홀수 자리는 한 장의 앞뒤 사이라 앞 장 뒤로 놓는다.
       책보다 크면 접어 넣는다고 보고 책 크기 안으로 줄인다. 끼우기만 한 종이는 살짝 돌아가고 밀려 놓인다 */
    const hash = t => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), r1 = v => Math.round(v * 10) / 10;
    const slips = S0.filter(q => q.n >= 0).map(q => {
      const n = q.n - q.n % 2, g = cap(n / 2 + (wrap ? 1 : 0), wrap ? 1 : 0, leaves + (wrap ? 1 : 0)), iw = Math.min(+q.w || w, w), ih = Math.min(+q.h || h, h), loose = q.how === 'loose', k = hash(q.id);
      const x = cap(q.x !== '' && q.x !== undefined ? +q.x : loose && iw < w ? (w - iw) / 2 : 0, 0, w - iw), y = cap(q.y !== '' && q.y !== undefined ? +q.y : (h - ih) / 2, 0, h - ih);
      return { id: q.id, name: q.name || '삽지', g, w: iw, h: ih, x, y, how: q.how, faces: q.faces, paper: q.paper || '', size: `${q.w ? r1(+q.w) : r1(w)}×${q.h ? r1(+q.h) : r1(h)}mm`, fa: q.fa || '', ba: q.ba || '', clear: /트레(싱|이싱)|tracing|반투명/i.test(q.paper || ''), tilt: loose ? (k % 2 ? 1 : -1) * (.012 + k % 7 * .002) : 0, shift: loose ? Math.min(1.2, Math.max(0, w - iw - x)) * (k % 3 ? 1 : .4) : 0 };
    });
    const tint = t => /크라프트|kraft/i.test(t) ? '#c9a27a' : /미색/.test(t) ? '#f7edd6' : /트레(싱|이싱)|tracing|반투명/i.test(t) ? '#f2f4f3' : '#fdfdfb';
    async function slipArt(q, face) {
      const back = face === 'back', f = back ? q.ba : q.fa, blank = back && q.faces === 1, k = 1400 / Math.max(q.w, q.h), c = canvas(q.w * k, q.h * k), g = c.getContext('2d'); g.fillStyle = tint(q.paper); g.fillRect(0, 0, c.width, c.height);
      if (blank) return c; const u = f ? await pic(f) : '';
      if (u) { const im = new Image(); im.src = u; await im.decode(); const z = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight); g.drawImage(im, (c.width - im.naturalWidth * z) / 2, (c.height - im.naturalHeight * z) / 2, im.naturalWidth * z, im.naturalHeight * z); return c; }
      // 그림이 없으면 이름과 크기를 연필로 적은 듯 옅게
      const lines = [q.name + (back ? ' 뒷면' : ''), q.size, q.paper].filter(Boolean), font = (z, b) => `${b ? 600 : 500} ${z}px "Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif`; let z = Math.min(c.width, c.height) * .11; g.font = font(z, true); const wide = Math.max(...lines.map((t, i) => g.measureText(t).width * (i ? .62 : 1))); if (wide > c.width * .8) z *= c.width * .8 / wide;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = /크라프트|kraft/i.test(q.paper) ? '#6b5338' : '#9a9da3'; const step = z * 1.3, top = c.height / 2 - (lines.length - 1) * step / 2; lines.forEach((t, i) => { g.font = font(i ? z * .62 : z, !i); g.fillText(t, c.width / 2, top + i * step); });
      g.strokeStyle = '#00000030'; g.lineWidth = Math.max(1.5, c.width / 260); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, c.width - g.lineWidth, c.height - g.lineWidth); return c;
    }
    const sig = new Map(); if (b.pl?.ok && binding === 'sewn') for (const s of b.pl.sheets) sig.set(s.sig, [s.first, s.last]); const sigs = [...sig.values()], bodyArt = names.key();
    return {
      id: B.id, title: B.title, w, h, T, pages, leaves, binding, dir: st.direction === 'rtl' ? -1 : 1, wrap, cover: { w: cw, h: ch, c: binding === 'sewn' ? .4 : .3 }, cuts: sigs.map(s => (s[0] - 1) / 2).filter(Boolean), mids: new Set(sigs.map(([a, z]) => (a - 1 + (z - a + 1) / 2) / 2 + 1)), fx,
      paper: key => { const cov = key[0] === 'c', p = press?.paper(cov ? key.slice(2) : +key.slice(1), cov); return p ? [press.under ? '#ffffff' : p.color, ...(SURF[root.HKStock.TYPES[p.type][2]] || SURF.fine), p.color] : ['#fbfbf9', ...SURF.fine, '#fbfbf9']; },
      slips, slipArt, label: i => names.page(i), art: (key, px, color) => key[0] === 'p' ? page(+key.slice(1), px) : cover(key.slice(2), px, color), plain: wrap && !real, lined: real && !!cm && !!(cm.slots.frontIn || cm.slots.backIn),
      facts: [['판형', `${Math.round(w * 10) / 10}×${Math.round(h * 10) / 10}mm`], ['제본', names.bind], ['쪽수', `${pages}쪽`], [binding === 'perfect' || binding === 'sewn' ? '책등' : '두께', `${Math.round(T * 10) / 10}mm`], ...(slips.length ? [['삽지', `${slips.length}장`]] : [])],
      note: [S0.length > slips.length ? `자리가 없어진 삽지 ${S0.length - slips.length}장은 3D에 넣지 않았습니다. ‘가공’ 화면에서 자리를 다시 정해 주세요.` : '', wrap && bare ? '표지 없이 만드는 책이라 책 제목만 얹은 표지로 감싸 보입니다.' : wrap && !real ? '표지가 비어 있어 책 제목만 얹은 표지로 보입니다. ‘표지’ 화면에서 템플릿을 고르거나 PDF를 넣으면 바뀝니다.' : wrap && cm && !cm.spread && !cm.slots.spine && !cmyk(st.spineBg)?.some(Boolean) ? '책등 그림이 없고 바탕색도 비어 있어 책등이 희게 보입니다. ‘표지’ 화면의 책등 바탕색에서 바꿀 수 있습니다.' : ''].filter(Boolean).join(' '),
      sign: JSON.stringify([bodyArt, c.isSample ? B.title : c.name, c.key, wrap, real, st.cSlots, st.cBleedIn, st.cKind, st.flap, st.spineText, st.spineDir, st.spineSize, st.spineFont, st.spineInk, st.spineBg, T, w, h, pages, binding, st.direction, st.fitPages, grid.map(g => [g.no, g.label]), [...fx], slips, press?.sign()]),
    };
  }
  root.HKView3D = { start, fromApp, glued, folded, loose, lifting, run, along };
})(typeof window === 'undefined' ? globalThis : window);
