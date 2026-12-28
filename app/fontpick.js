/* 글꼴 고르기 창: 앱에 든 글꼴, 넣은 글꼴, 이 컴퓨터에 깔린 글꼴을 한 줄씩 그 모양으로 보여 주고, 오른쪽에서 쓰임을 미리 본다.
   깔린 글꼴을 얻는 길은 셋이다. 새 앱은 글꼴 폴더를 읽어 주고, 크롬은 허락을 받아 읽고, 나머지는 글꼴 폴더를 한 번 골라 받는다.
   c: app.js가 넘기는 것들 { esc, hint, builtin(), mine(), css(id), put(이름, bytes), sample() } */
function HKFontPick(c) {
  const css = document.createElement('style'); css.textContent = `
.fontbtn{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;max-width:190px;min-height:34px;padding:0 10px 0 12px;border-radius:9px;background:var(--card);text-align:left}.fontbtn:hover{background:var(--on)}.fontbtn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fontbtn::after{content:"";flex:none;border:4px solid #0000;border-top:5px solid #a8a8a8;margin-top:4px}.row:has(.fontbtn){grid-template-columns:auto minmax(0,1fr)}.row:has(.fontbtn) .ctl{max-width:none;justify-self:end;width:100%;justify-content:flex-end}
#fpick{width:min(1120px,95vw);height:min(780px,92vh);max-height:none;padding:0;overflow:hidden}#fpick[open]{display:grid;grid-template:auto minmax(0,1fr) auto/minmax(300px,380px) minmax(0,1fr)}
.fph{grid-column:1/3;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:16px 20px;border-bottom:1px solid var(--line)}.fph h2{margin:0}.fph input[type=search]{flex:1;min-width:160px;min-height:38px;padding:0 14px;border:0;border-radius:99px;background:var(--card);color:var(--ink)}
.fpl{overflow:auto;padding:6px 10px 20px;border-right:1px solid var(--line)}.fpl h3{position:sticky;top:-6px;z-index:1;margin:0 -10px;padding:12px 20px 8px;background:#1c1c1e;font-size:13px;font-weight:700}.fpl h3 small{margin-left:6px;font-size:12px}.fpl .note{margin:6px 10px 12px;line-height:1.55}.fpl .chip{margin:0 10px 8px}
.fpr{display:block;width:100%;padding:9px 12px 10px;border-radius:12px;text-align:left;content-visibility:auto;contain-intrinsic-size:auto 66px}.fpr:hover{background:#ffffff12}.fpr[aria-pressed=true]{background:#39ff1420;box-shadow:inset 0 0 0 1.5px var(--pt)}.fpr small{display:flex;justify-content:space-between;gap:8px;color:var(--mute)}.fpr small b{font-weight:500;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fpr small i{flex:none;font-style:normal}.fpr span{display:block;margin-top:3px;overflow:hidden;font-size:23px;line-height:1.4;white-space:nowrap;text-overflow:ellipsis}
.fpv{overflow:auto;padding:18px 24px 24px}.fpt{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px}.fpt b{font-size:20px}.fpw{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 16px}.fpw:empty{display:none}.fpw .chip[aria-pressed=true]{background:var(--pt)!important;color:#000!important;font-weight:600}
.fps{padding:34px 38px 38px;border-radius:6px;background:#fff;color:#111;word-break:normal;overflow-wrap:anywhere}.fps .a{font-size:46px;line-height:1.2;margin-bottom:26px}.fps .b{font-size:21px;line-height:1.4;margin-bottom:10px}.fps .d{font-size:15px;line-height:1.85;margin-bottom:20px}.fps .q{margin:0 0 20px 16%;font-size:13.5px;line-height:1.8}.fps .n{padding-top:16px;border-top:1px solid #0002;font-size:25px;line-height:1.45}
.fpy{display:grid;gap:5px;margin:0 0 14px;color:var(--mute);font-size:12px}.fpy input{min-height:38px;padding:0 12px;border:0;border-radius:10px;background:var(--card);color:var(--ink);font-size:14px}
.fpf{grid-column:1/3;display:flex;align-items:center;gap:10px;padding:14px 20px;border-top:1px solid var(--line)}.fpf p{flex:1;margin:0;font-size:13px;color:var(--mute)}.fpgo{height:42px;padding:0 28px;border-radius:99px;background:#39ff14;color:#000;font-weight:700;font-size:15px}.fpgo:disabled{opacity:.4}
@media(max-width:760px){#fpick[open]{grid-template:auto 40vh minmax(0,1fr) auto/minmax(0,1fr)}.fph,.fpf{grid-column:1}.fpl{border-right:0;border-bottom:1px solid var(--line)}.fps{padding:22px}.fps .a{font-size:32px}.fpf{flex-wrap:wrap}.fpf p{flex-basis:100%}}`; document.head.append(css);
  const box = document.createElement('dialog'); box.id = 'fpick'; box.setAttribute('aria-label', '글꼴 고르기');
  box.innerHTML = `<div class="fph"><h2>글꼴 고르기</h2><input type="search" placeholder="글꼴 이름 찾기" aria-label="글꼴 이름 찾기" spellcheck="false"><button type="button" class="chip" data-x="ko" aria-pressed="true">한글 글꼴만</button><button type="button" class="round" data-x="close" aria-label="닫기">×</button></div><div class="fpl"></div><div class="fpv"></div><div class="fpf"><p role="status"></p><label class="chip">글꼴 파일 고르기<input class="vh" type="file" accept=".ttf,.otf,.ttc,.otc" data-x="file"></label><button type="button" class="fpgo">이 글꼴 쓰기</button></div><input type="file" webkitdirectory hidden data-x="dir">`;
  document.body.append(box); const $ = s => box.querySelector(s), list = $('.fpl'), view = $('.fpv'), say = t => { $('.fpf p').textContent = t; };
  const app = window.harikomiApp?.fonts, faces = new Map(); // 화면에 올린 글꼴: 이름 → css 이름(또는 약속)
  let found = null, state = app ? 'wait' : window.queryLocalFonts ? 'ask' : 'dir', onlyKo = true, want = '', done = null, picked = null, words = '', none = '', watch = null, busy = false, back = null;

  /* ---------- 깔린 글꼴 ---------- */
  async function scan() {
    if (!app || found) return; try { found = await app.list(); state = 'on'; } catch (e) { console.error(e); state = 'dir'; } if (box.open) draw(true);
  }
  async function ask() {
    try { const l = await window.queryLocalFonts(); if (!l.length) throw new Error('none'); found = l.filter(f => f.family[0] !== '.').map(f => ({ id: 'q' + f.postscriptName, family: f.family, en: f.family, style: f.style, styleEn: f.style, ps: f.postscriptName, weight: heavy(f.style), italic: /ital|obli/i.test(f.style), usable: true, blob: () => f.blob() })); state = 'on'; }
    catch (e) { console.warn(e); state = 'dir'; say('이 화면에서는 깔린 글꼴을 바로 읽을 수 없습니다. 글꼴 폴더를 골라 주세요.'); } draw(true);
  }
  const heavy = s => [[/thin|hairline/i, 100], [/extra ?light|ultra ?light/i, 200], [/light/i, 300], [/medium/i, 500], [/semi ?bold|demi/i, 600], [/extra ?bold|ultra ?bold|heavy/i, 800], [/black/i, 900], [/bold/i, 700]].find(q => q[0].test(s))?.[1] || 400;
  async function folder(files) {
    const l = [...files].filter(f => /\.(ttf|otf|ttc|otc)$/i.test(f.name)); if (!l.length) return say('이 폴더에는 글꼴 파일(ttf, otf, ttc)이 없습니다.'); say('글꼴을 읽는 중'); const out = found || [], had = new Set(out.map(f => f.ps || f.family + f.style));
    for (const f of l) for (const q of await HKFontFile.info(async (o, n) => new Uint8Array(await f.slice(o, o + n).arrayBuffer())).catch(() => [])) { const k = q.ps || q.family + q.style; if (had.has(k)) continue; had.add(k); out.push({ id: 'd' + out.length, ...q, blob: async () => new Blob([HKFontFile.pull(new Uint8Array(await f.arrayBuffer()), q.index)]) }); }
    found = out; state = 'on'; say(''); draw(true);
  }
  const bytesOf = async f => { const b = f.blob ? await (await f.blob()).arrayBuffer() : await app.read(f.id); return HKFontFile.pull(new Uint8Array(b), 0); };

  /* ---------- 목록 ----------
     줄 하나: { key, name, sub, alt, ko, styles: [{ key, name, id 또는 f }] } */
  const plain = (l, sub) => l.map(([id, n]) => ({ key: id, name: n, sub, alt: '', ko: true, styles: [{ key: id, name: '', id }] }));
  function families() {
    const m = new Map(); for (const f of found || []) { if (!f.usable) continue; if (!m.has(f.family)) m.set(f.family, { key: 'fam:' + f.family, name: f.family, sub: '', alt: f.en || '', ko: false, styles: [] }); const q = m.get(f.family); q.ko ||= f.ko !== false; q.styles.push({ key: f.id, name: f.style, f }); }
    for (const q of m.values()) { q.styles.sort((a, b) => a.f.italic - b.f.italic || a.f.weight - b.f.weight); q.sub = q.styles.length > 1 ? `굵기 ${q.styles.length}가지` : ''; }
    const han = s => /[가-힣]/.test(s) ? 0 : 1; return [...m.values()].sort((a, b) => han(a.name) - han(b.name) || a.name.localeCompare(b.name, 'ko'));
  }
  let rows = new Map(), fams = null;
  const normal = r => r.styles.find(s => s.f && !s.f.italic && s.f.weight === 400) || r.styles.reduce((a, s) => s.f && a.f && Math.abs(s.f.weight - 400) + s.f.italic * 1e3 < Math.abs(a.f.weight - 400) + a.f.italic * 1e3 ? s : a, r.styles[0]);
  function draw(again) {
    if (again) fams = null; fams ||= families(); const q = want.toLowerCase().replace(/\s/g, ''), hit = r => !q || (r.name + r.alt).toLowerCase().replace(/\s/g, '').includes(q), known = found?.some(f => f.ko !== undefined); $('[data-x=ko]').hidden = !known;
    const base = plain(c.builtin(), '앱에 든 글꼴'), mine = plain(c.mine(), ''), sys = fams.filter(r => !known || !onlyKo || r.ko || q); rows = new Map([...base, ...mine, ...fams].map(r => [r.key, r]));
    const row = r => `<button type="button" class="fpr" data-r="${c.esc(r.key)}" aria-pressed="${picked?.row === r.key}"><small><b>${c.esc(r.name)}</b><i>${r.sub && r.sub !== '앱에 든 글꼴' ? r.sub : ''}</i></small><span data-face="${c.esc(normal(r).key)}">책 만드는 가나다 Aa 123</span></button>`;
    const part = (t, l, more = '') => l.length || more ? `<h3>${t}${l.length ? `<small>${l.length}</small>` : ''}</h3>${more}${l.map(row).join('')}` : '';
    const ways = { wait: '<p class="note">이 Mac의 글꼴 폴더를 읽고 있습니다.</p>', ask: '<p class="note">누르면 이 컴퓨터에 깔린 글꼴을 읽어 옵니다. 글꼴 파일은 밖으로 나가지 않습니다.</p><button type="button" class="chip" data-x="ask">깔린 글꼴 불러오기</button>', dir: `<p class="note">${window.harikomiApp ? '새 앱을 설치하면 깔린 글꼴이 여기에 바로 나옵니다. 그 전에는 ' : ''}글꼴이 든 폴더를 골라 주세요. Mac에서는 폴더 고르는 창에서 ⇧⌘G를 누르고 /Library/Fonts 나 ~/Library/Fonts 를 적으면 됩니다.</p><button type="button" class="chip" data-x="pickdir">글꼴 폴더 고르기</button>`, on: '' }, top = list.scrollTop;
    list.innerHTML = (none && !q ? `<h3>기본</h3><button type="button" class="fpr" data-r="" aria-pressed="${picked?.row === ''}"><small><b>${c.esc(none)}</b></small></button>` : '') + part('넣은 글꼴', mine.filter(hit)) + part('이 컴퓨터의 글꼴', sys.filter(hit), ways[state] || (found && !sys.filter(hit).length ? `<p class="note">${q ? '찾는 이름의 글꼴이 없습니다.' : '한글 글꼴이 없습니다. ‘한글 글꼴만’을 끄면 모두 보입니다.'}</p>` : '')) + part('앱에 든 글꼴', base.filter(hit)); list.scrollTop = top;
    watch?.disconnect(); watch = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; watch.unobserve(e.target); const el = e.target.querySelector('[data-face]'); if (el) dress(el, el.dataset.face); }), { root: list, rootMargin: '300px' }); list.querySelectorAll('.fpr').forEach(e => watch.observe(e));
  }
  const styleOf = key => { for (const r of rows.values()) for (const s of r.styles) if (s.key === key) return s; return null; };
  /* 글꼴을 화면에 올리고 css 이름을 돌려준다. 깔린 글꼴은 이름으로 부르고, 안 되면 파일을 읽는다 */
  function up(key) {
    if (faces.has(key)) return faces.get(key); const s = styleOf(key); if (!s) return Promise.resolve('');
    const p = (async () => { if (s.id) return c.css(s.id); const name = `fp${faces.size}x${Math.random().toString(36).slice(2, 6)}`; let F = null; if (s.f.ps && !/["\\]/.test(s.f.ps)) { F = new FontFace(name, `local("${s.f.ps}")`); try { await F.load(); } catch { F = null; } } if (!F) { F = new FontFace(name, await bytesOf(s.f)); await F.load(); } document.fonts.add(F); return name; })().catch(e => { console.warn(key, e); faces.delete(key); return ''; }); faces.set(key, p); return p;
  }
  async function dress(el, key) { const n = await up(key); if (el.isConnected) { el.style.fontFamily = n ? `"${n}",sans-serif` : ''; el.style.opacity = n ? '' : '.35'; } return n; }

  /* ---------- 미리보기 ---------- */
  function choose(row, key) {
    if (row === '') { picked = { row: '', id: '' }; paint(); view.innerHTML = `<div class="fpt"><b>${c.esc(none)}</b></div><p class="note" style="margin-top:12px">이 컴퓨터의 기본 고딕을 굵게 씁니다.</p>`; say(''); $('.fpgo').disabled = false; return; }
    const r = rows.get(row); if (!r) return; const s = r.styles.find(q => q.key === key) || normal(r); picked = { row, key: s.key, id: s.id, f: s.f, name: r.name }; paint();
    const t = c.sample(), y = words.trim(), f = s.f, bits = f ? [f.ko === false ? '한글이 없는 글꼴입니다. 지금 보이는 한글은 다른 글꼴로 대신한 모양이고, 인쇄하면 비어 나올 수 있습니다.' : '', f.vari ? '굵기를 바꾸는 가변 글꼴입니다. 막판에서는 기본 굵기로만 앉습니다.' : '', f.locked ? '만든 곳에서 문서에 넣는 것을 제한한 글꼴입니다. 인쇄용 PDF에 쓰기 전에 사용 조건을 확인하세요.' : ''].filter(Boolean) : [];
    view.innerHTML = `<div class="fpt"><b>${c.esc(r.name)}</b><small>${c.esc([r.alt && r.alt !== r.name ? r.alt : '', r.styles.length > 1 ? s.name : ''].filter(Boolean).join(' · '))}</small></div><div class="fpw" role="group" aria-label="굵기">${r.styles.length > 1 ? r.styles.map(q => `<button type="button" class="chip" data-s="${c.esc(q.key)}" aria-pressed="${q === s}">${c.esc(q.name)}</button>`).join('') : ''}</div>
      <label class="fpy">직접 써 보기<input type="text" maxlength="200" value="${c.esc(words)}" placeholder="보고 싶은 글을 적으세요"></label><div class="fps"><div class="a">${c.esc(y || t.title)}</div><div class="b">${c.esc(y || t.head)}</div><div class="d">${c.esc(y || t.body)}</div><div class="q">${c.esc(y || t.quote)}</div><div class="n">0123456789 ABCDEFG abcdefg<br>“따옴표” ‘작은따옴표’ 가격 12,000원 (2027)</div></div>`;
    say(bits.join(' ')); $('.fpgo').disabled = true; const at = picked; dress(view.querySelector('.fps'), s.key).then(n => { if (picked !== at) return; $('.fpgo').disabled = !n; if (!n) say('이 글꼴은 읽지 못했습니다. 다른 글꼴을 골라 주세요.'); });
  }
  const paint = () => list.querySelectorAll('.fpr').forEach(e => e.setAttribute('aria-pressed', e.dataset.r === picked?.row));
  async function use() {
    if (!picked || busy) return; if (!picked.f) return finish(picked.id); busy = true; $('.fpgo').disabled = true; say('글꼴을 책에 담는 중');
    try { const { f, name } = picked; finish(await c.put(`${name}${/^(regular|보통)$/i.test(f.style) ? '' : ' ' + f.style}`, await bytesOf(f))); }
    catch (e) { console.error(e); say('이 글꼴은 형식이 맞지 않아 책에 쓸 수 없습니다. 다른 글꼴을 골라 주세요.'); } busy = false; $('.fpgo').disabled = false;
  }
  function finish(id) { const f = done; done = null; box.close(); f?.(id); }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = b.dataset.x;
    if (b.dataset.r !== undefined) return choose(b.dataset.r); if (b.dataset.s) { choose(picked.row, b.dataset.s); return view.querySelector('[data-s][aria-pressed=true]')?.focus(); }
    if (x === 'close') box.close(); if (x === 'ko') { onlyKo = !onlyKo; b.setAttribute('aria-pressed', onlyKo); draw(); } if (x === 'ask') ask(); if (x === 'pickdir') $('[data-x=dir]').click(); if (b.classList.contains('fpgo')) use();
  });
  list.addEventListener('dblclick', e => { if (e.target.closest('.fpr') && !$('.fpgo').disabled) use(); });
  list.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...list.querySelectorAll('.fpr')], n = l[l.indexOf(document.activeElement) + d]; if (n) { n.focus(); choose(n.dataset.r); } });
  box.addEventListener('input', e => { if (e.target.type === 'search') { want = e.target.value; draw(); list.scrollTop = 0; } else if (e.target.closest('.fpy')) { words = e.target.value; const t = c.sample(), y = words.trim(), S = view.querySelector('.fps'); [['a', 'title'], ['b', 'head'], ['d', 'body'], ['q', 'quote']].forEach(([k, n]) => { S.querySelector('.' + k).textContent = y || t[n]; }); } });
  box.addEventListener('change', async e => { e.stopPropagation(); const x = e.target.dataset.x, l = [...e.target.files || []]; if (x === 'dir') folder(l); if (x === 'file' && l[0]) { try { finish(await c.put(l[0].name.replace(/\.[^.]+$/, ''), HKFontFile.pull(new Uint8Array(await l[0].arrayBuffer()), 0))); } catch (err) { console.error(err); say('이 파일은 글꼴로 읽지 못했습니다. ttf, otf, ttc 파일을 골라 주세요.'); } } e.target.value = ''; });
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.matches('.fpr,[type=search]')) { e.preventDefault(); if (e.target.matches('.fpr')) choose(e.target.dataset.r); if (picked && !$('.fpgo').disabled) use(); } });
  box.addEventListener('close', () => { done = null; watch?.disconnect(); if (back?.isConnected) back.focus({ preventScroll: true }); });

  /* value: 지금 글꼴의 id. o.none을 주면 ‘기본’으로 되돌리는 줄이 생긴다. 고르면 f(id) */
  function open(value, f, o = {}) {
    done = f; none = o.none || ''; want = ''; $('[type=search]').value = ''; picked = null; back = document.activeElement; say(''); view.innerHTML = ''; $('.fpgo').disabled = true; box.showModal(); draw(); scan();
    const now = value === '' && none ? '' : rows.has(value) ? value : c.builtin()[0][0]; choose(now); [...list.querySelectorAll('.fpr')].find(e => e.dataset.r === now)?.scrollIntoView({ block: 'center' }); $('[type=search]').focus();
  }
  const btn = (id, value, name) => `<button type="button" class="fontbtn" data-fontfor="${id}" aria-label="글꼴 고르기, 지금 ${c.esc(name)}"><span>${c.esc(name)}</span></button><input type="hidden" id="${id}" value="${c.esc(value)}">`;
  /* 칸의 단추를 누르면 창을 열고, 고른 값을 숨은 칸에 넣어 change를 일으킨다 */
  document.addEventListener('click', e => { const b = e.target.closest?.('.fontbtn'), id = b?.dataset.fontfor; if (!id) return; e.preventDefault(); open(document.getElementById(id).value, v => { const i = document.getElementById(id); if (!i) return; i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); }, { none: b.dataset.none ?? (id === 'f-spineFont' ? '기본 고딕' : '') }); });
  return { open, btn };
}
