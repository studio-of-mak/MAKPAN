/* 영어 낱말을 나눌 수 있는 자리. 리앙(Liang)의 무늬 셈. 앞 2자, 뒤 3자보다 짧게는 떼지 않고 다섯 자가 안 되는 낱말은 나누지 않는다 */
(function (root) {
  const V = () => root.HKHyphEn || (typeof module !== 'undefined' && module.exports ? require('./vendor/hyph-en.js') : { pat: '', exc: '' }), WORD = /[A-Za-z]{5,}/g; let tree = null, exc; const memo = new Map();
  function load() {
    tree = new Map(); for (const p of V().pat.split(' ')) { const v = [0]; let k = ''; for (const c of p) if (c >= '0' && c <= '9') v[k.length] = +c; else { k += c; v[k.length] = 0; } tree.set(k, v); }
    exc = new Map(V().exc.split(' ').map(w => { const at = []; let n = 0; for (const s of w.split('-').slice(0, -1)) at.push(n += s.length); return [w.replace(/-/g, ''), at]; }));
  }
  /* 낱말 하나에서 하이픈이 들어갈 자리들(그 앞까지의 글자 수) */
  function points(word) {
    if (!tree) load(); const w = word.toLowerCase(); let r = memo.get(w); if (r) return r;
    if (exc.has(w)) r = exc.get(w); else {
      const s = `.${w}.`, L = Array(s.length + 1).fill(0); for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= Math.min(s.length, i + 12); j++) { const v = tree.get(s.slice(i, j)); if (v) v.forEach((n, k) => { if (n > L[i + k]) L[i + k] = n; }); }
      r = []; for (let i = 1; i < w.length; i++) if (L[i + 1] % 2) r.push(i);
    }
    r = r.filter(i => i >= 2 && w.length - i >= 3); if (memo.size > 5000) memo.clear(); memo.set(w, r); return r;
  }
  /* 부호나 숫자가 붙은 덩어리 전체에서의 자리. 이미 붙임표가 있는 말은 그 붙임표에 맡긴다 */
  const cuts = t => /[-‐–—/@]|\.[A-Za-z]/.test(t) ? [] : [...t.matchAll(WORD)].flatMap(m => points(m[0]).map(i => m.index + i));
  const api = { points, cuts }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.HKHyphen = api;
})(typeof window !== 'undefined' ? window : globalThis);
