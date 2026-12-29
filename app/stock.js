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
  const fresh = () => ({ body: paper(), cover: paper('snow', { gsm: 250 }), own: '', way: 'cmyk', neon: ['', '', ''], under: false, rules: [], tray: [], spots: [] });
  /* 책 한 권: { pages, w, h, binding, flap }. 풀, 실, 철심, 코팅의 무게는 넣지 않는다 */
  function weigh(b, S) {
    const loose = b.binding === 'nup', bound = b.binding === 'perfect' || b.binding === 'sewn', leaves = loose ? 1 : Math.ceil(b.pages / 2), body = leaves * b.w * b.h / 1e6 * S.body.gsm, inner = leaves * mmOf(S.body), own = !loose && (S.own === '' ? bound : S.own);
    const cover = own ? (2 * (b.w + (b.flap || 0)) + (bound ? inner : 0)) * b.h / 1e6 * S.cover.gsm : 0; return { leaves, own, body, cover, total: body + cover, inner, thick: inner + (own ? 2 * mmOf(S.cover) : 0), guess: S.body.mm === '' || (own && S.cover.mm === '') };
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
      rules: (Array.isArray(x.rules) ? x.rules : []).slice(0, 24).map(r => ({ from: hex(r?.from, ''), tol: num(r?.tol, 12, 2, 60), on: r?.on !== false, to: chip(r?.to) })).filter(r => r.from && r.to), spots: Spot() ? Spot().clean(x.spots, chip) : [] };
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
        cov = Math.min(1, (1 - Math.min(v[0], v[1], v[2])) * 6); const kept = hit ? hit.hold : hold; for (let c = 0; c < 3; c++) v[c] = 1 - kept * (1 - v[c]); // 불러온 견본색에는 종이 표면의 영향이 이미 들어 있다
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
  function brief(S, b, W) {
    const P = (t, p) => `- ${t}: ${nameOf(p)} ${p.gsm}g, 한 장 ${mmOf(p)}mm${p.mm === '' ? ' (어림)' : ''}${p.link ? `\n  ${p.link}` : ''}`, l = [`‘${b.title}’ 종이와 색`, '', P('본문 종이', S.body)]; if (W.own) l.push(P('표지 종이', S.cover));
    const R = S.rules.filter(r => r.on); l.push(`- 인쇄 방식: ${WAYS[S.way][0]} (${WAYS[S.way][1]})`); if (R.some(r => r.to.neon) && SPOTS[S.way]) l.push(`- 바인엑스트라컬러에 맡길 때 별색 이름: ${SPOTS[S.way]}`); if (S.under) l.push('- 흰색 먼저 깔기: 원함'); l.push(...Spot().brief(S.spots || [], S.way)); if (R.length) l.push('- 바꿀 색', ...R.map(r => `  ${r.from} → ${r.to.n}`)); l.push(`- 한 권 무게와 두께: 약 ${Math.round(W.total)}g, ${W.thick.toFixed(1)}mm (어림)`, '', '색은 화면에서 어림한 것이라 실제 견본으로 확인해 주세요. 별색 이름과 데이터 만드는 법도 알려 주세요.'); return l.join('\n');
  }

  const api = { TYPES, WAYS, NNAME, NEONS, GRID, MIXES, SPOTS, LINKS, SIZE, paper, mmOf, nameOf, fresh, clean, weigh, readPaper, readCatalog, fromCatalog, readSwatches, deltaE, hexLab, labP3, p3Lab, hexP3, p3Hex, p2s, p3css, sep, lay, neonOf, chipP3, chipFits, sameChip, nearest, grain, print, fromPhoto, brief, mount };
  /* ---------- 화면 ----------
     A는 app.js가 넘긴 것: B, st(지금 값), H, HKPick, esc, opt, hint, update, visit, files, book()(쪽수와 판형), list()(본문 자리마다의 쪽), page(no, px), cover()(표지 쪽들), coverPage(no, px), name(자리) */
  function mount(A) {
    const $ = id => document.getElementById(id), { esc, opt } = A, L = { cover: false, pos: -1, both: true, from: '', tol: 12, lib: 'neon', q: '', near: false, more: 0, side: 'body', open: new Set() };
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    document.querySelector('#mode input[value=fx]').closest('label').insertAdjacentHTML('afterend', '<label><input class="vh" type="radio" name="tab" value="stock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v16H4zM10 8.500l4.500-4 4.500 4.500-9 9M12 20h8v-6h-3.500"/><path d="M7 16.500v.1"/></svg>종이·별색</label>');
    $('mid').insertAdjacentHTML('beforeend', `<section class="pane" id="stkpane" aria-label="종이와 별색"><div class="ph"><div><h2>종이·별색</h2><p>고른 종이와 인쇄 방식으로 이 책이 어떻게 보일지 어림합니다. 화면 색은 실제 인쇄와 다르니 마지막에는 꼭 종이 견본과 컬러칩으로 확인하세요.</p></div></div>
      <div id="stktools"></div><div id="stkview"><figure><figcaption>원본</figcaption><canvas></canvas></figure><figure><figcaption>예상 모습</figcaption><canvas></canvas></figure></div><p id="stksay" class="note" role="status"></p>
      <div id="stkfrom"></div><div id="stktray"></div><div class="stkh"><h3>견본에서 고르기</h3><label class="chip"><input class="vh" type="file" id="stkfile" multiple accept=".ase,.acb,.aco,.gpl,.csv,.txt,.ai">견본 파일 불러오기</label></div><div id="stklib"></div><div id="stkchips"></div></section>`);
    $('right').insertAdjacentHTML('beforeend', '<div id="stkside"></div>');
    const cfg = () => A.B.stock || fresh(), edit = f => { f(A.B.stock ||= fresh()); A.update(); }, sw = (c, S) => p3css(chipP3(c, S));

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
    async function bringCat(f) {
      await load(); try { if (f.size > 2e7) throw new Error('크기'); const c = readCatalog(new Uint8Array(await f.arrayBuffer())); cat = c; const ok = await A.files('readwrite', s => s.put(c, 'stock/catalog')) !== null; L.dq = ''; L.open.add('doosung'); side(); A.hint(`${c.name} ${c.papers.length}종을 불러왔습니다.${ok ? ' 이 기기에만 저장됩니다.' : ' 저장해 두지는 못해서 다음에 다시 불러와야 합니다.'}`); }
      catch (e) { console.warn(e); A.hint('종이 목록 파일을 읽지 못했습니다. 막판 종이 목록(.json)인지 확인해 주세요.'); }
    }
    const catOf = p => cat && p.ds ? cat.papers.find(q => q.id === p.ds) : null;
    /* 목록에서 찾기. 띄어쓰기와 대소문자는 가리지 않는다 */
    function dsl() {
      const el = $('stkdsl'); if (!el || !cat) return; const k = cfg()[L.side], q = (L.dq || '').replace(/\s+/g, '').toLowerCase(), hit = q ? cat.papers.filter(p => (p.n + TYPES[p.t][0]).replace(/\s+/g, '').toLowerCase().includes(q) || p.c.some(c => c[0].replace(/\s+/g, '').toLowerCase().includes(q))) : cat.papers, top = hit.slice(0, 60);
      el.innerHTML = `${top.map(p => `<button type="button" data-k="ds:${p.id}" aria-pressed="${p.id === k.ds}"><i style="--c:${p.c0}"></i><span>${esc(p.n)}<small>${esc(TYPES[p.t][0])}${p.g.length ? `, ${p.g[0]}${p.g.length > 1 ? `~${p.g[p.g.length - 1]}` : ''}g` : ''}${p.c.length > 1 ? `, ${p.c.length}색` : ''}</small></span></button>`).join('')}${hit.length > top.length ? `<p class="note">${hit.length - top.length}종이 더 있습니다. 이름을 더 적어 좁혀 주세요.</p>` : ''}${hit.length ? '' : '<p class="note">맞는 종이가 없습니다.</p>'}`;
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
      if (last) { L.lib = list.length > 1 && libs.length > 1 ? 'all' : last.key; L.q = ''; L.more = 0; } if (A.st.tab === 'stock') chips(); const n = list.length - bad.length;
      A.hint([n ? `견본 ${n}개를 불러왔습니다.${lost.length ? ' 저장해 두지는 못해서 다음에 다시 불러와야 합니다.' : ' 이 기기에만 저장됩니다.'}` : '', glow ? '바인 원본의 형광값을 별색 판에 씁니다.' : '', bad.length ? `읽지 못한 파일: ${bad.join(', ')}` : ''].filter(Boolean).join(' '));
    }

    /* ---------- 미리보기 ---------- */
    const wide = matchMedia('(color-gamut: p3)').matches; // 넓은 색을 못 내는 화면에서는 캔버스가 sRGB로 바꿔 그린다
    const raw = document.createElement('canvas'), pics = new Map(), tiles = new Map(); let job = 0, seen = null;
    const decode = url => { if (!pics.has(url)) { if (pics.size > 24) pics.delete(pics.keys().next().value); const im = new Image(); im.src = url; pics.set(url, im.decode().then(() => im)); } return pics.get(url); };
    async function tileOf(p) { if (!p.tile) return null; if (!tiles.has(p.tile)) { const im = await decode(p.tile), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.drawImage(im, 0, 0, SIZE, SIZE); if (tiles.size > 8) tiles.clear(); tiles.set(p.tile, fromPhoto(g.getImageData(0, 0, SIZE, SIZE).data).tile); } return tiles.get(p.tile); }
    /* 함께 볼 쪽들. 본문은 펼침면, 표지는 뒤표지와 앞표지 */
    function views() {
      if (L.cover) { const c = A.cover(); return c.length ? [c] : []; } const l = A.list().map((no, i) => ({ no, i })), one = A.st.binding === 'nup', out = []; if (one) return l.map(q => [q]);
      for (let i = -1; i < l.length; i += 2) { const p = [l[i] || null, l[i + 1] || null]; out.push(A.st.direction === 'rtl' ? p.reverse() : p); } return out;
    }
    async function paint() {
      const my = ++job, S = cfg(), all = views(), V = all[L.pos] || [], { w, h } = A.book(), p = L.cover ? S.cover : S.body, box = $('stkview'), [a, b] = box.querySelectorAll('canvas'); box.classList.toggle('one', !L.both); if (!V.length) { a.width = b.width = 0; return; }
      const sizes = V.map(q => q?.w || w), W0 = sizes.reduce((x, v) => x + v, 0), H0 = V.find(q => q?.h)?.h || h, room = b.parentElement.clientWidth || 600, k = Math.min(1800, room * Math.min(2, devicePixelRatio)) / W0, W = Math.round(W0 * k), H1 = Math.round(H0 * k);
      raw.width = W; raw.height = H1; const g = raw.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H1); let x = 0;
      for (let i = 0; i < V.length; i++) { const q = V[i], pw = sizes[i] * k; if (q?.no) { const t = await (L.cover ? A.coverPage : A.page)(q.no, Math.max(pw, H1)); if (my !== job) return; if (t) { const im = await decode(t.url); if (my !== job) return; g.save(); g.beginPath(); g.rect(x, 0, pw, H1); g.clip(); const tw = t.w - 10, th = t.h - 10, z = Math.min(sizes[i] / tw, H0 / th) * k; g.drawImage(im, x + pw / 2 - t.w * z / 2, H1 / 2 - t.h * z / 2, t.w * z, t.h * z); g.restore(); } } x += pw; }
      const tile = await tileOf(p).catch(() => null); if (my !== job) return; const px = g.getImageData(0, 0, W, H1), out = print(px.data, W, H1, S, p, k, tile); seen = { px, W, H: H1 };
      const fold = c => { if (V.length < 2 || L.cover) return; const at = sizes[0] * k, q = c.createLinearGradient(at - 9 * k, 0, at + 9 * k, 0); [[0, 0], [.42, .05], [.5, .16], [.58, .05], [1, 0]].forEach(([s, v]) => q.addColorStop(s, `rgba(0,0,0,${v})`)); c.fillStyle = q; c.fillRect(at - 9 * k, 0, 18 * k, H1); };
      for (const [c, im] of [[a, px], [b, new ImageData(out, W, H1, { colorSpace: 'display-p3' })]]) { c.width = W; c.height = H1; const q = c.getContext('2d', c === b && wide ? { colorSpace: 'display-p3' } : {}); q.putImageData(im, 0, 0); fold(q); V.forEach((v, i) => { if (!v) q.clearRect(i ? sizes[0] * k : 0, 0, sizes[i] * k, H1); }); }
      found();
    }
    /* 보이는 쪽에서 넓게 쓰인 색 몇 가지 */
    let had = [];
    function found() {
      const n = new Map(), d = seen.px.data; for (let i = 0; i < d.length; i += 4 * 7) { if (d[i] > 247 && d[i + 1] > 247 && d[i + 2] > 247) continue; const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4, v = n.get(k) || [0, 0, 0, 0]; v[0]++; v[1] += d[i]; v[2] += d[i + 1]; v[3] += d[i + 2]; n.set(k, v); }
      had = []; for (const v of [...n.values()].sort((a, b) => b[0] - a[0]).slice(0, 80)) { const x = rgbHex([v[1], v[2], v[3]].map(q => q / v[0] / 255)), lab = hexLab(x); if (v[0] > 12 && had.every(q => deltaE(q.lab, lab) > 14)) had.push({ x, lab }); if (had.length > 7) break; } from();
    }

    /* ---------- 고른 색, 바꿀 색, 대조 ---------- */
    const rule = S => S.rules.find(r => r.from === L.from);
    function from() {
      const S = cfg(), r = L.from && rule(S); $('stkfrom').innerHTML = `<div class="stkh"><h3>바꿔 볼 색</h3><small>원본에서 색을 누르거나 아래에서 고른 뒤, 견본을 누르면 책 전체에 바로 입혀 봅니다.</small></div>
        <div class="stkrow">${had.map(q => `<button type="button" class="stkdot" data-k="from:${q.x}" aria-pressed="${q.x === L.from}" style="--c:${q.x}" aria-label="${q.x}" title="${q.x}"></button>`).join('')}<button type="button" class="chip" data-k="pick">직접 고르기</button>${L.from ? `<span class="stknow"><i style="--c:${L.from}"></i>${L.from.toUpperCase()} <b>→</b> ${r ? `<i style="--c:${sw(r.to, S)}"></i>${esc(r.to.n)}` : '견본을 누르세요'}</span>` : ''}</div>`;
    }
    function put(c) {
      const S = cfg(); if (!L.from) { tray(c); return A.hint('대조에 더했습니다. 책에 입히려면 원본에서 바꿀 색을 먼저 누르세요.'); }
      if (!rule(S) && S.rules.length >= 24) return A.hint('바꿀 색은 24개까지입니다.');
      if (!chipFits(c, S)) A.hint(`지금 고른 인쇄 방식(${WAYS[S.way][0]})에는 이 형광 잉크가 없습니다. 화면에는 그대로 보여 줍니다.`);
      edit(S => { const r = rule(S); if (r) { r.to = c; r.on = true; } else S.rules.push({ from: L.from, tol: L.tol, on: true, to: c }); });
    }
    function tray(c) { const S = cfg(); if (S.tray.some(q => sameChip(q, c))) return; if (S.tray.length >= 24) return A.hint('대조에는 24개까지 놓습니다.'); edit(S => { S.tray.push(c); }); }
    function trays() {
      const S = cfg(), p = L.cover ? S.cover : S.body, base = L.from ? hexLab(L.from) : S.tray[0] && p3Lab(chipP3(S.tray[0], S)); $('stktray').hidden = !S.tray.length; if (!S.tray.length) return;
      $('stktray').innerHTML = `<div class="stkh"><h3>나란히 대조</h3><small>숫자는 ${L.from ? '고른 색' : '첫 견본'}과의 차이(ΔE)입니다. 2 아래면 거의 같아 보입니다.</small></div><div class="stkcmp" style="--p:${p.color}">${S.tray.map((c, i) => `<div><button type="button" class="stkbig" data-k="tput:${i}" style="--c:${sw(c, S)}" aria-label="${esc(c.n)} 입히기"></button><b>${esc(c.n)}</b><small>${deltaE(base, p3Lab(chipP3(c, S))).toFixed(1)}</small><button type="button" class="stkx" data-k="tdrop:${i}" aria-label="${esc(c.n)} 빼기">×</button></div>`).join('')}</div>`;
    }
    let shown = []; let owner = new Map(); const from0 = c => owner.get(c) || '';
    const lib = () => L.lib === 'neon' ? { name: '형광 별색 (어림)', chips: NEONS } : L.lib === 'grid' ? { name: '조합표', chips: GRID } : MIXES[L.lib] ? MIXES[L.lib] : L.lib === 'all' && libs.length ? { name: '불러온 견본 모두', chips: libs.flatMap(l => l.chips) } : libs.find(l => l.key === L.lib) || { name: '형광 별색 (어림)', chips: NEONS };
    function chips(only) {
      const S = cfg(), l = lib(), q = L.q.trim().toLowerCase(), near = L.near && L.from; let c = q ? l.chips.filter(c => c.n.toLowerCase().includes(q)) : l.chips; const all = c.length; const D = new Map(); if (near) { c = nearest(hexLab(L.from), c, S, 60).map(q => { D.set(q.c, q.d); return q.c; }); } shown = c.slice(0, 300 + L.more); owner = L.lib === 'all' ? new Map(libs.flatMap(l => l.chips.map(q => [q, l.name]))) : new Map();
      if (!only) $('stklib').innerHTML = `<select data-k="lib" aria-label="견본">${opt([['neon', '형광 별색 (어림)'], ...Object.entries(MIXES).map(([k, m]) => [k, `${m.name} (어림)`]), ['grid', `${WAYS[S.way][0]} 조합표 (어림)`], ...(libs.length > 1 ? [['all', `불러온 견본 모두 (${libs.reduce((n, l) => n + l.chips.length, 0)})`]] : []), ...libs.map(l => [l.key, `${l.name} (${l.chips.length})`])], libs.some(q => q.key === L.lib) || L.lib === 'grid' || MIXES[L.lib] || (L.lib === 'all' && libs.length > 1) ? L.lib : 'neon')}</select><input type="search" data-k="q" placeholder="이름이나 번호로 찾기" value="${esc(L.q)}" aria-label="견본 이름"><label class="stkck"><input type="checkbox" data-k="near"${L.near ? ' checked' : ''}${L.from ? '' : ' disabled'}>고른 색에 가까운 순</label>${(q => !q ? '' : q.file ? '<button type="button" class="link" data-k="orig">원본 일러스트 파일 저장</button>' : '<button type="button" class="link" data-k="drop">이 견본 지우기</button>')(libs.find(q => q.key === L.lib))}`;
      const now = rule(S)?.to, mix = !q && !near && MIXES[L.lib]; if (mix) {
        const tens = [...Array(11).keys()], fits = chipFits(shown[0], S), way = { p: 'fsp', y: 'fsy' }[mix.key];
        $('stkchips').innerHTML = `${fits ? '' : `<p class="note">지금 인쇄 방식에는 ${NNAME[mix.key]} 잉크가 없습니다. <button type="button" class="link" data-k="fit:${way}">${WAYS[way][0]}으로 바꾸기</button></p>`}<div class="stkmix" role="group" aria-label="${mix.name}"><span></span>${tens.map(v => `<b>${v ? '' : mix.ink + ' '}${v * 10}</b>`).join('')}${tens.slice(1).map(s => `<b>${s * 10}</b>${tens.map(v => { const i = (s - 1) * 11 + v, c = shown[i]; return `<button type="button" data-k="put:${i}" class="${now && sameChip(now, c) ? 'on' : ''}" style="--c:${sw(c, S)}" title="${c.n}" aria-label="${c.n}"></button>`; }).join('')}`).join('')}</div><p class="note">세로는 ${NNAME[mix.key]}, 가로는 그 위에 겹치는 ${mix.ink}의 양(%)입니다. ${L.from ? '누르면 고른 색에 입힙니다.' : '누르면 대조에 놓습니다. 책에 입히려면 원본에서 바꿀 색을 먼저 누르세요.'} 화면 색은 어림값입니다.${SPOTS[S.way] ? ` 바인엑스트라컬러에 넘길 파일의 별색 이름은 ${SPOTS[S.way]}입니다.` : ''}</p>`; return;
      }
      $('stkchips').innerHTML = (shown.length ? `<div class="stkgrid">${shown.map((c, i) => `<div class="stkchip${now && sameChip(now, c) ? ' on' : ''}${chipFits(c, S) ? '' : ' off'}"><button type="button" data-k="put:${i}" style="--c:${sw(c, S)}"><i></i><span title="${esc(from0(c))}">${esc(c.n)}</span>${D.has(c) ? `<small>ΔE ${D.get(c).toFixed(1)}</small>` : ''}</button><button type="button" class="stkadd" data-k="add:${i}" aria-label="${esc(c.n)} 대조에 더하기" title="대조에 더하기">+</button></div>`).join('')}</div>` : '<p class="note">맞는 견본이 없습니다.</p>') + (!near && all > shown.length ? `<button type="button" class="add" data-k="more">${all - shown.length}개 더 보기</button>` : '')
        + (libs.length ? '' : '<p class="note stkhelp">팬톤 견본은 앱에 들어 있지 않습니다. 가지고 있는 견본 파일(.ase, .acb, .aco, .gpl, .csv)을 직접 불러오면 여기에 나옵니다. 여러 개를 한꺼번에 고를 수 있고, 파일은 이 기기에만 저장됩니다.</p>');
    }

    /* ---------- 옆 칸 ---------- */
    const det = (id, t, body) => `<details data-d="${id}"${L.open.has(id) ? ' open' : ''}><summary>${t}</summary>${body}</details>`, out = (u, t) => `<a href="${esc(u)}" data-out class="link">${t}</a>`;
    function side() {
      const S = cfg(), b = A.book(), W = weigh(b, S), k = L.side, p = S[k], num = (n, v, ph, u) => `<input type="number" data-k="${n}" value="${v}" placeholder="${ph}" min="0" step="any"><em>${u}</em>`, same = Math.abs((+A.st.thick || 0) - mmOf(S.body)) < 5e-4, loose = b.binding === 'nup', bound = b.binding === 'perfect' || b.binding === 'sewn';
      const q = catOf(p), N = neonOf(S), way = WAYS[S.way], guide = { fcc3: 'fcc', fcc2: 'fcc', fsp: 'fsp', fsy: 'fsp', fs2: 'fs2' }[S.way];
      $('stkside').innerHTML = `<p class="stksum">${loose ? '한 장' : '한 권'} 약 ${W.total < 10 ? W.total.toFixed(1) : Math.round(W.total)}g, 두께 ${W.thick.toFixed(loose ? 2 : 1)}mm</p><p class="note">본문 ${W.leaves}장 ${Math.round(W.body * 10) / 10}g${W.own ? `, 표지 ${Math.round(W.cover * 10) / 10}g` : ''}. 풀과 코팅 무게는 뺀 어림값입니다.</p>${same ? '' : `<button type="button" class="chip" data-k="thick">본문 두께 ${mmOf(S.body)}mm를 책등 계산에 쓰기</button>`}
        <h3>종이</h3>${loose ? '' : `<div class="stl two"><button type="button" data-k="side:body" aria-pressed="${k === 'body'}">본문</button><button type="button" data-k="side:cover" aria-pressed="${k === 'cover'}">표지</button></div>`}
        ${k === 'cover' && !bound ? `<label class="check"><input type="checkbox" data-k="own"${W.own ? ' checked' : ''}>표지를 다른 종이로 따로 쓰기</label>` : ''}
        <div class="row"><span>종류</span><span class="ctl"><select data-k="type">${opt(Object.entries(TYPES).map(([k, v]) => [k, v[0]]), p.type)}</select></span></div>
        <div class="row"><span>색${p.tile ? '<small>견본 사진의 결을 씁니다</small>' : ''}</span><span class="ctl"><button type="button" class="stkcol" data-k="color" style="--c:${p.color}" aria-label="종이 색 ${p.color}"></button></span></div>
        ${q ? `<div class="row"><span>색 이름<small>${esc(q.n)}</small></span><span class="ctl long"><select data-k="dscol" aria-label="${esc(q.n)} 색">${q.c.length ? '' : '<option value="-1">하나뿐</option>'}${q.c.map((c, i) => `<option value="${i}"${p.name === `${q.n} ${c[0]}`.slice(0, 60) ? ' selected' : ''}>${esc(c[0])}${c[1] ? '' : ' (색은 직접)'}</option>`).join('')}</select></span></div>` : ''}
        <div class="row"><span>평량</span><span class="ctl">${num('gsm', p.gsm, '', 'g/㎡')}</span></div><div class="stl">${(q?.g.length ? q.g : q ? [] : TYPES[p.type][7]).map(g => `<button type="button" data-k="g:${g}" aria-pressed="${g === p.gsm}">${g}</button>`).join('')}</div>
        <div class="row"><span>한 장 두께<small>${p.mm === '' ? TYPES[p.type][4] ? '비우면 평량으로 어림' : '근거가 적은 어림. 확인 필요' : '적은 값을 씁니다'}</small></span><span class="ctl">${num('mm', p.mm, mmOf(p), 'mm')}</span></div>${q?.m.length ? `<div class="stl">${q.m.map(m => `<button type="button" data-k="mmset:${m}" aria-pressed="${m === p.mm}">${m}</button>`).join('')}</div>` : ''}
        <div class="row"><span>이름</span><span class="ctl long"><input type="text" data-k="name" value="${esc(p.name)}" placeholder="${esc(TYPES[p.type][0])}" maxlength="60"></span></div>
        <div class="stkacts">${p.link ? out(p.link, '제품 화면 열기') : ''}<button type="button" class="link" data-k="save">내 종이에 담기</button><label class="link stkphoto"><input class="vh" type="file" data-k="photo" accept="image/*">종이 견본 사진 넣기</label>${p.tile ? '<button type="button" class="link" data-k="untile">사진 결 빼기</button>' : ''}</div>
        ${mine.length ? `<ul class="stkmine">${mine.map((m, i) => `<li><button type="button" data-k="mine:${i}"><i style="--c:${m.color}"></i><span>${esc(nameOf(m))}<small>${m.gsm}g, ${mmOf(m)}mm</small></span></button><button type="button" class="stkx" data-k="lose:${i}" aria-label="${esc(nameOf(m))} 지우기">×</button></li>`).join('')}</ul>` : ''}
        ${det('doosung', '두성종이에서 고르기', `${cat ? `<p class="note">${esc(cat.name)} ${cat.papers.length}종${cat.made ? ` (${cat.made}에 모음)` : ''}. 고르면 이름, 평량, 종류가 채워집니다. 종류와 색은 이름으로 어림한 것이라 견본으로 확인해 주세요.</p><input type="text" data-k="dq" value="${esc(L.dq || '')}" placeholder="종이 이름이나 색 이름" aria-label="종이 목록에서 찾기"><div id="stkdsl" class="stkdsl"></div><p class="stkacts"><label class="link stkphoto"><input class="vh" type="file" id="stkcat" accept=".json,application/json">목록 파일 다시 불러오기</label><button type="button" class="link" data-k="uncat">목록 지우기</button>${out(LINKS.doosung, '두성종이 제품 목록 열기')}</p>` : `<p class="note">받아 둔 종이 목록 파일(.json)을 불러오면 두성종이 제품을 이름으로 찾아 고를 수 있습니다. 목록은 이 기기에만 저장되고 앱에는 담기지 않습니다.</p><label class="chip stkphoto"><input class="vh" type="file" id="stkcat" accept=".json,application/json">종이 목록 파일 불러오기</label><p>${out(LINKS.doosung, '두성종이 제품 목록 열기')}</p>`}<details data-d="dspaste"${L.open.has('dspaste') ? ' open' : ''}><summary>제품 화면의 글로 채우기</summary><p class="note">제품 화면에서 이름, 평량, 두께가 적힌 글과 주소를 복사해 붙이면 칸을 채웁니다.</p><textarea id="stkpaste" rows="4" placeholder="복사한 글 붙이기" aria-label="복사한 종이 정보"></textarea><button type="button" class="chip" data-k="paste">이 글로 채우기</button></details>`)}
        <h3>인쇄 방식</h3><select data-k="way" class="stkway" aria-label="인쇄 방식">${opt(Object.entries(WAYS).map(([k, v]) => [k, v[0]]), S.way)}</select><p class="note">${way[1]}.</p>
        ${S.way === 'cmyk' ? '' : `<div class="stkneon">${way[3].map((k, i) => `<button type="button" data-k="neon:${'pyc'.indexOf(k)}"><i style="--c:${p3css(N[k])}"></i>${NNAME[k]}${S.neon['pyc'.indexOf(k)] ? ' •' : ''}</button>`).join('')}</div><p class="note">형광 색은 어림값입니다. 인쇄소에서 받은 컬러칩을 보면서 맞추면 이 책에 그 색을 씁니다.${S.neon.some(Boolean) ? ' <button type="button" class="link" data-k="unneon">처음 색으로</button>' : ''}</p>`}
        <label class="check"><input type="checkbox" data-k="under"${S.under ? ' checked' : ''}>흰색을 먼저 깔고 찍기 (색지)</label>
        <p>${out(LINKS[guide] || LINKS.vine, '바인엑스트라컬러 형광 인쇄 안내')}</p>
        <h3>바꾼 색 <small>${S.rules.length || '없음'}</small></h3>${S.rules.length ? `<ul class="stkrules">${S.rules.map((r, i) => `<li><label><input type="checkbox" data-k="on:${i}"${r.on ? ' checked' : ''} aria-label="${esc(r.to.n)} 켜기"></label><button type="button" data-k="from:${r.from}"><i style="--c:${r.from}"></i>→<i style="--c:${sw(r.to, S)}"></i><span>${esc(r.to.n)}</span></button><button type="button" class="stkx" data-k="unrule:${i}" aria-label="${esc(r.to.n)} 빼기">×</button><label class="stktol">비슷한 색까지<input type="range" data-k="tol:${i}" min="2" max="60" value="${r.tol}"></label></li>`).join('')}</ul>` : '<p class="note">바꾼 색은 이 화면의 미리보기에만 입힙니다. 저장하는 PDF의 색은 그대로입니다.</p>'}${S.rules.length ? '<p class="note">미리보기에만 입힙니다. 저장하는 PDF의 색은 그대로입니다.</p>' : ''}
        <button type="button" class="chip" data-k="brief">인쇄소에 보낼 글 복사</button>`;
      dsl();
    }
    function tools() {
      const all = views(), V = all[L.pos] || [], n = V.filter(Boolean).map(q => q.i === undefined ? q.name : A.name(q.i)).join(', ');
      $('stktools').innerHTML = `<div class="stl two"><button type="button" data-k="cover:0" aria-pressed="${!L.cover}">본문</button><button type="button" data-k="cover:1" aria-pressed="${L.cover}">표지</button></div>${L.cover ? '' : `<div class="stknav"><button type="button" class="round" data-k="turn:-1" aria-label="앞 펼침면"${L.pos > 0 ? '' : ' disabled'}>←</button><span>${n ? `${esc(n)}쪽` : '빈 면'}</span><button type="button" class="round" data-k="turn:1" aria-label="다음 펼침면"${L.pos < all.length - 1 ? '' : ' disabled'}>→</button></div>`}<div class="tog"><label><input class="vh" type="checkbox" data-k="both"${L.both ? ' checked' : ''}>원본과 나란히</label></div>`;
      const c = L.cover && A.cover(); $('stksay').textContent = L.cover && !c.length ? '표지 PDF가 없습니다. 표지 탭에서 넣으면 여기서 종이와 색을 입혀 봅니다.' : '';
    }
    function draw() {
      const n = views().length; if (L.pos < 0) L.pos = Math.min(n - 1, 2); L.pos = Math.max(0, Math.min(L.pos, n - 1)); if (A.st.binding === 'nup') L.side = 'body'; const top = $('stkpane').scrollTop, f = document.activeElement?.closest?.('#stkside,#stkpane') && document.activeElement.dataset.k;
      tools(); from(); trays(); chips(); side(); $('stkpane').scrollTop = top; if (f) document.querySelector(`:is(#stkside,#stkpane) [data-k="${root.CSS.escape(f)}"]`)?.focus({ preventScroll: true }); paint(); if (!ready) load().then(() => { if (A.st.tab === 'stock') { chips(); side(); } });
    }
    const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); const ok = document.execCommand('copy'); e.remove(); return ok; } };
    const pick = (at, value, done) => A.pick.open(at, { value, swatches: [], done });
    const DO = {
      cover: v => { L.cover = v === '1'; L.pos = L.cover ? 0 : -1; L.side = L.cover ? 'cover' : 'body'; draw(); }, turn: v => { L.pos += +v; tools(); paint(); }, side: v => { L.side = v; side(); },
      from: v => { L.from = L.from === v ? '' : v; from(); trays(); chips(); }, pick: (v, b) => pick(b, L.from || '#ff2fa8', x => { L.from = x; from(); trays(); chips(); }),
      put: v => put(shown[v]), add: v => tray(shown[v]), tput: v => put(cfg().tray[v]), tdrop: v => edit(S => { S.tray.splice(+v, 1); }), more: () => { L.more += 600; chips(true); },
      orig: async () => { const l = lib(); if (!l.file) return; try { const b = await root.harikomiApp.swatches.file(l.file); if (!b) throw new Error('없음'); await root.harikomiApp.save(l.file, b); } catch (e) { console.warn(e); A.hint('원본 파일을 꺼내지 못했습니다.'); } },
      fit: v => edit(S => { S.way = v; }),
      drop: async () => { const l = lib(); if (!l.key || l.file) return; await A.files('readwrite', s => s.delete(l.key)); libs = libs.filter(q => q !== l); L.lib = libs.length > 1 ? 'all' : libs[0]?.key || 'neon'; chips(); A.hint('견본을 지웠습니다. 책에 이미 입힌 색은 남아 있습니다.'); },
      thick: () => { A.st.thick = mmOf(cfg().body); A.update(); A.hint('책등과 인쇄판에 이 두께를 씁니다.'); }, g: v => edit(S => { const p = S[L.side]; if (p.gsm !== +v) { p.gsm = +v; p.mm = ''; } }), color: (v, b) => pick(b, cfg()[L.side].color, x => edit(S => { S[L.side].color = x; })),
      save: async () => { await load(); const p = { ...cfg()[L.side] }, i = mine.findIndex(m => nameOf(m) === nameOf(p) && m.gsm === p.gsm && m.color === p.color); if (i < 0) mine.push(p); else mine[i] = p; const ok = await keepMine() !== null; side(); A.hint(ok ? '내 종이에 담았습니다. 다른 책에서도 고를 수 있습니다.' : '저장해 두지 못했습니다. 이 화면을 닫으면 사라집니다.'); },
      mine: v => edit(S => { S[L.side] = { ...mine[v] }; }), lose: async v => { mine.splice(+v, 1); await keepMine(); side(); }, untile: () => edit(S => { S[L.side].tile = ''; }),
      ds: v => { const q = cat?.papers.find(p => p.id === v); if (!q) return; edit(S => { S[L.side] = fromCatalog(q, S[L.side]); }); A.hint(q.c.length > 1 ? `${q.n}: 색 이름을 고르세요. 색값은 이름으로 어림한 것입니다.` : `골랐습니다: ${q.n}. 색은 견본을 보고 맞춰 주세요.`); },
      mmset: v => edit(S => { S[L.side].mm = cap(+v || 0, .01, 5); }),
      uncat: async () => { await load(); cat = null; await A.files('readwrite', s => s.delete('stock/catalog')); side(); A.hint('종이 목록을 지웠습니다. 책에 고른 종이는 그대로 남아 있습니다.'); },
      paste: () => { const r = readPaper($('stkpaste').value); if (!r.name && !r.gsm.length && !r.mm.length && !r.link) return A.hint('글에서 이름이나 평량을 찾지 못했습니다.'); edit(S => { const p = S[L.side]; if (r.name) p.name = r.name; if (r.gsm.length && !r.gsm.includes(p.gsm)) p.gsm = r.gsm[0]; p.mm = r.mm.length === 1 && r.gsm.length <= 1 ? r.mm[0] : ''; if (r.link) p.link = r.link; }); A.hint(r.gsm.length > 1 ? `평량이 여러 가지입니다: ${r.gsm.join(', ')}g. 쓸 평량과 두께를 확인하세요.` : '채웠습니다. 색은 견본을 보고 골라 주세요.'); },
      neon: (v, b) => pick(b, cfg().neon[v] || p3Hex(NEON['pyc'[v]]), x => edit(S => { S.neon[v] = x; })), unneon: () => edit(S => { S.neon = ['', '', '']; }), unrule: v => edit(S => { S.rules.splice(+v, 1); }),
      brief: async () => { const S = cfg(); A.hint(await copy(brief(S, A.B, weigh(A.book(), S))) ? '복사했습니다. 메일이나 메신저에 붙여 넣으세요.' : '복사하지 못했습니다.'); },
    };
    const SET = {
      both: t => { L.both = t.checked; paint(); }, lib: t => { L.lib = t.value; L.more = 0; chips(); }, near: t => { L.near = t.checked; chips(true); }, own: t => edit(S => { S.own = t.checked; }), under: t => edit(S => { S.under = t.checked; }), way: t => edit(S => { S.way = t.value; }),
      type: t => edit(S => { const p = S[L.side], was = TYPES[p.type]; p.type = t.value; const now = TYPES[p.type]; if (p.color === was[1]) p.color = now[1]; if (!now[7].includes(p.gsm)) p.gsm = now[6]; p.mm = ''; }), gsm: t => edit(S => { const p = S[L.side], v = cap(+t.value || 0, 20, 1500); if (t.value && v !== p.gsm) { p.gsm = v; p.mm = ''; } }), mm: t => edit(S => { S[L.side].mm = t.value === '' ? '' : cap(+t.value || 0, .01, 5); }), name: t => edit(S => { S[L.side].name = t.value.trim(); }),
      dscol: t => { const p = cfg()[L.side], q = catOf(p); if (q) edit(S => { const n = fromCatalog(q, p, +t.value); S[L.side] = { ...p, name: n.name, color: n.color, tile: '' }; }); },
      on: (t, v) => edit(S => { S.rules[v].on = t.checked; }), tol: (t, v) => edit(S => { S.rules[v].tol = +t.value; }),
      photo: async t => { const f = t.files[0]; t.value = ''; if (!f) return; try { const im = await createImageBitmap(f), n = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, SIZE, SIZE); const r = fromPhoto(g.getImageData(0, 0, SIZE, SIZE).data); let q = .8, u; do u = c.toDataURL('image/jpeg', q); while (u.length > 85000 && (q -= .15) > .1); edit(S => { S[L.side].color = r.hex; S[L.side].tile = u; }); A.hint('사진 가운데의 색과 결을 씁니다. 조명에 따라 색이 다르니 견본과 비교해 고쳐 주세요.'); } catch (e) { console.warn(e); A.hint('사진을 읽지 못했습니다.'); } },
    };
    for (const id of ['stkpane', 'stkside']) {
      $(id).addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; const i = b.dataset.k.indexOf(':'), k = i < 0 ? b.dataset.k : b.dataset.k.slice(0, i); DO[k]?.(i < 0 ? '' : b.dataset.k.slice(i + 1), b); });
      $(id).addEventListener('change', e => { e.stopPropagation(); const t = e.target; if (t.id === 'stkfile') { const l = [...t.files]; t.value = ''; if (l.length) bring(l); return; } if (t.id === 'stkcat') { const f = t.files[0]; t.value = ''; if (f) bringCat(f); return; } const [k, v] = (t.dataset.k || '').split(':'); if (k !== 'q' && k !== 'dq') SET[k]?.(t, v); });
      $(id).addEventListener('input', e => { e.stopPropagation(); if (e.target.dataset.k === 'q') { L.q = e.target.value; L.more = 0; chips(true); } if (e.target.dataset.k === 'dq') { L.dq = e.target.value; dsl(); } });
      $(id).addEventListener('toggle', e => { const d = e.target.dataset?.d; if (d) L.open[e.target.open ? 'add' : 'delete'](d); }, true);
    }
    /* 누른 자리의 색. 두 그림 어느 쪽을 눌러도 원본의 색을 고른다 */
    $('stkview').addEventListener('click', e => { if (e.target.tagName !== 'CANVAS' || !seen) return; const r = e.target.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * seen.W), y = Math.floor((e.clientY - r.top) / r.height * seen.H), o = (cap(y, 0, seen.H - 1) * seen.W + cap(x, 0, seen.W - 1)) * 4, d = seen.px.data; if (d[o] > 250 && d[o + 1] > 250 && d[o + 2] > 250) return A.hint('흰 자리입니다. 색이 있는 곳을 누르세요.'); L.from = rgbHex([d[o], d[o + 1], d[o + 2]].map(v => v / 255)); const near = cfg().rules.find(q => deltaE(hexLab(q.from), hexLab(L.from)) < 3); if (near) L.from = near.from; from(); trays(); chips(); });
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (A.st.tab === 'stock') paint(); }, 250); });
    return { draw, bring, libs: async () => { await load(); return libs; }, vine: async () => { await load(); return vine; } };
  }
  const CSS = `[data-tab=stock] :is(#stagebox,#side,#over),body:not([data-tab=stock]) :is(#stkpane,#stkside){display:none}
#stktools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:14px}#stktools .stl{width:150px;margin:0}.stknav{display:flex;align-items:center;gap:6px}.stknav span{min-width:76px;text-align:center;font-variant-numeric:tabular-nums}
#stkview{display:flex;gap:18px;align-items:flex-start}#stkview figure{flex:1;min-width:0;margin:0}#stkview figcaption{margin-bottom:4px;font-size:13px;font-weight:600}#stkview canvas{display:block;width:100%;height:auto;cursor:crosshair}#stkview.one figure:first-child{display:none}#stkview.one figure{max-width:900px}#stksay:empty{display:none}
.stkh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:30px 0 10px}.stkh h3{margin:0;font-size:16px;font-weight:700}.stkh .chip{position:relative;margin-left:auto;cursor:pointer}
#stkpane i,#stkside i{flex:none;display:inline-block;width:16px;height:16px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}
.stkrow{display:flex;flex-wrap:wrap;align-items:center;gap:9px}.stkdot,.stkcol{width:32px;height:32px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff59}.stkdot[aria-pressed=true]{box-shadow:0 0 0 2px #000,0 0 0 4px #fff}.stknow{display:flex;align-items:center;gap:7px;margin-left:8px;font-size:13px}.stknow b{color:var(--mute)}
.stkcmp{display:flex;flex-wrap:wrap;padding:14px;border-radius:4px;background:var(--p);color:#111}.stkcmp>div{position:relative;display:grid;width:124px}.stkcmp b{padding:7px 4px 0 0;font-size:12px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}.stkcmp small{color:#333}.stkbig{height:104px;background:var(--c)}.stkcmp .stkx{position:absolute;right:4px;top:4px;color:#111;background:#ffffffd9}
.stkx{flex:none;width:28px;height:28px;border-radius:50%;color:var(--mute);font-size:15px}.stkx:hover{background:var(--on);color:#fff}.stkcmp .stkx:hover{background:#fff;color:#000}
#stklib{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:12px}#stklib select,.stkway{background-color:var(--card);border-radius:99px;padding-left:14px;max-width:340px}#stklib input[type=search]{min-height:34px;width:190px;padding:0 14px;border:0;border-radius:99px;background:var(--card)}.stkck{display:flex;align-items:center;gap:8px;font-size:13px}.stkck:has(:disabled){opacity:.45}
.stkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px}.stkchip{position:relative;content-visibility:auto;contain-intrinsic-size:112px 104px}.stkchip>button:first-child{display:block;width:100%;border-radius:4px;overflow:hidden;background:#fff;color:#111;text-align:left}#stkpane .stkchip i{display:block;width:100%;height:60px;border-radius:0;box-shadow:none}.stkchip span,.stkchip small{display:block;padding:5px 7px 0;font-size:12px;line-height:1.3;font-weight:600}.stkchip span{min-height:36px;padding-bottom:4px}.stkchip small{padding:0 7px 6px;color:#555;font-weight:400}.stkchip.on{outline:3px solid #fff;outline-offset:2px;border-radius:4px}.stkchip.off span::after{content:" (이 방식에 없음)";font-weight:400;color:#666}.stkadd{position:absolute;right:5px;top:5px;width:24px;height:24px;border-radius:50%;background:#ffffffd9;color:#111;font-size:16px;line-height:1}.stkadd:hover{background:#fff}.stkhelp{margin-top:14px;max-width:44em}
.stkmix{display:grid;grid-template-columns:28px repeat(11,minmax(0,1fr));gap:3px;max-width:760px}.stkmix b{align-self:center;font-size:12px;font-weight:600;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}.stkmix button{height:38px;border-radius:3px;background:var(--c)}.stkmix button:hover,.stkmix button.on{outline:3px solid #fff;outline-offset:1px;z-index:1}.stkmix+.note{margin-top:10px;max-width:52em}
.stksum{font-size:16px;line-height:1.45;font-weight:700;letter-spacing:-.02em;margin-bottom:4px}#stkside .note{margin:4px 0 10px}#stkside h3{margin-top:30px}#stkside .chip{white-space:normal;height:auto;min-height:34px;line-height:1.35;padding:7px 14px;text-align:left}#stkside .row input[type=number]{width:84px}
.stkdsl{display:flex;flex-direction:column;gap:2px;max-height:300px;overflow:auto;margin:6px 0}.stkdsl button{display:flex;align-items:center;gap:8px;text-align:left;padding:5px 6px;border-radius:6px}.stkdsl button[aria-pressed=true]{background:#ffffff14}.stkdsl small{display:block;opacity:.65}#stkside input[data-k=dq]{width:100%}
.stkacts{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px}.stkphoto{position:relative;display:inline-flex;align-items:center;cursor:pointer}.stkmine,.stkrules{list-style:none;margin-top:8px;border-top:1px solid var(--line)}.stkmine li{display:flex;align-items:center;border-bottom:1px solid var(--line)}.stkmine li>button:first-child{flex:1;display:flex;align-items:center;gap:10px;min-height:46px;text-align:left}.stkmine small{display:block}
#stkpaste{width:100%;margin:6px 0;padding:10px 12px;border:0;border-radius:10px;background:var(--card);color:var(--ink);font:inherit;font-size:13px;resize:vertical}.stkway{width:100%;max-width:none}.stkneon{display:flex;flex-wrap:wrap;gap:6px}.stkneon button{display:flex;align-items:center;gap:7px;min-height:34px;padding:0 12px 0 9px;border-radius:99px;background:var(--card);font-size:13px}.stkneon button:hover{background:var(--on)}
.stkrules li{display:grid;grid-template-columns:26px minmax(0,1fr) 28px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}.stkrules li>button:nth-child(2){display:flex;align-items:center;gap:7px;min-height:32px;text-align:left;font-size:13px}.stktol{grid-column:2/4;display:flex;align-items:center;gap:10px;color:var(--mute);font-size:12px}.stktol input{flex:1;accent-color:#f5f5f7}
@media(max-width:1400px){#stkview{flex-direction:column}#stkview figure{flex:none;width:100%}}`;
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKStock = api;
})(typeof self !== 'undefined' ? self : this);
