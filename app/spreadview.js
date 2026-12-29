/* 펼쳐 보기: 조판이 끝난 책의 모든 펼침면을 넓은 판에 늘어놓는다. 휠로 확대하고, 끌어서 옮기고, 고른 쪽만 인쇄한다.
   판의 길이 단위는 100%에서의 화소이고 1mm = PX. 쪽 그림은 화면 가까이 온 것만 그린다.
   c: app.js가 넘기는 것들. 아래에서 c.로 부르는 것이 전부다 */
function HKSpreadView(c) {
  const PX = 96 / 25.4, { $, esc, K } = c, css = document.createElement('style'); css.textContent = `
[data-tab=spread] #ticket{background:#0c0c0ef5}#sppane{position:relative;overflow:hidden;padding:0!important}#sppane>*{max-width:none}#sb{position:absolute;inset:0;overflow:hidden;touch-action:none;outline:0;user-select:none;-webkit-user-select:none;background:#000 radial-gradient(circle at 1px 1px,#ffffff2e 1px,#0000 1.4px)}#sb.hand{cursor:grab}#sb.hand.busy{cursor:grabbing}#sb.hand #sbworld{pointer-events:none}#sbworld{position:absolute;left:0;top:0;transform-origin:0 0}
.spp{position:absolute;display:block;padding:0;border-radius:0;text-align:left;cursor:default}.spp:focus-visible{outline:0}.spim{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:#fff}.spp.R .spim::after{content:"";position:absolute;inset:0 auto 0 0;border-left:calc(var(--iz)*1px) solid #0002}.bare .spim{background:#1b1b1d;box-shadow:inset 0 0 0 calc(var(--iz)*1px) #ffffff2b}.spim em{padding:0 6px;font-style:normal;font-size:min(calc(var(--iz)*12px),42px);color:var(--mute);text-align:center}.spim img{position:absolute;max-width:none;pointer-events:none}.bare .spg path{display:none}.spg,.spsl{position:absolute;z-index:2;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.spp.chosen{z-index:3}.spp.chosen::after{content:"";position:absolute;z-index:4;inset:calc(var(--iz)*-1px);border:calc(var(--iz)*2.5px) solid #39ff14;pointer-events:none}.spp:focus-visible::after{content:"";position:absolute;z-index:4;inset:0;border:calc(var(--iz)*1.5px) dashed #39ff14}.spcap{position:absolute;left:0;top:100%;display:flex;align-items:baseline;gap:.5em;width:100%;padding:.35em .5em 0 0;box-sizing:border-box;font-size:min(calc(var(--iz)*12.5px),var(--cap));line-height:1.35;color:#a8a8a8;overflow:hidden;white-space:nowrap}.spcap b{color:#fff;font-weight:600}.spcap i{font-style:normal}.spcap span{overflow:hidden;text-overflow:ellipsis}.tiny .spcap span,.tiny .spim em{display:none}
#spins{position:absolute;z-index:6;background:#39ff14;border-radius:99px;pointer-events:none}#sbnet{position:absolute;z-index:4;border:1.5px solid #39ff14;background:#39ff1420;pointer-events:none}#sbtip{position:absolute;z-index:7;padding:5px 11px;border-radius:99px;background:#39ff14;color:#000;font-size:13px;font-weight:600;pointer-events:none;white-space:nowrap}:is(#spins,#sbnet,#sbtip)[hidden]{display:none}
#sbname{left:14px;top:16px;align-items:baseline;gap:10px;padding:9px 16px;pointer-events:none}#sbname h2{margin:0;font-size:15px;font-weight:700}#sbname small{color:var(--mute);font-size:13px}#sbtools{left:50%;bottom:74px;transform:translateX(-50%);padding:5px;gap:2px}#sbtools i,#sbview i{width:1px;margin:9px 4px;background:var(--line)}#sbtools button{display:grid;justify-items:center;gap:3px;min-width:54px;padding:8px 6px 6px;border-radius:10px;font-size:12px;white-space:nowrap}#sbtools button:hover{background:#ffffff1f}#sbtools svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}#sbtools [aria-pressed=true]{background:var(--sel)!important;font-weight:600}
#sbview{right:14px;top:16px;padding:4px;gap:2px}#sbview button{height:34px;min-width:34px;padding:0 11px;border-radius:10px;font-size:13px;white-space:nowrap}#sbview button:hover{background:#ffffff1f}#sbz{min-width:56px!important;padding:0!important;font-variant-numeric:tabular-nums}#sbview label{display:flex;align-items:center;gap:6px;padding:0 6px 0 10px;color:var(--mute);font-size:13px}#sbview select{min-height:34px;color:var(--ink)}
#spbar{left:50%;bottom:148px;transform:translateX(-50%);z-index:6;align-items:center;gap:4px;padding:5px 6px 5px 16px;white-space:nowrap}#spbar[hidden]{display:none}#spbar b{margin-right:8px;font-size:14px}#spbar button{height:36px;padding:0 12px;border-radius:10px;font-size:13px}#spbar button:hover{background:#ffffff1f}#spbar button.ol{margin:0 4px;box-shadow:inset 0 0 0 1.5px var(--pt);color:var(--pt);font-weight:600}#spbar button.ol:hover{background:#39ff141f}#spbar label{display:flex;align-items:center;gap:8px;color:var(--mute);font-size:13px}#spbar .pr{background:#39ff14;color:#000;font-weight:650}#spbar .pr:hover{background:#6bff4d}
#prbox{width:min(960px,94vw);padding:0;overflow:hidden}#prbox .oh,#prbox .of{padding:16px 22px}#prbox .prb{display:grid;grid-template-columns:minmax(0,1fr) 290px;min-height:min(56vh,520px)}#prview{display:grid;place-items:center;gap:16px;overflow:auto;max-height:62vh;padding:26px;background:#0c0c0e}#prview svg{display:block;max-width:100%;height:min(48vh,440px);background:#fff;box-shadow:0 6px 30px #000}#prview.many{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));grid-auto-rows:max-content;align-content:start}#prview p{grid-column:1/-1}#prview.many svg{width:100%;height:auto}#prview.bare svg>rect{display:none}#prset{display:grid;align-content:start;gap:16px;padding:22px}#prset>label:not(.check){display:grid;gap:7px;color:var(--mute);font-size:13px}#prset select{min-height:40px;padding:0 12px;border-radius:10px;background-color:var(--card);color:var(--ink);font-size:14px}#prgo{height:42px;padding:0 30px;border-radius:99px;background:#39ff14;color:#000;font-weight:700;font-size:15px}#prgo:disabled{opacity:.4}
@media(max-width:1000px){#sppane{flex:none;height:calc(100dvh - 190px);min-height:460px}#sbname{display:none}#sbview{left:8px;right:auto;top:8px;max-width:calc(100% - 16px);overflow:auto hidden}#sbview>*{flex:none}#sbtools{bottom:8px}#spbar{bottom:80px;max-width:calc(100% - 16px);overflow:auto hidden}#spbar>*{flex:none}#prbox .prb{grid-template-columns:1fr}}`; document.head.append(css);
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, pane = $('sppane');
  pane.innerHTML = `<div id="sb" tabindex="-1"><div id="sbworld"><div id="sbgrid"></div><div id="spins" hidden></div></div><div id="sbnet" hidden></div><div id="sbtip" hidden></div></div>
<div class="bdui" id="sbname"><h2>펼쳐 보기</h2><small id="spsum"></small></div>
<div class="bdui" id="sbview"><button type="button" data-v="out" aria-label="작게">−</button><button type="button" id="sbz" data-v="one" title="실제 크기 (1)"></button><button type="button" data-v="in" aria-label="크게">+</button><button type="button" data-v="all" title="전체 보기 (0)">전체 보기</button><i></i><label>한 줄에<select id="spcols" aria-label="한 줄에 놓을 펼침면">${[[0, '자동'], ...[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map(n => [n, n + '개'])].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label></div>
<div class="bdui" id="spbar" hidden></div>
<div class="bdui" id="sbtools" role="toolbar" aria-label="도구"><button type="button" data-t="pick" title="선택 (V)">${svg('M6 3l12 9-6 1 3.5 6.5-2.6 1.3L9.5 14 6 17.5z')}선택</button><button type="button" data-t="hand" title="밀기 (Space)">${svg('M8 12V6a1.5 1.5 0 013 0v5-6.5a1.5 1.5 0 013 0V11 6.500a1.500 1.500 0 013 0V15c0 3.500-2.500 6-5.500 6-3 0-4.500-1.500-6-4l-1.500-3c-.8-1.600 1-2.600 2-1.300z')}밀기</button><i></i><button type="button" data-t="guide" title="마스터의 글 상자와 안내선 (G)">${svg('M4 4h16v16H4zM8 4v16M4 8h16')}안내선</button><button type="button" data-t="print" title="고른 쪽 인쇄 (⌘P)">${svg('M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z')}인쇄</button></div>`;
  const box = document.createElement('dialog'); box.id = 'prbox'; box.setAttribute('aria-labelledby', 'prh'); box.innerHTML = '<div class="oh"><h2 id="prh">인쇄</h2><button type="button" class="round" data-q="close" aria-label="닫기">×</button></div><div class="prb"><div id="prview"></div><div id="prset"></div></div><div class="of"><p id="prnote" role="status"></p><button type="button" class="chip" data-q="pdf">PDF로 저장</button><button type="button" id="prgo" data-q="go">인쇄</button></div>'; document.body.append(box);
  const sb = $('sb'), world = $('sbworld'), G = $('sbgrid'), eye = { x: 0, y: 0, z: .2, of: '' }; let hand = false, space = false, deed = null, anchor = 0, watch = null, late = 0, lay = null, was = '';
  const touches = new Map();

  /* ---------- 놓기 ---------- */
  function place() {
    const l = c.spreads(), { w, h } = c.size(), W = w * PX, H = h * PX, gx = Math.max(60, W * .22), gy = Math.max(70, H * .2), n = l.length, vw = Math.max(200, sb.clientWidth - 60), vh = Math.max(200, sb.clientHeight - 240); let cols = +c.st.spcols || 0;
    if (!cols) { let best = 0; for (let k = 1; k <= n; k++) { const r = Math.ceil(n / k), z = Math.min(vw / (k * (2 * W + gx) - gx), vh / (r * (H + gy) - gy)); if (z > best) { best = z; cols = k; } } }
    cols = Math.min(cols, n); const at = new Map(); l.forEach((q, k) => q.forEach((i, s) => { if (i !== null) at.set(i, { x: (k % cols) * (2 * W + gx) + s * W, y: Math.floor(k / cols) * (H + gy), s, k }); }));
    return { l, W, H, w, h, gx, gy, cols, at, full: [cols * (2 * W + gx) - gx, Math.ceil(n / cols) * (H + gy) - gy + 40] };
  }
  function draw() {
    if (!c.on()) return; lay = place(); const { l, at, W, H, w, h } = lay, grid = c.grid(), picks = c.picks(); $('spcols').value = c.st.spcols || 0; $('spsum').textContent = `${grid.length}쪽, 펼침면 ${l.length}개`; world.style.setProperty('--cap', lay.gy * .5 + 'px');
    G.innerHTML = [...at].map(([i, p]) => { const g = grid[i], it = g.own?.item, head = it && (!g.own.k || !i || grid[i - 1].own?.item !== it), m = it && K.masterOf(c.book(), it, g.own.k), has = c.full(i), what = it ? it.name || K.TYPES[it.type][1] : g.f === null ? '채움 빈 쪽' : g.no ? '' : '빈 쪽', L = m ? K.letter(c.book(), m) + (m.over ? '*' : '') : '';
      return `<button type="button" class="spp ${p.s ? 'R' : 'L'}${has ? '' : ' bare'}${picks.has(i) ? ' chosen' : ''}" data-p="${i}" style="left:${p.x}px;top:${p.y}px;width:${W}px;height:${H}px" aria-pressed="${picks.has(i)}" aria-label="${c.name(i)}쪽, ${esc(what)}${m ? `, 마스터 ${L}` : ''}"><span class="spim" data-no="${has ? g.no : 0}">${has ? '' : `<em>${esc(what)}</em>`}</span>${c.st.spguide ? c.guides(i, w, h) : ''}${c.over(i, w, h)}<span class="spcap"><b>${esc(c.name(i))}</b>${m ? `<i>${L}</i>` : ''}${head ? `<span>${esc(it.name)}</span>` : ''}</span></button>`; }).join('');
    const key = `${c.book().id}/${lay.cols}/${w}/${h}`; if (sb.clientWidth && was !== key) { was = key; all(); } else look(); pics(); tools(); bar();
  }
  /* 보이는 크기에 맞는 그림을 그린다. 확대하면 더 촘촘한 그림으로 갈아 끼운다 */
  function pics() {
    watch?.disconnect(); watch = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; const el = e.target, no = +el.dataset.no, px = lay.H * eye.z * devicePixelRatio, own = watch; own.unobserve(el); const [im, p] = await c.thumb(no, Math.max(px, lay.W * eye.z * devicePixelRatio)); if (!im || !p || !el.isConnected || own !== watch || el.firstChild?.src === im.url) return; el.innerHTML = `<img alt="" src="${im.url}" style="width:${im.w / p.w * 100}%;height:${im.h / p.h * 100}%;left:${-(im.w - p.w) / 2 / p.w * 100}%;top:${-(im.h - p.h) / 2 / p.h * 100}%">`; }), { root: sb, rootMargin: '300px' });
    G.querySelectorAll('.spim').forEach(el => { if (+el.dataset.no) watch.observe(el); });
  }

  /* ---------- 보기 ---------- */
  function look() { world.style.transform = `translate(${eye.x}px,${eye.y}px) scale(${eye.z})`; const iz = 1 / eye.z; if (look.iz !== iz) { look.iz = iz; world.style.setProperty('--iz', iz); G.classList.toggle('tiny', lay ? lay.W * eye.z < 70 : false); } const g = 28 * Math.min(1.6, Math.max(.7, eye.z * 3)); sb.style.backgroundSize = `${g}px ${g}px`; sb.style.backgroundPosition = `${eye.x}px ${eye.y}px`; $('sbz').textContent = Math.round(eye.z * 100) + '%'; }
  const sharpen = () => { clearTimeout(late); late = setTimeout(pics, 180); };
  function zoom(z, x = sb.clientWidth / 2, y = sb.clientHeight / 2) { z = Math.min(6, Math.max(.02, z)); eye.x = x - (x - eye.x) * z / eye.z; eye.y = y - (y - eye.y) * z / eye.z; eye.z = z; look(); sharpen(); }
  function lookAt(x, y, w, h, most = 1) { const X = 30, T = 76, B = innerWidth > 1000 ? 158 : 100, vw = sb.clientWidth - 2 * X, vh = sb.clientHeight - T - B; eye.z = Math.max(.02, Math.min(most, vw / w, vh / h)); eye.x = X + (vw - w * eye.z) / 2 - x * eye.z; eye.y = T + Math.max(0, (vh - h * eye.z) / 2) - y * eye.z; look(); sharpen(); }
  /* 자동이 아니면 폭에 맞추고 위에서부터 보인다 */
  function all() { const [w, h] = lay.full; if (+c.st.spcols) lookAt(0, 0, w, Math.min(h, w * (sb.clientHeight - 234) / Math.max(1, sb.clientWidth - 60))); else lookAt(0, 0, w, h); }
  const spot = e => { const r = sb.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, onto = ([x, y]) => [(x - eye.x) / eye.z, (y - eye.y) / eye.z];
  sb.addEventListener('wheel', e => { e.preventDefault(); if (deed) return; const u = e.deltaMode ? 16 : 1, dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    if (e.ctrlKey || e.metaKey) zoom(eye.z * Math.exp(-Math.max(-30, Math.min(30, e.deltaY * u)) * .01), ...spot(e)); else if (e.shiftKey || Math.abs(dx) > Math.abs(e.deltaY)) { eye.x -= dx * u; look(); } else zoom(eye.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .0028), ...spot(e)); }, { passive: false });
  sb.addEventListener('scroll', () => { if (sb.scrollLeft || sb.scrollTop) { eye.x -= sb.scrollLeft; eye.y -= sb.scrollTop; sb.scrollLeft = sb.scrollTop = 0; look(); } });
  function reveal(i) { const p = lay?.at.get(i); if (!p) return; const x = p.x * eye.z + eye.x, y = p.y * eye.z + eye.y, w = lay.W * eye.z, h = lay.H * eye.z; if (x < 10) eye.x += 30 - x; else if (x + w > sb.clientWidth - 10) eye.x -= x + w - sb.clientWidth + 30; if (y < 60) eye.y += 80 - y; else if (y + h > sb.clientHeight - 150) eye.y -= y + h - sb.clientHeight + 170; look(); }
  new ResizeObserver(() => { if (c.on() && sb.clientWidth && lay && !was) draw(); }).observe(sb);

  /* ---------- 손대기 ---------- */
  const set = l => { c.setPicks(new Set(l)); bar(); };
  /* 끌어 온 쪽이 들어갈 자리: 가장 가까운 쪽의 앞이나 뒤 */
  function gapAt([x, y]) {
    let best = null; for (const [i, p] of lay.at) { const dx = Math.max(p.x - x, 0, x - p.x - lay.W), dy = Math.max(p.y - y, 0, y - p.y - lay.H), d = dx + dy * 2; if (!best || d < best.d) best = { d, i, p }; } if (!best) return null;
    const right = x > best.p.x + lay.W / 2, after = c.rtl() ? !right : right, g = c.grid()[best.i]; return { i: best.i, after, to: g.f === null ? null : g.f + (after ? 1 : 0), x: best.p.x + (right ? lay.W : 0), y: best.p.y };
  }
  function stop() { deed = null; $('spins').hidden = $('sbnet').hidden = $('sbtip').hidden = true; sb.classList.remove('busy'); }
  sb.addEventListener('pointerdown', e => {
    const at = spot(e), p = e.target.closest('.spp')?.dataset.p; if (e.pointerType === 'touch') { touches.set(e.pointerId, at); if (touches.size === 2) { const [a, b] = [...touches.values()]; stop(); deed = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: eye.z }; return; } }
    if (e.button > 1 || deed) return; if (/INPUT|SELECT/.test(document.activeElement?.tagName)) document.activeElement.blur(); try { sb.setPointerCapture(e.pointerId); } catch {} sb.focus({ preventScroll: true });
    if (e.button === 1 || hand || space) { e.preventDefault(); deed = { k: 'pan', at, x: eye.x, y: eye.y }; sb.classList.add('busy'); return; }
    const sl = e.target.closest('[data-slip]')?.dataset.slip; deed = p !== undefined ? { sl,  k: e.pointerType === 'touch' ? 'tap' : 'page', i: +p, at, x: eye.x, y: eye.y, on: false } : e.pointerType === 'touch' ? { k: 'pan', at, x: eye.x, y: eye.y, clear: true } : { k: 'net', at, from: onto(at), had: e.shiftKey ? [...c.picks()] : [] };
  });
  sb.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, spot(e)); const a = deed; if (!a) return; const at = spot(e);
    if (a.k === 'pinch') { const [p, q] = [...touches.values()]; if (q) zoom(a.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / a.d, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; }
    const far = Math.hypot(at[0] - a.at[0], at[1] - a.at[1]) > 4; if (!a.on && !far) return; a.on = true;
    if (a.k === 'pan' || a.k === 'tap') { eye.x = a.x + at[0] - a.at[0]; eye.y = a.y + at[1] - a.at[1]; look(); }
    if (a.k === 'net') { const [x, y] = onto(at), X = Math.min(x, a.from[0]), Y = Math.min(y, a.from[1]), R = Math.max(x, a.from[0]), D = Math.max(y, a.from[1]); Object.assign($('sbnet').style, { left: X * eye.z + eye.x + 'px', top: Y * eye.z + eye.y + 'px', width: (R - X) * eye.z + 'px', height: (D - Y) * eye.z + 'px' }); $('sbnet').hidden = false; set([...a.had, ...[...lay.at].filter(([, p]) => p.x < R && p.x + lay.W > X && p.y < D && p.y + lay.H > Y).map(([i]) => i)]); }
    if (a.k === 'page') {
      if (!c.picks().has(a.i)) { set([a.i]); anchor = a.i; } const n = c.picks().size, q = a.gap = gapAt(onto(at)), I = $('spins').style; $('spins').hidden = !q || q.to === null; if (q) { const t = 4 / eye.z; Object.assign(I, { left: q.x - t / 2 + 'px', top: q.y - lay.H * .02 + 'px', width: t + 'px', height: lay.H * 1.04 + 'px' }); }
      $('sbtip').hidden = false; $('sbtip').textContent = n === 1 ? `${c.name(a.i)}쪽 옮기기` : `${n}쪽 옮기기`; Object.assign($('sbtip').style, { left: at[0] + 14 + 'px', top: at[1] + 14 + 'px' });
    }
  });
  const up = e => {
    touches.delete(e.pointerId); const a = deed; if (!a) return; if (a.k === 'pinch') { if (touches.size < 2) stop(); return; } stop(); if (e.type === 'pointercancel') return;
    if ((a.k === 'page' || a.k === 'tap') && !a.on) { const i = a.i; if (a.sl && !e.shiftKey && !e.metaKey && !e.ctrlKey) { set([i]); anchor = i; return c.slip(a.sl); } if (e.shiftKey) { const l = []; for (let k = Math.min(anchor, i); k <= Math.max(anchor, i); k++) l.push(k); set([...c.picks(), ...l]); } else if (e.metaKey || e.ctrlKey) { const s = new Set(c.picks()); if (!s.delete(i)) s.add(i); set(s); anchor = i; } else { set([i]); anchor = i; } return; }
    if (a.k === 'page' && a.gap && a.gap.to !== null) return c.move(a.gap.to); if ((a.k === 'net' || a.clear) && !a.on && !e.shiftKey) set([]);
  };
  sb.addEventListener('pointerup', up); sb.addEventListener('pointercancel', up); sb.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  sb.addEventListener('dblclick', e => { if (hand || space) return; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.spp'); if (t) { set([+t.dataset.p]); const r = t.getBoundingClientRect(); c.at(+t.dataset.p, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]); } });
  sb.addEventListener('click', e => { const p = !e.detail && e.target.closest('.spp')?.dataset.p; if (p) { set([+p]); anchor = +p; } }); // 글쇠로 누른 것
  sb.addEventListener('focusin', e => { const p = e.target.closest?.('.spp:focus-visible')?.dataset.p; if (p) reveal(+p); });

  /* ---------- 도구 ---------- */
  function tools() { sb.classList.toggle('hand', hand || space); $('sbtools').querySelectorAll('[data-t]').forEach(b => { const t = b.dataset.t; if (t !== 'print') b.setAttribute('aria-pressed', t === 'guide' ? !!c.st.spguide : t === 'hand' ? hand || space : !(hand || space)); }); }
  function bar() {
    const picks = c.picks(), n = picks.size, el = $('spbar'), B = c.book(), own = [...picks].map(i => c.grid()[i]?.own).filter(Boolean), ms = new Set(own.map(w => K.masterOf(B, w.item, w.k).id)); el.hidden = !n; G.querySelectorAll('.spp').forEach(p => { const on = picks.has(+p.dataset.p); if (p.classList.contains('chosen') === on) return; p.classList.toggle('chosen', on); p.setAttribute('aria-pressed', on); }); if (!n) return;
    el.innerHTML = `<b>${n === 1 ? esc(c.name([...picks][0])) + '쪽' : n + '쪽 고름'}</b>${own.length ? `<label>마스터<select id="spm"><option value="">기본</option>${B.masters.map(m => `<option value="${m.id}"${ms.size === 1 && ms.has(m.id) ? ' selected' : ''}>${K.letter(B, m)} ${esc(m.name)}</option>`).join('')}</select></label>` : ''}${n === 1 && own.length ? `${own[0].item.text ? '<button type="button" data-a="text">글 고치기</button>' : ''}<button type="button" data-a="master">마스터 열기</button><button type="button" class="ol" data-a="over">${own[0].item.po?.[own[0].k] ? '이 쪽 고친 것 보기' : '이 쪽만 고치기'}</button>` : ''}<button type="button" data-a="plate">인쇄판에서 보기</button><button type="button" data-a="slip">뒤에 삽지</button>${n === 1 ? '<button type="button" class="pr" data-a="print1">이 쪽 인쇄</button><button type="button" class="pr" data-a="print2">펼침면 인쇄</button>' : '<button type="button" class="pr" data-a="print1">고른 쪽 인쇄</button>'}<button type="button" data-a="none" aria-label="고르기 풀기">×</button>`;
  }
  $('spbar').addEventListener('click', e => { const a = e.target.dataset.a; if (!a) return; if (a === 'none') return set([]); if (a === 'print1' || a === 'print2') return print(a === 'print2' ? 'two' : 'one'); c.act(a); });
  $('spbar').addEventListener('change', e => { e.stopPropagation(); c.master(e.target.value); });
  $('sbtools').addEventListener('click', e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'pick' || t === 'hand') { hand = t === 'hand'; tools(); } if (t === 'guide') { c.st.spguide = !c.st.spguide; c.keep(); draw(); } if (t === 'print') print(); });
  $('sbview').addEventListener('click', e => { const v = e.target.dataset.v; if (v === 'in') zoom(eye.z * 1.25); if (v === 'out') zoom(eye.z / 1.25); if (v === 'one') zoom(1); if (v === 'all') all(); });
  $('spcols').addEventListener('change', e => { e.stopPropagation(); c.st.spcols = +e.target.value; e.target.blur(); c.keep(); was = ''; draw(); });
  function key(e) {
    const k = e.code === 'Space' ? ' ' : /^Key/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key, cmd = e.metaKey || e.ctrlKey, n = c.grid().length;
    if (cmd && k === 'p') return print(), true; if (cmd && k === 'a') return set(c.grid().keys()), true; if (cmd && (e.key === '=' || e.key === '+')) return zoom(eye.z * 1.25), true; if (cmd && e.key === '-') return zoom(eye.z / 1.25), true; if (cmd && e.key === '0') return all(), true; if (cmd) return false;
    if (e.key === 'Escape') { if (deed) return stop(), true; if (c.picks().size) return set([]), true; return false; }
    if (k === ' ' && !(e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))) { if (!space) { space = true; tools(); } return true; }
    if (e.key === '+' || e.key === '=') return zoom(eye.z * 1.25), true; if (e.key === '-') return zoom(eye.z / 1.25), true; if (e.key === '0') return all(), true; if (e.key === '1') return zoom(1), true; if (k === 'v' || k === 'h') { hand = k === 'h'; tools(); return true; } if (k === 'g') { $('sbtools').querySelector('[data-t=guide]').click(); return true; }
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2 * lay.cols, ArrowDown: 2 * lay.cols }[e.key]; if (!d || /radio/.test(e.target.type) || !n) return false; if (e.altKey) return c.shift(e.key, d), true; const flat = Math.abs(d) === 1, i = Math.min(n - 1, Math.max(0, c.picks().size ? anchor + (c.rtl() && flat ? -d : d) : 0)); set(e.shiftKey ? [...c.picks(), i] : [i]); anchor = i; reveal(i); return true;
  }
  addEventListener('keyup', e => { if (e.code === 'Space' && space) { space = false; tools(); } }); addEventListener('blur', () => { touches.clear(); if (space) { space = false; tools(); } });

  /* ---------- 고른 쪽만 인쇄 ---------- */
  const PAPER = [['A4', 210, 297], ['A3', 297, 420], ['A5', 148, 210], ['B4', 257, 364], ['B5', 182, 257], ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6], ['Tabloid', 279.4, 431.8]], how = { unit: 'one', paper: 'A4', size: 'real', line: true }; let list = [], turn = 0;
  function sheets() {
    const { w, h } = c.size(), two = how.unit === 'two', at = [...list].sort((a, b) => a - b), rtl = c.rtl();
    /* 펼침면은 한쪽만 골라도 짝까지 함께 */
    const sets = two ? c.spreads().filter(q => q.some(i => at.includes(i))) : at.map(i => [i]), cw = two ? 2 * w : w, own = PAPER.find(p => p[0] === how.paper), fit = (W, H, m) => Math.min((W - 2 * m) / cw, (H - 2 * m) / h);
    let W = cw, H = h, z = 1, big = false; if (own) { const tall = [own[1], own[2]], wide = [own[2], own[1]], zt = fit(...tall, 0), zw = fit(...wide, 0); [W, H] = zw > zt + 1e-6 && !(how.size === 'real' && zt >= 1 - 1e-6) ? wide : tall; const f = Math.max(zt, zw); big = f < 1 - 1e-6; z = how.size === 'real' && !big ? 1 : fit(W, H, 5); }
    return { z, big, W, H, S: sets.map(q => ({ w: W, h: H, texts: [], cells: q.map((i, s) => i === null ? null : { i, x: (W - cw * z) / 2 + (two ? s * w * z : 0), y: (H - h * z) / 2, w: w * z, h: h * z, m: [0, 0, 0, 0], line: how.line && !!own }).filter(Boolean) })) };
  }
  function print(unit) {
    list = [...c.picks()]; if (!list.length) { const [x, y] = onto([sb.clientWidth / 2, sb.clientHeight / 2 - 40]); let b = null; for (const [i, p] of lay.at) { const d = Math.hypot(p.x + lay.W / 2 - x, p.y + lay.H / 2 - y); if (!b || d < b.d) b = { d, i }; } if (!b) return; set([b.i]); anchor = b.i; list = [b.i]; unit ||= 'one'; }
    if (unit) how.unit = unit; if (!box.open) box.showModal(); form();
  }
  async function form() {
    const my = ++turn, { S, z, big, W, H } = sheets(), o = (l, v) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join(''), { w, h } = c.size(), n = list.length, back = document.activeElement?.dataset?.k;
    $('prset').innerHTML = `<label>인쇄할 것<select data-k="unit">${o(n > 1 ? [['one', `고른 ${n}쪽을 한 장에 하나씩`], ['two', '고른 쪽의 펼침면']] : [['one', `${c.name(list[0])}쪽만`], ['two', '이 펼침면']], how.unit)}</select></label><label>종이<select data-k="paper">${o([...PAPER.map(p => [p[0], `${p[0]} (${p[1]}×${p[2]}mm)`]), ['own', '쪽 크기 그대로']], how.paper)}</select></label>${how.paper === 'own' ? '' : `<label>크기<select data-k="size">${o([['real', '실제 크기'], ['fit', '종이에 맞추기']], big ? 'fit' : how.size)}</select></label><label class="check"><input type="checkbox" data-k="line"${how.line ? ' checked' : ''}>재단할 자리에 가는 선</label>`}`; if (back) $('prset').querySelector(`[data-k=${back}]`)?.focus();
    const bits = [`종이 ${S.length}장`, how.paper === 'own' ? `${Math.round(W * 10) / 10}×${Math.round(H * 10) / 10}mm` : `${how.paper} ${W > H ? '가로' : '세로'}`, big && how.size === 'real' ? `실제 크기가 종이보다 커서 ${Math.round(z * 100)}%로 줄입니다` : Math.abs(z - 1) < .002 ? '실제 크기 100%' : `${Math.round(z * 100)}%`]; $('prnote').textContent = bits.join(', ') + (Math.abs(z - 1) < .002 ? '. 인쇄 창의 배율도 100%로 두세요.' : '.');
    const V = $('prview'), few = S.slice(0, 6); V.classList.toggle('many', few.length > 1); V.classList.toggle('bare', !how.line || how.paper === 'own'); const pics = await Promise.all(few.map(s => c.sheet(s, (few.length > 1 ? 200 : 440) / s.h * devicePixelRatio))); if (my === turn) V.innerHTML = pics.join('') + (S.length > 6 ? `<p>외 ${S.length - 6}장</p>` : '');
  }
  box.addEventListener('change', e => { e.stopPropagation(); const k = e.target.dataset.k; how[k] = k === 'line' ? e.target.checked : e.target.value; form(); });
  box.addEventListener('keydown', e => { e.stopPropagation(); if ((e.metaKey || e.ctrlKey) && e.code === 'KeyP') { e.preventDefault(); $('prgo').click(); } });
  box.addEventListener('click', async e => {
    const q = e.target.dataset.q; if (q === 'close') return box.close(); if (q !== 'go' && q !== 'pdf') return; const b = [...box.querySelectorAll('.of button')], { S } = sheets(), say = t => { $('prnote').textContent = t; }, names = list.map(c.name); b.forEach(x => { x.disabled = true; });
    try { if (q === 'go') await c.print(S, say, S.length > 20 ? 200 : 300, () => box.close()); else say(await c.pdf(S, `${how.unit === 'two' ? '펼침면' : '쪽'}_${names.length > 3 ? `${names[0]}외${names.length - 1}` : names.join('-')}`) ? '저장했습니다.' : '저장하지 않았습니다.'); }
    catch (err) { console.error(err); say('만들지 못했습니다. 다시 눌러 주세요.'); } b.forEach(x => { x.disabled = false; });
  });
  return { draw, bar, key, busy: () => !!deed };
}
