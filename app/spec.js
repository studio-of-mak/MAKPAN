/* 인쇄소 사양과 견적 메일. 앱에 있는 값은 채우고, 없는 값은 지어내지 않고 빈칸으로 둔다. 메일은 글만 써 주고 보내지는 않는다.
   책에는 B.press = { v: { 항목: 직접 적은 글 }, mail: { to 인쇄소, who 담당자, from 보내는 사람, subj, body } }로 남는다. subj와 body는 고쳤을 때만 있다 */
(function (root) {
  /* [묶음, [[열쇠, 이름, 빈칸일 때 보일 도움말]]] */
  const GROUPS = [
    ['기본', [['title', '책 제목', ''], ['size', '판형', ''], ['pages', '본문 쪽수', ''], ['qty', '부수', '예: 500부'], ['due', '납기', '일정 탭에서 납품일을 정하면 채워집니다']]],
    ['본문', [['paper', '본문 종이', '종이 이름과 평량'], ['ink', '본문 인쇄 도수', '글이나 이미지를 넣으면 채워집니다'], ['dir', '넘김 방향', '']]],
    ['표지', [['cpaper', '표지 종이', '종이 이름과 평량'], ['cink', '표지 인쇄 도수', '표지 PDF를 넣으면 채워집니다'], ['coat', '표지 코팅', '예: 무광 코팅, 없음'], ['flap', '날개', '표지 탭에서 폭을 정하면 채워집니다']]],
    ['제본과 가공', [['bind', '제본', ''], ['spine', '책등', ''], ['end', '면지', '종이와 장수, 없으면 없음'], ['fx', '별색·후가공', '가공 탭에서 붙이면 채워집니다'], ['slip', '삽지', '가공 탭에서 넣으면 채워집니다']]],
    ['진행', [['proof', '교정·감리', '예: 교정지 1회, 인쇄 감리'], ['ship', '포장·배송', '받을 곳은 메일에 바로 적어도 됩니다'], ['etc', '기타 조건', '']]],
  ];
  const KEYS = GROUPS.flatMap(g => g[1].map(r => r[0])), NAME = Object.fromEntries(GROUPS.flatMap(g => g[1].map(r => [r[0], r[1]])));
  /* 낱장은 책등과 면지, 넘김이 없고 표지도 따로 없다 */
  const NOT = { nup: ['spine', 'end', 'dir', 'flap', 'cpaper', 'cink', 'coat'], saddle: ['spine'] };
  function clean(x) {
    const s = (v, n = 4000) => typeof v === 'string' ? v.slice(0, n) : '', v = {}, m = x?.mail || {}; for (const k of KEYS) if (typeof x?.v?.[k] === 'string') v[k] = s(x.v[k]);
    return { v, mail: { to: s(m.to, 200), who: s(m.who, 200), from: s(m.from, 1000), ...(typeof m.subj === 'string' ? { subj: s(m.subj, 500) } : {}), ...(typeof m.body === 'string' ? { body: s(m.body, 20000) } : {}) } };
  }
  /* 화면과 PDF, 글이 함께 쓰는 줄. auto는 앱이 아는 값 { 열쇠: 글 } */
  const COVER = ['cpaper', 'cink', 'coat', 'flap'], skip = (binding, bare) => [...NOT[binding] || [], ...bare ? COVER : []]; // bare: 표지를 따로 만들지 않는 책
  const rows = (press, auto, binding, bare) => GROUPS.map(([g, l]) => [g, l.filter(r => !skip(binding, bare).includes(r[0])).map(([k, name, tip]) => { const a = (auto[k] || '').trim(), own = Object.hasOwn(press.v, k); return { k, name, tip, auto: a, own, v: own ? press.v[k].trim() : a }; })]).filter(g => g[1].length);
  const flat = R => R.flatMap(g => g[1]);
  const indent = (r, pad) => r.v.includes('\n') ? '\n' + r.v.split('\n').map(t => pad + t).join('\n') : r.v ? ' ' + r.v : '';
  const text = R => ['제작 사양서', '', ...R.flatMap(([g, l]) => [`[${g}]`, ...l.map(r => `- ${r.name}:${indent(r, '  ')}`), ''])].join('\n').trimEnd() + '\n';
  function mail(R, m) {
    const at = k => flat(R).find(r => r.k === k), v = k => at(k)?.v || '', none = flat(R).filter(r => !r.v && ['paper', 'ink', 'cpaper', 'cink', 'coat', 'end'].includes(r.k)).map(r => r.name), has = flat(R).filter(r => r.v), hi = [m.to, m.who && m.who.replace(/\s*님$/, '') + '님'].filter(Boolean).join(' ');
    const ask = ['견적 금액과 부가세 포함 여부', v('due') ? '적어 드린 납기에 맞출 수 있는지' : '인쇄와 제본에 걸리는 기간', '데이터를 넘기는 방법과 마감', ...(/어림/.test(v('spine')) ? ['종이를 정한 뒤의 정확한 책등 두께'] : []), ...(v('fx') || v('slip') ? ['별색, 후가공, 삽지 비용은 따로 나누어서'] : [])];
    const out = [hi ? `${hi}, 안녕하세요.` : '안녕하세요.', '', '책 제작 견적을 문의드립니다. 사양은 아래와 같습니다.', '', ...has.map(r => `- ${r.name}:${indent(r, '  ')}`)];
    if (none.length) out.push('', `${none.join(', ')} 항목은 아직 정하지 못했습니다. 이 책에 알맞은 안을 추천해 주시면 함께 검토하겠습니다.`);
    if (!v('qty')) out.push('', '부수도 아직 정하지 않았습니다. 부수에 따라 단가가 어떻게 달라지는지 알려 주시면 정하는 데 도움이 되겠습니다.');
    out.push('', '회신하실 때 아래 내용도 함께 알려 주시면 감사하겠습니다.', ...ask.map((t, i) => `${i + 1}. ${t}`), '', '검토 부탁드립니다. 감사합니다.'); if (m.from.trim()) out.push('', m.from.trim());
    return { subj: `[견적 문의] ${[v('title').split('\n')[0], v('size'), v('pages') && `본문 ${v('pages').split(' (')[0]}`, v('qty')].filter(Boolean).join(', ')}`, body: out.join('\n') };
  }
  /* 쪽마다 필요한 잉크 → 도수. list: [{ i, set: Set(C, M, Y, K, 별색 이름) }] */
  function inks(list, runs) {
    const L = list.filter(p => p.set.size); if (!L.length) return ''; const P = ['C', 'M', 'Y', 'K'], spots = [...new Set(L.flatMap(p => [...p.set].filter(c => !P.includes(c))))], color = L.filter(p => ['C', 'M', 'Y'].some(c => p.set.has(c)));
    const base = !color.length ? L.some(p => p.set.has('K')) ? '먹 1도' : '' : color.length === L.length ? '4도 (CMYK)' : `4도 (CMYK) ${color.length}쪽: ${runs(color.map(p => p.i))}\n나머지는 먹 1도`;
    return base + (spots.length ? `${base ? ' + ' : ''}별색 ${spots.length}도 (${spots.join(', ')})` : '');
  }
  /* A4 사양서. 한 장에 들어가도록 글자를 조금씩 줄이고, 그래도 넘치면 다음 장으로 잇는다.
     글꼴은 통째로 넣는다. fontkit이 글꼴을 줄이면 한글 윤곽이 빠져 빈칸으로 찍힌다 */
  async function pdf(L, kit, fonts, R, { date }) {
    const MM = 72 / 25.4, d = await L.PDFDocument.create(); d.registerFontkit(kit); const [F, D] = [await d.embedFont(fonts[0], { subset: false }), await d.embedFont(fonts[1], { subset: false })], k = v => L.cmyk(0, 0, 0, v), W = 210 * MM, H = 297 * MM, X = 18 * MM, V = 58 * MM, max = W - X - V;
    const wrap = (f, t, z, room) => t.split('\n').flatMap(line => { const o = []; let s = ''; for (const w of line.match(/\s+|\S+/g) || ['']) { if (f.widthOfTextAtSize((s + w).trimEnd(), z) <= room) { s += w; continue; } if (s.trim()) o.push(s.trimEnd()); s = ''; if (/^\s/.test(w)) continue; for (const c of w) { if (s && f.widthOfTextAtSize(s + c, z) > room) { o.push(s); s = ''; } s += c; } } o.push(s.trimEnd()); return o; });
    const title = flat(R).find(r => r.k === 'title')?.v || '', body = R.map(([g, l]) => [g, l.filter(r => r.k !== 'title')]), head = wrap(D, title.replace(/\s+/g, ' '), 20, W - 2 * X);
    const top = 20 * MM + 12 + head.length * 27 + 10, plan = z => body.map(([g, l]) => [g, l.map(r => { const t = wrap(F, r.v, z, max); return { r, t, h: t.length * z * 1.45 + z * 1.05 }; })]), tall = (q, z) => q.reduce((a, [, l]) => a + z * 2.9 + l.reduce((b, x) => b + x.h, 0), 0);
    let z = 10; while (z > 7.5 && tall(plan(z), z) > H - top - 14 * MM) z -= .25;
    let pg, y; const put = (t, x, f, s, c = 1) => pg.drawText(t, { x, y: H - y, size: s, font: f, color: k(c) }), rule = (w, c) => pg.drawLine({ start: { x: X, y: H - y }, end: { x: W - X, y: H - y }, thickness: w, color: k(c) }), fresh = () => { pg = d.addPage([W, H]); y = 20 * MM; };
    fresh(); d.setTitle(`${title} 제작 사양서`); put('제작 사양서', X, F, 10, .7); { const w = F.widthOfTextAtSize(date, 10); put(date, W - X - w, F, 10, .7); } y += 12; for (const t of head) { y += 27; put(t, X, D, 20); } y += 10;
    for (const [g, l] of plan(z)) {
      if (y + z * 2.9 + l[0].h > H - 14 * MM) fresh(); y += z * 2.2; put(g, X, D, z); y += z * .7; rule(.8, 1);
      for (const { r, t, h } of l) { let first = true, i = 0; while (i < t.length) { const room = Math.max(1, Math.floor((H - 14 * MM - y - z * 1.05) / (z * 1.45))); if (y + Math.min(h, 60) > H - 14 * MM) { fresh(); continue; } y += z * 1.5; if (first) put(r.name, X, F, z, .65); first = false; for (const s of t.slice(i, i + room)) { if (s) put(s, V, F, z); y += z * 1.45; } i += room; y -= z * .45; rule(.25, .45); } }
    }
    return d.save();
  }
  const api = { GROUPS, KEYS, NAME, clean, rows, text, mail, inks, pdf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKSpec = api;
  if (!root.HKPlug) return;

  /* ---------- 화면 ---------- */
  const runs = (A, at) => { const l = []; for (const i of [...new Set(at)].sort((a, b) => a - b)) { const q = l.at(-1); if (q && q[1] === i - 1) q[1] = i; else l.push([i, i]); } return l.map(([a, b]) => a === b ? A.pageName(a) : `${A.pageName(a)}–${A.pageName(b)}`).join(', ') + '쪽'; };
  const r1 = v => Math.round(v * 10) / 10;
  /* 앱이 아는 값. 모르는 것은 넣지 않는다 */
  async function known(A, still) {
    const { B, st, K, grid } = A, W = A.jobs.body, V = A.jobs.cover, C = root.HKCheck, d = await C.gather(A, still); if (!d) return null;
    const src = W.src[(W.list.find(Boolean) || 1) - 1] || B, w = r1(src.w), h = r1(src.h), name = K.SIZES.find(s => Math.abs(s[1] - Math.min(w, h)) < .6 && Math.abs(s[2] - Math.max(w, h)) < .6)?.[0], pad = grid.filter(g => g.f === null).length, a = {};
    a.title = B.title; a.size = `${w}×${h}mm${name ? ` (${name}${w > h ? ', 가로' : ''})` : ''}`; a.pages = `${grid.length}쪽${pad ? ` (맞춤 빈 쪽 ${pad}쪽 포함)` : ''}`; if (K.valid(B.due)) a.due = `${B.due.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일')}`;
    const need = p => { const s = new Set(); for (const c of p.scan.paints) for (const q of C.plates(c)) s.add(q); for (const q of p.scan.images) for (const c of q.k === 'gray' ? 'K' : 'CMYK') s.add(c); return s; };
    const wait = d.pages.filter(p => p.kind === 'wait').length, ink = inks(d.pages.filter(p => p.src && p.scan).map(p => ({ i: p.i, set: need(p) })), at => runs(A, at)); if (ink) a.ink = ink + (wait ? `\n(아직 빈 원고 ${wait}쪽은 빼고 본 값)` : '');
    if (!V.isSample) { const c = d.cover.pages.map((p, i) => ({ i, set: need(p) })).filter(p => p.set.size), one = c.length ? inks([{ i: 0, set: new Set(c.flatMap(p => [...p.set])) }], () => '') : ''; if (one) a.cink = one; }
    a.dir = st.direction === 'rtl' ? '오른쪽 묶음' : '왼쪽 묶음'; if (+st.flap > 0) a.flap = `${r1(+st.flap)}mm`; a.bind = { saddle: '중철 제본', perfect: '무선 제본', sewn: '사철 제본', nup: '제본 없음 (낱장)' }[st.binding];
    if (d.spine) a.spine = `${r1(d.spine.mm)}mm${d.spine.guess ? ' (어림값, 제본소 확인 필요)' : ''}`;
    a.fx = A.fxRows().filter(r => r.zone !== 'lost').map(r => { const x = r.l[0].x; return `${A.rowName(r)}: ${A.kindOf(x).name}${x.note ? `, ${x.note}` : ''}`; }).join('\n');
    a.slip = B.inserts.map(s => `${A.insertWhere(s)}: ${[s.name, s.w && s.h && `${s.w}×${s.h}mm`, K.FACES.find(f => f[0] === s.faces)[1], K.HOWS.find(q => q[0] === s.how)[1], s.paper, s.note].filter(Boolean).join(', ')}`).join('\n');
    return a;
  }
  let job = 0, last = '', auto = {}, R = [];
  function show(A) {
    const { $, esc, B } = A, m = B.press.mail, act = document.activeElement; R = rows(B.press, auto, A.st.binding, A.noCover());
    const html = R.map(([g, l]) => `<h3>${g}</h3>${l.map(r => `<div class="spr${r.v ? '' : ' none'}"><label for="sp-${r.k}">${r.name}</label><textarea id="sp-${r.k}" data-k="${r.k}" rows="1" spellcheck="false" maxlength="4000" placeholder="${esc(r.tip)}">${esc(r.v)}</textarea>${r.own && r.auto ? `<button type="button" class="link" data-auto="${r.k}">자동으로</button>` : r.auto && !r.own ? '<small>자동</small>' : '<small></small>'}</div>`).join('')}`).join('');
    if (html !== last || !$('sprows').firstChild) { const id = $('sprows').contains(act) && act.id, at = id && [act.selectionStart, act.selectionEnd]; last = html; $('sprows').innerHTML = html; if (id) { const e = $(id); e?.focus({ preventScroll: true }); if (at) e?.setSelectionRange(...at); } }
    const none = flat(R).filter(r => !r.v).length; $('spleft').textContent = none ? `빈칸 ${none}개` : '모두 채웠습니다';
    const w = mail(R, m); for (const k of ['to', 'who', 'from']) if (act !== $('sm-' + k)) $('sm-' + k).value = m[k]; if (act !== $('sm-subj')) $('sm-subj').value = m.subj ?? w.subj; if (act !== $('sm-body')) $('sm-body').value = m.body ?? w.body;
    const mine = m.subj !== undefined || m.body !== undefined; $('smreset').hidden = !mine; $('smnote').textContent = mine ? '직접 고친 글이라 사양을 바꿔도 따라 바뀌지 않습니다.' : '사양을 바꾸면 메일도 함께 바뀝니다. 바로 고쳐 써도 됩니다.';
  }
  async function draw(A) { const my = ++job; if (!A.grid.length || !A.jobs.body.doc) return; const a = await known(A, () => my === job); if (!a || my !== job) return; auto = a; show(A); }
  const file = t => t.replace(/[\/\\:*?"<>|]+/g, '-').trim() || '책';
  function open(A) {
    const { $, hint } = A, P = $('p-spec'), save = () => { A.keep(); show(A); };
    P.addEventListener('change', e => {
      e.stopPropagation(); const t = e.target, k = t.dataset.k, m = A.B.press.mail, s = t.id.slice(3);
      if (k) { const v = t.value.trim(), a = (auto[k] || '').trim(); if (v === a) delete A.B.press.v[k]; else A.B.press.v[k] = v; }
      else if (['to', 'who', 'from'].includes(s)) m[s] = t.value.trim(); else if (s === 'subj' || s === 'body') { if (t.value === mail(R, m)[s]) delete m[s]; else m[s] = t.value; } else return;
      A.keep(); setTimeout(() => show(A)); // 바로 다시 그리면 Tab으로 옮겨 갈 칸이 사라진다
    });
    const flush = () => { if (P.contains(document.activeElement)) document.activeElement.blur(); show(A); };
    P.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; if (b.dataset.auto) { delete A.B.press.v[b.dataset.auto]; return save(); }
      if (b.id === 'smreset') { delete A.B.press.mail.subj; delete A.B.press.mail.body; return save(); }
      flush(); const subj = $('sm-subj').value, body = $('sm-body').value, done = async (t, n) => hint(await A.copy(t) ? `${n} 복사했습니다.` : '복사하지 못했습니다. 글을 직접 골라 복사해 주세요.');
      if (b.id === 'spcopy') return done(text(R), '사양을'); if (b.id === 'smsubj') return done(subj, '제목을'); if (b.id === 'smcopy') return done(body, '메일 글을');
      if (b.id === 'smopen') { const u = `mailto:?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`; if (u.length > 19000 || window.harikomiApp && !harikomiApp.link) { await done(body, '메일 앱에 바로 넘길 수 없어 메일 글을'); return; } if (window.harikomiApp) { if (!await harikomiApp.link(u)) hint('메일 앱을 열지 못했습니다. ‘글 복사’를 써 주세요.'); } else { const a = document.createElement('a'); a.href = u; a.click(); } return; }
      if (b.id === 'sppdf') { b.disabled = true; try { await A.loadFace('pl'); await A.loadFace('plb'); const out = await pdf(PDFLib, fontkit, ['pl', 'plb'].map(f => A.faces.get(f).bytes), R, { date: A.today().replace(/-/g, '. ') + '.' }); if (await A.saveFile(`${file(A.B.title)}_제작 사양서.pdf`, out, 'application/pdf')) hint('사양서를 저장했습니다.'); } catch (x) { console.error(x); hint('사양서를 저장하지 못했습니다.'); } b.disabled = false; }
    });
  }
  root.HKPlug.add({
    id: 'spec', group: '인쇄', after: 'check', name: '사양', icon: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>', open, draw, help: '사양 탭은 인쇄소에 넘길 사양을 한 장으로 정리하고 견적 문의 메일의 초안을 씁니다. 앱이 모르는 값은 빈칸으로 남습니다. 메일은 보내지 않으니 읽어 보고 직접 보내세요.',
    check: A => { const no = [['qty', '부수'], ['paper', '본문 종이'], ['cpaper', '표지 종이']].filter(([k]) => !skip(A.st.binding, A.noCover()).includes(k) && !A.B.press.v[k]?.trim()).map(q => q[1]); return no.length ? [{ lv: 'warn', t: '정하지 않은 사양', d: `${no.join(', ')}. 견적과 책등 두께가 여기에 달려 있습니다.`, go: ['사양 열기', 'spec'] }] : []; },
    main: `<div id="spgrid"><section aria-label="사양"><div class="ph"><div><h2>인쇄소 사양</h2><p>책에 있는 값은 저절로 채워집니다. 빈칸은 직접 적거나, 비워 둔 채로 넘겨도 됩니다.</p></div></div><div class="spb"><button type="button" class="chip" id="sppdf">사양서 PDF 저장</button><button type="button" class="chip" id="spcopy">글로 복사</button><span id="spleft"></span></div><div id="sprows"></div></section>
<section aria-label="견적 메일"><div class="ph"><div><h2>견적 문의 메일</h2><p>왼쪽 사양으로 초안을 씁니다. 보내지는 않으니 읽어 보고 직접 보내세요.</p></div></div><div class="spb"><button type="button" class="chip" id="smopen">메일 앱에서 열기</button><button type="button" class="chip" id="smsubj">제목 복사</button><button type="button" class="chip" id="smcopy">글 복사</button><button type="button" class="link" id="smreset" hidden>처음 초안으로</button></div>
<div class="smf"><label>인쇄소<input id="sm-to" maxlength="200" autocomplete="off"></label><label>담당자<input id="sm-who" maxlength="200" autocomplete="off"></label><label class="w2">보내는 사람과 연락처<textarea id="sm-from" rows="1" maxlength="1000" spellcheck="false"></textarea></label><label class="w2">제목<input id="sm-subj" maxlength="500" autocomplete="off"></label><label class="w2">글<textarea id="sm-body" maxlength="20000" spellcheck="false"></textarea></label></div><p class="note" id="smnote"></p></section></div>`,
    css: `#p-spec>*{max-width:1320px}#spgrid{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);gap:0 44px;align-items:start}#spgrid .ph{padding-bottom:12px}#spgrid .ph>div{flex-basis:0}.spb{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:34px}#spleft{margin-left:auto;color:var(--mute);font-size:13px}
#sprows h3{margin:26px 0 0;padding-bottom:8px;border-bottom:1px solid #6a6a6a;font-size:15px;font-weight:700}.spr{display:grid;grid-template-columns:112px minmax(0,1fr) 52px;gap:0 10px;align-items:start;border-bottom:1px solid var(--line);padding:4px 0}.spr label{padding-top:8px;color:var(--mute);font-size:13px;line-height:20px}.spr>:last-child{padding-top:8px;text-align:right;line-height:20px;min-height:0;font-size:12px;white-space:nowrap}
.spr textarea,.smf :is(input,textarea){font:inherit;color:var(--ink);border:0;border-radius:10px;resize:none;field-sizing:content}.spr textarea{width:100%;min-height:36px;padding:8px 10px;line-height:20px;background:none}.spr textarea:hover{background:#ffffff12}.spr textarea:focus{background:var(--card)}.spr.none textarea{background:#ffffff0a;box-shadow:inset 0 0 0 1px #ffffff26}#p-spec ::placeholder{color:#8a8a90}
.smf{display:grid;grid-template-columns:1fr 1fr;gap:14px 10px;margin:26px 0 10px}.smf label{display:grid;gap:5px;font-size:12px;color:var(--mute)}.smf .w2{grid-column:1/-1}.smf :is(input,textarea){width:100%;min-height:38px;padding:8px 12px;font-size:14px;line-height:22px;background:var(--card)}#sm-body{min-height:420px;padding:16px 18px;line-height:1.75;border-radius:16px;background:#ffffff0d;box-shadow:var(--rim2)}
@media(max-width:1180px){#spgrid{grid-template-columns:minmax(0,1fr);gap:44px}#sm-body{min-height:300px}}@media(max-width:760px){.spr{grid-template-columns:92px minmax(0,1fr) 48px}}`,
  });
})(typeof window === 'undefined' ? globalThis : window);
