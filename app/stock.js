/* 종이와 별색: 종이의 색·질감·무게로 책을 어림하고, 형광 인쇄와 견본색을 쪽에 입혀 보고, 견본 파일(.ase .acb .aco .gpl .csv)을 읽는다.
   앞부분은 화면과 상관없는 계산이라 Node에서도 돈다. 화면(mount)은 app.js가 필요한 것만 넘겨준다. 길이는 mm, 무게는 g.
   종이 회사와 색 회사의 견본, 색값, 사진은 담지 않는다. 그런 자료는 쓰는 사람이 가진 것을 이 기기에서 불러온다. 여기 적힌 값은 모두 어림값이다 */
(function (root) {
  /* ---------- 색 ----------
     계산은 Display P3(0~1)에서 한다. 형광은 sRGB 밖에 있어서, 넓은 색을 보여 주는 화면이면 그만큼 더 밝게 보인다 */
  const mul = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  function inv(m) {
    const [[a, b, c], [d, e, f], [g, h, i]] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map(r => r.map(v => v / D));
  }
  const S2X = [[.4360747, .3850649, .1430804], [.2225045, .7168786, .0606169], [.0139322, .0971045, .7141733]], P2X = [[.515102, .291965, .157153], [.241182, .692236, .0665819], [-.00104941, .0418818, .784378]], X2S = inv(S2X), X2P = inv(P2X), WHITE = [.96422, 1, .82521];
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, enc = v => v <= .0031308 ? 12.92 * Math.max(0, v) : 1.055 * v ** (1 / 2.4) - .055;
  const toXyz = (c, m) => mul(m, c.map(lin)), fromXyz = (x, m) => mul(m, x).map(v => cap(enc(v)));
  const LF = v => v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116, LB = v => v ** 3 > 216 / 24389 ? v ** 3 : (116 * v - 16) * 27 / 24389;
  const labOf = x => { const [a, b, c] = x.map((v, i) => LF(v / WHITE[i])); return [116 * b - 16, 500 * (a - b), 200 * (b - c)]; }, xyzOf = ([L, a, b]) => { const y = (L + 16) / 116; return [y + a / 500, y, y - b / 200].map((v, i) => LB(v) * WHITE[i]); };
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), rgbHex = c => '#' + c.map(v => Math.round(cap(v) * 255).toString(16).padStart(2, '0')).join('');
  const s2p = c => fromXyz(toXyz(c, S2X), X2P), p2s = c => fromXyz(toXyz(c, P2X), X2S), p3Lab = c => labOf(toXyz(c, P2X)), labP3 = l => fromXyz(xyzOf(l), X2P);
  const hexP3 = h => s2p(hexRgb(h)), p3Hex = c => rgbHex(p2s(c)), hexLab = h => labOf(toXyz(hexRgb(h), S2X)), p3css = c => `color(display-p3 ${c.map(v => v.toFixed(4)).join(' ')})`;
  /* CIEDE2000 */
  function deltaE([L1, a1, b1], [L2, a2, b2]) {
    const R = Math.PI / 180, C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = .5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7))), A1 = a1 * (1 + G), A2 = a2 * (1 + G), C1 = Math.hypot(A1, b1), C2 = Math.hypot(A2, b2);
    const hue = (b, a) => a || b ? (Math.atan2(b, a) / R + 360) % 360 : 0, h1 = hue(b1, A1), h2 = hue(b2, A2); let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
    const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * R), L = (L1 + L2) / 2, M = (C1 + C2) / 2; let h = h1 + h2; if (C1 * C2) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? h / 2 + 180 : h / 2 - 180;
    const T = 1 - .17 * Math.cos((h - 30) * R) + .24 * Math.cos(2 * h * R) + .32 * Math.cos((3 * h + 6) * R) - .2 * Math.cos((4 * h - 63) * R), SL = 1 + .015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), SC = 1 + .045 * M, SH = 1 + .015 * M * T, RT = -2 * Math.sqrt(M ** 7 / (M ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * R);
    return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * dC / SC * dH / SH);
  }

  /* ---------- 인쇄 방식 ----------
     inks는 C, M, Y 자리에 들어가는 잉크. 빛나는 잉크는 n. spots는 네 판에 더해 찍을 수 있는 형광 별색 */
  const BASE = { c: hexP3('#009fe3'), m: hexP3('#e5007d'), y: hexP3('#ffed00'), k: hexP3('#1d1d1b') }, NEON = { p: [1, .22, .62], y: [.93, 1, .15], c: [.1, .78, 1] };
  const WAYS = {
    cmyk: ['일반 4도', 'C M Y K. 형광색은 탁해집니다', ['c', 'm', 'y'], []],
    fcc3: ['형광 변환, 세 잉크', 'C·M·Y를 모두 형광으로 바꾸고 K는 그대로', ['nc', 'np', 'ny'], ['p', 'y', 'c']],
    fcc2: ['형광 변환, 두 잉크', 'M·Y만 형광으로 바꾸고 C·K는 그대로', ['c', 'np', 'ny'], ['p', 'y']],
    fsp: ['4도 + 형광 분홍', '별색으로 지정한 곳만 형광 분홍', ['c', 'm', 'y'], ['p']],
    fsy: ['4도 + 형광 노랑', '별색으로 지정한 곳만 형광 노랑', ['c', 'm', 'y'], ['y']],
    fs2: ['4도 + 형광 분홍·노랑', '두 형광 별색을 따로, 또는 겹쳐서', ['c', 'm', 'y'], ['p', 'y']],
  };
  const NNAME = { p: '형광 분홍', y: '형광 노랑', c: '형광 하늘' };
  const neonOf = S => Object.fromEntries(['p', 'y', 'c'].map((k, i) => [k, S.neon[i] ? hexP3(S.neon[i]) : NEON[k]]));
  const inksOf = S => { const N = neonOf(S); return WAYS[S.way][2].map(k => k[0] === 'n' ? N[k[1]] : BASE[k]); };
  const lay = (inks, a) => [0, 1, 2].map(c => inks.reduce((p, k, i) => p * (1 - a[i] * (1 - k[c])), 1));
  /* 색 하나를 C, M, Y, K의 양으로. 어두운 몫은 먼저 K로 빼고, 나머지는 셋을 돌아가며 맞춘다 */
  function sep(t, inks = [BASE.c, BASE.m, BASE.y]) {
    const top = Math.max(...t), k = cap((1 - top) / (1 - Math.max(...BASE.k))); if (top < .02) return [0, 0, 0, 1];
    if (Math.min(...t) / top > .985) return [0, 0, 0, k]; // 무채색은 K 한 판으로
    const I = [...inks, BASE.k], a = [0, 0, 0, k];
    for (let r = 0; r < 60; r++) for (let i = 0; i < 4; i++) { let up = 0, dn = 1e-3; for (let c = 0; c < 3; c++) { let rest = 1; for (let j = 0; j < 4; j++) if (j !== i) rest *= 1 - a[j] * (1 - I[j][c]); const d = rest * (1 - I[i][c]); up += d * (rest - t[c]); dn += d * d; } a[i] = cap(up / dn); }
    return a;
  }
  /* 화면색 → 그 방식으로 찍은 색. 잉크의 양은 늘 보통 4도로 정하고, 찍을 때 잉크만 바꾼다. 17³칸을 미리 풀어 사이를 잇는다 */
  const N = 17, amounts = { v: null }, tables = new Map();
  function table(S) {
    const key = JSON.stringify([S.way, S.neon]); if (tables.has(key)) return tables.get(key);
    if (!amounts.v) { amounts.v = []; for (let r = 0; r < N; r++) for (let g = 0; g < N; g++) for (let b = 0; b < N; b++) amounts.v.push(sep(s2p([r / 16, g / 16, b / 16]))); }
    const inks = [...inksOf(S), BASE.k], T = new Float32Array(N ** 3 * 3); amounts.v.forEach((a, i) => T.set(lay(inks, a), i * 3)); if (tables.size > 20) tables.delete(tables.keys().next().value); tables.set(key, T); return T;
  }
  function look(T, r, g, b, out) {
    r = r / 255 * 16; g = g / 255 * 16; b = b / 255 * 16; const i = Math.min(15, r | 0), j = Math.min(15, g | 0), k = Math.min(15, b | 0), x = r - i, y = g - j, z = b - k, o = (i * N * N + j * N + k) * 3, X = N * N * 3, Y = N * 3, m = (u, v, f) => u + (v - u) * f;
    for (let c = 0; c < 3; c++) { const q = o + c, e = (h) => m(m(T[h], T[h + 3], z), m(T[h + Y], T[h + Y + 3], z), y); out[c] = m(e(q), e(q + X), x); }
  }

  /* ---------- 견본색 ----------
     { n: 이름, lab } 불러온 색, { n, cmyk } 조합표의 색, { n, neon: {p, y, c} } 형광 별색, { n, neon, cmyk } 별색 위에 4도 잉크를 겹친 색. lab이 아닌 것은 고른 인쇄 방식에 따라 달라진다 */
  const chipP3 = (c, S) => { if (c.lab) return labP3(c.lab); const a = c.cmyk ? lay([...inksOf(S), BASE.k], c.cmyk) : [1, 1, 1], b = c.neon ? lay(Object.values(neonOf(S)), ['p', 'y', 'c'].map(k => c.neon[k] || 0)) : [1, 1, 1]; return a.map((v, i) => v * b[i]); };
  const chipFits = (c, S) => !c.neon || Object.keys(c.neon).every(k => !c.neon[k] || WAYS[S.way][3].includes(k));
  const sameChip = (a, b) => JSON.stringify([a.n, a.lab, a.cmyk, a.neon]) === JSON.stringify([b.n, b.lab, b.cmyk, b.neon]);
  const NEONS = [['형광 분홍', { p: 1 }], ['형광 노랑', { y: 1 }], ['형광 하늘', { c: 1 }], ['형광 주황 (분홍 50 + 노랑 100)', { p: .5, y: 1 }], ['형광 빨강 (분홍 100 + 노랑 100)', { p: 1, y: 1 }], ['형광 연두 (노랑 100 + 하늘 35)', { y: 1, c: .35 }], ['형광 보라 (분홍 60 + 하늘 60)', { p: .6, c: .6 }], ['형광 분홍 50', { p: .5 }], ['형광 분홍 25', { p: .25 }], ['형광 노랑 50', { y: .5 }], ['형광 하늘 50', { c: .5 }]].map(([n, neon]) => ({ n, neon }));
  const STEPS = [0, .25, .5, .75, 1], GRID = STEPS.flatMap(y => STEPS.flatMap(m => STEPS.map(c => ({ n: `C${c * 100} M${m * 100} Y${y * 100}`, cmyk: [c, m, y, 0] })))).slice(1);
  /* 형광 별색 10~100%에 4도 잉크 하나를 0~100% 겹친 표. 10%씩, 한 표에 110칸. 별색 이름은 바인엑스트라컬러에 넘기는 파일에서 쓰는 것 */
  const MIXES = Object.fromEntries([['p', 0], ['p', 2], ['y', 0], ['y', 1]].map(([k, i]) => { const nm = NNAME[k], ink = 'CMY'[i], tens = [...Array(11).keys()]; return [`mix:${k}${ink}`, { key: k, ink, name: `${nm} + ${ink}`, chips: tens.slice(1).flatMap(s => tens.map(v => ({ n: `${nm} ${s * 10}${v ? ` + ${ink} ${v * 10}` : ''}`, neon: { [k]: s / 10 }, ...(v ? { cmyk: [0, 1, 2, 3].map(j => j === i ? v / 10 : 0) } : {}) }))) }]; }));
  const SPOTS = { fsp: 'SpotColor_White (형광 분홍)', fsy: 'SpotColor_White (형광 노랑)', fs2: 'FL_Magenta (형광 분홍), FL_Yellow (형광 노랑)' };
  const nearest = (lab, chips, S, n = 12) => chips.map((c, i) => [deltaE(lab, c.lab || p3Lab(chipP3(c, S))), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([d, i]) => ({ d, c: chips[i] }));

  /* ---------- 견본 파일 읽기 ---------- */
  const r2 = v => Math.round(v * 100) / 100, LAB = l => { if (!l.every(Number.isFinite)) throw new Error('색값'); return [r2(cap(l[0], 0, 100)), r2(cap(l[1], -128, 128)), r2(cap(l[2], -128, 128))]; };
  const fromRgb = c => LAB(labOf(toXyz(c.map(v => cap(v)), S2X))), fromCmyk = a => LAB(p3Lab(lay([BASE.c, BASE.m, BASE.y, BASE.k], a.map(v => cap(v))))), MOST = 12000;
  const tidy = s => String(s).replace(/[\0-\x1f]+/g, ' ').trim().slice(0, 80);
  function readSwatches(bytes, file = '') {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), d = new DataView(u.buffer, u.byteOffset, u.byteLength), tag = String.fromCharCode(...u.slice(0, 4)), name = tidy(file.replace(/(\.(ase|acb|aco|gpl|csv|txt))+$/i, '')) || '견본';
    const wide = (at, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(d.getUint16(at + i * 2)); return s; }; let out = [], title = name;
    if (tag === 'ASEF') {
      let p = 12; const count = d.getUint32(8);
      for (let i = 0; i < count && p + 6 <= u.length && out.length < MOST; i++) {
        const type = d.getUint16(p), end = p + 6 + d.getUint32(p + 2); p += 6; if (end > u.length) break;
        if (type === 1) { const n = d.getUint16(p), nm = wide(p + 2, n); let q = p + 2 + n * 2; const model = String.fromCharCode(...u.slice(q, q + 4)).trim().toUpperCase(); q += 4; const f = k => Array.from({ length: k }, (_, j) => d.getFloat32(q + j * 4)), lab = model === 'RGB' ? fromRgb(f(3)) : model === 'CMYK' ? fromCmyk(f(4)) : model === 'LAB' ? (([L, a, b]) => LAB([L * 100, a, b]))(f(3)) : model === 'GRAY' ? fromRgb(Array(3).fill(f(1)[0])) : null; if (lab) out.push({ n: tidy(nm) || '이름 없음', lab }); }
        p = end;
      }
    } else if (tag === '8BCB') {
      let p = 8; const str = () => { const n = d.getUint32(p); if (n > 5000) throw new Error('글'); const s = wide(p + 4, n); p += 4 + n * 2; return s.replace(/^"|"$/g, '').replace(/^\$\$\$[^=]*=/, '').replace(/\^R|\^C/g, ''); }, book = tidy(str()), pre = str(), post = str(); str();
      const count = d.getUint16(p), space = d.getUint16(p + 6); p += 8; const k = space === 2 ? 4 : 3; if (![0, 2, 7].includes(space)) throw new Error('색공간'); title = !book || /\.(acb|tmp)$/i.test(book) ? name : book; // 만든 프로그램의 임시 이름이면 파일 이름을 쓴다
      for (let i = 0; i < count; i++) { const n = str(); p += 6; const v = u.slice(p, p + k); p += k; if (v.length < k) break; if (tidy(n)) out.push({ n: tidy(pre + n + post), lab: space === 7 ? LAB([v[0] / 2.55, v[1] - 128, v[2] - 128]) : space === 2 ? fromCmyk([...v].map(q => 1 - q / 255)) : fromRgb([...v].map(q => q / 255)) }); }
    } else if (/\.aco$/i.test(file)) {
      const read = (p, v2) => { const l = [], n = d.getUint16(p + 2); p += 4; for (let i = 0; i < n; i++) { const s = d.getUint16(p), w = [0, 1, 2, 3].map(j => d.getUint16(p + 2 + j * 2)), sg = v => (v > 32767 ? v - 65536 : v) / 100; p += 10; let nm = ''; if (v2) { const k = d.getUint32(p); nm = wide(p + 4, k); p += 4 + k * 2; }
        const hsb = () => { const h = w[0] / 65536 * 6, sat = w[1] / 65535, b = w[2] / 65535, f = k => { const q = (k + h) % 6; return b * (1 - sat * Math.max(0, Math.min(q, 4 - q, 1))); }; return [f(5), f(3), f(1)]; };
        const lab = s === 0 ? fromRgb(w.slice(0, 3).map(v => v / 65535)) : s === 1 ? fromRgb(hsb()) : s === 2 ? fromCmyk(w.map(v => 1 - v / 65535)) : s === 7 ? LAB([w[0] / 100, sg(w[1]), sg(w[2])]) : s === 8 ? fromRgb(Array(3).fill(w[0] / 10000)) : null; if (lab) l.push({ n: tidy(nm) || `색 ${i + 1}`, lab }); } return [l, p]; };
      const [one, p] = read(0, d.getUint16(0) === 2); out = one; if (d.getUint16(0) === 1 && p + 4 <= u.length && d.getUint16(p) === 2) out = read(p, true)[0];
    } else {
      // 글로 된 견본: GIMP 팔레트, 또는 한 줄에 '이름, #rrggbb'나 '이름, L, a, b'
      const t = new TextDecoder().decode(u), gpl = /^\s*GIMP Palette/.test(t); if (t.includes('\0')) throw new Error('모르는 파일');
      for (const line of t.split(/\r?\n/)) {
        if (out.length >= MOST) break; let m;
        if (gpl) { if ((m = line.match(/^Name:\s*(.+)/))) title = tidy(m[1]); else if ((m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s*(.*)$/))) out.push({ n: tidy(m[4]) || `색 ${out.length + 1}`, lab: fromRgb(m.slice(1, 4).map(v => v / 255)) }); continue; }
        if ((m = line.match(/#([0-9a-f]{6})\b/i))) out.push({ n: tidy(line.replace(m[0], '').replace(/[,;\t"]+/g, ' ')) || m[0], lab: fromRgb(hexRgb(m[0])) });
        else if ((m = line.match(/^"?(.*?)"?\s*[,;\t]\s*(-?[\d.]+)\s*[,;\t]\s*(-?[\d.]+)\s*[,;\t]\s*(-?[\d.]+)\s*$/)) && m[1]) out.push({ n: tidy(m[1]), lab: LAB(m.slice(2).map(Number)) });
      }
    }
    if (!out.length) throw new Error('색이 없음'); return { name: title, chips: out.slice(0, MOST) };
  }

  /* ---------- 종이 ----------
     [이름, 처음 색, 결, 1g에 몇 ㎤인지(부피), 근거가 있는지, 잉크가 먹는 정도, 처음 평량, 고를 평량]
     부피의 근거는 여러 인쇄소가 공개한 한 장 두께: 모조 100g .113~.115, 아트 100g .08~.09, 스노우 100g .09~.105, 랑데뷰 130g .17~.18, 이라이트 80g .13 */
  const TYPES = {
    mojo: ['모조지', '#fafaf6', 'fine', 1.14, true, .9, 100, [80, 100, 120, 150]], cream: ['미색 모조지', '#f6edd8', 'fine', 1.14, true, .9, 100, [80, 100, 120]], bulk: ['가벼운 벌크지', '#f1e8d3', 'soft', 1.63, true, .85, 80, [70, 80, 90]],
    snow: ['스노우지 (무광 코팅)', '#fdfdfd', 'flat', .97, true, .97, 120, [100, 120, 150, 200, 250, 300]], art: ['아트지 (유광 코팅)', '#ffffff', 'gloss', .85, true, 1, 120, [100, 120, 150, 200, 250, 300]], rough: ['러프 그로스지', '#fbf9f3', 'felt', 1.35, true, .95, 130, [105, 130, 160, 190, 210, 240]],
    color: ['색지', '#f6b7c9', 'fine', 1.25, false, .88, 120, [80, 120, 200, 250]], laid: ['줄무늬지', '#f3eee2', 'laid', 1.3, false, .88, 120, [100, 120, 200, 250]], felt: ['거친 결 종이', '#f2ede1', 'rough', 1.4, false, .85, 120, [120, 200, 250, 300]], pearl: ['펄지', '#eeeae2', 'pearl', 1.15, false, .95, 120, [120, 220, 250]], kraft: ['크라프트지', '#c39a6b', 'fiber', 1.35, false, .82, 120, [80, 120, 200, 300]],
    hanji: ['한지', '#f4efe2', 'fiber', 1.6, false, .85, 60, [30, 50, 60, 80, 110]], trace: ['트레싱지', '#eef0ec', 'flat', .85, false, .97, 90, [60, 90, 110, 150, 200]],
  };
  const paper = (type = 'mojo', more = {}) => ({ type, name: '', gsm: TYPES[type][6], mm: '', color: TYPES[type][1], link: '', tile: '', ds: '', ...more });
  const mmOf = p => p.mm === '' ? Math.round(p.gsm * TYPES[p.type][3]) / 1000 : p.mm, nameOf = p => p.name || TYPES[p.type][0];
  const fresh = () => ({ body: paper(), cover: paper('snow', { gsm: 250 }), own: '', way: 'cmyk', neon: ['', '', ''], under: false, rules: [], tray: [], spots: [], leaves: [] });
  /* 쪽마다 다른 종이. S.leaves = [{ at: [쪽 이름표], paper }]이고, 종이는 앞뒤가 한 장이라 한쪽 면에만 이름표가 있어도 그 장 전체의 종이다. where는 이름표 → 몇 번째 쪽 */
  const leafOf = (i, loose) => loose ? i : i >> 1;
  function leafMap(S, where, loose) { const m = new Map(); (S?.leaves || []).forEach((g, n) => { for (const t of g.at) { const i = where.get(t); if (i !== undefined && !m.has(leafOf(i, loose))) m.set(leafOf(i, loose), n); } }); return m; }
  /* 고른 장(이름표들)의 종이를 정한다. paper가 null이면 본문 종이로 되돌린다. 같은 종이끼리는 한 묶음이 된다 */
  function setLeaves(S, toks, paper) {
    const pick = new Set(toks), same = JSON.stringify(paper); S.leaves = (S.leaves || []).map(g => ({ ...g, at: g.at.filter(t => !pick.has(t)) })).filter(g => g.at.length); if (!paper || !pick.size) return S;
    const g = S.leaves.find(g => JSON.stringify(g.paper) === same); if (g) g.at.push(...pick); else S.leaves.push({ at: [...pick], paper: JSON.parse(same) }); return S;
  }
  /* 가공에 적은 글(크라프트지 120g)에서 종이를 짐작한다. 모르는 이름이면 null */
  const GUESS = [['kraft', /크라프트|kraft/i], ['cream', /미색/], ['snow', /스노우/], ['art', /아트지/], ['trace', /트레(싱|이싱)|tracing|반투명/i], ['hanji', /한지/], ['pearl', /펄지/], ['bulk', /벌크/], ['rough', /그로스/], ['color', /색지/], ['mojo', /모조/]];
  const guess = text => { const k = GUESS.find(g => g[1].test(text || ''))?.[0], g = /(\d{2,4})\s*(g|그램)/i.exec(text || ''); return k ? paper(k, g ? { gsm: cap(+g[1], 20, 1500) } : {}) : null; };
  /* 고를 수 있는 종이를 한 줄로: 내 종이, 기본 용지, 불러온 종이 회사 목록. { key, from, n, t, c, g: [평량], cs: [[색 이름, 색]] } */
  function shelf(cat, mine = []) {
    return [...mine.map((p, i) => ({ key: `mine:${i}`, from: 'mine', n: nameOf(p), t: p.type, c: p.color, g: [p.gsm], cs: [], p })), ...Object.entries(TYPES).map(([k, v]) => ({ key: `kind:${k}`, from: 'base', n: v[0], t: k, c: v[1], g: v[7], cs: [] })), ...(cat?.papers || []).map(q => ({ key: `ds:${q.id}`, from: 'cat', n: q.n, t: q.t, c: q.c0, g: q.g, cs: q.c }))];
  }
  /* 이름, 종류, 색 이름으로 찾는다. 띄어쓰기와 대소문자는 가리지 않는다. 색 이름으로 찾았으면 그 색의 차례를 ci에 담는다 */
  function findPapers(list, text, from = '') {
    const flat = v => v.replace(/\s+/g, '').toLowerCase(), q = flat(text || ''), l = from ? list.filter(e => e.from === from) : list; if (!q) return l;
    return l.flatMap(e => { if (flat(e.n + TYPES[e.t][0]).includes(q)) return [e]; const ci = e.cs.findIndex(c => flat(c[0]).includes(q)); return ci < 0 ? [] : [{ ...e, ci, c: e.cs[ci][1] || e.c, n: `${e.n} ${e.cs[ci][0]}` }]; });
  }
  /* 종이 거르기. 색상은 색값을 사람이 부르는 이름으로 묶은 것, 질감은 TYPES의 결, 평량은 [이름, 부터, 까지] */
  const HUES = { white: '흰색', ivory: '미색', gray: '회색', black: '검정', brown: '갈색', red: '빨강', pink: '분홍', orange: '주황', yellow: '노랑', green: '초록', blue: '파랑', purple: '보라' };
  const FEELS = { flat: '매끈함', gloss: '반짝임', fine: '고운 결', soft: '부드럽고 도톰함', felt: '펠트 결', laid: '줄무늬', rough: '거친 결', fiber: '섬유가 보임', pearl: '펄' };
  const HEFTS = { a: ['80g까지', 0, 80], b: ['81~120g', 81, 120], c: ['121~180g', 121, 180], d: ['181~250g', 181, 250], e: ['251g부터', 251, 1e4] };
  function hueOf(hex) {
    const [l, a, b] = hexLab(hex), c = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    if (l < 25 && c < 12) return 'black'; if (l >= 80 && c >= 5 && c < 22 && h > 50 && h < 115) return 'ivory'; if (c < 8) return l >= 90 ? 'white' : 'gray';
    if (h > 20 && h < 100 && c < 45 && l < 80) return 'brown'; if (h >= 335 || h < 5) return 'pink'; if (h < 45) return l <= 62 ? 'red' : 'pink';
    return h < 75 ? 'orange' : h < 112 ? 'yellow' : h < 195 ? 'green' : h < 294 ? 'blue' : 'purple';
  }
  const inHeft = (g, k) => g.filter(v => v >= HEFTS[k][1] && v <= HEFTS[k][2]);
  /* f = { c: 색상, t: 종류, x: 질감, g: 평량 }. 색상으로 거르면 맞는 색마다 한 칸씩 펼친다 */
  function sift(list, f = {}) {
    return list.filter(e => (!f.t || e.t === f.t) && (!f.x || TYPES[e.t][2] === f.x) && (!f.g || inHeft(e.g, f.g).length)).flatMap(e => {
      if (!f.c) return [e]; if (e.ci !== undefined || !e.cs.length) return hueOf(e.c) === f.c ? [e] : [];
      const l = e.cs.flatMap((c, ci) => c[1] && hueOf(c[1]) === f.c ? [{ ...e, ci, c: c[1], n: `${e.n} ${c[0]}` }] : []); return l.length ? l : !e.cs.some(c => c[1]) && hueOf(e.c) === f.c ? [e] : [];
    });
  }
  /* 책 한 권: { pages, w, h, binding, flap, more: [{ paper, n 장수 }] 본문 종이와 다른 장 }. 풀, 실, 철심, 코팅의 무게는 넣지 않는다 */
  function weigh(b, S) {
    const loose = b.binding === 'nup', bound = b.binding === 'perfect' || b.binding === 'sewn', leaves = loose ? 1 : Math.ceil(b.pages / 2), more = b.more || [], main = Math.max(0, leaves - more.reduce((n, m) => n + m.n, 0)), sum = f => main * f(S.body) + more.reduce((v, m) => v + m.n * f(m.paper), 0), body = sum(p => p.gsm) * b.w * b.h / 1e6, inner = sum(mmOf), own = !loose && (S.own === '' ? bound : S.own);
    const cover = own ? (2 * (b.w + (b.flap || 0)) + (bound ? inner : 0)) * b.h / 1e6 * S.cover.gsm : 0; return { leaves, main, more, own, body, cover, total: body + cover, inner, thick: inner + (own ? 2 * mmOf(S.cover) : 0), guess: S.body.mm === '' || more.some(m => m.paper.mm === '') || (own && S.cover.mm === '') };
  }
  /* 종이 회사 화면에서 복사한 글에서 이름, 평량, 두께, 주소를 찾는다 */
  function readPaper(t) {
    t = String(t).slice(0, 5000); const nums = (re, f) => [...new Set([...t.matchAll(re)].map(m => f(+m[1])))], gsm = nums(/(?<![\d.])(\d{2,3})\s*(?:g\b|g\/|gsm|그램|ｇ)/gi, v => v).filter(v => v >= 30 && v <= 900).sort((a, b) => a - b);
    const mm = [...nums(/(?<![\d.])(\d{2,4}(?:\.\d+)?)\s*(?:㎛|µm|μm|um\b|미크론)/gi, v => v / 1000), ...nums(/(?<![\d.])(0?\.\d+)\s*(?:mm|㎜)/gi, v => v)].filter(v => v >= .02 && v <= 3), link = (t.match(/https?:\/\/[^\s"'<>]+/) || [''])[0];
    const name = t.split(/\r?\n/).map(l => l.replace(/https?:\/\/\S+/g, '').replace(/\d+(\.\d+)?\s*(g(\/?\s*(㎡|m2|m²))?|gsm|㎛|µm|μm|um|mm|㎜|그램|미크론).*$/i, '').replace(/^(제품명|상품명|품명|종이)\s*[:：]?\s*/, '').trim()).find(l => l && !/^[\d\s.,/×x-]+$/.test(l)) || ''; return { name: tidy(name).slice(0, 40), gsm, mm, link };
  }
  /* 종이 목록 파일(.json): 종이 회사가 공개한 제품 이름, 평량, 색 이름을 모은 것. 이 기기에서 불러오며 앱에는 담지 않는다.
     { kind: 'makpan-papers', name, from, papers: [{ id, n: 이름, t: 종류, c0: 처음 색, g: [평량], m: [두께 mm], c: [[색 이름, 색값?]] }] } */
  const DSVIEW = 'https://www.doosungpaper.co.kr/goods/goods_view.php?goodsNo=';
  function readCatalog(x) {
    if (typeof x === 'string' || x instanceof Uint8Array) x = JSON.parse(typeof x === 'string' ? x : new TextDecoder().decode(x));
    if (!x || x.kind !== 'makpan-papers' || !Array.isArray(x.papers)) throw new Error('종이 목록이 아님');
    const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '', nums = (l, a, b, n) => [...new Set((Array.isArray(l) ? l : []).map(Number).filter(v => Number.isFinite(v) && v >= a && v <= b))].sort((p, q) => p - q).slice(0, n);
    const from = typeof x.from === 'string' && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"'<>]*)?$/i.test(x.from) ? x.from.slice(0, 300) : '', ds = /^https:\/\/(www\.)?doosungpaper\.co\.kr\//.test(from), seen = new Set();
    const papers = x.papers.slice(0, 3000).map(p => {
      const id = String(p?.id ?? ''), n = tidy(p?.n ?? '').slice(0, 40); if (!/^\d{1,12}$/.test(id) || !n || seen.has(id)) return null; seen.add(id); const t = Object.hasOwn(TYPES, p.t) ? p.t : 'mojo';
      const c = (Array.isArray(p.c) ? p.c : []).slice(0, 400).map(q => { const l = tidy(Array.isArray(q) ? q[0] ?? '' : q).slice(0, 40), h = Array.isArray(q) ? hex(q[1]) : ''; return l ? (h ? [l, h] : [l]) : null; }).filter(Boolean);
      return { id, n, t, c0: hex(p.c0) || TYPES[t][1], g: nums(p.g, 20, 1500, 40).map(Math.round), m: nums(p.m, .01, 5, 20), c, link: ds ? DSVIEW + id : '' };
    }).filter(Boolean);
    if (!papers.length) throw new Error('종이가 없음'); return { kind: 'makpan-papers', name: tidy(x.name || '종이 목록').slice(0, 40), from, made: /^\d{4}-\d{2}-\d{2}$/.test(x.made) ? x.made : '', papers };
  }
  /* 색 이름으로 어림한 색. 제품 화면에 적힌 색값은 계열을 찾는 값이라(검정도 흰색) 쓰지 않는다. 모르는 이름은 비운다 */
  const DYES = [['연보라', '#c9b6dc'], ['진녹|다크그린', '#1f4d36'], ['진곤|다크블루', '#1d2744'], ['진갈|다크브라운', '#4a3226'], ['에메랄드', '#1f9a78'], ['주홍|버밀리온', '#dd4f2e'], ['코발트', '#2850a0'], ['우유|밀크', '#fbf8ee'], ['블랙|검정|흑색|먹색', '#262525'], ['차콜|챠콜', '#46474a'], ['화이트그레이|라이트그레이|연회색', '#d3d3cf'], ['다크그레이|진회색', '#66676a'], ['그레이|회색', '#a3a4a4'], ['실버', '#c3c5c7'], ['골드|금색', '#c3a35d'], ['아이보리', '#f6efdc'], ['크림', '#f5ead0'], ['내츄럴|내추럴|네츄럴', '#f1ebdc'], ['베이지', '#e2d3b8'], ['네이비|남색|곤색', '#27345a'], ['인디고', '#34436f'], ['스카이|하늘', '#a9cfe6'], ['라이트블루', '#b4d0e2'], ['청록|터콰이즈', '#1f8a8c'], ['블루|파랑|청색', '#2f62a8'], ['민트', '#b5dccb'], ['라이트그린|연두|녹두', '#bcd191'], ['올리브', '#7d7b45'], ['그린|초록|녹색', '#2f7d50'], ['라벤더', '#c0b3d9'], ['퍼플|바이올렛|보라', '#6c4a8e'], ['라이트핑크|연분홍', '#f7d3da'], ['핑크|분홍', '#ee9fb5'], ['와인|버건디', '#6d2536'], ['레드|빨강|적색', '#c0302e'], ['오렌지|주황', '#e98331'], ['옐로우|옐로|노랑', '#f3cf3f'], ['초코렛|초콜릿|초코', '#52372b'], ['라이트브라운', '#b08d68'], ['브라운|갈색|밤색', '#7b5638'], ['크라프트', '#b98f62'], ['화이트|백색|흰색', '#fbfbf8']].map(([k, v]) => [new RegExp(k), v]);
  const dyeOf = n => { const t = String(n).replace(/\s+/g, ''); return DYES.find(([k]) => k.test(t))?.[1] || ''; };
  /* 두성종이 제품 화면을 저장한 파일(.html) 하나를 목록의 종이로. 화면에 든 품목 정보에서 이름, 평량, 색 이름만 꺼낸다. 제품 화면이 아니면 null */
  function readPage(html) {
    const at = html.match(/<meta property="og:url" content="https:\/\/www\.doosungpaper\.co\.kr\/goods\/goods_view\.php\?goodsNo=(\d{1,12})/), og = html.match(/<meta property="og:title" content="([^"]*)"/), raw = v => tidy(v.replace(/&nbsp;?/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\u00a0/g, ' '));
    if (!at || !og) return null; const n = raw(og[1]).slice(0, 40), g = [], c = new Map(); if (!n) return null;
    for (const m of html.matchAll(/data-info=\\?["']([A-Za-z0-9+/=]+)/g)) {
      let d; try { d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), x => x.charCodeAt(0)))); } catch { continue; }
      if (+d.weight) g.push(+d.weight); let t = raw(String(d.itemNmDetail || '')).replace(/\[[^\]]*\]\s*$/, '').replace(/\s+/g, ' ').trim(); if (t.startsWith(n)) t = t.slice(n.length);
      const w = t.replace(/^.*?\d+(\.\d+)?\s*g(?=\s|$)/i, '').trim().split(' ').filter(Boolean), names = w.filter(x => !/^\d+$/.test(x)), k = (names.length ? names : w).join(' ').slice(0, 40); if (k && !c.has(k)) c.set(k, dyeOf(k));
    }
    const kind = html.match(/분류\/상태(?:\s|<[^>]*>)*([^<]{1,40})/)?.[1] || '', T = [[/크라프트/, 'kraft'], [/트레싱/, 'trace'], [/한지/, 'hanji'], [/레이드/, 'laid'], [/펄|메탈/, 'pearl'], [/엠보스|펠트/, 'felt'], [/컬러/, 'color'], [/코티드/, 'snow']], h = n + ' ' + kind, t = /언코티드/.test(h) ? 'rough' : T.find(([k, v]) => k.test(h) && TYPES[v])?.[1] || 'rough';
    return { id: at[1], n, t, c0: '', g: [...new Set(g.map(Math.round))].sort((a, b) => a - b), m: [], c: [...c].map(([k, v]) => v ? [k, v] : [k]) };
  }
  /* 새로 읽은 종이를 목록에 더한다. 이미 있는 종이는 평량과 색 이름을 새로 고치고, 있던 색값과 결은 그대로 둔다 */
  function mergePapers(cat, list) {
    const key = v => v.replace(/\s+/g, ''), out = new Map((cat?.papers || []).map(p => [p.id, p]));
    for (const p of list) { const o = out.get(p.id); out.set(p.id, o ? { ...o, g: p.g.length ? p.g : o.g, c: p.c.length ? p.c.map(q => { const w = o.c.find(x => key(x[0]) === key(q[0])); return w?.[1] ? [q[0], w[1]] : q; }) : o.c } : p); }
    return readCatalog({ kind: 'makpan-papers', name: cat?.name || '두성종이', from: cat ? cat.from : 'https://www.doosungpaper.co.kr/goods/goods_list.php', made: cat?.made || '', papers: [...out.values()] });
  }
  /* 목록의 종이 하나를 책의 종이로. 평량은 지금 것과 가장 가까운 것, 색은 고른 이름의 색 */
  function fromCatalog(q, was = paper(), ci = -1) {
    const g = q.g.length ? (q.g.includes(was.gsm) ? was.gsm : q.g.reduce((a, b) => Math.abs(b - was.gsm) < Math.abs(a - was.gsm) ? b : a)) : was.gsm, c = q.c[ci];
    return { ...paper(q.t), gsm: g, mm: q.g.length || !q.m.length ? '' : q.m[0], color: c?.[1] || q.c0, name: (c ? `${q.n} ${c[0]}` : q.n).slice(0, 60), link: q.link, ds: q.id };
  }
  const Spot = () => typeof module !== 'undefined' && module.exports ? require('./spot.js') : root.HKSpot;
  /* 저장된 내용을 믿고 쓸 수 있는 꼴로. 한 번도 고치지 않은 책은 null */
  function clean(x) {
    if (!x || typeof x !== 'object') return null; const f = fresh(), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = (v, d, a, b) => v !== '' && v !== null && Number.isFinite(+v) ? cap(+v, a, b) : d;
    const P = (p, d) => { if (!p || typeof p !== 'object') return d; const t = Object.hasOwn(TYPES, p.type) ? p.type : d.type; return { type: t, name: str(p.name, 60), gsm: num(p.gsm, TYPES[t][6], 20, 1500), mm: num(p.mm, '', .01, 5), color: hex(p.color, TYPES[t][1]), ds: /^\d{1,12}$/.test(p.ds) ? p.ds : '', link: /^https?:\/\//i.test(p.link) ? str(p.link, 500) : '', tile: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.tile) && p.tile.length < 9e4 ? p.tile : '' }; };
    const amt = v => num(v, 0, 0, 1), chip = c => { const n = tidy(str(c?.n, 80)) || '색'; if (Array.isArray(c?.lab) && c.lab.length === 3 && c.lab.every(Number.isFinite)) return { n, lab: LAB(c.lab) }; const o = { n }; if (c?.neon && typeof c.neon === 'object') o.neon = Object.fromEntries(['p', 'y', 'c'].filter(k => amt(c.neon[k])).map(k => [k, amt(c.neon[k])])); if (Array.isArray(c?.cmyk) && c.cmyk.length === 4) o.cmyk = c.cmyk.map(amt); return o.neon || o.cmyk ? o : null; };
    return { body: P(x.body, f.body), cover: P(x.cover, f.cover), own: typeof x.own === 'boolean' ? x.own : '', way: Object.hasOwn(WAYS, x.way) ? x.way : 'cmyk', neon: [0, 1, 2].map(i => hex(x.neon?.[i], '')), under: !!x.under, tray: (Array.isArray(x.tray) ? x.tray : []).slice(0, 24).map(chip).filter(Boolean),
      rules: (Array.isArray(x.rules) ? x.rules : []).slice(0, 24).map(r => ({ from: hex(r?.from, ''), tol: num(r?.tol, 12, 2, 60), on: r?.on !== false, to: chip(r?.to) })).filter(r => r.from && r.to), spots: Spot() ? Spot().clean(x.spots, chip) : [], leaves: (Array.isArray(x.leaves) ? x.leaves : []).slice(0, 200).map(g => ({ at: (Array.isArray(g?.at) ? g.at : []).filter(t => (Number.isInteger(t) && t > 0) || (typeof t === 'string' && /^[a-z0-9]{1,12}:\d{1,4}$/.test(t))).slice(0, 4000), paper: P(g?.paper, f.body) })).filter(g => g.at.length) };
  }

  /* ---------- 결 ----------
     한 변 SIZE화소인 무늬. 값 1이 종이 색 그대로이고, 끝과 끝이 이어진다 */
  const SIZE = 256, grains = new Map();
  function grain(kind) {
    if (grains.has(kind)) return grains.get(kind); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, F = new Float32Array(SIZE * SIZE).fill(1), noise = (cells, amt, ky = cells) => { const G = Array.from({ length: cells * ky }, () => rnd() * 2 - 1), sm = v => v * v * (3 - 2 * v); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const u = x / SIZE * cells, v = y / SIZE * ky, i = u | 0, j = v | 0, a = sm(u - i), b = sm(v - j), q = (m, n) => G[(n % ky) * cells + m % cells]; F[y * SIZE + x] += amt * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b); } };
    if (kind === 'flat') noise(128, .004); if (kind === 'fine') { noise(128, .014); noise(24, .008); } if (kind === 'soft') { noise(128, .022); noise(48, .02); noise(12, .012); } if (kind === 'felt') { noise(64, .022); noise(32, .02); } if (kind === 'rough') { noise(80, .04); noise(36, .05); noise(16, .03); }
    if (kind === 'laid') { noise(128, .014); for (let i = 0; i < F.length; i++) F[i] += .022 * Math.sin((i / SIZE | 0) / SIZE * 2 * Math.PI * 32) - (i % 128 < 2 ? .03 : 0); } if (kind === 'pearl') { noise(128, .03); noise(6, .03); for (let i = 0; i < 1400; i++) F[rnd() * F.length | 0] += .1; }
    if (kind === 'fiber') { noise(64, .04); noise(128, .03, 16); for (let i = 0; i < 260; i++) { let x = rnd() * SIZE, y = rnd() * SIZE, a = rnd() * 6.3; const v = rnd() < .6 ? -.13 : .1; for (let k = 0; k < 14; k++) { F[(y & 255) * SIZE + (x & 255)] += v; a += (rnd() - .5) * .5; x += Math.cos(a) + SIZE; y += Math.sin(a) + SIZE; } } }
    grains.set(kind, F); return F;
  }

  /* 쪽 그림(sRGB 화소)을 이 종이에 이 방식으로 찍은 모습(P3 화소)으로. px는 1mm의 화소 수, tile은 견본 사진에서 얻은 무늬(화소마다 세 값) */
  function print(data, W, H, S, p, px, tile = null, bare = false) {
    const T = table(S), pc = hexP3(p.color), hold = TYPES[p.type][5], G = grain(TYPES[p.type][2]), out = new Uint8ClampedArray(W * H * 4), v = [0, 0, 0], step = SIZE / 45 / px; // 무늬 한 장이 45mm
    const R = S.rules.filter(r => r.on).map(r => { const f = hexRgb(r.from).map(c => c * 255), d = f.map(c => 255 - c); return { f, d, dd: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, tol: r.tol * 2.55, to: chipP3(r.to, S), hold: r.to.lab ? 1 : hold }; }).filter(r => r.dd > 400);
    let was = -1, cov = 0;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2], key = r << 16 | g << 8 | b;
      if (key !== was) {
        was = key; let hit = null, far = 1e9, amt = 0; // 흰 종이에 옅게 깐 같은 색(연한 농도와 글자 가장자리)까지 같은 별색으로 본다
        for (const q of R) { const e = [255 - r, 255 - g, 255 - b], a = Math.min(1, (e[0] * q.d[0] + e[1] * q.d[1] + e[2] * q.d[2]) / q.dd); if (a < .03) continue; const m = Math.hypot(e[0] - a * q.d[0], e[1] - a * q.d[1], e[2] - a * q.d[2]); if (m <= q.tol * Math.max(.35, a) && m < far) { far = m; hit = q; amt = a; } }
        if (hit) for (let c = 0; c < 3; c++) v[c] = 1 - amt * (1 - hit.to[c]); else if (key === 0xffffff) v[0] = v[1] = v[2] = 1; else look(T, r, g, b, v);
        cov = Math.min(1, (1 - Math.min(v[0], v[1], v[2])) * 2); const kept = hit ? hit.hold : hold; for (let c = 0; c < 3; c++) v[c] = 1 - kept * (1 - v[c]); // 불러온 견본색에는 종이 표면의 영향이 이미 들어 있다
      }
      if (bare) { out[i] = v[0] * 255; out[i + 1] = v[1] * 255; out[i + 2] = v[2] * 255; out[i + 3] = 255; continue; }
      const gx = x * step & 255, gy = y * step & 255, o = gy * SIZE + gx, n = G[o];
      for (let c = 0; c < 3; c++) { const t = tile ? tile[o * 3 + c] : n, base = S.under ? pc[c] + (.97 - pc[c]) * cov : pc[c]; out[i + c] = base * t * v[c] * 255; } out[i + 3] = 255;
    }
    return out;
  }
  /* 견본 사진(SIZE×SIZE)에서 평균 색과 무늬를 얻는다. 거울처럼 접어 이음매를 없앤다 */
  function fromPhoto(px) {
    const m = [0, 0, 0], n = SIZE * SIZE; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) m[c] += px[i * 4 + c] / n; const t = new Float32Array(n * 3), fold = v => v < SIZE / 2 ? v * 2 : (SIZE - 1 - v) * 2 + 1;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const q = (fold(y) * SIZE + fold(x)) * 4; for (let c = 0; c < 3; c++) t[(y * SIZE + x) * 3 + c] = cap(px[q + c] / Math.max(1, m[c]), .5, 1.5); } return { hex: rgbHex(m.map(v => v / 255)), tile: t };
  }

  const LINKS = { doosung: 'https://www.doosungpaper.co.kr/goods/goods_list.php', vine: 'https://vineextracolor.com/graphicstyles', fcc: 'https://vineextracolor.com/84', fsp: 'https://vineextracolor.com/85', fs2: 'https://vineextracolor.com/86' };
  /* 인쇄소에 보낼 글. 모르는 값은 어림이라고 적는다 */
  function brief(S, b, W, more = []) {
    const P = (t, p) => `- ${t}: ${nameOf(p)} ${p.gsm}g, 한 장 ${mmOf(p)}mm${p.mm === '' ? ' (어림)' : ''}${p.link ? `\n  ${p.link}` : ''}`, l = [`‘${b.title}’ 종이와 색`, '', P('본문 종이', S.body), ...more.map(g => P(`${g.pages} 종이`, g.paper))]; if (W.own) l.push(P('표지 종이', S.cover));
    const R = S.rules.filter(r => r.on); l.push(`- 인쇄 방식: ${WAYS[S.way][0]} (${WAYS[S.way][1]})`); if (R.some(r => r.to.neon) && SPOTS[S.way]) l.push(`- 바인엑스트라컬러에 맡길 때 별색 이름: ${SPOTS[S.way]}`); if (S.under) l.push('- 흰색 먼저 깔기: 원함'); l.push(...Spot().brief(S.spots || [], S.way)); if (R.length) l.push('- 바꿀 색', ...R.map(r => `  ${r.from} → ${r.to.n}`)); l.push(`- 한 권 무게와 두께: 약 ${Math.round(W.total)}g, ${W.thick.toFixed(1)}mm (어림)`, '', '색은 화면에서 어림한 것이라 실제 견본으로 확인해 주세요. 별색 이름과 데이터 만드는 법도 알려 주세요.'); return l.join('\n');
  }

  const api = { TYPES, WAYS, NNAME, NEONS, GRID, MIXES, SPOTS, LINKS, SIZE, paper, mmOf, nameOf, fresh, clean, weigh, guess, shelf, findPapers, hueOf, sift, HUES, FEELS, HEFTS, leafMap, setLeaves, leafOf, readPaper, readCatalog, fromCatalog, readPage, mergePapers, dyeOf, readSwatches, deltaE, hexLab, labP3, p3Lab, hexP3, p3Hex, p2s, p3css, sep, lay, neonOf, chipP3, chipFits, sameChip, nearest, grain, print, fromPhoto, brief, mount };
  /* ---------- 화면 ----------
     A는 app.js가 넘긴 것: B, st(지금 값), H, HKPick, esc, opt, hint, update, visit, files, book()(쪽수와 판형), list()(본문 자리마다의 쪽), page(no, px), cover()(표지 쪽들), coverPage(no, px), name(자리) */
  function mount(A) {
    const $ = id => document.getElementById(id), { esc, opt } = A, L = { cover: false, pos: -1, both: false, side: 'body', open: new Set(), sel: new Set(), last: -1 };
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    document.querySelector('#mode input[value=fx]').closest('label').insertAdjacentHTML('afterend', '<label><input class="vh" type="radio" name="tab" value="stock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v16H4zM10 8.500l4.500-4 4.500 4.500-9 9M12 20h8v-6h-3.500"/><path d="M7 16.500v.1"/></svg>종이</label>');
    $('mid').insertAdjacentHTML('beforeend', `<section class="pane" id="stkpane" aria-label="종이"><div class="ph"><div><h2>종이</h2><p>본문과 표지의 종이를 고르고, 장마다 다른 종이도 정합니다. 화면 색은 실제 종이와 다르니 마지막에는 꼭 종이 견본으로 확인하세요.</p></div></div>
      <div class="stkL"><div id="stktools"></div><div id="stkview"><figure><figcaption>원본</figcaption><canvas></canvas></figure><figure><figcaption>종이에 찍은 모습</figcaption><canvas></canvas></figure></div><p id="stksay" class="note" role="status"></p><div id="stkmap"></div></div><div class="stkR"><div class="stkh"><h3>종이 고르기</h3></div><div id="stklib" class="stklib"></div><div id="stkpapers"></div></div></section>`);
    $('right').insertAdjacentHTML('beforeend', '<div id="stkside"></div>');
    const cfg = () => A.B.stock || fresh(), edit = f => { f(A.B.stock ||= fresh()); A.update(); };
    /* 고른 장. 아무것도 고르지 않았으면 본문이나 표지 전체의 종이를 고친다 */
    const loose = () => A.st.binding === 'nup', total = () => A.list().length, sides = q => (loose() ? [q] : [q * 2, q * 2 + 1]).filter(i => i < total()), sheets = () => loose() ? total() : Math.ceil(total() / 2), map = () => leafMap(cfg(), A.where(), loose());
    const picked = () => [...L.sel].filter(q => q < sheets()).sort((a, b) => a - b), toks = l => l.flatMap(sides).map(A.tok).filter(Boolean), some = () => L.side === 'body' && picked().length > 0, paperOf = q => cfg().leaves[map().get(q)]?.paper || cfg().body, paperNow = () => some() ? paperOf(picked()[0]) : cfg()[L.side];
    const editP = f => { if (!some()) return edit(S => { S[L.side] = f(S[L.side]) || S[L.side]; }); const p = JSON.parse(JSON.stringify(paperNow())), t = toks(picked()); if (!t.length) return A.hint('빈 쪽만 있는 장이라 종이를 따로 정할 수 없습니다.'); edit(S => setLeaves(S, t, f(p) || p)); };
    /* 이어진 장을 묶어 '5–8, 13–14쪽'으로 */
    const runs = l => { const out = []; for (const q of l) { const r = out.at(-1); if (r && r[1] === q - 1) r[1] = q; else out.push([q, q]); } return out; }, say = l => runs(l).map(([a, b]) => { const x = A.name(sides(a)[0]), y = A.name(sides(b).at(-1)); return x === y ? x : `${x}–${y}`; }).join(', ') + '쪽';
    const groups = () => { const m = new Map(); for (const [q, n] of map()) m.set(n, [...m.get(n) || [], q]); return [...m].sort((a, b) => a[0] - b[0]).map(([n, l]) => ({ n, paper: cfg().leaves[n].paper, leaves: l.sort((a, b) => a - b) })); }, bookNow = () => ({ ...A.book(), more: loose() ? [] : groups().map(g => ({ paper: g.paper, n: g.leaves.length })) });

    /* ---------- 이 기기에만 두는 것: 불러온 견본과 내 종이 ---------- */
    let libs = [], mine = [], cat = null, vine = {}, ready = null;
    const load = () => ready ||= (async () => {
      const keys = await A.files('readonly', s => s.getAllKeys(IDBKeyRange.bound('stock/lib/', 'stock/lib/\uffff'))) || []; for (const k of keys) { const v = await A.files('readonly', s => s.get(k)); if (v?.chips?.length) libs.push({ key: k, name: v.name, chips: v.chips }); }
      const own = root.harikomiApp?.swatches; if (own) try { libs.unshift(...(await own.list()).map(l => ({ key: 'app/' + l.file, name: l.name, chips: l.chips, file: l.file }))); } catch (e) { console.warn(e); } // 설치 파일에 담아 준 견본
      vine = await A.files('readonly', s => s.get('stock/vine')) || {};
      mine = (await A.files('readonly', s => s.get('stock/papers')) || []).map(p => clean({ body: p }).body);
      try { const c = await A.files('readonly', s => s.get('stock/catalog')); cat = c ? readCatalog(c) : null; } catch (e) { console.warn(e); cat = null; }
    })();
    const keepMine = () => A.files('readwrite', s => s.put(mine, 'stock/papers'));
    async function bringCat(fs) {
      await load(); const pages = [], bad = []; let c = null;
      for (const f of fs) { try { if (f.size > 2e7) throw new Error('크기'); const u = new Uint8Array(await f.arrayBuffer()); if (/\.html?$/i.test(f.name)) { const p = readPage(new TextDecoder().decode(u)); if (!p) throw new Error('제품 화면이 아님'); pages.push(p); } else c = readCatalog(u); } catch (e) { console.warn(e); bad.push(f.name); } }
      if (!c && !pages.length) return A.hint('종이 목록 파일(.json)이나 두성종이 제품 화면을 저장한 파일(.html)이 아닙니다.');
      cat = pages.length ? mergePapers(c || cat, pages) : c; const ok = await A.files('readwrite', s => s.put(cat, 'stock/catalog')) !== null; L.dq = ''; L.from = ''; papers(); side();
      A.hint(`${pages.length ? `목록에 더했습니다: ${pages.length === 1 ? pages[0].n : `${pages.length}종`}. 모두 ${cat.papers.length}종입니다.` : `${cat.name} ${cat.papers.length}종을 불러왔습니다.`}${bad.length ? ` 읽지 못한 파일: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ` 외 ${bad.length - 3}개` : ''}.` : ''}${ok ? ' 이 기기에만 저장됩니다.' : ' 저장해 두지는 못해서 다음에 다시 불러와야 합니다.'}`);
    }
    const catOf = p => cat && p.ds ? cat.papers.find(q => q.id === p.ds) : null;
    /* 종이 고르기: 별색 고르기와 같은 모양이다 */
    const kept = () => L.f ||= { c: '', t: '', x: '', g: '' };
    /* 지금 목록에 있는 것만 고를 수 있게 한다 */
    function sieve(l) {
      const f = kept(), hues = new Set(l.flatMap(e => [...(e.cs.some(c => c[1]) ? [] : [e.c]), ...e.cs.flatMap(c => c[1] ? [c[1]] : [])]).map(hueOf)), kinds = new Set(l.map(e => e.t)), feels = new Set(l.map(e => TYPES[e.t][2])), all = l.flatMap(e => e.g);
      return [['c', '색상', Object.entries(HUES).filter(q => hues.has(q[0]))], ['t', '종류', Object.entries(TYPES).filter(q => kinds.has(q[0])).map(([k, v]) => [k, v[0]])], ['x', '질감', Object.entries(FEELS).filter(q => feels.has(q[0]))], ['g', '평량', Object.entries(HEFTS).filter(q => inHeft(all, q[0]).length).map(([k, v]) => [k, v[0]])]]
        .map(([k, n, o]) => { if (f[k] && !o.some(q => q[0] === f[k])) o = [...o, [f[k], { c: HUES, x: FEELS }[k]?.[f[k]] || (k === 't' ? TYPES : HEFTS)[f[k]][0]]]; return `<select data-k="sift:${k}" aria-label="${n}">${opt([['', n], ...o], f[k])}</select>`; }).join('');
    }
    function papers() {
      const l = shelf(cat, mine), n = f => l.filter(e => e.from === f).length; if (L.from && !n(L.from)) L.from = '';
      $('stklib').innerHTML = `<select data-k="from" aria-label="종이 목록">${opt([['', `모든 종이 (${l.length})`], ...[['mine', '내 종이'], ['base', '기본 용지'], ['cat', cat?.name || '']].filter(f => n(f[0])).map(f => [f[0], `${f[1]} (${n(f[0])})`])], L.from || '')}</select><input type="search" data-k="dq" value="${esc(L.dq || '')}" placeholder="종이 이름, 색 이름" aria-label="종이 찾기"><label class="chip"><input class="vh" type="file" id="stkcat" multiple accept=".json,application/json,.html,.htm,text/html">두성종이 목록 불러오기</label>${cat && L.from === 'cat' ? '<button type="button" class="link" data-k="savecat">목록 파일로 저장</button><button type="button" class="link" data-k="uncat">이 목록 지우기</button>' : ''}${out(LINKS.doosung, '두성종이 사이트')}<div class="stkf" role="group" aria-label="종이 거르기">${sieve(l)}</div><p class="note">${cat ? `${esc(cat.name)} 목록${cat.made ? `은 ${cat.made}에 모았습니다. 종이의` : '의'} 색과 결은 이름으로 어림한 것이라 견본으로 확인해 주세요.` : '두성종이 목록 파일(.json)이나 제품 화면을 저장한 파일(.html)을 불러오면 기본 용지와 함께 여기에 나옵니다. 목록은 이 기기에만 저장됩니다.'}</p>`; grid();
    }
    /* 색이 여럿인 종이는 가진 색을 나란히 보인다 */
    const strip3 = e => { const l = [...new Set(e.cs.map(c => c[1]).filter(Boolean))], n = Math.min(6, l.length); if (n < 2) return n ? ` style="background:${l[0]}"` : ''; const m = Array.from({ length: n }, (_, i) => l[Math.floor(i * l.length / n)]); return ` style="background:linear-gradient(90deg,${m.map((c, i) => `${c} ${i / n * 100}% ${(i + 1) / n * 100}%`).join(',')})"`; };
    function grid() {
      const p = paperNow(), all = shelf(cat, mine), f = kept(), tight = Object.values(f).some(Boolean), l = sift(findPapers(all, L.dq, L.from), f), kinds = new Set(l.map(e => e.key)).size, on = e => e.from === 'mine' ? JSON.stringify(e.p) === JSON.stringify(p) : e.from === 'cat' ? `ds:${p.ds}` === e.key && (e.ci === undefined || p.name === e.n.slice(0, 60)) : !p.ds && !p.name && p.type === e.t, src = { mine: '내 종이', base: '기본 용지', cat: cat?.name };
      $('stkpapers').innerHTML = (tight || L.dq ? `<div class="stkacts" role="status"><span>${kinds}종${l.length > kinds ? `, ${l.length}색` : ''}</span>${tight ? '<button type="button" class="link" data-k="unsift">거르기 지우기</button>' : ''}</div>` : '') + (l.length ? `<div class="stkgrid">${l.map(e => `<div class="stkchip${on(e) ? ' on' : ''}"><button type="button" data-k="${e.key}${e.ci === undefined ? '' : `:${e.ci}`}" style="--c:${e.c}"><i${e.ci === undefined ? strip3(e) : ''}></i><span>${esc(e.n)}</span><small>${esc(src[e.from])}<br>${[e.g.length ? `${e.g[0]}${e.g.length > 1 ? `~${e.g.at(-1)}` : ''}g` : '', e.cs.length > 1 && e.ci === undefined ? `${e.cs.length}색` : ''].filter(Boolean).join(', ')}</small></button>${e.from === 'mine' ? `<button type="button" class="stkadd" data-k="lose:${e.key.slice(5)}" aria-label="${esc(e.n)} 지우기" title="내 종이에서 지우기">×</button>` : ''}</div>`).join('')}</div>` : '<p class="note">맞는 종이가 없습니다.</p>');
    }
    async function bring(list) {
      await load(); let last = null, glow = 0; const bad = [], lost = [];
      for (const f of list) {
        try {
          if (f.size > 3e7) throw new Error('크기');
          if (/\.ai$/i.test(f.name)) { const P = Spot(), h = P.vineHex([P.readCustom(new Uint8Array(await f.arrayBuffer()))]); if (!Object.keys(h).length) throw new Error('형광 별색이 없음'); vine = { ...vine, ...h }; if (await A.files('readwrite', s => s.put(vine, 'stock/vine')) === null) lost.push(f.name); glow++; continue; } // 바인 원본에서는 형광의 화면값만 읽는다
          const r = readSwatches(new Uint8Array(await f.arrayBuffer()), f.name), had = libs.find(l => l.name === r.name && !l.file), lib = { key: had?.key || `stock/lib/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...r };
          if (await A.files('readwrite', s => s.put({ name: lib.name, chips: lib.chips }, lib.key)) === null) lost.push(lib.name); if (had) libs[libs.indexOf(had)] = lib; else libs.push(lib); last = lib;
        } catch (e) { console.warn(e); bad.push(f.name); }
      }
      if (last) A.spot.show(list.length > 1 && libs.length > 1 ? 'all' : last.key); if (A.st.tab === 'spot') A.spot.draw(); const n = list.length - bad.length;
      A.hint([n ? `견본 ${n}개를 불러왔습니다.${lost.length ? ' 저장해 두지는 못해서 다음에 다시 불러와야 합니다.' : ' 이 기기에만 저장됩니다.'}` : '', glow ? '바인 원본의 형광값을 별색 판에 씁니다.' : '', bad.length ? `읽지 못한 파일: ${bad.join(', ')}` : ''].filter(Boolean).join(' '));
    }

    /* ---------- 미리보기 ----------
       그리는 일은 별색 화면과 같은 것(spot.js)을 쓴다. 두 화면의 색이 늘 같다 */
    const pics = new Map(), tiles = new Map(); let job = 0, seen = null;
    const decode = url => { if (!pics.has(url)) { if (pics.size > 24) pics.delete(pics.keys().next().value); const im = new Image(); im.src = url; pics.set(url, im.decode().then(() => im)); } return pics.get(url); };
    async function tileOf(p) { if (!p.tile) return null; if (!tiles.has(p.tile)) { const im = await decode(p.tile), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.drawImage(im, 0, 0, SIZE, SIZE); if (tiles.size > 8) tiles.clear(); tiles.set(p.tile, fromPhoto(g.getImageData(0, 0, SIZE, SIZE).data).tile); } return tiles.get(p.tile); }
    async function paint() {
      const my = ++job, box = $('stkview'), [a, b] = box.querySelectorAll('canvas'); box.classList.toggle('one', !L.both);
      try { seen = await A.spot.paintTo(b, L.both ? a : null, () => my === job) || seen; } catch (e) { if (my !== job) return; console.error(e); $('stksay').textContent = '이 쪽을 그리지 못했습니다.'; }
    }

    /* ---------- 장마다 종이 ----------
       한 칸이 한 장(앞뒤 두 쪽)이다. 숫자는 옆 칸 '이 책의 종이'의 번호 */
    function strip() {
      const M = map(), n = sheets(), S = cfg(), P = picked(), sig = A.sigs(), cut = new Set((sig || []).slice(1).map(([a]) => a - 1 >> 1)); if (L.cover || !n) { $('stkmap').innerHTML = ''; return; }
      $('stkmap').innerHTML = `<div class="stkh"><h3>장마다 종이</h3><small>${loose() ? '쪽을' : '장을'} 누르고 오른쪽에서 종이를 고르세요. 끌거나 ⇧를 누르면 이어서 고릅니다.</small></div><div class="stkcells" role="group" aria-label="장마다 종이">${Array.from({ length: n }, (_, q) => { const g = M.get(q), l = sides(q), p = g === undefined ? S.body : S.leaves[g].paper; return `<button type="button" data-q="${q}" aria-pressed="${L.sel.has(q)}"${cut.has(q) && !loose() ? ' class="cut"' : ''} title="${esc(`${say([q])}, ${nameOf(p)} ${p.gsm}g`)}"${g === undefined ? '' : ` data-g="${g + 1}" style="--c:${p.color}"`}>${l.map(i => esc(A.name(i))).join('<br>')}</button>`; }).join('')}</div>
        ${P.length ? `<div class="stkacts"><b>${say(P)} 고름</b>${sig && !loose() ? '<button type="button" class="link" data-k="whole">걸친 대 전체로</button>' : ''}${P.some(q => M.has(q)) ? '<button type="button" class="link" data-k="back">본문 종이로 되돌리기</button>' : ''}<button type="button" class="link" data-k="none">고르기 풀기</button></div>` : ''}${torn(M, sig)}`;
    }
    /* 한 대의 일부만 다른 종이면 그 종이로 따로 찍어 끼워야 한다 */
    function torn(M, sig) {
      if (loose() || !sig || !M.size) return ''; const bad = sig.map(([a, b], i) => { const l = []; for (let q = a - 1 >> 1; q <= b - 1 >> 1; q++) l.push(M.get(q)); return new Set(l).size > 1 ? i + 1 : 0; }).filter(Boolean);
      return bad.length ? `<p class="note">${bad.join(', ')}대는 한 대 안에서 종이가 섞입니다. 그 장만 따로 찍어 끼워야 할 수 있으니 인쇄소에 먼저 물어보세요. 대 전체를 같은 종이로 바꾸면 그대로 찍을 수 있습니다.</p>` : '';
    }

    /* ---------- 옆 칸 ---------- */
    const det = (id, t, body) => `<details data-d="${id}"${L.open.has(id) ? ' open' : ''}><summary>${t}</summary>${body}</details>`, out = (u, t) => `<a href="${esc(u)}" data-out class="link">${t}</a>`;
    /* 목록에서 고른 종이는 그 종이에 있는 색에서만 고른다 */
    const dyeNow = (q, p) => q.c.findIndex(c => p.name === `${q.n} ${c[0]}`.slice(0, 60));
    function dyes(q, p) {
      const at = dyeNow(q, p), blank = q.c.some(c => !c[1]);
      return `<div class="row"><span>색${p.tile ? '<small>견본 사진의 결을 씁니다</small>' : ''}</span><span class="ctl stkone"><i style="--c:${p.color}"></i>${at >= 0 ? esc(q.c[at][0]) : q.c.length ? '아래에서 고르세요' : '한 가지'}</span></div>
        ${q.c.length ? `<div class="stkdyes" role="group" aria-label="${esc(q.n)} 색">${q.c.map((c, i) => `<button type="button" data-k="dye:${i}" aria-pressed="${i === at}"><i${c[1] ? ` style="--c:${c[1]}"` : ' class="none"'}></i>${esc(c[0])}</button>`).join('')}</div>` : ''}
        ${!q.c.length || blank ? `<p class="note">${q.c.length ? '빗금 친 칸은 목록에 색값이 없는 색입니다.' : '목록에 색 이름이 없는 종이입니다.'} 견본 사진을 넣으면 그 색으로 보입니다.</p>` : ''}`;
    }
    function side() {
      const S = cfg(), b = A.book(), W = weigh(bookNow(), S), k = L.side, p = paperNow(), G = groups(), P = picked(), avg = W.leaves ? Math.round(W.inner / W.leaves * 1000) / 1000 : 0, num = (n, v, ph, u) => `<input type="number" data-k="${n}" value="${v}" placeholder="${ph}" min="0" step="any"><em>${u}</em>`, same = Math.abs((+A.st.thick || 0) - avg) < 5e-4, loose = b.binding === 'nup', bound = b.binding === 'perfect' || b.binding === 'sewn';
      const q = catOf(p), line = (n, p, c, k, on) => `<li><button type="button" data-k="${k}" aria-pressed="${on}"><b>${n}</b><i style="--c:${p.color}"></i><span>${esc(nameOf(p))}<small>${p.gsm}g, ${mmOf(p)}mm</small></span><em>${c}</em></button></li>`;
      $('stkside').innerHTML = `<p class="stksum">${loose ? '한 장' : '한 권'} 약 ${W.total < 10 ? W.total.toFixed(1) : Math.round(W.total)}g, 두께 ${W.thick.toFixed(loose ? 2 : 1)}mm</p><p class="note">본문 ${W.leaves}장 ${Math.round(W.body * 10) / 10}g${W.own ? `, 표지 ${Math.round(W.cover * 10) / 10}g` : ''}. 풀과 코팅 무게는 뺀 어림값입니다.</p>${same ? '' : `<button type="button" class="chip" data-k="thick">${G.length ? '본문 평균 두께' : '본문 두께'} ${avg}mm를 책등 계산에 쓰기</button>`}
        <h3>이 책의 종이</h3><ul class="splist stkbook">${line('', S.body, `${loose ? '전체' : `본문 ${W.main}장`}`, 'side:body', k === 'body' && !P.length)}${G.map(g => line(g.n + 1, g.paper, say(g.leaves), `grp:${g.n}`, k === 'body' && P.length && P.every(q => map().get(q) === g.n))).join('')}${W.own ? line('', S.cover, '표지', 'side:cover', k === 'cover') : ''}</ul>
        <h3>${k === 'cover' ? '표지 종이' : P.length ? `${say(P)}의 종이` : '본문 종이'}</h3>
        ${!loose && !W.own && k !== 'cover' ? '<button type="button" class="link" data-k="side:cover">표지를 다른 종이로 정하기</button>' : ''}
        ${k === 'cover' && !bound ? `<label class="check"><input type="checkbox" data-k="own"${W.own ? ' checked' : ''}>표지를 다른 종이로 따로 쓰기</label>` : ''}
        ${p.ds || p.name || p.tile || p.link ? `<div class="row"><span>결<small>이 종이와 가장 가까운 종류</small></span><span class="ctl"><select data-k="type">${opt(Object.entries(TYPES).map(([k, v]) => [k, v[0]]), p.type)}</select></span></div>` : ''}
        ${q ? dyes(q, p) : `<div class="row"><span>색${p.tile ? '<small>견본 사진의 결을 씁니다</small>' : ''}</span><span class="ctl"><button type="button" class="stkcol" data-k="color" style="--c:${p.color}" aria-label="종이 색 ${p.color}"></button></span></div>`}
        <div class="row"><span>평량</span><span class="ctl">${num('gsm', p.gsm, '', 'g/㎡')}</span></div><div class="stl">${(q?.g.length ? q.g : q ? [] : TYPES[p.type][7]).map(g => `<button type="button" data-k="g:${g}" aria-pressed="${g === p.gsm}">${g}</button>`).join('')}</div>
        <div class="row"><span>한 장 두께<small>${p.mm === '' ? TYPES[p.type][4] ? '비우면 평량으로 어림' : '근거가 적은 어림. 확인 필요' : '적은 값을 씁니다'}</small></span><span class="ctl">${num('mm', p.mm, mmOf(p), 'mm')}</span></div>${q?.m.length ? `<div class="stl">${q.m.map(m => `<button type="button" data-k="mmset:${m}" aria-pressed="${m === p.mm}">${m}</button>`).join('')}</div>` : ''}
        <div class="row"><span>이름</span><span class="ctl long"><input type="text" data-k="name" value="${esc(p.name)}" placeholder="${esc(TYPES[p.type][0])}" maxlength="60"></span></div>
        <div class="stkacts">${p.link ? out(p.link, '제품 화면 열기') : ''}<button type="button" class="link" data-k="save">내 종이에 담기</button><label class="link stkphoto"><input class="vh" type="file" data-k="photo" accept="image/*">종이 견본 사진 넣기</label>${p.tile ? '<button type="button" class="link" data-k="untile">사진 결 빼기</button>' : ''}</div>
        ${det('dspaste', '제품 화면의 글로 채우기', '<p class="note">종이 회사의 제품 화면에서 이름, 평량, 두께가 적힌 글과 주소를 복사해 붙이면 칸을 채웁니다.</p><textarea id="stkpaste" rows="4" placeholder="복사한 글 붙이기" aria-label="복사한 종이 정보"></textarea><button type="button" class="chip" data-k="paste">이 글로 채우기</button>')}
        <button type="button" class="chip" data-k="brief">인쇄소에 보낼 글 복사</button>`;
      grid();
    }
    const views = () => A.spot.views();
    function tools() {
      const all = views(), V = all[L.pos] || [], n = V.filter(Boolean).map(q => q.i === undefined ? q.name : A.name(q.i)).join(', ');
      $('stktools').innerHTML = `<div class="stl two"><button type="button" data-k="cover:0" aria-pressed="${!L.cover}">본문</button><button type="button" data-k="cover:1" aria-pressed="${L.cover}">표지</button></div>${L.cover ? '' : `<div class="stknav"><button type="button" class="round" data-k="turn:-1" aria-label="앞 펼침면"${L.pos > 0 ? '' : ' disabled'}>←</button><span>${n ? `${esc(n)}쪽` : '빈 면'}</span><button type="button" class="round" data-k="turn:1" aria-label="다음 펼침면"${L.pos < all.length - 1 ? '' : ' disabled'}>→</button></div>`}<div class="tog"><label><input class="vh" type="checkbox" data-k="both"${L.both ? ' checked' : ''}>원본과 나란히</label></div>`;
      const c = L.cover && A.cover(); $('stksay').textContent = L.cover && !c.length ? '표지가 없습니다. 표지 탭에서 템플릿을 고르거나 PDF를 넣으면 여기서 종이를 입혀 봅니다.' : '';
    }
    async function draw() {
      const my = ++job; if (L.cover) { await A.spot.ready(); if (my !== job) return; } const n = views().length; if (L.pos < 0) L.pos = Math.min(n - 1, 2); L.pos = Math.max(0, Math.min(L.pos, n - 1)); if (loose()) L.side = 'body'; const at = ['stkpane', 'stkL', 'stkR'].map(n => $(n) || $('stkpane').querySelector('.' + n)).map(e => [e, e.scrollTop]), f = document.activeElement?.closest?.('#stkside,#stkpane') && document.activeElement.dataset, was = f && (f.k ? `[data-k="${root.CSS.escape(f.k)}"]` : f.q && `[data-q="${f.q}"]`);
      tools(); strip(); papers(); side(); at.forEach(([e, y]) => { e.scrollTop = y; }); if (was) document.querySelector(`:is(#stkside,#stkpane) ${was}`)?.focus({ preventScroll: true }); paint(); if (!ready) load().then(() => { if (A.st.tab === 'stock') { papers(); side(); } });
    }
    const choose = () => { L.side = 'body'; strip(); side(); };
    const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); const ok = document.execCommand('copy'); e.remove(); return ok; } };
    const pick = (at, value, done) => A.pick.open(at, { value, swatches: [], done });
    const heft = g => { const k = kept().g, l = k ? inHeft(g, k) : g; return l.length ? l : g; }; // 평량으로 걸렀으면 그 안에서 고른다
    const DO = {
      cover: v => { L.cover = v === '1'; L.pos = L.cover ? 0 : -1; L.side = L.cover ? 'cover' : 'body'; draw(); }, turn: v => { L.pos += +v; tools(); paint(); }, side: v => { L.side = v; L.sel.clear(); strip(); side(); },
      none: () => { L.sel.clear(); choose(); }, grp: v => { L.sel = new Set(groups().find(g => g.n === +v)?.leaves); choose(); }, back: () => { const t = toks(picked()); edit(S => setLeaves(S, t, null)); },
      whole: () => { const P = picked(); for (const [a, b] of A.sigs() || []) { const x = a - 1 >> 1, y = b - 1 >> 1; if (P.some(q => q >= x && q <= y)) for (let q = x; q <= y; q++) L.sel.add(q); } choose(); },
      thick: () => { const W = weigh(bookNow(), cfg()); A.st.thick = Math.round(W.inner / W.leaves * 1000) / 1000; A.update(); A.hint('책등과 인쇄판에 이 두께를 씁니다.'); }, g: v => editP(p => { if (p.gsm !== +v) { p.gsm = +v; p.mm = ''; } }), color: (v, b) => pick(b, paperNow().color, x => editP(p => { p.color = x; })),
      save: async () => { await load(); const p = { ...paperNow() }, i = mine.findIndex(m => nameOf(m) === nameOf(p) && m.gsm === p.gsm && m.color === p.color); if (i < 0) mine.push(p); else mine[i] = p; const ok = await keepMine() !== null; papers(); A.hint(ok ? '내 종이에 담았습니다. 다른 책에서도 고를 수 있습니다.' : '저장해 두지 못했습니다. 이 화면을 닫으면 사라집니다.'); },
      mine: v => editP(() => ({ ...mine[v] })), lose: async v => { mine.splice(+v, 1); await keepMine(); papers(); }, untile: () => editP(p => { p.tile = ''; }),
      unsift: () => { L.f = null; papers(); $('stklib').querySelector('.stkf select').focus({ preventScroll: true }); }, kind: v => editP(p => { const g = heft(TYPES[v][7]); return paper(v, { gsm: g.reduce((a, b) => Math.abs(b - p.gsm) < Math.abs(a - p.gsm) ? b : a) }); }),
      ds: v => { const [id, ci] = v.split(':'), q = cat?.papers.find(p => p.id === id); if (!q) return; editP(p => { const g = heft(q.g); return fromCatalog(q, g.length && !g.includes(p.gsm) ? { ...p, gsm: g.reduce((a, b) => Math.abs(b - p.gsm) < Math.abs(a - p.gsm) ? b : a) } : p, ci === undefined ? -1 : +ci); }); A.hint(q.c.length > 1 && ci === undefined ? `${q.n}: 색 이름을 고르세요. 색값은 이름으로 어림한 것입니다.` : `골랐습니다: ${q.n}. 색은 실제 견본으로 확인해 주세요.`); },
      dye: v => { const q = catOf(paperNow()); if (q) editP(p => { const n = fromCatalog(q, p, +v); return { ...p, name: n.name, color: n.color, tile: '' }; }); },
      mmset: v => editP(p => { p.mm = cap(+v || 0, .01, 5); }),
      savecat: async () => { if (!cat) return; try { if (await A.saveFile(`${cat.name} 목록.json`, new TextEncoder().encode(JSON.stringify({ ...cat, papers: cat.papers.map(({ link, ...p }) => p) }, null, 1)), 'application/json')) A.hint('목록을 파일로 저장했습니다.'); } catch (x) { console.error(x); A.hint('목록을 저장하지 못했습니다.'); } },
      uncat: async () => { await load(); cat = null; await A.files('readwrite', s => s.delete('stock/catalog')); L.from = ''; papers(); side(); A.hint('종이 목록을 지웠습니다. 책에 고른 종이는 그대로 남아 있습니다.'); },
      paste: () => { const r = readPaper($('stkpaste').value); if (!r.name && !r.gsm.length && !r.mm.length && !r.link) return A.hint('글에서 이름이나 평량을 찾지 못했습니다.'); editP(p => { if (r.name) p.name = r.name; if (r.gsm.length && !r.gsm.includes(p.gsm)) p.gsm = r.gsm[0]; p.mm = r.mm.length === 1 && r.gsm.length <= 1 ? r.mm[0] : ''; if (r.link) p.link = r.link; }); A.hint(r.gsm.length > 1 ? `평량이 여러 가지입니다: ${r.gsm.join(', ')}g. 쓸 평량과 두께를 확인하세요.` : '채웠습니다. 색은 견본을 보고 골라 주세요.'); },
      brief: async () => { const S = cfg(); A.hint(await copy(brief(S, A.B, weigh(bookNow(), S), groups().map(g => ({ ...g, pages: say(g.leaves) })))) ? '복사했습니다. 메일이나 메신저에 붙여 넣으세요.' : '복사하지 못했습니다.'); },
    };
    const SET = {
      from: t => { L.from = t.value; papers(); $('stklib').querySelector('select').focus({ preventScroll: true }); }, sift: (t, v) => { kept()[v] = t.value; grid(); }, both: t => { L.both = t.checked; paint(); }, own: t => edit(S => { S.own = t.checked; }),
      type: t => editP(p => { const was = TYPES[p.type]; p.type = t.value; const now = TYPES[p.type]; if (p.color === was[1]) p.color = now[1]; if (!now[7].includes(p.gsm)) p.gsm = now[6]; p.mm = ''; }), gsm: t => editP(p => { const v = cap(+t.value || 0, 20, 1500); if (t.value && v !== p.gsm) { p.gsm = v; p.mm = ''; } }), mm: t => editP(p => { p.mm = t.value === '' ? '' : cap(+t.value || 0, .01, 5); }), name: t => editP(p => { p.name = t.value.trim(); }),
      photo: async t => { const f = t.files[0]; t.value = ''; if (!f) return; try { const im = await createImageBitmap(f), n = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, SIZE, SIZE); const r = fromPhoto(g.getImageData(0, 0, SIZE, SIZE).data); let q = .8, u; do u = c.toDataURL('image/jpeg', q); while (u.length > 85000 && (q -= .15) > .1); editP(p => { p.color = r.hex; p.tile = u; }); A.hint('사진 가운데의 색과 결을 씁니다. 조명에 따라 색이 다르니 견본과 비교해 고쳐 주세요.'); } catch (e) { console.warn(e); A.hint('사진을 읽지 못했습니다.'); } },
    };
    for (const id of ['stkpane', 'stkside']) {
      $(id).addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; const i = b.dataset.k.indexOf(':'), k = i < 0 ? b.dataset.k : b.dataset.k.slice(0, i); DO[k]?.(i < 0 ? '' : b.dataset.k.slice(i + 1), b); });
      $(id).addEventListener('change', e => { e.stopPropagation(); const t = e.target; if (t.id === 'stkcat') { const f = [...t.files]; t.value = ''; if (f.length) bringCat(f); return; } const [k, v] = (t.dataset.k || '').split(':'); if (k !== 'dq') SET[k]?.(t, v); });
      $(id).addEventListener('input', e => { e.stopPropagation(); if (e.target.dataset.k === 'dq') { L.dq = e.target.value; grid(); } });
      $(id).addEventListener('toggle', e => { const d = e.target.dataset?.d; if (d) L.open[e.target.open ? 'add' : 'delete'](d); }, true);
    }
    /* 장 고르기: 누르면 그 장, 끌거나 ⇧를 누르면 사이의 장까지. 미리보기의 쪽을 눌러도 그 장이 골라진다 */
    const toggle = (q, e) => { if (e.shiftKey && L.last >= 0) { for (let i = Math.min(q, L.last); i <= Math.max(q, L.last); i++) L.sel.add(i); } else if (L.sel.has(q)) L.sel.delete(q); else L.sel.add(q); L.last = q; };
    let drag = null; $('stkmap').addEventListener('pointerdown', e => { const b = e.target.closest('[data-q]'); if (!b || e.button || e.pointerType === 'touch') return; drag = { q: +b.dataset.q, was: new Set(L.sel), moved: false }; });
    $('stkmap').addEventListener('pointerover', e => { const b = e.target.closest('[data-q]'); if (!drag || !b || !(e.buttons & 1) || (+b.dataset.q === drag.q && !drag.moved)) return; drag.moved = true; L.sel = new Set(drag.was); const q = +b.dataset.q; for (let i = Math.min(q, drag.q); i <= Math.max(q, drag.q); i++) L.sel.add(i); L.last = q; $('stkmap').querySelectorAll('[data-q]').forEach(c => c.setAttribute('aria-pressed', L.sel.has(+c.dataset.q))); });
    addEventListener('pointerup', () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { L.eat = true; setTimeout(() => { L.eat = false; }); choose(); } });
    const open = q => { const i = sides(q)[0], n = views().findIndex(v => v.some(s => s?.i === i)); if (n >= 0 && n !== L.pos) { L.pos = n; tools(); paint(); } };
    $('stkmap').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b || L.eat) return; const q = +b.dataset.q; toggle(q, e); if (L.sel.has(q)) open(q); choose(); $('stkmap').querySelector(`[data-q="${q}"]`)?.focus({ preventScroll: true }); });
    $('stkview').addEventListener('click', e => { if (e.target.tagName !== 'CANVAS' || !seen || L.cover) return; const r = e.target.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * seen.W; let at = 0; for (let j = 0; j < seen.now.length; j++) { at += seen.size[j] * seen.k; if (x < at) { const i = seen.now[j]?.i; if (i !== undefined) { toggle(leafOf(i, loose()), e); choose(); } return; } } });
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (A.st.tab === 'stock') paint(); }, 250); });
    return { draw, bring, view: L, tileOf, drop: async l => { await A.files('readwrite', s => s.delete(l.key)); libs = libs.filter(q => q !== l); }, paperAt: i => cfg().leaves[map().get(leafOf(i, loose()))]?.paper || cfg().body, libs: async () => { await load(); return libs; }, vine: async () => { await load(); return vine; } };
  }
  const CSS = `[data-tab=stock] :is(#stagebox,#side,#over),body:not([data-tab=stock]) :is(#stkpane,#stkside){display:none}
@media(min-width:1001px){[data-tab=stock] #stkpane{display:grid;grid-template:auto minmax(0,1fr)/calc(50% + 142px) minmax(0,1fr);gap:0 28px;overflow:hidden;padding-bottom:0}#stkpane>.ph{min-width:0}#stkpane :is(.stkL,.stkR){min-height:0;overflow:auto;padding:0 4px 60px;margin:0 -4px}#stkpane>.stkR{grid-area:1/2/3/3;padding-top:16px}.stkR .stkh{margin-top:0}.stkR .stkgrid{grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}.stkR .stkf{display:grid;grid-template-columns:1fr 1fr}.stkR .stkf select{min-width:0;max-width:none;width:100%}}
#stktools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:14px}#stktools .stl{width:150px;margin:0}.stknav{display:flex;align-items:center;gap:6px}.stknav span{min-width:76px;text-align:center;font-variant-numeric:tabular-nums}
#stkview{display:flex;gap:18px;align-items:flex-start}#stkview figure{flex:1;min-width:0;margin:0}#stkview figcaption{margin-bottom:4px;font-size:13px}#stkview canvas{display:block;align-self:flex-start;width:auto;height:auto;max-width:100%;max-height:54vh;cursor:pointer}#stkview.one figure:first-child,#stkview.one figcaption{display:none}#stksay:empty{display:none}
.stkcells{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:4px;touch-action:pan-y;user-select:none;-webkit-user-select:none}.stkcells button{position:relative;min-height:44px;padding:4px 2px;border-radius:4px;background:var(--card);color:var(--mute);font-size:12px;line-height:1.35;font-variant-numeric:tabular-nums}.stkcells button:not([data-g]):hover{background:var(--on)}.stkcells [data-g]{background:var(--c);color:#111}.stkcells [data-g]::after{content:attr(data-g);position:absolute;right:3px;bottom:2px;min-width:14px;border-radius:7px;background:#111;color:#fff;font-size:12px;line-height:14px;text-align:center}.stkcells .cut::before{content:'';position:absolute;left:-3px;top:0;bottom:0;width:1px;background:#ffffff80}.stkcells [aria-pressed=true]{outline:2px solid var(--pt);outline-offset:-1px;color:var(--ink)}.stkcells [data-g][aria-pressed=true]{color:#111}#stkmap .stkacts{margin-top:12px;font-size:13px}#stkmap .stkacts b{font-weight:500}
.stkf{display:flex;flex-wrap:wrap;gap:8px;flex-basis:100%}.stkf select{width:auto;min-width:112px;max-width:180px}#stkpapers>.stkacts{margin:0 0 12px;font-size:13px;color:var(--mute)}
.stkone{display:flex;align-items:center;gap:8px;font-size:13px}.stkdyes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 8px;max-height:372px;overflow:auto;margin:8px -4px 12px;padding:4px}.stkdyes button{display:flex;flex-direction:column;justify-content:flex-start;gap:5px;min-width:0;border-radius:4px;color:var(--mute);font-size:12px;line-height:1.3;text-align:left;overflow-wrap:anywhere}#stkside .stkdyes i{display:block;width:100%;height:auto;aspect-ratio:4/3;border-radius:4px;box-shadow:inset 0 0 0 1px #ffffff26}.stkdyes button:hover{color:var(--ink)}.stkdyes [aria-pressed=true]{color:var(--ink)}#stkside .stkdyes [aria-pressed=true] i{outline:2px solid #fff;outline-offset:1px}#stkside .stkdyes i.none{background:linear-gradient(to top right,#0000 calc(50% - 1px),#ffffff40 50%,#0000 calc(50% + 1px))}
.stkbook button b{width:12px;font-weight:500;color:var(--mute);font-size:12px}
.stkh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:30px 0 10px}.stkh h3{margin:0;font-size:16px;font-weight:700}.stkh .chip{position:relative;margin-left:auto;cursor:pointer}
#stkside i,#spplates i,:is(#spotpane,#stkpane) .stkchip i,#spotpane .stkneon i,#spside i{flex:none;display:inline-block;width:16px;height:16px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}
.stkcol{width:32px;height:32px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}#stkpapers .stkchip>button:first-child{display:flex;flex-direction:column;justify-content:flex-start;height:100%}#stkpane #stkpapers .stkchip i{flex:none;height:auto;aspect-ratio:3/2}#stklib a{margin:0;min-height:0}
.stkcmp{display:flex;flex-wrap:wrap;padding:14px;border-radius:4px;background:var(--p);color:#111}.stkcmp>div{position:relative;display:grid;width:124px}.stkcmp b{padding:7px 4px 0 0;font-size:12px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}.stkcmp small{color:#333}.stkbig{height:64px;background:var(--c)}.stkcmp .stkx{position:absolute;right:4px;top:4px;color:#111;background:#ffffffd9}
.stkx{flex:none;width:28px;height:28px;border-radius:50%;color:var(--mute);font-size:15px}.stkx:hover{background:var(--on);color:#fff}.stkcmp .stkx:hover{background:#fff;color:#000}
.stkway{background-color:var(--card);border-radius:6px;padding-left:14px}.stkck{display:flex;align-items:center;gap:8px;font-size:13px}.stkck:has(:disabled){opacity:.45}
.stkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px}.stkchip{position:relative;content-visibility:auto;contain-intrinsic-size:112px 104px}.stkchip>button:first-child{display:block;width:100%;border-radius:4px;overflow:hidden;background:#fff;color:#111;text-align:left}:is(#spotpane,#stkpane) .stkchip i{display:block;width:100%;height:60px;border-radius:0;box-shadow:none}.stkchip span,.stkchip small{display:block;padding:5px 7px 0;font-size:12px;line-height:1.3;font-weight:600}.stkchip span{min-height:36px;padding-bottom:4px}.stkchip small{padding:0 7px 6px;color:#555;font-weight:400}.stkchip.on{outline:3px solid #fff;outline-offset:2px;border-radius:4px}.stkchip.off span::after{content:" (이 방식에 없음)";font-weight:400;color:#666}.stkadd{position:absolute;right:5px;top:5px;width:24px;height:24px;border-radius:50%;background:#ffffffd9;color:#111;font-size:16px;line-height:1}.stkadd:hover{background:#fff}
.stkmix{display:grid;grid-template-columns:28px repeat(11,minmax(0,1fr));gap:3px;max-width:760px}.stkmix b{align-self:center;font-size:12px;font-weight:600;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}.stkmix button{height:38px;border-radius:3px;background:var(--c)}.stkmix button:hover,.stkmix button.on{outline:3px solid #fff;outline-offset:1px;z-index:1}.stkmix+.note{margin-top:10px;max-width:52em}
.stksum{font-size:16px;line-height:1.45;font-weight:700;letter-spacing:-.02em;margin-bottom:4px}#stkside .note{margin:4px 0 10px}#stkside h3{margin-top:30px}:is(#stkside,#spside) .chip{white-space:normal;height:auto;min-height:34px;line-height:1.35;padding:7px 14px;text-align:left}#stkside .row input[type=number]{width:84px}
.stkacts{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px}.stkphoto{position:relative;display:inline-flex;align-items:center;cursor:pointer}
#stkpaste{width:100%;margin:6px 0;padding:10px 12px;border:0;border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-size:13px;resize:vertical}.stkway{width:100%;max-width:none}.stkneon{display:flex;flex-wrap:wrap;gap:6px}.stkneon button{display:flex;align-items:center;gap:7px;min-height:34px;padding:0 12px 0 9px;border-radius:99px;background:var(--card);font-size:13px}.stkneon button:hover{background:var(--on)}
.stktol{grid-column:2/4;display:flex;align-items:center;gap:10px;color:var(--mute);font-size:12px}.stktol input{flex:1;accent-color:#f5f5f7}
@media(max-width:1000px){#stkview{flex-direction:column}#stkview figure{flex:none;width:100%}}`;
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKStock = api;
})(typeof self !== 'undefined' ? self : this);
