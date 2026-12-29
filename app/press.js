/* 인쇄용 색과 PDF/X. 다 만든 PDF를 받아 RGB 이미지와 색을 CMYK로 바꾸고, 고르면 PDF/X-4나 PDF/X-1a의 형식을 갖춘다.
   icc      색 프로파일(ICC v2의 표)을 읽어 sRGB → CMYK 표를 만든다. 상대 색도에 검은점 보정
   convert  이미지와 색 명령을 바꾼다. 별색과 이미 CMYK인 것은 그대로 둔다
   pdfx     출력 조건, 문서 정보, 재단 상자를 적고 규격에 어긋나는 것이 남았는지 본다 */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports, Check = () => node ? require('./check.js') : root.HKCheck, clamp = (v, a, b) => v < a ? a : v > b ? b : v, r4 = v => Math.round(v * 1e4) / 1e4, WHITE = [.9642, 1, .8249];

  /* ---------- 색 프로파일 ---------- */
  const tag = (b, a) => String.fromCharCode(b[a], b[a + 1], b[a + 2], b[a + 3]);
  /* mft1, mft2: 입력 곡선 → 칸 표 → 출력 곡선. 입력과 출력은 모두 0~1 */
  function lut(b, a) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), two = tag(b, a) === 'mft2'; if (!two && tag(b, a) !== 'mft1') return null;
    const n = b[a + 8], m = b[a + 9], g = b[a + 10], ni = two ? v.getUint16(a + 48) : 256, no = two ? v.getUint16(a + 50) : 256, w = two ? 2 : 1, max = two ? 65535 : 255; let p = a + (two ? 52 : 48);
    const take = k => { const o = new Float32Array(k); for (let i = 0; i < k; i++, p += w) o[i] = (two ? v.getUint16(p) : b[p]) / max; return o; }, I = take(n * ni), G = take(g ** n * m), O = take(m * no);
    const curve = (t, at, k, x) => { const y = clamp(x, 0, 1) * (k - 1), i = Math.min(k - 2, Math.floor(y)), f = y - i; return t[at + i] * (1 - f) + t[at + i + 1] * f; };
    return { two, run(x) {
      const lo = [], fr = [], out = Array(m).fill(0); for (let i = 0; i < n; i++) { const y = curve(I, i * ni, ni, x[i]) * (g - 1), q = Math.min(g - 2, Math.floor(y)); lo.push(q); fr.push(y - q); }
      for (let c = 0; c < 1 << n; c++) { let k = 1, at = 0; for (let i = 0; i < n; i++) { const up = c >> i & 1; k *= up ? fr[i] : 1 - fr[i]; at = at * g + lo[i] + up; } if (k) for (let j = 0; j < m; j++) out[j] += k * G[at * m + j]; }
      return out.map((y, j) => curve(O, j * no, no, y));
    } };
  }
  const labIn = (l, two) => two ? [l[0] * 652.8 / 65535, (l[1] + 128) * 256 / 65535, (l[2] + 128) * 256 / 65535] : [l[0] / 100, (l[1] + 128) / 255, (l[2] + 128) / 255];
  const labOut = (x, two) => two ? [x[0] * 65535 / 652.8, x[1] * 65535 / 256 - 128, x[2] * 65535 / 256 - 128] : [x[0] * 100, x[1] * 255 - 128, x[2] * 255 - 128];
  const f = t => t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116, g = t => t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) * 27 / 24389;
  const toLab = X => { const [x, y, z] = X.map((v, i) => f(v / WHITE[i])); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }, toXYZ = ([L, a, b]) => { const y = (L + 16) / 116; return [g(y + a / 500) * WHITE[0], g(y) * WHITE[1], g(y - b / 200) * WHITE[2]]; };
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, M = [[.4360747, .3850649, .1430804], [.2225045, .7168786, .0606169], [.0139322, .0971045, .7141733]];
  const delin = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, IM = [[3.1338561, -1.6168667, -.4906146], [-.9787684, 1.9161415, .033454], [.0719453, -.2289914, 1.4052427]];
  /* 프로파일을 읽는다. { name, bytes, cmyk(r, g, b) 0~1 → 0~1 } */
  function icc(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength), T = {}; if (b.length < 132 || tag(b, 36) !== 'acsp') throw new Error('icc');
    if (tag(b, 16) !== 'CMYK' || tag(b, 12) !== 'prtr') throw new Error('kind'); if (tag(b, 20) !== 'Lab ') throw new Error('table');
    for (let i = 0, n = v.getUint32(128); i < n; i++) T[tag(b, 132 + i * 12)] = v.getUint32(136 + i * 12);
    const at = T.B2A1 ?? T.B2A0, B = at === undefined ? null : lut(b, at), A = T.A2B1 ?? T.A2B0, F = A === undefined ? null : lut(b, A); if (!B) throw new Error('table');
    const ink = l => B.run(labIn(l, B.two)); let low = 0; if (F) low = clamp(labOut(F.run(ink([0, 0, 0])), F.two)[0], 0, 50);
    const y0 = toXYZ([low, 0, 0])[1], fit = X => X.map((x, i) => x * (1 - y0) + y0 * WHITE[i]);
    let name = '색 프로파일'; if (T.desc) { const d = T.desc; if (tag(b, d) === 'desc') name = String.fromCharCode(...b.subarray(d + 12, d + 11 + Math.min(120, v.getUint32(d + 8)))); else if (tag(b, d) === 'mluc') { const n = v.getUint32(d + 20), o = v.getUint32(d + 24); name = ''; for (let i = 0; i < Math.min(n, 240); i += 2) name += String.fromCharCode(v.getUint16(d + o + i)); } }
    /* 잉크 값이 종이 위에서 보이는 색(sRGB). 종이는 흰색으로, 가장 짙은 검정은 검정으로 맞춘다 */
    const seen = q => { const X = toXYZ(labOut(F.run(q), F.two)).map((x, i) => (x - y0 * WHITE[i]) / (1 - y0)); return IM.map(m => delin(clamp(m[0] * X[0] + m[1] * X[1] + m[2] * X[2], 0, 1))); };
    return { seen: F && seen, name: name.replace(/[\u0000-\u001f]/g, '').trim() || '색 프로파일', bytes: b, cmyk: (r, gg, bb) => { const c = [lin(r), lin(gg), lin(bb)]; return r > .9999 && gg > .9999 && bb > .9999 ? [0, 0, 0, 0] : ink(toLab(fit(M.map(m => m[0] * c[0] + m[1] * c[1] + m[2] * c[2])))).map(x => clamp(x, 0, 1)); } };
  }
  /* 화소마다 빨리 바꾸도록 미리 셈해 둔 33칸 표. 사면체로 잇는다. put(r, g, b, out, at)는 0~255 */
  function table(P) {
    if (P.table) return P.table; const n = 33, m = n - 1, t = new Float32Array(n ** 3 * 4); let p = 0; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) for (let b = 0; b < n; b++) for (const v of P.cmyk(r / m, q / m, b / m)) t[p++] = v * 255;
    const R = n * n * 4, G = n * 4;
    return P.table = (r, q, b, out, at) => {
      const x = r * m / 255, y = q * m / 255, z = b * m / 255, i = Math.min(m - 1, x | 0), j = Math.min(m - 1, y | 0), k = Math.min(m - 1, z | 0), fx = x - i, fy = y - j, fz = z - k, o = i * R + j * G + k * 4, e = o + R + G + 4; let a, c, s1, s2, s3;
      if (fx >= fy) { if (fy >= fz) { a = o + R; c = a + G; s1 = fx; s2 = fy; s3 = fz; } else if (fx >= fz) { a = o + R; c = a + 4; s1 = fx; s2 = fz; s3 = fy; } else { a = o + 4; c = a + R; s1 = fz; s2 = fx; s3 = fy; } }
      else if (fz >= fy) { a = o + 4; c = a + G; s1 = fz; s2 = fy; s3 = fx; } else if (fz >= fx) { a = o + G; c = a + 4; s1 = fy; s2 = fz; s3 = fx; } else { a = o + G; c = a + R; s1 = fy; s2 = fx; s3 = fz; }
      for (let h = 0; h < 4; h++) out[at + h] = t[o + h] * (1 - s1) + t[a + h] * (s1 - s2) + t[c + h] * (s2 - s3) + t[e + h] * s3 + .5;
    };
  }

  /* 화면의 그림을 인쇄했을 때에 가까운 색으로 바꾼다. 화소 배열(RGBA)을 그 자리에서 고친다 */
  function proof(P, d) {
    if (!P.seen) return; const n = 33, m = n - 1, R = n * n * 3, G = n * 3; let t = P.view;
    if (!t) { t = P.view = new Float32Array(n ** 3 * 3); let p = 0; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) for (let b = 0; b < n; b++) for (const v of r + q + b === 3 * m ? [1, 1, 1] : P.seen(P.cmyk(r / m, q / m, b / m))) t[p++] = v * 255; }
    let was = -1, a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i += 4) {
      const key = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; if (key !== was) { was = key;
        const x = d[i] * m / 255, y = d[i + 1] * m / 255, z = d[i + 2] * m / 255, I = Math.min(m - 1, x | 0), J = Math.min(m - 1, y | 0), K = Math.min(m - 1, z | 0), fx = x - I, fy = y - J, fz = z - K, o = I * R + J * G + K * 3, e = o + R + G + 3; let u, v, s1, s2, s3;
        if (fx >= fy) { if (fy >= fz) { u = o + R; v = u + G; s1 = fx; s2 = fy; s3 = fz; } else if (fx >= fz) { u = o + R; v = u + 3; s1 = fx; s2 = fz; s3 = fy; } else { u = o + 3; v = u + R; s1 = fz; s2 = fx; s3 = fy; } }
        else if (fz >= fy) { u = o + 3; v = u + G; s1 = fz; s2 = fy; s3 = fx; } else if (fz >= fx) { u = o + G; v = u + 3; s1 = fy; s2 = fz; s3 = fx; } else { u = o + G; v = u + R; s1 = fy; s2 = fx; s3 = fz; }
        const at = h => t[o + h] * (1 - s1) + t[u + h] * (s1 - s2) + t[v + h] * (s2 - s3) + t[e + h] * s3 + .5 | 0; a = at(0); b = at(1); c = at(2);
      } d[i] = a; d[i + 1] = b; d[i + 2] = c;
    }
  }

  /* ---------- CMYK JPEG ----------
     네 판을 모두 같은 촘촘함으로 누른다. 어도비 방식대로 값을 뒤집어 적으므로 PDF에는 Decode를 함께 적는다 */
  const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
  const QT = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  const DC = [[0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], AC = [[0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125], (() => { const h = '01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa', o = []; for (let i = 0; i < h.length; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; })()];
  const huff = ([n, v]) => { const code = new Uint16Array(256), len = new Uint8Array(256); let c = 0, k = 0; for (let l = 1; l <= 16; l++) { for (let i = 0; i < n[l - 1]; i++) { code[v[k]] = c++; len[v[k++]] = l; } c <<= 1; } return { code, len }; };
  const HD = huff(DC), HA = huff(AC), COS = (() => { const t = new Float32Array(64); for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) t[u * 8 + x] = (u ? .5 : Math.SQRT1_2 / 2) * Math.cos((2 * x + 1) * u * Math.PI / 16); return t; })();
  function jpeg(px, w, h, quality = 95) {
    const s = quality < 50 ? 5000 / quality : 200 - quality * 2, q = QT.map(v => clamp(Math.floor((v * s + 50) / 100), 1, 255)); let out = new Uint8Array(Math.max(4096, w * h >> 1)), p = 0, acc = 0, bits = 0;
    const room = n => { if (p + n > out.length) { const u = new Uint8Array(out.length * 2 + n); u.set(out); out = u; } }, put = (...l) => { room(l.length); for (const v of l) out[p++] = v; }, seg = (m, l) => put(0xff, m, l.length + 2 >> 8, l.length + 2 & 255, ...l);
    const bit = (c, n) => { acc = acc << n | c; bits += n; while (bits >= 8) { const v = acc >> bits - 8 & 255; out[p++] = v; if (v === 255) out[p++] = 0; bits -= 8; } acc &= (1 << bits) - 1; };
    put(0xff, 0xd8); seg(0xee, [65, 100, 111, 98, 101, 0, 100, 0, 0, 0, 0, 0]); seg(0xdb, [0, ...ZZ.map(i => q[i])]); seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 4, ...[1, 2, 3, 4].flatMap(i => [i, 0x11, 0])]); seg(0xc4, [0, ...DC[0], ...DC[1]]); seg(0xc4, [16, ...AC[0], ...AC[1]]); seg(0xda, [4, 1, 0, 2, 0, 3, 0, 4, 0, 0, 63, 0]);
    const last = [0, 0, 0, 0], B = new Float32Array(64), U = new Float32Array(64), Z = new Int32Array(64), div = Float32Array.from(q, v => 1 / v), size = v => 32 - Math.clz32(v < 0 ? -v : v);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { room(2048); for (let c = 0; c < 4; c++) {
      for (let j = 0; j < 8; j++) { const row = Math.min(h - 1, y + j) * w; for (let i = 0; i < 8; i++) B[j * 8 + i] = 127 - px[(row + Math.min(w - 1, x + i)) * 4 + c]; }
      for (let j = 0; j < 64; j += 8) for (let u = 0; u < 8; u++) { const k = u * 8; U[j + u] = B[j] * COS[k] + B[j + 1] * COS[k + 1] + B[j + 2] * COS[k + 2] + B[j + 3] * COS[k + 3] + B[j + 4] * COS[k + 4] + B[j + 5] * COS[k + 5] + B[j + 6] * COS[k + 6] + B[j + 7] * COS[k + 7]; }
      for (let i = 0; i < 64; i++) { const n = ZZ[i], u = n & 7, k = n & 56; Z[i] = Math.round((U[u] * COS[k] + U[u + 8] * COS[k + 1] + U[u + 16] * COS[k + 2] + U[u + 24] * COS[k + 3] + U[u + 32] * COS[k + 4] + U[u + 40] * COS[k + 5] + U[u + 48] * COS[k + 6] + U[u + 56] * COS[k + 7]) * div[n]); }
      const d = Z[0] - last[c]; last[c] = Z[0]; let n = size(d); bit(HD.code[n], HD.len[n]); if (n) bit(d < 0 ? d + (1 << n) - 1 : d, n);
      let run = 0, end = 63; while (end && !Z[end]) end--; for (let i = 1; i <= end; i++) { const v = Z[i]; if (!v) { run++; continue; } while (run > 15) { bit(HA.code[0xf0], HA.len[0xf0]); run -= 16; } n = size(v); bit(HA.code[run << 4 | n], HA.len[run << 4 | n]); bit(v < 0 ? v + (1 << n) - 1 : v, n); run = 0; } if (end < 63) bit(HA.code[0], HA.len[0]);
    } }
    if (bits) bit((1 << 8 - bits) - 1, 8 - bits); room(2); put(0xff, 0xd9); return out.slice(0, p);
  }
  /* PNG식 앞 줄 차이를 푼다. 8비트만 */
  function unpredict(b, w, h, n) {
    const row = w * n, o = new Uint8Array(row * h); if (b.length < (row + 1) * h) return null;
    for (let y = 0; y < h; y++) { const t = b[y * (row + 1)], s = y * (row + 1) + 1, d = y * row; if (t > 4) return null; for (let i = 0; i < row; i++) { const a = i >= n ? o[d + i - n] : 0, u = y ? o[d + i - row] : 0, c = y && i >= n ? o[d + i - row - n] : 0; let k = 0; if (t === 1) k = a; else if (t === 2) k = u; else if (t === 3) k = a + u >> 1; else if (t === 4) { const e = a + u - c, x = Math.abs(e - a), z = Math.abs(e - u), q = Math.abs(e - c); k = x <= z && x <= q ? a : z <= q ? u : c; } o[d + i] = b[s + i] + k; } }
    return o;
  }
  /* 브라우저가 JPEG을 풀어 sRGB 화소로. 안에 든 색 프로파일은 브라우저가 맞춘다 */
  async function decode(bytes) {
    const m = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { imageOrientation: 'none', premultiplyAlpha: 'none' }), w = m.width, h = m.height, out = new Uint8Array(w * h * 3), step = Math.max(1, Math.min(h, Math.floor(4e6 / w))), c = document.createElement('canvas'); c.width = w; c.height = step; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
    for (let y = 0, p = 0; y < h; y += step) { const n = Math.min(step, h - y); x.drawImage(m, 0, -y); const d = x.getImageData(0, 0, w, n).data; for (let i = 0; i < d.length; i += 4) { out[p++] = d[i]; out[p++] = d[i + 1]; out[p++] = d[i + 2]; } } m.close(); return { w, h, px: out };
  }

  /* ---------- PDF ---------- */
  function tools(L, doc) {
    const { PDFName: N, PDFDict, PDFArray, PDFRawStream, PDFContentStream, PDFNumber } = L, ctx = doc.context, look = v => ctx.lookup(v), get = (d, k) => d instanceof PDFDict ? look(d.get(N.of(k))) : undefined, nm = v => v instanceof N ? v.decodeText() : '', num = v => v instanceof PDFNumber ? v.asNumber() : 0;
    const bytes = s => s instanceof PDFRawStream ? L.decodePDFRawStream(s).decode() : s instanceof PDFContentStream ? s.getUnencodedContents() : null;
    function space(v, res, deep = 0) {
      v = look(v); if (deep > 5 || !v) return ''; if (v instanceof N) { const t = nm(v), z = { DeviceRGB: 'rgb', CalRGB: 'rgb', RGB: 'rgb', DeviceGray: 'gray', G: 'gray', DeviceCMYK: 'cmyk', CMYK: 'cmyk' }[t]; if (z) return z; const w = get(get(res, 'ColorSpace'), t); return w && w !== v ? space(w, res, deep + 1) : ''; }
      if (!(v instanceof PDFArray)) return ''; const t = nm(look(v.get(0))); return t === 'CalRGB' ? 'rgb' : t === 'CalGray' ? 'gray' : t === 'ICCBased' ? { 1: 'gray', 3: 'rgb', 4: 'cmyk' }[num(get(look(v.get(1))?.dict, 'N'))] || '' : t;
    }
    return { N, PDFDict, PDFArray, PDFRawStream, ctx, look, get, nm, num, bytes, space };
  }
  const join = l => { const u = new Uint8Array(l.reduce((a, p) => a + p.length + 1, 0)).fill(10); let i = 0; for (const p of l) { u.set(p, i); i += p.length + 1; } return u; };

  /* 색 하나. 회색은 먹 1도로 둔다. 검은 글자가 네 판으로 번지지 않게 하려는 것 */
  const inkOf = (P, v) => { const [r, q, b] = v.map(x => clamp(x, 0, 1)); return Math.max(r, q, b) - Math.min(r, q, b) < .004 ? [0, 0, 0, 1 - (r + q + b) / 3] : P.cmyk(r, q, b); };
  async function images(K, P, o) {
    const { N, PDFArray, PDFRawStream, ctx, look, get, nm, num, bytes, space } = K, put = table(P), list = ctx.enumerateIndirectObjects().filter(([, x]) => x instanceof PDFRawStream && nm(get(x.dict, 'Subtype')) === 'Image' && get(x.dict, 'ColorSpace')); let n = 0, left = 0;
    for (let i = 0; i < list.length; i++) {
      const [ref, x] = list[i], d = x.dict, cs = look(d.get(N.of('ColorSpace'))), kind = space(cs), set = (k, v) => d.set(N.of(k), ctx.obj(v)); o.onProgress?.(i / list.length);
      if (kind === 'Indexed') { // 색 팔레트만 바꾼다. 그림은 그대로라 흐려지지 않는다
        if (space(cs.get(1)) !== 'rgb') continue; const t = look(cs.get(3)), pal = t instanceof PDFRawStream ? bytes(t) : t?.asBytes?.(); if (!pal) { left++; continue; }
        const q = new Uint8Array(Math.floor(pal.length / 3) * 4); for (let k = 0, p = 0; k + 2 < pal.length; k += 3, p += 4) put(pal[k], pal[k + 1], pal[k + 2], q, p); set('ColorSpace', ['Indexed', 'DeviceCMYK', q.length / 4 - 1, K.L.PDFHexString.of([...q].map(v => v.toString(16).padStart(2, '0')).join(''))]); n++; continue;
      }
      if (kind !== 'rgb') continue; await new Promise(r => setTimeout(r));
      const w = num(get(d, 'Width')), h = num(get(d, 'Height')), fl = get(d, 'Filter'), F = fl instanceof PDFArray ? fl.asArray().map(v => nm(look(v))) : fl ? [nm(fl)] : [], par = get(d, 'DecodeParms'), pm = par instanceof PDFArray ? look(par.get(0)) : par, pic = F.length === 1 && F[0] === 'DCTDecode'; let px = null;
      try {
        if (num(get(d, 'BitsPerComponent')) !== 8 || get(d, 'Decode') || get(d, 'Mask') instanceof PDFArray) throw new Error('form');
        if (pic) { let b = x.contents; const j = photo().jpeg(b); if (j.n !== 3) throw new Error('form'); if (!j.icc && cs instanceof PDFArray && nm(look(cs.get(0))) === 'ICCBased') b = withIcc(b, bytes(look(cs.get(1)))); const g = await o.decode(b); if (g.w !== w || g.h !== h) throw new Error('size'); px = g.px; }
        else { px = bytes(x); if (num(get(pm, 'Predictor')) > 9) px = unpredict(px, w, h, 3); else if (num(get(pm, 'Predictor')) > 1) throw new Error('form'); if (!px || px.length < w * h * 3) throw new Error('size'); }
      } catch (e) { left++; continue; }
      const c = new Uint8ClampedArray(w * h * 4), e = w * h; for (let k = 0, a = 0, b = 0; k < e; k++, a += 3, b += 4) put(px[a], px[a + 1], px[a + 2], c, b); px = null;
      const more = { ColorSpace: 'DeviceCMYK' }; for (const [k, v] of d.entries()) if (!['Filter', 'DecodeParms', 'Length', 'ColorSpace', 'Decode'].includes(nm(k))) more[nm(k)] = v;
      if (pic) { const j = jpeg(c, w, h); ctx.assign(ref, PDFRawStream.of(ctx.obj({ ...more, Filter: 'DCTDecode', Decode: [1, 0, 1, 0, 1, 0, 1, 0], Length: j.length }), j)); } else ctx.assign(ref, ctx.flateStream(new Uint8Array(c.buffer), more)); n++;
    }
    return { n, left };
  }
  const photo = () => node ? require('./photo.js') : root.HKPhoto;
  /* PDF에만 적힌 프로파일을 JPEG 안으로 옮겨 브라우저가 보게 한다 */
  function withIcc(b, p) { const out = [b.subarray(0, 2)], n = Math.ceil(p.length / 65000); for (let i = 0; i < n; i++) { const s = p.subarray(i * 65000, (i + 1) * 65000), l = s.length + 16; out.push(Uint8Array.from([0xff, 0xe2, l >> 8, l & 255, ...'ICC_PROFILE\0'].map(c => typeof c === 'string' ? c.charCodeAt(0) : c)), Uint8Array.of(i + 1, n), s); } return photo().join([...out, b.subarray(2)]); }

  /* 쪽과 그 안의 폼, 무늬에 적힌 rg, RG와 RGB 색 공간의 sc, scn을 k, K로 */
  function colors(K, P, doc) {
    const { N, PDFDict, PDFArray, PDFRawStream, ctx, look, get, nm, bytes, space } = K, done = new Set(), enc = new TextEncoder(); let n = 0, left = 0;
    const say = (v, line) => { n++; return ` ${inkOf(P, v).map(r4).join(' ')} ${line ? 'K' : 'k'} `; };
    function run(b, res) {
      const out = [], stack = []; let at = 0, g = ['', '']; const swap = (s, e, t) => { out.push(b.subarray(at, s), enc.encode(t)); at = e; };
      Check().read(b, (op, a, s, e) => {
        const line = +(op === op.toUpperCase());
        switch (op) {
          case 'q': stack.push([...g]); break; case 'Q': if (stack.length) g = stack.pop(); break;
          case 'g': case 'G': case 'k': case 'K': g[line] = ''; break;
          case 'rg': case 'RG': g[line] = ''; swap(s, e, say(a, line)); break;
          case 'cs': case 'CS': g[line] = space(N.of(a[0]?.name || ''), res); if (g[line] === 'rgb') swap(s, e, say([0, 0, 0], line)); break;
          case 'sc': case 'scn': case 'SC': case 'SCN': if (g[line] === 'rgb') swap(s, e, say(a, line)); break;
          case 'BI': if (a.some(v => ['RGB', 'DeviceRGB'].includes(v?.name))) left++; break;
        }
      });
      if (!out.length) return null; out.push(b.subarray(at)); return photo().join(out);
    }
    function inside(res, deep = 0) {
      if (!(res instanceof PDFDict) || deep > 14) return;
      for (const key of ['XObject', 'Pattern']) { const d = get(res, key); if (d instanceof PDFDict) for (const [, ref] of d.entries()) {
        const id = String(ref), x = look(ref); if (done.has(id) || !(x instanceof PDFRawStream) || key === 'XObject' && nm(get(x.dict, 'Subtype')) !== 'Form') continue; done.add(id); const own = get(x.dict, 'Resources') || res; let u = null; try { u = run(bytes(x), own); } catch { left++; }
        if (u) { const m = {}; for (const [k, v] of x.dict.entries()) if (!['Filter', 'DecodeParms', 'Length'].includes(nm(k))) m[nm(k)] = v; ctx.assign(ref, ctx.flateStream(u, m)); } inside(own, deep + 1);
      } }
    }
    for (const p of doc.getPages()) { const c = p.node.Contents(), res = p.node.Resources(); if (c) { const u = run(join((c instanceof PDFArray ? c.asArray().map(look) : [c]).map(bytes).filter(Boolean)), res); if (u) p.node.set(N.of('Contents'), ctx.register(ctx.flateStream(u))); } inside(res); }
    return { n, left };
  }

  /* ---------- PDF/X ---------- */
  const X = { x4: ['PDF/X-4', '1.6'], x1a: ['PDF/X-1a:2003', '1.4'] }, SRGB = () => (node ? new Function(require('fs').readFileSync(require('path').join(__dirname, 'vendor/icc.js'), 'utf8') + ';return HK_ICC')() : HK_ICC);
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), built = {};
  const profile = k => built[k] ||= icc(un64(SRGB()[k]));
  const CONDITION = { coated: ['FOGRA39', 'Offset, ISO 12647-2, 코팅지'], uncoated: ['FOGRA47', 'Offset, ISO 12647-2, 비코팅지'] };
  /* 규격에 어긋나는 것을 고치고, 고칠 수 없는 것은 이유를 돌려준다 */
  function pdfx(K, P, doc, kind, { cond, title, now = new Date(), id }) {
    const { L, N, PDFDict, PDFArray, PDFRawStream, ctx, look, get, nm, num, bytes, space } = K, [ver] = X[kind], strict = kind === 'x1a', why = new Set(), H = v => L.PDFHexString.fromText(v), S = v => L.PDFString.of(v); let rgb = null;
    const real = () => rgb ||= ctx.register(ctx.obj(['ICCBased', ctx.register(ctx.flateStream(un64(SRGB().srgb), { N: 3, Alternate: 'DeviceRGB' }))])), objs = ctx.enumerateIndirectObjects().map(q => q[1]), seen = new Set();
    /* 별색이 화면에 보일 색의 색 공간: X-1a는 CMYK만, X-4는 색 기준이 있는 RGB면 된다 */
    const alt = a => {
      const t = nm(look(a.get(0))); if (t !== 'Separation' && t !== 'DeviceN') return; const s = space(a.get(2)); if (s === 'cmyk' || s === 'gray') return; const fn = look(a.get(3)), D = fn instanceof PDFDict ? fn : fn?.dict, white = s === 'Lab' ? [100, 0, 0] : [1, 1, 1];
      if (num(get(D, 'FunctionType')) === 2) { const read = k => get(D, k)?.asArray?.().map(v => num(look(v))), c0 = read('C0') || white, c1 = read('C1'), to = v => s === 'Lab' ? P.lab(v) : s === 'rgb' ? inkOf(P, v) : null; if (c1 && to(c1)) { a.set(2, N.of('DeviceCMYK')); a.set(3, ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: to(c0).map(r4), C1: to(c1).map(r4), N: num(get(D, 'N')) || 1 })); return; } }
      if (strict) why.add('겹쳐 찍는 별색'); else if (nm(look(a.get(2))) === 'DeviceRGB') a.set(2, real());
    };
    const walk = (v, deep = 0) => {
      v = look(v); if (!v || deep > 40 || seen.has(v)) return; if (typeof v === 'object') seen.add(v);
      if (v instanceof PDFArray) { alt(v); const t = nm(look(v.get(0))); if (strict && (['Lab', 'CalRGB'].includes(t) || t === 'ICCBased' && space(v) === 'rgb')) why.add('RGB나 Lab 색'); for (const q of v.asArray()) walk(q, deep + 1); return; }
      const d = v instanceof PDFDict ? v : v.dict; if (!(d instanceof PDFDict)) return;
      const sm = get(d, 'SMask'); if (strict && sm && nm(sm) !== 'None') why.add('투명한 이미지나 효과'); if (strict && (['CA', 'ca'].some(k => get(d, k) instanceof L.PDFNumber && num(get(d, k)) < 1) || get(d, 'BM') && !['Normal', 'Compatible'].includes(nm(get(d, 'BM')))) ) why.add('투명한 이미지나 효과');
      const gr = get(d, 'Group'); if (strict && gr && nm(get(gr, 'S')) === 'Transparency') d.delete(N.of('Group'));
      const f = get(d, 'Filter'), F = f instanceof PDFArray ? f.asArray().map(q => nm(look(q))) : [nm(f)]; if (strict && (F.includes('LZWDecode') || F.includes('JPXDecode'))) why.add('오래된 압축 방식'); if (strict && F.includes('JBIG2Decode')) why.add('오래된 압축 방식');
      if (nm(get(d, 'Type')) === 'FontDescriptor' && !['FontFile', 'FontFile2', 'FontFile3'].some(k => get(d, k))) why.add('심지 않은 글꼴'); if (nm(get(d, 'Type')) === 'Font' && ['Type1', 'TrueType', 'MMType1'].includes(nm(get(d, 'Subtype'))) && !get(d, 'FontDescriptor')) why.add('심지 않은 글꼴');
      if (strict && nm(d.get(N.of('ColorSpace'))) === 'DeviceRGB') why.add('RGB 색');
      for (const [, q] of d.entries()) walk(q, deep + 1);
    };
    for (const p of doc.getPages()) {
      for (const k of ['Annots', 'AA', 'Thumb']) p.node.delete(N.of(k)); const m = p.getMediaBox(), t = p.getTrimBox(); p.node.delete(N.of('ArtBox')); p.setTrimBox(t.x, t.y, t.width, t.height); if (p.node.get(N.of('BleedBox'))) { const b = p.getBleedBox(); if (b.x > t.x || b.y > t.y || b.x + b.width < t.x + t.width || b.y + b.height < t.y + t.height) p.setBleedBox(m.x, m.y, m.width, m.height); } walk(p.node);
    }
    const cat = doc.catalog; for (const k of ['OpenAction', 'AA', 'AcroForm', 'Names']) cat.delete(N.of(k));
    // 남은 RGB(그러데이션 등)는 X-4에서 sRGB라고 기준을 적어 준다
    if (!strict) for (const o of objs) { const d = o instanceof PDFDict ? o : o?.dict; const res = d instanceof PDFDict && (get(d, 'Resources') instanceof PDFDict) ? get(d, 'Resources') : null; if (res) { let c = get(res, 'ColorSpace'); if (!(c instanceof PDFDict)) { c = ctx.obj({}); res.set(N.of('ColorSpace'), c); } if (!c.get(N.of('DefaultRGB'))) c.set(N.of('DefaultRGB'), real()); } }
    if (why.size) return [...why];
    const [ident, info] = CONDITION[cond] || ['Custom', P.name], out = { Type: 'OutputIntent', S: 'GTS_PDFX', OutputConditionIdentifier: S(ident), OutputCondition: H(info), Info: H(P.name), DestOutputProfile: ctx.register(ctx.flateStream(P.bytes, { N: 4 })) }; if (CONDITION[cond]) out.RegistryName = S('http://www.color.org'); cat.set(N.of('OutputIntents'), ctx.obj([out]));
    const I = doc.getInfoDict ? doc.getInfoDict() : look(ctx.trailerInfo.Info) || (() => { const d = ctx.obj({}); ctx.trailerInfo.Info = ctx.register(d); return d; })(); I.set(N.of('Title'), H(title || '책')); I.set(N.of('Trapped'), N.of('False')); const D = L.PDFString.fromDate(now); I.set(N.of('CreationDate'), D); I.set(N.of('ModDate'), D); I.set(N.of('Producer'), H('막판')); I.set(N.of('Creator'), H('막판')); I.set(N.of('GTS_PDFXVersion'), S(ver));
    const hex = id || Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join(''); ctx.trailerInfo.ID = ctx.obj([L.PDFHexString.of(hex), L.PDFHexString.of(hex)]);
    const x = s => String(s).replace(/[\u0000-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), at = now.toISOString().replace(/\.\d+Z/, 'Z'), uu = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    const xmp = `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${x(title || '책')}</rdf:li></rdf:Alt></dc:title><xmp:CreateDate>${at}</xmp:CreateDate><xmp:ModifyDate>${at}</xmp:ModifyDate><xmp:MetadataDate>${at}</xmp:MetadataDate><xmp:CreatorTool>막판</xmp:CreatorTool><pdf:Producer>막판</pdf:Producer><pdf:Trapped>False</pdf:Trapped><xmpMM:DocumentID>uuid:${uu}</xmpMM:DocumentID><xmpMM:InstanceID>uuid:${uu}</xmpMM:InstanceID><xmpMM:RenditionClass>default</xmpMM:RenditionClass><xmpMM:VersionID>1</xmpMM:VersionID><pdfxid:GTS_PDFXVersion>${ver}</pdfxid:GTS_PDFXVersion></rdf:Description></rdf:RDF></x:xmpmeta>\n${' '.repeat(200)}\n<?xpacket end="w"?>`;
    const raw = new TextEncoder().encode(xmp); cat.set(N.of('Metadata'), ctx.register(PDFRawStream.of(ctx.obj({ Type: 'Metadata', Subtype: 'XML', Length: raw.length }), raw))); return [];
  }

  /* o: { color 'keep'|'coated'|'uncoated'|'mine', x ''|'x4'|'x1a', mine 불러온 프로파일, title, onProgress }
     돌려주는 것: { data, images, colors, left 바꾸지 못한 RGB 이미지, why PDF/X로 만들지 못한 까닭 } */
  async function apply(L, data, o) {
    const x = X[o.x] ? o.x : '', color = o.color === 'keep' && x ? 'coated' : o.color; if (!['coated', 'uncoated', 'mine'].includes(color)) return { data, images: 0, colors: 0, left: 0, why: [] };
    const P = color === 'mine' ? o.mine : profile(color); if (!P) throw new Error('profile'); P.lab ||= labOf(P);
    const doc = await L.PDFDocument.load(data, { updateMetadata: false }), K = { L, ...tools(L, doc) }, a = await images(K, P, { decode, ...o }), b = colors(K, P, doc), left = a.left + b.left;
    const plain = async () => ({ data: await doc.save(), images: a.n, colors: b.n, left }); if (!x) return { ...await plain(), why: [] };
    const before = await plain(); if (left && x === 'x1a') return { ...before, why: ['바꾸지 못한 RGB 이미지'] }; const why = pdfx(K, P, doc, x, { cond: color, title: o.title, now: o.now }); if (why.length) return { ...before, why };
    const out = await doc.save({ useObjectStreams: x === 'x4', updateFieldAppearances: false }); out[5] = 49; out[7] = X[x][1].charCodeAt(2); return { data: out, images: a.n, colors: b.n, left, why: [] };
  }
  /* 별색의 Lab을 프로파일의 CMYK로 */
  const labOf = P => { const b = P.bytes, v = new DataView(b.buffer, b.byteOffset, b.byteLength); let at = null; for (let i = 0, n = v.getUint32(128); i < n; i++) if (tag(b, 132 + i * 12) === 'B2A1' || at === null && tag(b, 132 + i * 12) === 'B2A0') at = v.getUint32(136 + i * 12); const B = lut(b, at); return l => l[0] > 99.9 ? [0, 0, 0, 0] : B.run(labIn(l, B.two)).map(x => clamp(x, 0, 1)); };
  /* 저장한 뒤에 덧붙이는 말 */
  const said = r => !r ? '' : `${r.images || r.colors ? ` 이미지 ${r.images}개를 CMYK로 바꿨습니다.` : ''}${r.left ? ` 이미지 ${r.left}개는 형식 때문에 RGB로 남았습니다.` : ''}${r.why.length ? ` ${r.why.join(', ')} 때문에 PDF/X로는 만들지 못해 일반 PDF로 저장했습니다.` : ''}`;

  const api = { icc, table, proof, jpeg, unpredict, profile, apply, said, KINDS: X };
  if (node) module.exports = api; else root.HKPress = api;
})(typeof self !== 'undefined' ? self : this);
