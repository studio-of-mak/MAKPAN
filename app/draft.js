/* 원고 화면: 책에 들어갈 글 자체를 차례대로 이어 읽고 고친다. 차례와 쪽수, 담당과 마감은 '구성안'에서 다룬다.
   c: app.js가 넘기는 것들 { $, esc, K, T, HKRich, hint, keep, book, grid, item, flush, refresh, write(id), paste(ta, e, fix), add(이름), select(id), sel() } */
function HKDraft(c) {
  const { $, esc, K, T } = c, css = document.createElement('style'); css.textContent = `
body:not([data-tab=draft]) #drpane,[data-tab=draft] :is(#stagebox,#right){display:none}[data-tab=draft]:not([data-wide]) #left{display:block}[data-tab=draft]:not([data-wide]) main{grid-template:minmax(0,1fr)/220px minmax(0,1fr)}
#drpane{overflow:auto;padding-top:0}#drhead{position:sticky;top:0;z-index:3;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:12px 0;background:var(--bg)}#drhead h2{font-size:20px;font-weight:700}#drhead small{margin-right:auto;color:var(--mute);font-size:13px}
#drlist{width:min(760px,100%);margin:0 auto;padding-bottom:60px}.drp{margin:40px 0 4px;font-size:28px;font-weight:700;line-height:1.3}.drp:first-child{margin-top:14px}
.dri{padding:18px 0 8px;border-top:1px solid var(--line);scroll-margin-top:64px}.drh{display:flex;align-items:center;gap:10px;min-height:32px}.drh input{flex:1;min-width:0;padding:4px 0;border:0;background:none;color:var(--ink);font-size:16px;font-weight:600}.drh input:focus{outline:0;box-shadow:0 1px 0 var(--pt)}.drh small{color:var(--mute);font-size:12px;white-space:nowrap}
.dri textarea{display:block;width:100%;min-height:84px;margin-top:8px;padding:8px 0 22px;border:0;resize:none;overflow:hidden;background:none;color:#ededed;font:17px/1.95 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere;field-sizing:content}.dri textarea:focus{outline:0}.dri:focus-within{border-top-color:var(--pt)}.dri textarea::placeholder{color:#8a8a8a}
.dri.thin{padding:8px 0}.dri.thin .drh{color:var(--mute);font-size:13px}.dri.thin .drh span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#drnone{margin:12vh auto 0;max-width:460px;text-align:center;line-height:1.7;color:var(--mute)}#drnone b{display:block;margin-bottom:8px;font-size:20px;color:var(--ink)}
/* 접기와 가리기 */
.drt{flex:none;width:22px;height:22px;display:grid;place-items:center;border:0;border-radius:6px;background:none;color:var(--mute);font-size:11px;cursor:pointer}.drt:hover{background:#ffffff14;color:var(--ink)}
.dri.fold{padding:10px 0}.dri.fold .drh input{flex:0 1 auto;width:auto;max-width:40%;field-sizing:content}.drpv{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mute);font-size:13.5px;cursor:pointer}
#drlist.veil textarea:not(:focus),#drlist.veil .drpv{filter:blur(6px);transition:filter .2s}#drlist.veil .dri:hover textarea{filter:blur(3px)}
#drhead .chip.on{background:var(--ink);color:var(--bg)}
@media(max-width:1000px){#drpane{overflow:visible}#drhead{position:static}.drh{flex-wrap:wrap}.drh input{flex-basis:100%}}`; document.head.append(css);
  const pane = document.createElement('section'); pane.className = 'pane'; pane.id = 'drpane'; pane.setAttribute('aria-label', '원고');
  pane.innerHTML = '<header id="drhead"><h2>원고</h2><small id="drsum"></small><label class="chip">파일에서 가져오기<input class="vh" type="file" id="drfile" multiple accept=".txt,.md,.docx,.hwpx"></label><button type="button" class="chip" data-dr="foldall">모두 접기</button><button type="button" class="chip" data-dr="openall">모두 펴기</button><button type="button" class="chip" data-dr="veil" aria-pressed="false">글 가리기</button><button type="button" class="chip" data-dr="new">새 원고</button></header><div id="drlist"></div>'; $('textpane').before(pane);
  const list = $('drlist'), opened = new Set(), items = () => c.book().parts.flatMap(p => p.items), roomy = it => it.type === 'text' || it.text || it.toc || opened.has(it.id); let late = 0, into = '';
  // 접은 원고와 가리기는 책마다 기억한다(b.set.fold, b.set.veil)
  const folds = () => { const st = c.book().set; return Array.isArray(st.fold) ? st.fold : (st.fold = []); }, folded = it => folds().includes(it.id);
  const fold = (id, on) => { const l = folds(), i = l.indexOf(id); if (on && i < 0) l.push(id); if (!on && i >= 0) l.splice(i, 1); };
  const pv = it => (it.text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const veilBtn = () => { const b = pane.querySelector('[data-dr=veil]'), on = !!c.book().set.veil; list.classList.toggle('veil', on); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '글 보이기' : '글 가리기'; } };
  const grow = ta => { if (CSS.supports('field-sizing', 'content')) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  const auto = it => HKToc.auto(it); // 자동 차례는 조판할 때마다 다시 적히므로 여기서는 읽기만 한다
  function meta(it) { const g = c.grid(), a = g.findIndex(q => q.own?.item === it), n = K.pagesOf(c.book(), it), from = g[a]?.label; return `${auto(it) ? '자동 차례, ' : ''}${it.text ? it.text.length.toLocaleString() + '자, ' : ''}${n}쪽${from ? `, ${from}쪽부터` : ''}`; }
  function sum() { const l = items().filter(i => i.text); $('drsum').textContent = l.length ? `글 ${l.length}편, ${l.reduce((a, i) => a + i.text.length, 0).toLocaleString()}자` : ''; }
  function draw() {
    const B = c.book(), top = pane.scrollTop; sum();
    if (!items().length) { list.innerHTML = '<div id="drnone"><b>아직 원고가 없습니다</b>글 파일(txt, docx, hwpx)을 이 화면에 끌어다 놓거나, 위의 ‘새 원고’를 눌러 바로 쓰세요. 여러 파일을 한꺼번에 놓아도 됩니다.</div>'; return; }
    list.innerHTML = B.parts.filter(p => p.items.length).map(p => `<h3 class="drp">${esc(p.name || '이름 없음')}</h3>` + p.items.map(it => roomy(it) && folded(it) ? `<article class="dri fold" data-d="${it.id}"><div class="drh"><button type="button" class="drt" data-dr="unfold" aria-label="펴기" aria-expanded="false">▶</button><input value="${esc(it.name)}" placeholder="이름 없는 글" aria-label="글 이름" maxlength="200"><span class="drpv" data-dr="unfold">${esc(pv(it))}</span><small>${meta(it)}</small></div></article>`
      : roomy(it) ? `<article class="dri" data-d="${it.id}"><div class="drh"><button type="button" class="drt" data-dr="fold" aria-label="접기" aria-expanded="true">▼</button><input value="${esc(it.name)}" placeholder="이름 없는 글" aria-label="글 이름" maxlength="200"><small>${meta(it)}</small>${it.text ? '<button type="button" class="chip" data-dr="write">글자와 단락 꾸미기</button>' : '<button type="button" class="chip" data-dr="file">파일에서</button>'}</div><textarea${auto(it) ? ' readonly' : ''} spellcheck="false" aria-label="${esc(it.name || '이름 없는 글')} 원고" placeholder="여기에 원고를 붙여 넣거나 쓰세요."></textarea></article>`
      : `<article class="dri thin" data-d="${it.id}"><div class="drh"><span>${esc(K.TYPES[it.type][1])}${it.name ? ', ' + esc(it.name) : ''}</span><small>${meta(it)}</small><button type="button" class="chip" data-dr="open">글 넣기</button></div></article>`).join('')).join('');
    list.querySelectorAll('textarea').forEach(ta => { ta.value = c.item(ta.closest('.dri').dataset.d).text; grow(ta); }); veilBtn(); pane.scrollTop = top;
  }
  /* 쓰는 동안에는 칸을 다시 만들지 않고 숫자만 고친다 */
  function patch() { sum(); const l = items(), now = [...list.querySelectorAll('.dri')]; if (now.length !== l.length || now.some((e, i) => e.dataset.d !== l[i].id)) { if (!list.contains(document.activeElement)) draw(); return; } now.forEach((e, i) => { const it = l[i], ta = e.querySelector('textarea'); e.querySelector('small').textContent = meta(it); const p2 = e.querySelector('.drpv'); if (p2) p2.textContent = pv(it); if (ta) ta.readOnly = auto(it); if (ta && (ta !== document.activeElement || ta.readOnly) && ta.value !== it.text) { ta.value = it.text; grow(ta); } const b = e.querySelector('[data-dr=write],[data-dr=file]'); if (b) { b.dataset.dr = it.text ? 'write' : 'file'; b.textContent = it.text ? '글자와 단락 꾸미기' : '파일에서'; } }); }
  const at = e => c.item(e.target.closest('.dri')?.dataset.d), flush = () => { if (!late) return; clearTimeout(late); late = 0; c.refresh(); };
  list.addEventListener('input', e => { const it = at(e); if (!it) return; if (e.target.tagName === 'INPUT') return; const v = e.target.value; it.ps = K.shift(it.ps, it.text, v); c.HKRich.put(it, c.HKRich.shift(it.cs, it.text, v)); it.text = v; if (!v) it.n = 0; grow(e.target); clearTimeout(late); late = setTimeout(() => { late = 0; c.refresh(); }, 500); });
  list.addEventListener('change', e => { e.stopPropagation(); const it = at(e); if (it && e.target.tagName === 'INPUT') { it.name = e.target.value.trim(); return c.refresh(); } flush(); });
  list.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) e.target.closest('.dri').querySelector('textarea')?.focus(); });
  list.addEventListener('paste', e => { if (e.target.tagName !== 'TEXTAREA' || e.target.readOnly) return; const it = at(e); c.paste(e.target, e, fix => { it.ps = fix({ ...it.ps }); }); });
  list.addEventListener('focusin', e => { const it = at(e); if (it) c.select(it.id); });
  const ta = id => list.querySelector(`[data-d="${id}"] textarea`), reveal = (id, write) => { if (folds().includes(id)) { fold(id, false); draw(); } const el = list.querySelector(`[data-d="${id}"]`); el?.scrollIntoView({ block: 'start' }); if (write) ta(id)?.focus({ preventScroll: true }); };
  pane.addEventListener('click', e => {
    const a = e.target.closest('[data-dr]')?.dataset.dr, id = e.target.closest('.dri')?.dataset.d; if (!a) return; flush();
    if (a === 'write') c.write(id); if (a === 'open') { opened.add(id); draw(); ta(id).focus({ preventScroll: true }); } if (a === 'file') { into = id; $('drfile').click(); }
    if (a === 'fold' || a === 'unfold') { fold(id, a === 'fold'); c.keep?.(); draw(); if (a === 'unfold') ta(id)?.focus({ preventScroll: true }); return; }
    if (a === 'foldall' || a === 'openall') { const st = c.book().set; st.fold = a === 'foldall' ? items().filter(i => i.type === 'text' || i.text).map(i => i.id) : []; c.keep?.(); return draw(); }
    if (a === 'veil') { const st = c.book().set; st.veil = !st.veil; c.keep?.(); return veilBtn(); }
    if (a === 'new') { const it = c.add(''); c.refresh(); draw(); reveal(it.id, true); }
  });
  $('drfile').addEventListener('change', e => { e.stopPropagation(); const l = [...e.target.files], id = into; into = ''; e.target.value = ''; if (l.length) bring(l, id); });
  /* 새 책의 첫 글: 글이 하나도 없고 빈 본문 자리가 하나뿐이면 그 자리에 넣고 이름을 파일에 맞춘다 */
  const spare = name => { const l = items(), e = l.filter(i => i.type === 'text' && !i.toc); if (e.length !== 1 || l.some(i => i.text && !i.toc)) return null; e[0].name = name; return e[0]; };
  /* 파일마다 원고 하나. 이름이 같은 빈 원고가 있으면 그 자리에 넣는다 */
  async function bring(l, id = '') {
    let last = null, sum = 0, bad = [], kind = false; flush();
    for (const f of l) {
      const name = f.name.replace(/\.[^.]+$/, '').normalize('NFC').trim();
      try { const t = await T.manuscript(f.name, new Uint8Array(await f.arrayBuffer())); if (!t.trim()) throw new Error('none'); let it = (id && c.item(id)) || items().find(i => !i.text && !i.toc && i.name.normalize('NFC').trim() === name) || spare(name) || c.add(name); id = ''; if (!it.name) it.name = name; it.text = t; it.ps = {}; c.HKRich.strip(it); it.pages = ''; last = it; sum += t.length; c.select(it.id); }
      catch (e) { console.warn(f.name, e); bad.push(f.name.normalize('NFC')); kind ||= e.message === 'kind'; }
    }
    if (last) { await c.refresh(); draw(); reveal(last.id); }
    c.hint([last ? `${sum.toLocaleString()}자를 원고로 옮겼습니다.` : '', bad.length ? `${bad.join(', ')}에서는 글을 읽지 못했습니다.${kind ? ' 한글에서는 hwpx로, 워드에서는 docx로 다시 저장해 넣어 주세요.' : ''}` : ''].filter(Boolean).join(' '));
  }
  /* 칸 밖에서 그냥 ⌘V를 누르면 새 원고가 된다 */
  document.addEventListener('paste', e => { if (document.body.dataset.tab !== 'draft' || document.querySelector('dialog[open],#shelf:not([hidden])') || /TEXTAREA/.test(document.activeElement.tagName) || (document.activeElement.tagName === 'INPUT' && !/radio|file|checkbox/.test(document.activeElement.type)) || !e.clipboardData?.getData('text/plain')) return; const it = c.add(''); draw(); reveal(it.id, true); c.paste(ta(it.id), e, fix => { it.ps = fix({ ...it.ps }); }); });
  return { draw, patch, flush, bring, reveal, item: el => list.contains(el) ? c.item(el.closest('.dri')?.dataset.d) : null };
}
