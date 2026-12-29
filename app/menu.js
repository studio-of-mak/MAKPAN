/* 왼쪽 메뉴의 차례를 바꾼다. 항목은 끌어서 어느 묶음으로든, 묶음은 제목을 끌어서 통째로 옮긴다.
   차례는 책이 아니라 이 기기에 남는다(makpan-menu). 새 버전에서 생긴 탭은 처음 자리의 앞 탭 뒤에 들어간다 */
(function (root) {
  const KEY = 'makpan-menu', NEAR = 5;
  /* base, saved: [[묶음, [탭…]]…]. 없는 이름은 버리고, 저장된 뒤에 생긴 것은 처음 자리 가까이에 넣는다 */
  function merge(base, saved) {
    if (!Array.isArray(saved)) return base.map(([g, l]) => [g, [...l]]);
    const groups = new Set(base.map(b => b[0])), tabs = new Set(base.flatMap(b => b[1])), out = [];
    for (const row of saved) { if (!Array.isArray(row) || !groups.delete(row[0])) continue; out.push([row[0], (Array.isArray(row[1]) ? row[1] : []).filter(t => tabs.delete(t))]); }
    base.forEach(([g], i) => { if (!groups.has(g)) return; const at = g === TAIL ? out.length : i ? out.findIndex(o => o[0] === base[i - 1][0]) : -1; out.splice(at + 1, 0, [g, []]); });
    for (const [g, l] of base) l.forEach((t, i) => { if (!tabs.has(t)) return; const prev = l[i - 1], row = out.find(o => prev && o[1].includes(prev)) || out.find(o => o[0] === g); row[1].splice(prev && row[1].includes(prev) ? row[1].indexOf(prev) + 1 : 0, 0, t); });
    return out;
  }
  /* 인쇄 묶음의 차례는 막이 정했다. 전에 차례를 바꿔 저장한 기기에서도 한 번은 이 차례로 놓고, 다른 묶음으로 옮긴 항목은 그대로 둔다 */
  const PRESS = ['인쇄', ['body', 'fx', 'stock', 'spot', 'riso', 'check', 'view3d', 'spec']], ONCE = KEY + '-press';
  /* 공지사항은 늘 맨 아래. 전에 차례를 바꿔 저장한 기기에서도 처음 생길 때 맨 끝에 놓는다 */
  const TAIL = '공지사항';
  const settle = l => l.map(([g, ts]) => g !== PRESS[0] ? [g, [...ts]] : [g, [...PRESS[1].filter(t => ts.includes(t)), ...ts.filter(t => !PRESS[1].includes(t))]]);
  function start(box, { say = () => {} } = {}) {
    const doc = box.ownerDocument, groups = () => [...box.querySelectorAll('.grpm')], items = g => [...g.querySelectorAll('label')], tab = l => l.querySelector('input').value, name = g => g.dataset.menu, label = l => l.textContent.trim();
    for (const g of groups()) { g.dataset.menu = g.querySelector('h2').textContent; g.querySelector('h2').tabIndex = 0; g.querySelector('h2').title = '끌어서 묶음의 차례를 바꿉니다'; }
    const read = () => groups().map(g => [name(g), items(g).map(tab)]);
    for (const [g, ts] of settle(read())) { const e = groups().find(x => name(x) === g); for (const t of ts) e.append(box.querySelector(`input[value="${CSS.escape(t)}"]`).closest('label')); }
    const base = read(), same = () => JSON.stringify(read()) === JSON.stringify(base);
    const css = doc.createElement('style'); css.textContent = `#menureset{display:none}#mode label,.grpm h2{-webkit-user-select:none;user-select:none}
@media(min-width:1001px){.grpm h2{cursor:grab}.grpm h2:focus-visible{outline:2px solid #39ff14;outline-offset:-2px;border-radius:6px}.grpm:not(:has(label)){padding-bottom:16px}[data-menudrag],[data-menudrag] *{cursor:grabbing!important}[data-menudrag] #mode label:not(.menuon):hover::before{background:none}.menuon{opacity:.45}#mode label.menuon::before{background:#39ff1433!important}.grpm.menuon{outline:1px solid #39ff14;outline-offset:-3px;border-radius:12px}#menureset:not([hidden]){display:block;margin:10px 18px 4px;padding:4px 0;color:var(--mute);font-size:12px;text-align:left;text-decoration:underline;text-underline-offset:3px}#menureset:hover{color:var(--ink)}}`; doc.head.append(css);
    const back = doc.createElement('button'); back.type = 'button'; back.id = 'menureset'; back.textContent = '메뉴 처음 차례로'; box.after(back);
    const apply = l => { for (const [g, ts] of l) { const e = groups().find(x => name(x) === g); box.append(e); for (const t of ts) e.append(box.querySelector(`input[value="${CSS.escape(t)}"]`).closest('label')); } back.hidden = same(); };
    const save = () => { back.hidden = same(); try { if (same()) localStorage.removeItem(KEY); else localStorage[KEY] = JSON.stringify(read()); } catch { say('메뉴 차례를 저장하지 못했습니다. 이 기기의 저장 공간을 확인해 주세요.'); } };
    let saved = null; try { saved = JSON.parse(localStorage[KEY] || 'null'); } catch { } let l = merge(base, saved); try { if (!localStorage[ONCE]) { l = settle(l); localStorage[ONCE] = '1'; if (saved) localStorage[KEY] = JSON.stringify(l); } } catch { } apply(l);
    back.onclick = () => { apply(base); save(); say('메뉴를 처음 차례로 되돌렸습니다.'); };
    /* 끄는 동안 메뉴가 바로 자리를 바꾼다. 놓으면 저장하고, Esc를 누르면 끌기 전으로 돌아간다 */
    let d = null, eat = false;
    const put = y => {
      if (d.group) { const next = groups().filter(g => g !== d.el).find(g => { const r = g.getBoundingClientRect(); return y < r.top + r.height / 2; }); if (next ? d.el.nextElementSibling !== next : box.lastElementChild !== d.el) next ? next.before(d.el) : box.append(d.el); return; }
      const gs = groups(), g = [...gs].reverse().find(q => y >= q.getBoundingClientRect().top) || gs[0], next = items(g).filter(l => l !== d.el).find(l => { const r = l.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (next ? d.el.nextElementSibling !== next : g.lastElementChild !== d.el) next ? next.before(d.el) : g.append(d.el);
    };
    const end = keep => { if (!d) return; const was = d; d = null; if (!was.on) return; was.el.classList.remove('menuon'); delete doc.documentElement.dataset.menudrag; if (keep) save(); else apply(was.before); };
    box.addEventListener('pointerdown', e => { eat = false; if (e.button || !e.isPrimary || e.pointerType === 'touch' || !root.matchMedia('(min-width:1001px)').matches) return; const h = e.target.closest('.grpm h2'), l = e.target.closest('label'); if (h || l) d = { el: h ? h.parentElement : l, group: !!h, y: e.clientY, before: read(), id: e.pointerId }; });
    doc.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; if (!(e.buttons & 1)) return end(true); if (!d.on) { if (Math.abs(e.clientY - d.y) < NEAR) return; d.on = eat = true; d.el.classList.add('menuon'); doc.documentElement.dataset.menudrag = ''; } e.preventDefault(); const r = box.getBoundingClientRect(); if (e.clientY > r.bottom - 24) box.scrollTop += 8; else if (e.clientY < r.top + 24) box.scrollTop -= 8; put(e.clientY); });
    doc.addEventListener('pointerup', () => { end(true); setTimeout(() => { eat = false; }); }); doc.addEventListener('pointercancel', () => end(false));
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && d?.on) { e.preventDefault(); e.stopPropagation(); end(false); } }, true);
    box.addEventListener('click', e => { if (eat) { eat = false; e.preventDefault(); e.stopPropagation(); } }, true); box.addEventListener('dragstart', e => e.preventDefault());
    /* 키보드: ⌥↑ ⌥↓ */
    box.addEventListener('keydown', e => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; const up = e.key === 'ArrowUp', h = e.target.closest('h2'), el = h ? h.parentElement : e.target.closest('label'); if (!el) return; e.preventDefault(); e.stopPropagation();
      const to = up ? el.previousElementSibling : el.nextElementSibling, g = el.parentElement;
      if (h) { if (!to) return; up ? to.before(el) : to.after(el); } else if (to?.matches('label')) up ? to.before(el) : to.after(el); else { const n = up ? g.previousElementSibling : g.nextElementSibling; if (!n) return; up ? n.append(el) : n.querySelector('h2').after(el); }
      save(); e.target.focus(); say(`‘${h ? name(el) : label(el)}’${h ? ' 묶음' : ''}을 옮겼습니다.`.replace(/([가-힣])’을/, (m, c) => (c.charCodeAt(0) - 44032) % 28 ? m : `${c}’를`));
    });
    return { read, base };
  }
  const api = { merge, settle, start }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.HKMenu = api;
})(typeof window !== 'undefined' ? window : globalThis);
