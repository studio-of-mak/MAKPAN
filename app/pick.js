/* 색 고르기: 채도·밝기 사각형, 색상 막대, H·S·B와 HEX 칸, 미리 정한 색 조각. 화면 코드와 분리해 여러 곳에서 함께 쓴다 */
(function (root) {
  const cap = (v, a, b) => Math.min(b, Math.max(a, v)), hex2 = v => Math.round(cap(v, 0, 255)).toString(16).padStart(2, '0');
  function toHex({ h, s, b }) { const f = n => { const k = (n + h / 60) % 6; return b * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; }; return '#' + hex2(f(5)) + hex2(f(3)) + hex2(f(1)); }
  function toHsb(x, was = {}) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), m = Math.max(r, g, b), d = m - Math.min(r, g, b);
    // 회색에는 색상이 없고 검정에는 채도도 없다. 그때는 앞서 고른 값을 지킨다
    return { h: d ? ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : was.h || 0, s: m ? d / m : was.s || 0, b: m };
  }
  const parse = t => { const v = String(t).trim().replace(/^#/, '').toLowerCase(); return /^[0-9a-f]{6}$/.test(v) ? '#' + v : /^[0-9a-f]{3}$/.test(v) ? '#' + [...v].map(c => c + c).join('') : null; };
  const lum = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((a, c, i) => a + c * [.2126, .7152, .0722][i], 0);
  /* 이 색 위에 올릴 글자 색 */
  const inkOn = x => lum(x) > .18 ? '#000' : '#fff';
  let box = null, now = null;
  /* o: { value: '#rrggbb', key: 고른 조각의 이름, swatches: [[key, hex, 이름]], dark: 검은 글자가 읽히는 밝은 색만 고르게 할지, input(값), done(값) }. 값은 조각의 key이거나 #rrggbb */
  function open(at, o) {
    close(); const r = at.getBoundingClientRect ? at.getBoundingClientRect() : at, S = { o, hsb: toHsb(o.value), val: o.key ?? o.value, from: o.key ?? o.value }; now = S;
    box = document.createElement('div'); box.id = 'hkpick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '색 고르기');
    box.innerHTML = `<div class="hksw" role="group" aria-label="미리 정한 색">${(o.swatches || []).map(([k, x, n], i) => `<button type="button" data-i="${i}" style="--c:${x}" aria-label="${n}" title="${n}"></button>`).join('')}</div><div class="hksv" tabindex="0" role="slider" aria-label="채도와 밝기. 화살표로 움직입니다"><i></i></div><input class="hkh" type="range" min="0" max="359.9" step="any" aria-label="색상"><div class="hknum"><label>H<input data-n="h" type="number" min="0" max="360" step="1"></label><label>S<input data-n="s" type="number" min="0" max="100" step="1"></label><label>B<input data-n="b" type="number" min="0" max="100" step="1"></label><label class="hx">HEX<input data-n="x" maxlength="7" spellcheck="false" autocomplete="off"></label></div>`;
    document.body.append(box); const sv = box.querySelector('.hksv'), hue = box.querySelector('.hkh'), F = Object.fromEntries([...box.querySelectorAll('[data-n]')].map(i => [i.dataset.n, i]));
    const draw = () => { if (now !== S) return; const { h, s, b } = S.hsb, x = toHex(S.hsb); sv.style.setProperty('--h', `hsl(${h} 100% 50%)`); const i = sv.firstChild; i.style.left = s * 100 + '%'; i.style.top = (1 - b) * 100 + '%'; i.style.background = x; hue.value = h; sv.setAttribute('aria-valuetext', `채도 ${Math.round(s * 100)}, 밝기 ${Math.round(b * 100)}`);
      for (const [k, v] of [['h', Math.round(h) % 360], ['s', Math.round(s * 100)], ['b', Math.round(b * 100)], ['x', x.toUpperCase()]]) if (document.activeElement !== F[k]) F[k].value = v;
      box.querySelectorAll('.hksw button').forEach((q, j) => q.setAttribute('aria-pressed', o.swatches[j][0] === S.val)); };
    const set = (hsb, val) => { S.hsb = { h: cap(hsb.h, 0, 359.9), s: cap(hsb.s, 0, 1), b: cap(hsb.b, 0, 1) }; if (o.dark) while (lum(toHex(S.hsb)) < .2) { if (S.hsb.b < 1) S.hsb.b = Math.min(1, S.hsb.b + .01); else S.hsb.s -= .01; } S.val = val ?? toHex(S.hsb); draw(); o.input?.(S.val); };
    const move = e => { const q = sv.getBoundingClientRect(); set({ h: S.hsb.h, s: (e.clientX - q.left) / q.width, b: 1 - (e.clientY - q.top) / q.height }); };
    sv.addEventListener('pointerdown', e => { sv.setPointerCapture(e.pointerId); sv.focus(); e.preventDefault(); move(e); }); sv.addEventListener('pointermove', e => { if (sv.hasPointerCapture(e.pointerId)) move(e); });
    sv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], k = e.shiftKey ? .1 : .01; if (d) { e.preventDefault(); set({ ...S.hsb, s: S.hsb.s + d[0] * k, b: S.hsb.b + d[1] * k }); } });
    hue.addEventListener('input', () => set({ ...S.hsb, h: +hue.value }));
    box.addEventListener('input', e => { const n = e.target.dataset.n, v = e.target.value; if (!n) return; if (n === 'x') { const x = parse(v); if (x) set(toHsb(x, S.hsb)); } else if (v !== '' && Number.isFinite(+v)) set({ ...S.hsb, [n]: n === 'h' ? +v % 360 : +v / 100 }); });
    box.addEventListener('change', e => { e.stopPropagation(); e.target.blur(); draw(); });
    box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); S.val = S.from; o.input?.(S.val); close(); } if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.target.blur(); close(); } });
    box.addEventListener('click', e => { const i = e.target.dataset?.i; if (i !== undefined) set(toHsb(o.swatches[i][1], S.hsb), o.swatches[i][0]); });
    draw(); const w = box.offsetWidth, h = box.offsetHeight; box.style.left = cap(r.left - 8, 8, innerWidth - w - 8) + 'px'; box.style.top = (r.bottom + 8 + h > innerHeight - 8 ? Math.max(8, Math.min(innerHeight - h - 8, r.top - h - 8)) : r.bottom + 8) + 'px'; (box.querySelector('[aria-pressed=true]') || sv).focus({ preventScroll: true });
  }
  function close() { if (!box) return; const S = now, b = box; box = now = null; b.remove(); if (S.val !== S.from) S.o.done?.(S.val); S.o.shut?.(); }
  root.HKPick = { open, close, toHex, toHsb, parse, inkOn, get on() { return !!box; } };
  if (root.document) document.addEventListener('pointerdown', e => { if (box && !box.contains(e.target)) close(); }, true);
})(typeof window === 'undefined' ? globalThis : window);
