/* 글꼴 파일의 이름표 읽기. 화면(app/)과 맥 앱 껍데기(mac/app/)가 같은 파일을 쓴다. 고치면 두 곳을 함께 고친다(test/testfonts.js가 견준다).
   파일 전체를 읽지 않고 이름, 굵기, 한글이 있는지만 본다 */
(function (root) {
  const u16 = (b, i) => b[i] << 8 | b[i + 1], u32 = (b, i) => (b[i] * 16777216) + (b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]), tagAt = (b, i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  const KIND = v => v === 0x00010000 || v === 0x4f54544f || v === 0x74727565; // TrueType, 'OTTO', 'true'

  /* read(자리, 길이) → Promise<Uint8Array>. 돌려주는 값은 글꼴마다 하나씩, 읽을 수 없으면 [] */
  async function info(read) {
    const h = await read(0, 12); if (h.length < 12) return []; let offs = [0];
    if (tagAt(h, 0) === 'ttcf') { const n = u32(h, 8); if (!n || n > 256) return []; const t = await read(12, n * 4); offs = Array.from({ length: n }, (_, i) => u32(t, i * 4)); } else if (!KIND(u32(h, 0))) return [];
    const out = []; for (let i = 0; i < offs.length; i++) { const f = await one(read, offs[i]).catch(() => null); if (f) out.push({ index: i, ...f }); } return out;
  }
  async function dir(read, off) {
    const h = await read(off, 12); if (h.length < 12 || !KIND(u32(h, 0))) return null; const n = u16(h, 4); if (!n || n > 200) return null;
    const d = await read(off + 12, n * 16), m = new Map(); if (d.length < n * 16) return null; for (let i = 0; i < n; i++) m.set(tagAt(d, i * 16), { sum: u32(d, i * 16 + 4), off: u32(d, i * 16 + 8), len: u32(d, i * 16 + 12) }); return { h, m };
  }
  async function one(read, off) {
    const d = await dir(read, off); if (!d) return null; const T = d.m, nt = T.get('name'); if (!nt || nt.len > 4e6 || !(T.has('glyf') || T.has('CFF ') || T.has('CFF2'))) return null;
    const nm = names(await read(nt.off, nt.len)), o2 = T.get('OS/2'), o = o2 ? await read(o2.off, Math.min(o2.len, 96)) : new Uint8Array(0), get = (...ids) => { for (const l of ['ko', 'en', 'any']) for (const i of ids) if (nm[i]?.[l]) return nm[i][l]; return ''; };
    const family = get(16, 1), en = nm[16]?.en || nm[1]?.en || '', ps = nm[6]?.en || nm[6]?.any || ''; if (!family || family[0] === '.' || ps[0] === '.') return null;
    const weight = o.length > 6 ? u16(o, 4) : 400, fs = o.length > 10 ? u16(o, 8) : 0;
    return { family, en, style: get(17, 2) || 'Regular', styleEn: nm[17]?.en || nm[2]?.en || '', ps, weight: weight < 10 ? weight * 100 : weight, italic: o.length > 64 && !!(u16(o, 62) & 1), ko: (o.length > 82 && !!(u32(o, 78) & 0x80000)) || (o.length > 50 && !!(u32(o, 46) & 0x1000000)),
      vari: T.has('fvar'), locked: (fs & 0xf) === 2, usable: !(T.has('CFF2') && !T.has('CFF ')) };
  }
  /* 이름표: { 번호: { ko, en, any } } */
  function names(b) {
    const out = {}, n = u16(b, 2), at = u16(b, 4);
    for (let i = 0; i < n; i++) {
      const r = 6 + i * 12; if (r + 12 > b.length) break; const pf = u16(b, r), enc = u16(b, r + 2), lang = u16(b, r + 4), id = u16(b, r + 6), len = u16(b, r + 8), s = at + u16(b, r + 10); if (![1, 2, 4, 6, 16, 17].includes(id) || s + len > b.length) continue;
      let t = ''; if (pf === 3 || pf === 0) for (let k = 0; k + 1 < len; k += 2) t += String.fromCharCode(u16(b, s + k)); else if (pf === 1 && enc === 0) { for (let k = 0; k < len; k++) t += String.fromCharCode(b[s + k]); if (/[^\x20-\x7e]/.test(t)) continue; } else continue;
      t = t.replace(/[\0-\x1f]/g, '').trim(); if (!t) continue; const l = pf === 3 ? (lang & 0x3ff) === 0x12 ? 'ko' : (lang & 0x3ff) === 9 ? 'en' : 'any' : pf === 1 && lang === 0 ? 'en' : 'any'; const o = out[id] ||= {}; if (pf === 3 || !o[l]) o[l] = t; o.any ||= t;
    }
    return out;
  }
  /* 여러 글꼴이 묶인 파일(ttc)에서 하나만 꺼내 보통 글꼴 파일로. 묶음이 아니면 그대로 */
  function pull(bytes, index = 0) {
    if (tagAt(bytes, 0) !== 'ttcf') return bytes; const off = u32(bytes, 12 + index * 4), n = u16(bytes, off + 4), head = 12 + n * 16, list = [];
    for (let i = 0; i < n; i++) { const r = off + 12 + i * 16; list.push({ r, off: u32(bytes, r + 8), len: u32(bytes, r + 12) }); }
    let size = head; for (const t of list) { t.to = size; size += t.len + 3 & ~3; } const out = new Uint8Array(size), v = new DataView(out.buffer); out.set(bytes.subarray(off, off + 12), 0);
    list.forEach((t, i) => { if (t.off + t.len > bytes.length) throw new Error('short'); const q = 12 + i * 16; out.set(bytes.subarray(t.r, t.r + 8), q); v.setUint32(q + 8, t.to); v.setUint32(q + 12, t.len); out.set(bytes.subarray(t.off, t.off + t.len), t.to); }); return out;
  }
  const api = { info, pull };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKFontFile = api;
})(typeof self !== 'undefined' ? self : this);
