/* 숫자 칸에서 바로 셈하기. 128/2, 10+3.5, (210-20)/3처럼 치고 Enter를 누르거나 칸을 나가면 답이 들어간다.
   mm와 pt 칸에서는 1cm, 12pt, 0.5in처럼 단위를 붙여도 그 칸의 단위로 바뀐다. 기호를 치기 전까지는 보통 숫자 칸 그대로다 */
(function (root) {
  const IN = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, q: .25 };
  /* unit은 칸의 단위. 셈할 수 없으면 null */
  function run(s, unit = '') {
    const t = String(s).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/\s+/g, '').toLowerCase().match(/\d+\.?\d*|\.\d+|[a-z%]+|[-+*/()]/g) || []; let i = 0;
    if (t.join('') !== String(s).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/\s+/g, '').toLowerCase()) return null;
    const bad = () => { throw 0; };
    const one = () => { const c = t[i++]; if (c === '-') return -one(); if (c === '+') return one(); if (c === '(') { const v = sum(); if (t[i++] !== ')') bad(); return v; } if (!/^[\d.]/.test(c || '')) bad(); const u = t[i]; if (!/^[a-z%]/.test(u || '')) return +c; i++; if (u === unit) return +c; if (!IN[u] || !IN[unit]) bad(); return +c * IN[u] / IN[unit]; };
    const mul = () => { let v = one(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * one() : v / one(); return v; }, sum = () => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
    try { const v = sum(); return i === t.length && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null; } catch { return null; }
  }
  const api = { run }; if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; } root.HKCalc = api;

  const on = new WeakMap(), unitOf = el => { const t = (el.parentElement.querySelector('em')?.textContent || (el.getAttribute('aria-label') || '').split(', ')[1] || '').trim().toLowerCase(); return IN[t] || t === '%' ? t : ''; };
  /* 숫자 칸은 기호를 받지 않으므로 기호를 치는 순간 글자 칸으로 바꾸고, 끝나면 되돌린다 */
  function back(el, v) { on.delete(el); el.type = 'number'; el.value = v; }
  addEventListener('keydown', e => {
    const el = e.target; if (on.has(el)) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); back(el, on.get(el)); el.select(); } return; }
    if (el.tagName !== 'INPUT' || el.type !== 'number' || el.readOnly || e.metaKey || e.ctrlKey || e.isComposing || e.key.length > 1) return; const v = el.value;
    if (!/[-+*/()×÷]/.test(e.key) && !(/[a-z%]/i.test(e.key) && v && unitOf(el))) return; if (e.key !== '(' && (!v || getSelection().toString())) return; // 통째로 고른 뒤의 '-'는 음수를 치는 것
    e.preventDefault(); const all = getSelection().toString(); on.set(el, v); el.type = 'text'; el.value = all ? e.key : v + e.key; el.setSelectionRange(el.value.length, el.value.length);
  }, true);
  addEventListener('input', e => { if (on.has(e.target)) e.stopImmediatePropagation(); }, true);
  function done(e) {
    const el = e.target; if (!on.has(el)) return; const was = on.get(el), v = run(el.value, unitOf(el)); if (v === null) root.HKCalc.bad?.(el.value);
    back(el, v === null ? was : String(v)); if (e.type === 'change') { if (v === null) e.stopImmediatePropagation(); else el.dispatchEvent(new Event('input', { bubbles: true })); } else if (v !== null && String(v) !== was) el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  addEventListener('change', done, true); addEventListener('focusout', done, true);
  addEventListener('keydown', e => { if (e.key === 'Enter' && on.has(e.target)) { const el = e.target; e.preventDefault(); done({ target: el, type: 'enter' }); } }, true);
})(typeof self !== 'undefined' ? self : this);
