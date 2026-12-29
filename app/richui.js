/* 글 쓰기 화면의 글자 도구. 글 칸은 보통 글만 담는 textarea라서, 굵기와 색은 바로 뒤에 겹친 판에 그려 어디에 주었는지 보인다.
   c: app.js가 넘기는 것들({ $, esc, hint, book(), item(), ... }). 값의 계산은 rich.js */
function HKRichUI(c) {
  const R = HKRich, { $, esc, K, T } = c, ta = $('wtext');
  let cs = [], frame = 0; // 지금 열린 원고의 글자 자리. 글과 함께 저장한다
  const styles = () => c.book().cstyles || [], bar = document.createElement('div'), back = document.createElement('div');
  bar.id = 'rtbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '글자 도구'); back.id = 'rtback'; back.setAttribute('aria-hidden', 'true'); back.innerHTML = '<div></div>';
  $('writer').insertBefore(bar, $('writer').querySelector('.wb')); ta.before(back);

  const pick = () => [ta.selectionStart, ta.selectionEnd];
  /* 고른 글자에 모두 같은 값이 있으면 그 값, 섞였으면 null */
  function now() {
    const [a, b] = pick(), l = b > a ? R.spans(cs, a, b) : R.spans(cs, Math.max(0, a - 1), Math.max(1, a)), all = f => l.every(o => f(o) === f(l[0])) ? f(l[0]) : null, L = k => all(o => R.look(o, styles())[k] || '');
    return { some: b > a, b: !!L('b'), ink: L('ink'), dot: L('dot'), s: all(o => o.s || ''), any: l.some(o => Object.keys(o).length) };
  }
  function set(f) {
    const [a, b] = pick(); if (b <= a) return c.hint('먼저 글에서 낱말을 끌어 골라 주세요.');
    c.flush(); const it = c.item(); if (it.text !== ta.value) it.text = ta.value; cs = R.edit(cs, a, b, f); save(); ta.focus({ preventScroll: true });
  }
  function save() { R.put(c.item(), cs); draw(); paint(); c.drawProps(); c.refresh(); }
  /* 스타일이 이미 주는 값이면 따로 적지 않고, 스타일의 값을 끄려면 끈 값을 적는다 */
  const give = (k, v) => set(o => { const s = styles().find(q => q.id === o.s)?.[k]; if ((s || '') === (v || '')) delete o[k]; else o[k] = v; return o; });
  const bold = () => { const on = now().b; give('b', on ? 0 : 1); };

  function draw() {
    const it = c.item(); $('pside').classList.toggle('rtauto', HKToc.auto(it));
    if (HKToc.auto(it)) { bar.innerHTML = '<p>제목을 모아 저절로 만드는 차례입니다. 제목이나 쪽수가 바뀌면 함께 바뀝니다.</p>'; return; }
    const n = now(), dis = c.item()?.text ? '' : ' disabled';
    bar.innerHTML = `<button type="button" class="chip rtb" data-r="b" aria-pressed="${n.b}" title="굵게 (⌘B)"${dis}>굵게</button>
      <span class="rtg" role="group" aria-label="글자 색">${R.INKS.map(i => `<button type="button" class="rtc" data-r="ink" data-v="${i}" aria-pressed="${n.ink === i}" title="${T.INK[i][0]}" aria-label="${T.INK[i][0]}" style="--c:${T.INK[i][1]}"${dis}></button>`).join('')}</span>
      <span class="rtg" role="group" aria-label="방점">${Object.entries(R.DOTS).map(([k, t]) => `<button type="button" class="chip" data-r="dot" data-v="${k}" aria-pressed="${n.dot === k}" title="글자 위에 ${t} 찍기"${dis}>방점 ${k === 'dot' ? '●' : '○'}</button>`).join('')}</span>
      <span class="rtg rts" role="group" aria-label="글자 스타일">${styles().map(s => `<button type="button" class="chip" data-r="s" data-v="${s.id}" aria-pressed="${n.s === s.id}"${dis}>${esc(s.name)}</button>`).join('')}<button type="button" class="chip" data-r="new" title="고른 글자의 모양을 이름 붙여 저장하기"${dis}>+ 글자 스타일</button></span>
      <button type="button" class="link" data-r="clear"${n.any ? '' : ' disabled'}>글자 모양 지우기</button><button type="button" class="chip" data-r="note" title="커서가 있는 자리에 번호를 달고 쪽 아래에 주를 놓기"${dis}>각주 넣기</button>${it && !it.text ? '<button type="button" class="chip" data-r="toc">자동 차례로 만들기</button>' : ''}`;
  }
  bar.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }); // 글에서 고른 자리를 잃지 않게
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!d?.r) return; const on = b.getAttribute('aria-pressed') === 'true';
    if (d.r === 'b') bold();
    if (d.r === 'ink') give('ink', on ? undefined : d.v);
    if (d.r === 'dot') give('dot', on ? '' : d.v);
    if (d.r === 's') set(() => on ? {} : { s: d.v });
    if (d.r === 'clear') set(() => ({}));
    if (d.r === 'new') make();
    if (d.r === 'note') addNote();
    if (d.r === 'toc') toToc(c.item());
  });
  function make() {
    const [a, b] = pick(); if (b <= a) return c.hint('먼저 글에서 낱말을 끌어 골라 주세요.');
    const { s, ...L } = R.look(R.spans(cs, a, b)[0], styles()), B = c.book(); let n = 1; while (styles().some(q => q.name === `글자 스타일 ${n}`)) n++;
    const id = K.id(); B.cstyles = [...styles(), { id, name: `글자 스타일 ${n}`, ...(Object.keys(L).length ? L : { b: 1 }) }];
    set(() => ({ s: id })); const i = $('pside').querySelector('.rtname'); i?.focus(); i?.select();
  }

  /* ---------- 각주 ---------- */
  const typeIn = t => { if (document.execCommand(t ? 'insertText' : 'delete', false, t)) return; ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
  function addNote() {
    c.flush(); const it = c.item(), v = ta.value; let i = ta.selectionEnd; for (const m of HKNote.list(it, v)) if (i > m.at && i < m.at + m.len) i = m.at + m.len; // 다른 번호 한가운데면 그 뒤로
    const line = v.slice(v.lastIndexOf('\n', i - 1) + 1).split('\n')[0]; if (!line.trim() || /^-{3,}\s*$/.test(line)) return c.hint('번호를 달 글 뒤에 커서를 놓아 주세요.');
    const id = HKNote.next(c.book()); it.fn = { ...it.fn, [id]: '' }; ta.focus({ preventScroll: true }); ta.setSelectionRange(i, i); typeIn(`[^${id}]`); c.flush(); c.drawProps(); $('pside').querySelector(`[data-rn="${id}"]`)?.focus();
  }
  function noteCard() {
    const it = c.item(), l = it?.fn ? HKNote.list(it, ta.value) : []; if (!l.length) return ''; const tail = HKNote.tailOf(c.book());
    return `<h3>각주<small>${l.length}개</small></h3><div class="card">${l.map(n => `<div class="rtn"><button type="button" data-rgo="${n.at}" title="글에서 보기">${n.no}${tail}</button><textarea data-rn="${n.id}" rows="1" spellcheck="false" placeholder="쪽 아래에 놓일 글" aria-label="각주 ${n.no}">${esc(n.t)}</textarea><button type="button" class="round" data-rx="${n.at}" aria-label="각주 ${n.no} 지우기">×</button></div>`).join('')}<label class="row"><span>번호 모양</span><span class="ctl"><select data-rtail>${[[')', '1)'], ['', '1']].map(([k, t]) => `<option value="${k}"${k === tail ? ' selected' : ''}>${t}</option>`).join('')}</select></span></label></div><p class="note" style="margin-top:8px">글 속 파란 칸이 번호 자리입니다. 칸 안의 숫자는 이름표이고, 찍히는 번호는 앞에서부터 저절로 매겨집니다.</p>`;
  }
  let late = 0; const later = () => { clearTimeout(late); late = setTimeout(() => { late = 0; c.refresh(); }, 500); };
  $('pside').addEventListener('input', e => { const id = e.target.dataset.rn, it = c.item(); if (!id || !it?.fn) return; it.fn[id] = HKNote.flat(e.target.value); later(); });
  $('pside').addEventListener('change', e => { if (e.target.dataset.rtail === undefined) return; c.book().fnote = { tail: e.target.value }; c.refresh(); });
  $('pside').addEventListener('click', e => {
    const d = e.target.dataset, at = d?.rgo ?? d?.rx; if (at === undefined) return; const n = HKNote.list(c.item(), ta.value).find(q => q.at === +at); if (!n) return;
    ta.focus(); ta.setSelectionRange(n.at, n.at + n.len); if (d.rx !== undefined) { typeIn(''); c.flush(); c.drawProps(); }
  });

  /* ---------- 자동 차례 ---------- */
  function toToc(it) { const B = c.book(); c.flush(); it = HKToc.put(B, it); c.openWriter(it.id); c.refresh(); }
  { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = 'rttoc'; b.textContent = '자동 차례 넣기'; b.onclick = () => toToc(); $('listview').querySelector('.ph .idml').before(b); }
  function tocCard() {
    const it = c.item(), o = it?.toc; if (!o) return ''; const n = HKToc.heads(c.book(), o).length, ck = (k, t) => `<label class="check"><input type="checkbox" data-rt="${k}"${o[k] ? ' checked' : ''}>${t}</label>`;
    if (o.fix) return `<h3>차례</h3><p class="note">글로 바꾼 차례입니다. 제목과 쪽번호 사이는 탭입니다. 쪽수가 바뀌어도 따라 바뀌지 않습니다.</p><div class="card">${ck('dots', '쪽번호까지 점으로 잇기')}</div><div class="links"><button type="button" class="link" data-rfix="0">다시 자동으로 맞추기</button></div>`;
    return `<h3>자동 차례<small>${n ? `${n}줄` : ''}</small></h3><div class="card"><label class="row"><span>맨 위에 적을 말</span><span class="ctl long"><input data-rt="t" type="text" maxlength="200" value="${esc(o.t)}"></span></label>${ck('ch', '장 제목')}${ck('nm', '원고 이름')}${ck('hd', '소제목')}${ck('dots', '쪽번호까지 점으로 잇기')}</div><p class="note" style="margin-top:8px">${n ? '줄을 누르면 아래에 그 줄의 단락 스타일이 나옵니다.' : '모을 제목이 없습니다. 장 시작 원고를 만들거나 본문에 소제목을 넣어 주세요.'}</p><div class="links"><button type="button" class="link" data-rfix="1">글로 바꿔 직접 고치기</button></div>`;
  }
  $('pside').addEventListener('change', e => { const k = e.target.dataset.rt, it = c.item(); if (!k || !it?.toc) return; it.toc[k] = k === 't' ? e.target.value.trim() : e.target.checked ? 1 : 0; c.refresh(); });
  $('pside').addEventListener('click', e => { const f = e.target.dataset?.rfix, it = c.item(); if (f === undefined || !it?.toc) return; if (f === '1') it.toc.fix = 1; else { delete it.toc.fix; delete it.cs; } c.openWriter(it.id); c.refresh(); });

  /* ---------- 오른쪽 칸 ---------- */
  function side() {
    const box = document.createElement('div'); box.id = 'rtside'; box.innerHTML = tocCard() + (HKToc.auto(c.item()) ? '' : styleCard()); if (box.innerHTML) $('pside').prepend(box); if (!HKToc.auto(c.item())) $('pside').insertAdjacentHTML('beforeend', noteCard()); // 각주는 단락 속성 아래에
  }
  function styleCard() {
    const s = styles().find(q => q.id === now().s); if (!s) return '';
    const sel = (k, l) => `<select data-rs="${k}">${l.map(([v, t]) => `<option value="${v}"${String(s[k] ?? '') === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`, row = (t, h) => `<label class="row"><span>${t}</span><span class="ctl">${h}</span></label>`;
    return `<h3>글자 스타일<small>쓰는 곳이 모두 바뀜</small></h3><div class="card" data-sid="${s.id}">${row('이름', `<input class="rtname" data-rs="name" type="text" maxlength="60" value="${esc(s.name)}">`)}${row('굵기', sel('b', [['', '문단과 같게'], [1, '굵게']]))}${row('색', sel('ink', [['', '문단과 같게'], ...R.INKS.map(i => [i, T.INK[i][0]])]))}${row('방점', sel('dot', [['', '없음'], ...Object.entries(R.DOTS)]))}</div><div class="links"><button type="button" class="link" data-rdel="${s.id}">이 글자 스타일 지우기</button></div>`;
  }
  $('pside').addEventListener('change', e => {
    const k = e.target.dataset.rs, s = k && styles().find(q => q.id === e.target.closest('[data-sid]').dataset.sid); if (!s) return; const v = e.target.value.trim();
    if (k === 'name') s.name = v || '글자 스타일'; else if (!v) delete s[k]; else s[k] = k === 'b' ? 1 : v;
    draw(); paint(); c.refresh();
  });
  $('pside').addEventListener('click', e => { const id = e.target.dataset?.rdel; if (!id) return; c.flush(); R.put(c.item(), cs); R.dropStyle(c.book(), id); cs = [...c.item().cs || []]; c.hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); save(); });

  /* ---------- 글 칸 뒤의 판 ---------- */
  function paint() {
    const v = ta.value, ns = HKNote.marks(v, c.item()?.fn), on = (cs.length > 0 || ns.length > 0) && v.length < 3e5; back.parentNode.classList.toggle('rt', on); if (!on) { back.firstChild.textContent = ''; return; }
    let at = 0, h = ''; const S = styles(), ex = (a, b) => { let o = '', p = a; for (const m of ns) if (m.index >= a && m.index + m[0].length <= b) { o += esc(v.slice(p, m.index)) + `<mark class="n">${m[0]}</mark>`; p = m.index + m[0].length; } return o + esc(v.slice(p, b)); };
    for (const [a, b, o] of cs) { const L = R.look(o, S), col = L.ink && L.ink !== 'k' ? T.inkCss(L.ink) : '#39ff14'; h += ex(at, a) + `<mark${L.b ? ' class="b"' : ''} style="--c:${col}">${ex(a, b)}</mark>`; at = b; }
    back.firstChild.innerHTML = h + ex(at, v.length) + '\n'; place();
  }
  const place = () => { back.style.width = ta.clientWidth + 'px'; back.style.height = ta.clientHeight + 'px'; back.style.left = ta.offsetLeft + 'px'; back.style.top = ta.offsetTop + 'px'; back.firstChild.style.transform = `translateY(${-ta.scrollTop}px)`; };
  ta.addEventListener('scroll', () => { back.firstChild.style.transform = `translateY(${-ta.scrollTop}px)`; }); new ResizeObserver(place).observe(ta);
  ta.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); bold(); } });
  document.addEventListener('selectionchange', () => { if (document.activeElement !== ta) return; cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (!c.item()) return; draw(); const id = now().s || ''; if (($('rtside')?.querySelector('[data-sid]')?.dataset.sid || '') !== (styles().some(q => q.id === id) ? id : '')) c.drawProps(); }); });

  return {
    /* 저절로 바뀐 차례를 글 칸에도 */
    sync(it) { if (!HKToc.auto(it)) return; if (ta.value !== it.text) ta.value = it.text; const n = $('rtside')?.querySelector('h3 small'), k = HKToc.heads(c.book(), it.toc).length; if (n) n.textContent = k ? `${k}줄` : ''; },
    open(it) { ta.readOnly = HKToc.auto(it); cs = [...it.cs || []]; draw(); paint(); },
    typed(was, v) { cs = R.shift(cs, was, v); paint(); },
    flush(it) { R.put(it, cs); draw(); },
    /* 붙여 넣은 글은 글자 모양도 받지 않고 마스터 설정대로 앉는다 */
    pasted(t, a, z) { const i0 = c.itemAt(t); if (i0) HKNote.adopt(c.book(), i0, t.value.slice(a, z)); if (t === ta) { cs = R.wipe(cs, a, z); paint(); return; } const it = c.itemAt(t); if (it?.cs) { R.put(it, R.wipe(it.cs, a, z)); c.drawSpread(); } },
    side,
  };
}
