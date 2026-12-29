/* 숫자 칸 끌기. 숫자 칸이나 그 이름표를 누른 채 오른쪽으로 끌면 커지고 왼쪽으로 끌면 작아진다. 글자를 치고 있는 칸에서는 끌어도 글자만 골라진다.
   ⇧는 10씩, ⌥는 잘게(소수를 받는 칸은 0.1씩). 끄는 중 Esc는 처음 값으로. 한 번 끈 것은 되돌리기 한 칸(app.js의 keep이 held를 본다).
   칸마다 달지 않고 창 하나에서 받으므로 나중에 생기는 숫자 칸에도 그대로 걸린다. 값은 칸에 직접 친 것처럼 input, change로 알린다.
   어떤 칸을 빼려면 그 칸이나 바깥 요소에 data-noscrub을 붙인다 */
window.HKScrub = (() => {
  const KEY = 'harikomi-scrub', Q = 'input[type=number]', PX = 2, api = { held: 0, settle: null, on: localStorage[KEY] !== 'off' };
  const root = document.documentElement, usable = el => el && el.matches?.(Q) && !el.disabled && !el.readOnly && !el.closest('[data-noscrub]');
  let pend = null, a = null, quiet = 0, late = 0;

  /* 누른 곳에서 고칠 칸을 찾는다. 칸 자체, 또는 칸이 하나뿐인 이름표. 이미 커서가 들어가 있는 칸은 글자를 고르는 중일 수 있으니 뺀다 */
  function aim(t) {
    if (usable(t)) return document.activeElement === t ? null : { el: t };
    if (!t.closest || t.closest('input,select,textarea,button,a,[contenteditable]')) return null;
    const l = t.closest('label'), el = l?.control;
    return usable(el) && l.querySelectorAll('input,select,textarea,button').length < 2 ? { el } : null;
  }
  /* 값이 바뀌면 화면이 칸을 새로 그리기도 한다. 그때 같은 자리를 다시 찾을 수 있게 적어 둔다 */
  const sig = el => [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'name').map(x => x.name + '=' + x.value).join('|');
  function mark(el) {
    const path = []; for (let p = el.parentElement; p && path.length < 3; p = p.parentElement) if (p.id) path.push([p.id, [...p.querySelectorAll(Q)].indexOf(el)]);
    path.push(['', [...document.querySelectorAll(Q)].indexOf(el)]); return { id: el.id, sig: sig(el), path };
  }
  function live() {
    if (a.el.isConnected) return a.el; const m = a.mark; let el = m.id ? document.getElementById(m.id) : null;
    if (!m.id) for (const [id, i] of m.path) { const c = (id ? document.getElementById(id) : document)?.querySelectorAll(Q)[i]; if (c && sig(c) === m.sig) { el = c; break; } }
    return usable(el) ? (a.el = el) : null;
  }
  const places = v => { const m = String(+(+v).toFixed(4)).split('.')[1]; return m ? m.length : 0; };

  function begin(e, dir) {
    const el = pend.el, st = el.getAttribute('step'), fine = st === 'any', unit0 = fine || !(+st > 0) ? 1 : +st;
    const lo = el.min === '' ? -Infinity : +el.min, hi = el.max === '' ? Infinity : +el.max;
    const typed = el.value, guess = parseFloat((el.placeholder.match(/-?\d+(\.\d+)?/) || [])[0]); // 비어 있으면 흐리게 적힌 자동 값에서 시작한다
    const v0 = typed !== '' && Number.isFinite(+typed) ? +typed : Number.isFinite(guess) ? guess : Math.min(hi, Math.max(lo, 0));
    const small = Math.abs(v0), unit = fine && small > 0 && small < 1 ? (small < .1 ? .001 : .01) : unit0; // 종이 두께처럼 1보다 작은 값은 잘게 움직인다
    clearTimeout(late); if (api.held) api.settle?.();
    a = { el, mark: mark(el), dir, typed, v0, v: v0, acc: 0, at: dir === 'y' ? e.clientY : e.clientX, unit, fine, lo, hi, want: null, sent: typed, timer: 0 };
    pend = null; api.held = 1; root.classList.add('scrubbing', 'scrub-' + dir); getSelection()?.removeAllRanges();
    if (document.activeElement === el) el.blur(); // 치던 값이 있으면 여기서 먼저 확정된다
  }
  function drag(e) {
    const p = a.dir === 'y' ? e.clientY : e.clientX, d = a.dir === 'y' ? a.at - p : p - a.at; a.at = p;
    const step = a.unit * (e.shiftKey ? 10 : e.altKey && a.fine ? .1 : 1), slow = e.altKey && !a.fine ? 4 : 1;
    a.acc += d / (PX * slow) * step;
    const n = Math.trunc(a.acc / step + (a.acc < 0 ? -1e-9 : 1e-9)); if (!n) return;
    a.acc -= n * step; const dec = Math.min(4, Math.max(places(a.v0), places(step)));
    const v = +Math.min(a.hi, Math.max(a.lo, a.v + n * step)).toFixed(dec); if (v === a.v) return;
    a.v = v; put(String(v));
  }
  /* 화면을 새로 그리는 데 오래 걸리는 칸에서는 숫자만 먼저 따라가고, 그리는 일은 걸린 시간만큼 쉬었다가 한다 */
  function put(s) { const el = live(); if (!el) return end(); el.value = s; a.want = s; if (!a.timer) fire(); }
  function fire() {
    const s = a.want, el = live(); a.want = null; if (el == null || s == null || s === a.sent) return;
    a.mark = mark(el); a.sent = s; const t = performance.now();
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    const me = a; me.timer = setTimeout(() => { me.timer = 0; if (a === me) fire(); }, Math.min(300, performance.now() - t));
  }
  function end(back) {
    if (!a) return; clearTimeout(a.timer); a.timer = 0;
    if (back) { const el = live(); if (el) { el.value = a.typed; a.want = a.typed; } }
    fire(); clearTimeout(a.timer); a = null; root.classList.remove('scrubbing', 'scrub-y', 'scrub-x'); quiet = Date.now();
    late = setTimeout(() => { api.held = 0; api.settle?.(); }, 150); // 조금 늦게 저장하는 칸까지 한 칸으로 묶는다
  }

  addEventListener('pointerdown', e => { pend = null; if (a) end(); if (!api.on || e.button || e.pointerType === 'touch' || e.ctrlKey || e.metaKey) return; const t = aim(e.target); if (t) pend = { ...t, x: e.clientX, y: e.clientY }; }, true);
  addEventListener('pointermove', e => {
    if (a) { e.preventDefault(); if (!(e.buttons & 1)) return end(); return drag(e); }
    if (!pend) return; if (!(e.buttons & 1)) return void (pend = null);
    const dx = Math.abs(e.clientX - pend.x), dy = Math.abs(e.clientY - pend.y); if (Math.max(dx, dy) < 4) return;
    if (dx >= dy) begin(e, 'x'); else pend = null; // 가로로만 끈다
  }, true);
  addEventListener('pointerup', () => { pend = null; end(); }, true);
  addEventListener('pointercancel', () => { pend = null; end(); }, true);
  addEventListener('blur', () => { pend = null; end(); });
  addEventListener('keydown', e => { if (a && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(true); } }, true);
  addEventListener('click', e => { if (Date.now() - quiet < 250) { quiet = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true); // 끌고 난 뒤의 클릭은 삼킨다
  addEventListener('selectstart', e => { if (a) e.preventDefault(); }, true);

  /* 쓰는 법 창의 켜고 끄기 */
  const box = document.getElementById('scrubon'), show = () => root.classList.toggle('noscrub', !api.on);
  if (box) { box.checked = api.on; box.addEventListener('change', e => { e.stopPropagation(); api.on = box.checked; localStorage[KEY] = api.on ? 'on' : 'off'; show(); }); }
  show();
  return api;
})();
