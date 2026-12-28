/* 교정 메모. 펼친 쪽의 한 자리에 메모를 꽂고 1교, 2교, 3교로 나누어 본다.
   책에는 B.proof = { list: [{ id, t 쪽 이름표, x, y 재단 크기에 대한 자리(0–1), text, r 몇 교, n 그 교에서의 번호, done, near 가까운 본문 글 }] }로 남는다.
   쪽이 없어지면 t가 빈 글이 되고 메모는 지우지 않는다. 쪽을 늘리거나 빼면 book.js의 carry가 메모도 옮긴다 */
(function (root) {
  const ROUNDS = [1, 2, 3], MAX = 5000, isTok = t => Number.isInteger(t) ? t > 0 : typeof t === 'string' && /^[a-z0-9]{1,12}:\d{1,4}$/.test(t);
  const unit = v => Number.isFinite(v) ? Math.max(0, Math.min(1, Math.round(v * 1e4) / 1e4)) : .5, newId = () => Math.random().toString(36).slice(2, 9), nextNo = (list, r) => list.reduce((a, m) => m.r === r ? Math.max(a, m.n) : a, 0) + 1;
  function clean(x) {
    const ids = new Set(), list = [];
    for (const m of (Array.isArray(x?.list) ? x.list : []).slice(0, MAX)) {
      if (typeof m?.text !== 'string' || !m.text.trim()) continue; const r = ROUNDS.includes(m.r) ? m.r : 1; let id = /^[a-z0-9]{1,12}$/.test(m.id) ? m.id : newId(); while (ids.has(id)) id = newId(); ids.add(id);
      list.push({ id, t: isTok(m.t) ? m.t : '', x: unit(m.x), y: unit(m.y), text: m.text.slice(0, 4000), r, n: Number.isInteger(m.n) && m.n > 0 && m.n < 1e6 && !list.some(q => q.r === r && q.n === m.n) ? m.n : nextNo(list, r), done: !!m.done, near: typeof m.near === 'string' ? m.near.slice(0, 80) : '' });
    }
    return { list };
  }
  /* go(이름표) → 새 이름표, 없어졌으면 null */
  const carry = (p, go) => { for (const m of p?.list || []) if (m.t) m.t = go(m.t) ?? ''; };
  /* 쪽 순서, 같은 쪽에서는 위에서 아래로. 쪽을 찾지 못한 메모는 맨 뒤 */
  const order = (list, at) => { const i = m => at(m) ?? Infinity; return [...list].sort((a, b) => (i(a) === i(b) ? 0 : i(a) - i(b)) || a.y - b.y || a.x - b.x || a.n - b.n); };
  const spot = m => { const v = ['위', '가운데', '아래'][Math.min(2, Math.floor(m.y * 3))], h = ['왼쪽', '가운데', '오른쪽'][Math.min(2, Math.floor(m.x * 3))]; return v === '가운데' && h === '가운데' ? '한가운데' : h === '가운데' ? `가운데 ${v}` : v === '가운데' ? `${h} 가운데` : `${h} ${v}`; };
  /* 메모 목록 글. at(m) → 자리 번호, page(m) → '12쪽'. all이면 처리한 것도 싣는다 */
  function text(list, { title, r, at, page, all }) {
    const line = m => `- ${at(m) === undefined ? '쪽을 찾지 못함' : `${page(m)} ${spot(m)}`} (${m.n}번)${m.near ? ` ‘${m.near}’` : ''}\n  ${m.text.trim().split('\n').join('\n  ')}`, part = (name, l) => l.length ? ['', `[${name}] ${l.length}개`, ...order(l, at).map(line)] : [];
    const mine = list.filter(m => m.r === r), left = mine.filter(m => !m.done), done = mine.filter(m => m.done), out = [`${title} 교정 메모`, `${r}교: 남은 메모 ${left.length}개, 처리한 메모 ${done.length}개`, ...part(`${r}교에서 남은 메모`, left)];
    for (const q of ROUNDS) if (q < r) out.push(...part(`${q}교에서 넘어온 메모`, list.filter(m => m.r === q && !m.done)));
    if (all) out.push(...part(`${r}교에서 처리한 메모`, done)); return out.join('\n') + '\n';
  }
  const api = { ROUNDS, clean, carry, order, spot, text, nextNo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKProof = api;
  if (!root.HKPlug) return;

  /* ---------- 화면 ---------- */
  let book = '', r = 1, all = true, pos = 0, sel = '', draft = null, shape = '', listed = '', drag = null, moved = false;
  const at = A => m => m.t ? A.spots.get(m.t) : undefined, name = (A, i) => `${A.pageName(i)}쪽`;
  /* 펼침면마다 자리 번호 둘. 낱장은 한 쪽씩 */
  function spreads(A) {
    const n = A.grid.length, out = [[null, 0]]; if (A.st.binding === 'nup') return A.grid.map((_, i) => [i]); for (let i = 1; i < n; i += 2) out.push([i, i + 1 < n ? i + 1 : null]);
    return A.st.direction === 'rtl' ? out.map(([a, b]) => [b, a]) : out;
  }
  /* 꽂은 자리에서 가장 가까운 줄. 글이 밀려 자리가 달라져도 알아볼 수 있게 메모와 함께 적어 둔다 */
  function near(A, i, x, y) {
    const o = A.grid[i]?.own, W = A.jobs.body, s = W.src[(A.grid[i]?.no || 1) - 1]; if (!o || !W.isSample || !s) return ''; const lines = A.laid.get(o.item.id)?.pages[o.k]?.lines; if (!lines?.length) return '';
    const F = A.T.areas(A.K.masterOf(A.B, o.item, o.k), A.sideOf(i), s.w); let best = null, far = 8; // 8mm보다 멀면 글이 아니라 빈 곳을 가리킨 것
    for (const l of lines) { const f = F[l.f]; if (!f) continue; const X = x * s.w, dx = Math.max(0, f.x - X, X - f.x - f.w), d = Math.hypot(dx, f.y + l.y - l.size * A.T.PT * .35 - y * s.h); if (d < far) { far = d; best = l; } }
    const t = best ? best.segs.map(q => q.t).join(' ').replace(/\s+/g, ' ').trim() : ''; return t.length > 28 ? t.slice(0, 28) + '…' : t;
  }
  const mine = A => A.B.proof.list.filter(m => m.r === r), seen = A => [...mine(A).filter(m => all || !m.done || m.id === sel), ...(draft ? [draft] : [])];
  function stage(A) {
    const { $, grid, st } = A, W = A.jobs.body, S = spreads(A); pos = Math.max(0, Math.min(pos, S.length - 1)); const q = S[pos], two = q.length > 1, p0 = W.src[(W.list.find(Boolean) || 1) - 1] || A.B, real = q.filter(i => i !== null).sort((a, b) => a - b);
    $('prat').textContent = `${real.map(i => A.pageName(i)).join('–')}쪽`; $('prprev').disabled = !pos; $('prnext').disabled = pos === S.length - 1;
    const key = JSON.stringify([q, real.map(i => [grid[i].no, grid[i].tok, grid[i].own?.item.name]), p0.w, p0.h]);
    if (key !== shape || !$('prspread').firstChild) {
      shape = key; $('prspread').style.setProperty('--ar', p0.w * q.length / p0.h);
      $('prspread').innerHTML = q.map(i => { if (i === null) return '<span class="prno"></span>'; const g = grid[i], has = g.no && (!W.isSample || W.full[g.no - 1]); return `<div class="prpg${two ? ' ' + A.sideOf(i) : ''}${g.tok ? '' : ' prnil'}" data-i="${i}" style="aspect-ratio:${p0.w}/${p0.h}"><span class="primg" data-no="${has ? g.no : 0}"></span>${has ? '' : `<small>${A.esc(g.own?.item.name || '빈 쪽')}</small>`}<span class="prpins"></span></div>`; }).join('');
    }
    $('prspread').querySelectorAll('.primg').forEach(async el => { const no = +el.dataset.no; if (!no) return; const im = await A.thumb(no, Math.max(el.clientWidth, el.clientHeight) * devicePixelRatio); if (im && el.isConnected && +el.dataset.no === no && el._url !== im.url) { el._url = im.url; el.innerHTML = A.trimmed(im, W.src[no - 1]); } });
    pins(A);
  }
  function pins(A) {
    const by = new Map(), f = document.activeElement?.closest?.('.prpin')?.dataset.m; for (const m of seen(A)) { const i = at(A)(m); if (i !== undefined) by.set(i, [...by.get(i) || [], m]); }
    A.$('prspread').querySelectorAll('.prpg').forEach(el => { el.querySelector('.prpins').innerHTML = (by.get(+el.dataset.i) || []).map(m => `<button type="button" class="prpin${m.done ? ' prdone' : ''}${m.id === sel ? ' pron' : ''}" data-m="${m.id}" style="left:${m.x * 100}%;top:${m.y * 100}%" title="${A.esc(m.text || '새 메모')}" aria-label="${m.n}번 메모, ${A.esc(m.text || '새 메모')}">${m.n}</button>`).join(''); });
    if (f) A.$('prspread').querySelector(`[data-m="${f}"]`)?.focus({ preventScroll: true });
  }
  function list(A) {
    const { $, esc } = A, L = order(seen(A), at(A)), M = mine(A), left = M.filter(m => !m.done).length, old = A.B.proof.list.filter(m => m.r < r && !m.done), act = document.activeElement; let html = '', was;
    for (const m of L) {
      const i = at(A)(m); if (i !== was || !html) html += i === undefined ? '<h4>쪽을 찾지 못한 메모</h4>' : `<h4><button type="button" data-go="${i}">${name(A, i)}<small>${esc(A.grid[i].own?.item.name || '')}</small></button></h4>`; was = i;
      html += `<li class="${m.done ? 'prdone' : ''}${m.id === sel ? ' pron' : ''}" data-m="${m.id}"><button type="button" class="prn" data-show="${m.id}" aria-label="${m.n}번 메모 자리 보기">${m.n}</button><textarea id="pr-${m.id}" rows="1" maxlength="4000" placeholder="고칠 내용" aria-label="${m.n}번 메모">${esc(m.text)}</textarea>${m.near ? `<q>${esc(m.near)}</q>` : ''}${m === draft ? '' : `<div class="pra"><label><input type="checkbox" data-done="${m.id}"${m.done ? ' checked' : ''}>처리함</label>${i === undefined ? `<button type="button" class="link" data-put="${m.id}">펼친 쪽에 붙이기</button>` : ''}<select data-r="${m.id}" aria-label="몇 교">${ROUNDS.map(k => `<option value="${k}"${k === m.r ? ' selected' : ''}>${k}교</option>`).join('')}</select><button type="button" class="link" data-del="${m.id}">지우기</button></div>`}</li>`;
    }
    html ||= `<p class="note">${M.length ? '남은 메모가 없습니다.' : `${r}교 메모가 아직 없습니다. 왼쪽 쪽에서 고칠 곳을 누르세요.`}</p>`;
    if (html !== listed || !$('prlist').firstChild) { const id = $('prlist').contains(act) && act.id, c = id && act.selectionStart; listed = html; $('prlist').innerHTML = html; if (id) { const e = $(id); e?.focus({ preventScroll: true }); if (Number.isInteger(c)) e?.setSelectionRange?.(c, c); } }
    $('prsum').innerHTML = M.length ? `남은 메모 <b>${left}</b>개, 처리 ${M.length - left}개` : ''; document.querySelectorAll('[name=prround]').forEach(e => { e.checked = +e.value === r; const n = A.B.proof.list.filter(m => m.r === +e.value && !m.done).length; e.nextElementSibling.textContent = n || ''; }); $('prall').checked = all;
    $('prold').hidden = !old.length; $('prold').innerHTML = old.length ? `<span>앞 교에서 처리하지 않은 메모가 ${old.length}개 있습니다.</span><button type="button" class="link" id="prpull">${r}교로 가져오기</button>` : '';
    $('prsave').disabled = $('prcopy').disabled = !M.length && !old.length;
  }
  function draw(A) {
    if (!A.grid.length || !A.jobs.body.doc) return;
    if (book !== A.B.id) { book = A.B.id; r = Math.max(1, ...A.B.proof.list.map(m => m.r)); pos = 0; sel = ''; draft = null; }
    if (draft && at(A)(draft) === undefined) draft = null; if (sel && !seen(A).some(m => m.id === sel)) sel = ''; stage(A); list(A);
  }
  const show = A => { stage(A); list(A); };
  function open(A) {
    const { $, hint } = A, P = $('p-proof'), S = $('s-proof'), get = id => A.B.proof.list.find(m => m.id === id), save = () => { A.keep(); show(A); }, turn = d => { const n = pos + d; if (n < 0 || n >= spreads(A).length) return; drop(); pos = n; show(A); };
    const drop = () => { if (draft) { if (sel === draft.id) sel = ''; draft = null; } }, go = i => { pos = Math.max(0, spreads(A).findIndex(q => q.includes(i))); };
    const pick = (id, focus) => { if (draft && id !== draft.id) drop(); sel = id; const m = seen(A).find(q => q.id === id), i = m && at(A)(m); if (i !== undefined) go(i); show(A); const e = $('pr-' + id); e?.closest('li').scrollIntoView({ block: 'nearest' }); if (focus) e?.focus({ preventScroll: true }); };
    const where = (el, e) => { const b = el.getBoundingClientRect(); return [unit((e.clientX - b.left) / b.width), unit((e.clientY - b.top) / b.height)]; };
    const place = (m, i, x, y) => Object.assign(m, { t: A.grid[i].tok, x, y, near: near(A, i, x, y) });
    $('prspread').addEventListener('pointerdown', e => { const b = e.target.closest('.prpin'); moved = false; if (!b || e.button) return; drag = { id: b.dataset.m, x: e.clientX, y: e.clientY, el: b, on: false }; b.setPointerCapture(e.pointerId); });
    $('prspread').addEventListener('pointermove', e => {
      if (!drag || !drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return; drag.on = true;
      const over = [...P.querySelectorAll('.prpg:not(.prnil)')].find(p => { const b = p.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; }); if (!over) return;
      const [x, y] = where(over, e); drag.to = [+over.dataset.i, x, y]; if (drag.el.parentNode !== over.querySelector('.prpins')) { over.querySelector('.prpins').append(drag.el); try { drag.el.setPointerCapture(e.pointerId); } catch { } } drag.el.style.left = x * 100 + '%'; drag.el.style.top = y * 100 + '%';
    });
    const end = ok => { const d = drag; drag = null; if (!d?.on) return; moved = true; setTimeout(() => { moved = false; }); const m = draft?.id === d.id ? draft : get(d.id); if (!m || !ok || !d.to) return show(A); place(m, ...d.to); sel = m.id; m === draft ? show(A) : save(); };
    addEventListener('pointerup', () => end(true)); addEventListener('pointercancel', () => end(false));
    $('prspread').addEventListener('click', e => {
      if (moved) { moved = false; return; } const b = e.target.closest('.prpin'); if (b) return pick(b.dataset.m, e.detail > 0); const el = e.target.closest('.prpg'); if (!el) return; const i = +el.dataset.i;
      if (!A.grid[i].tok) return hint('맞춤 빈 쪽에는 메모를 붙일 수 없습니다.'); if (A.B.proof.list.length >= MAX) return hint('메모가 너무 많습니다. 처리한 메모를 지우고 다시 해 주세요.');
      draft = { id: newId(), text: '', r, n: nextNo(A.B.proof.list, r), done: false }; place(draft, i, ...where(el, e)); pick(draft.id, true);
    });
    /* 고른 메모는 방향키로 1mm씩 옮긴다. Shift를 누르면 5mm */
    P.addEventListener('keydown', e => {
      const b = e.target.closest('.prpin'), v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!b || e.metaKey || e.ctrlKey || e.altKey) return; const m = get(b.dataset.m); if (!m) return;
      if (v) { e.preventDefault(); e.stopPropagation(); const z = e.shiftKey ? 5 : 1; place(m, at(A)(m), unit(m.x + v[0] * z / A.B.w), unit(m.y + v[1] * z / A.B.h)); sel = m.id; save(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); del(m); }
    });
    addEventListener('keydown', e => { if (A.st.tab !== 'proof' || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); turn(A.st.direction === 'rtl' ? -d : d); } });
    const del = m => { A.B.proof.list.splice(A.B.proof.list.indexOf(m), 1); save(); hint('메모를 지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); };
    /* 새 메모는 글을 적었을 때만 책에 남는다 */
    const commit = t => { const id = t.id.slice(3), v = t.value.trim(); if (draft?.id === id) { if (!v) return; const m = { id, t: draft.t, x: draft.x, y: draft.y, text: v, r: draft.r, n: draft.n, done: false, near: draft.near }; draft = null; A.B.proof.list.push(m); A.keep(); } else { const m = get(id); if (!m || m.text === v) return; if (v) m.text = v; else return setTimeout(() => { listed = ''; show(A); }); A.keep(); } setTimeout(() => show(A)); };
    S.addEventListener('change', e => { e.stopPropagation(); const t = e.target, m = get(t.dataset.done || t.dataset.r); if (t.tagName === 'TEXTAREA') return commit(t); if (!m) return; if (t.dataset.done) m.done = t.checked; else { m.n = nextNo(A.B.proof.list, +t.value); m.r = +t.value; hint(`${t.value}교로 옮겼습니다.`); } save(); });
    S.addEventListener('focusin', e => { if (e.target.tagName !== 'TEXTAREA') return; const id = e.target.id.slice(3); if (id !== sel) { sel = id; if (draft && draft.id !== id) drop(); const m = get(id), i = m && at(A)(m); if (i !== undefined) go(i); show(A); } });
    S.addEventListener('focusout', e => { const id = draft?.id; if (id && e.target.id === 'pr-' + id && !e.target.value.trim()) setTimeout(() => { if (draft?.id === id && document.hasFocus() && document.activeElement?.id !== 'pr-' + id && !drag) { drop(); show(A); } }, 150); });
    S.addEventListener('keydown', e => { if (e.target.tagName !== 'TEXTAREA' || e.isComposing) return; if (e.key === 'Escape' || e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape' && draft) { drop(); show(A); } else e.target.blur(); } });
    S.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.go) { drop(); go(+d.go); show(A); } else if (d.show) pick(d.show); else if (d.del) del(get(d.del)); else if (d.put) { const i = spreads(A)[pos].find(q => q !== null && A.grid[q].tok); if (i === undefined) return hint('펼친 쪽이 맞춤 빈 쪽입니다. 다른 쪽을 펼쳐 주세요.'); const m = get(d.put); place(m, i, .5, .5); sel = m.id; save(); hint(`${name(A, i)} 한가운데에 붙였습니다. 끌어서 옮기세요.`); } });
    P.addEventListener('change', e => { e.stopPropagation(); if (e.target.name === 'prround') { r = +e.target.value; drop(); sel = ''; } else if (e.target.id === 'prall') { all = e.target.checked; sel = ''; } show(A); });
    P.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; if (b.id === 'prprev' || b.id === 'prnext') return turn(b.id === 'prnext' ? 1 : -1);
      if (b.id === 'prpull') { const l = order(A.B.proof.list.filter(m => m.r < r && !m.done), at(A)); for (const m of l) { m.n = nextNo(A.B.proof.list, r); m.r = r; } save(); return hint(`${l.length}개를 ${r}교로 가져왔습니다.`); }
      if (b.id !== 'prsave' && b.id !== 'prcopy') return; const t = text(A.B.proof.list, { title: A.B.title, r, at: at(A), page: m => name(A, at(A)(m)), all });
      if (b.id === 'prcopy') return hint(await A.copy(t) ? '메모 목록을 복사했습니다.' : '복사하지 못했습니다. 목록을 저장해서 쓰세요.');
      try { if (await A.saveFile(`${A.B.title}_${r}교 메모.txt`, new TextEncoder().encode('\ufeff' + t), 'text/plain')) hint('메모 목록을 저장했습니다.'); } catch (x) { console.error(x); hint('메모 목록을 저장하지 못했습니다.'); }
    });
    new ResizeObserver(() => { if (A.st.tab === 'proof' && A.jobs.body.doc && A.grid.length) stage(A); }).observe($('prstage'));
  }
  root.HKPlug.add({
    id: 'proof', group: '조판', after: 'cover', name: '교정', icon: '<path d="M5 4h14v11h-7l-4 4v-4H5zM9 8h6M9 11h4"/>', open, draw, shut: () => { draft = null; },
    help: '교정 탭에서는 쪽의 고칠 곳을 눌러 메모를 답니다. 1교, 2교, 3교로 나누어 보고, 고친 메모는 처리함에 표시합니다. 번호를 끌면 자리를 옮깁니다. 표지에는 아직 달 수 없습니다.',
    check: A => { const l = A.B.proof.list.filter(m => !m.done); return l.length ? [{ lv: 'warn', t: '남은 교정 메모', d: `처리하지 않은 메모가 ${l.length}개 있습니다.`, at: [...new Set(l.map(at(A)).filter(i => i !== undefined))].sort((a, b) => a - b), go: ['교정 열기', 'proof'] }] : []; },
    main: `<div class="ph"><div><h2>교정 메모</h2><p>고칠 곳을 누르면 메모가 달립니다. 번호를 끌어 자리를 옮길 수 있습니다.</p></div><div class="prnav"><button type="button" class="chip" id="prprev" aria-label="앞 쪽">←</button><b id="prat" role="status"></b><button type="button" class="chip" id="prnext" aria-label="뒤 쪽">→</button></div></div>
<div class="prbar"><div class="seg" role="radiogroup" aria-label="몇 교">${ROUNDS.map(k => `<label><input class="vh" type="radio" name="prround" value="${k}"><i></i><span>${k}교</span></label>`).join('')}</div><label class="prchk"><input type="checkbox" id="prall">처리한 메모도 보기</label><span class="prr"><button type="button" class="chip" id="prsave">목록 저장</button><button type="button" class="chip" id="prcopy">목록 복사</button></span></div><p id="prold" hidden></p><div id="prstage"><div id="prspread"></div></div>`,
    side: '<h3>메모 목록</h3><p class="note" id="prsum" role="status"></p><ul id="prlist"></ul>',
    css: `#p-proof{display:flex;flex-direction:column}#p-proof>*{max-width:none;width:100%}#p-proof .ph>div{flex-basis:0}#s-proof h3:first-child{margin-top:0}.prnav{flex:none!important;display:flex;align-items:center;gap:8px}.prnav b{min-width:84px;text-align:center;font-size:15px}.prnav .chip:disabled{opacity:.35}
.prbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;margin-bottom:12px}.prbar .seg i{position:absolute;top:0;right:-9px;font-style:normal;font-size:10px;line-height:12px;color:var(--pt);font-weight:700}.prbar .seg i:not(:empty){display:block}.prbar .seg{gap:22px}.prchk{display:flex;align-items:center;gap:7px;color:var(--mute);font-size:13px;cursor:pointer}:is(.prchk,.pra) input{accent-color:var(--pt)}.prr{margin-left:auto;display:flex;gap:8px}.prr .chip:disabled{opacity:.35}#prold:not([hidden]){display:flex;flex-wrap:wrap;gap:4px 12px;margin-bottom:12px;font-size:13px;color:var(--mute)}#prold .link{color:var(--pt)}
#prstage{flex:1;min-height:280px;container-type:size;display:grid;place-items:center}#prspread{display:flex;width:min(100cqw,calc(100cqh*var(--ar,1.4)))}#prspread>*{flex:1 1 0;min-width:0}.prpg{position:relative;background:#fff;cursor:crosshair;user-select:none}.prpg.L{box-shadow:inset -1px 0 0 #0002}.primg{position:absolute;inset:0;overflow:hidden}.primg img{position:absolute;max-width:none;pointer-events:none}.prpg>small{position:absolute;inset:0;display:grid;place-items:center;padding:12px;text-align:center;color:#8a8a8a;font-size:13px}.prnil{background:#1b1b1d;cursor:default}
.prpins{position:absolute;inset:0}.prpin{position:absolute;z-index:1;min-width:26px;height:26px;margin:-13px 0 0 -13px;padding:0 6px;border-radius:13px;background:var(--pt);color:#000;font-size:13px;line-height:26px;font-weight:700;box-shadow:0 0 0 1.5px #000;cursor:grab;touch-action:none}.prpin:active{cursor:grabbing}.prpin.prdone{background:#b9b9bd;z-index:0}.prpin.pron{z-index:2;background:#1700f2;color:#fff;box-shadow:0 0 0 2px #fff}
#prlist{list-style:none;margin:0;padding:0}#prlist h4{margin:20px 0 4px;font-size:13px;font-weight:600}#prlist h4 button{display:flex;gap:8px;align-items:baseline;width:100%;text-align:left}#prlist h4 small{color:var(--mute);font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#prlist li{display:grid;grid-template-columns:26px minmax(0,1fr);gap:2px 10px;padding:9px 8px;margin:0 -8px;border-radius:12px}#prlist li+li{margin-top:2px}#prlist li.pron{background:#ffffff14}
.prn{align-self:start;min-width:26px;height:26px;margin-top:4px;padding:0 5px;border-radius:13px;background:var(--pt);color:#000;font-size:13px;line-height:26px;font-weight:700}.prdone .prn{background:#b9b9bd}.pron .prn{background:#1700f2;color:#fff}#prlist textarea{width:100%;min-height:34px;padding:7px 9px;border:0;border-radius:8px;background:none;color:var(--ink);font:inherit;font-size:14px;line-height:20px;resize:none;field-sizing:content}#prlist textarea:hover{background:#ffffff12}#prlist textarea:focus{background:var(--card)}#prlist .prdone textarea{color:var(--mute);text-decoration:line-through}#prlist textarea::placeholder{color:#8a8a90}
#prlist q{grid-column:2;padding:0 9px;color:var(--mute);font-size:12px;line-height:18px;quotes:'‘' '’'}.pra{grid-column:2;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:2px 9px 0;font-size:12px;color:var(--mute)}.pra label{display:flex;align-items:center;gap:6px;cursor:pointer;min-height:26px}.pra .link{font-size:12px}.pra select{width:auto;min-height:24px;height:24px;padding:0 10px;border:0;border-radius:99px;background:var(--card);color:inherit;font-size:12px}
@media(max-width:1000px){#p-proof{display:block}#prstage{height:auto;min-height:0;container-type:inline-size}#prspread{width:100%}.prr{margin-left:0}}`,
  });
})(typeof window === 'undefined' ? globalThis : window);
