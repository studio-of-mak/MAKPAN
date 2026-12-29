/* 이미지 화면. 쪽과 마스터 위에서 이미지를 넣고, 옮기고, 자르고, 캡션을 붙인다.
   자리 계산과 파일 읽기는 photo.js가 하고, 책과 화면은 app.js가 건네준 A로만 만진다 */
(function (root) {
  const CSS = `#phpane{flex:1;min-height:0;display:flex;flex-direction:column;padding:0 18px 4px}#phbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-height:32px;padding:2px 0 14px;color:var(--mute);font-size:13px}#phbar b{min-width:92px;text-align:center;color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}#phbar .phadd{background:var(--pt);color:#000;font-weight:600}#phnav{display:flex;align-items:center;gap:6px;margin-left:auto}
#phstage{flex:1;min-height:0;touch-action:none;user-select:none;-webkit-user-select:none;}#phstage svg{display:block;width:100%;height:100%;font-family:inherit}#phpane .note{margin:10px 2px 4px}.phpic{cursor:move}.phpic.crop{cursor:grab}
#phside h3:first-child{margin-top:0}#phside textarea{display:block;width:100%;min-height:64px;margin:9px 0;padding:9px 11px;border:0;border-radius:10px;background:var(--card);color:var(--ink);font:inherit;resize:vertical}#phside .phz{width:112px;min-height:0;padding:0;accent-color:#f5f5f7}#phside .stl.phfit{display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:3px;border-radius:var(--r);background:var(--card)}#phside .phfit button{background:none;box-shadow:none}#phside .phfit [aria-pressed=true]{background:var(--on);color:#fff}
.phrow{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:11px;align-items:center;width:100%;min-height:52px;text-align:left}.phrow img,.phrow i{width:40px;height:40px;object-fit:cover;background:var(--card);border-radius:4px}.phrow i.tx{display:grid;place-items:center;font-style:normal;color:var(--mute)}.phrow span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.phrow small{display:block}.phrow:hover span{color:#fff}.phrow em{font-style:normal;font-size:12px;color:var(--mute)}.phrow em.low{color:#fff;font-weight:600}
#phpane{position:relative}#phbar .phbox[aria-pressed=true]{background:var(--on);color:#fff}#phstage.pen,#phstage.pen *{cursor:crosshair!important}#phtype{position:absolute;z-index:3;box-sizing:content-box;margin:0;padding:0;border:0;outline:0;border-radius:0;background:none;resize:none;overflow:hidden auto;scrollbar-width:none;caret-color:#ff2fa8;user-select:text;-webkit-user-select:text}
@media(min-width:1001px){#phpane{padding-bottom:64px}}@media(max-width:1000px){#phstage{flex:none;height:62vw}}`;
  const PT = '#39ff14', BLUE = '#1700f2', HAIR = 'vector-effect="non-scaling-stroke"', BLEED = 3, SMALL = 1400;
  const KIND = /\.(jpe?g|png|webp|gif|avif|bmp|svg|heic|heif|tiff?)$/i, ALL = [[0, 0], [.5, 0], [1, 0], [0, .5], [1, .5], [0, 1], [.5, 1], [1, 1]];

  root.HKPhotoUI = function (A) {
    const P = root.HKPhoto, { K, T, $, esc, opt, r1, r2, hint } = A, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    $('phpane').innerHTML = '<div id="phbar"></div><div id="phstage"></div><p class="note" id="phnote"></p>';
    const pick = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'phfile' }); document.body.append(pick);

    /* ---------- 고른 이미지 ----------
       sel은 { in: 'page' | 'master', oid 원고나 마스터의 id, id 이미지 id, side 지금 만지는 면 }. 되돌리기로 책이 바뀌어도 id로 다시 찾는다 */
    let sel = null, crop = false, pen = false, typing = null, g = null, swap = false, tempo = 0, live = new Map(), late = 0, cost = 0, bar = '', tap = {};
    const items = () => A.B.parts.flatMap(p => p.items);
    const holder = s => s && (s.in === 'master' ? A.B.masters : items()).find(x => x.id === s.oid);
    const real = () => holder(sel)?.pics?.find(q => q.id === sel.id) || null;
    const flips = s => s.in === 'master' && holder(s).mirror && s.side === 'L';
    /* 화면에 보이는 자리로 읽고 쓴다. 뒤집어 쓰는 마스터의 왼쪽 면은 자리만 뒤집어 적는다 */
    const seen = () => { const q = real(); return q && (flips(sel) ? { ...q, x: r2(A.B.w - q.x - q.w) } : sel.in === 'page' ? P.turn(q, sel.side, A.B.w) : q); };
    const put = more => { const q = real(); if (!q) return; if (sel.in === 'page') q.x = seen().x; const v = { ...more }; for (const k of ['x', 'y', 'w', 'h']) if (k in v) v[k] = r2(v[k]); if (flips(sel) && ('x' in v || 'w' in v)) { const now = seen(); v.x = r2(A.B.w - (v.x ?? now.x) - (v.w ?? now.w)); } P.set(q, v); };
    const choose = s => { sel = s; crop = false; if (s?.in === 'master') A.unpick(); };
    const inTab = () => A.st.tab === 'photo' ? 'page' : A.st.tab === 'master' ? 'master' : '';
    const redo = () => A.refresh(), paint = () => { if (A.st.tab === 'master') A.drawMaster(); show(); };

    /* ---------- 파일 ---------- */
    /* look: CMYK로 작업하는 책은 화면용 그림의 색이 달라 따로 기억한다 */
    const look = f => { const t = A.proofKey(); return key(f) + (t && `~${t}`); }, shots = new Map(), key = (f, b = A.B.id) => `${b}/pic/${f}`, get = f => A.files('readonly', s => s.get(key(f)));
    const isImage = f => /^image\//.test(f.type) || KIND.test(f.name || '');
    const blobOf = (cv, type) => new Promise(ok => cv.toBlob(ok, type, .95));
    async function bitmap(blob, name) {
      if (/svg/.test(blob.type) || /\.svg$/i.test(name)) {
        const url = URL.createObjectURL(new Blob([blob], { type: 'image/svg+xml' })), im = new Image(); try { im.src = url; await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
        const k = 3000 / Math.max(im.naturalWidth || 300, im.naturalHeight || 300), cv = document.createElement('canvas'); cv.width = Math.round((im.naturalWidth || 300) * k); cv.height = Math.round((im.naturalHeight || 300) * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv;
      }
      return createImageBitmap(blob);
    }
    function canvas(im, w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h); return cv; }
    function clear(cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true; return false; }
    /* 원본은 될 수 있으면 다시 누르지 않는다. 눕혀 찍은 사진과 PDF에 바로 넣을 수 없는 종류만 새로 그린다 */
    async function read(f) {
      const bytes = new Uint8Array(await f.arrayBuffer()), im = await bitmap(new Blob([bytes], { type: f.type }), f.name || '');
      let q = null; try { if (P.isJpeg(bytes)) { q = P.jpeg(bytes); if (q.turn > 1 || ![1, 3, 4].includes(q.n)) q = null; } else if (P.isPng(bytes)) { q = P.png(bytes); if (q.icc) q = null; } } catch { q = null; }
      if (!q) { const cv = canvas(im, im.width, im.height), a = !P.isJpeg(bytes) && clear(cv), b = await blobOf(cv, a || P.isPng(bytes) ? 'image/png' : 'image/jpeg'); if (!b) throw new Error('size'); const n = new Uint8Array(await b.arrayBuffer()); q = P.isPng(n) ? P.png(n) : P.jpeg(n); }
      im.close?.(); return { bytes: q.bytes, pw: q.w, ph: q.h, cs: q.cs };
    }
    /* 화면과 화면용 PDF에는 줄인 그림을 쓴다. 기억에만 두고 저장하지 않는다. 비치는 데가 없으면 JPEG로 줄여야 PDF에 빨리 들어간다 */
    async function shot(f, bytes) {
      const tone = A.proofKey(), k = look(f); if (shots.has(k)) return shots.get(k);
      const run = (async () => {
        const r = bytes ? { bytes } : await get(f); if (!r) return null; const b = new Uint8Array(r.bytes), png = P.isPng(b), clear = png && P.png(b).alpha, im = await createImageBitmap(new Blob([b], { type: png ? 'image/png' : 'image/jpeg' })), s = Math.min(1, SMALL / Math.max(im.width, im.height));
        let small = b; if (s < 1 || !png && P.jpeg(b).n === 4) { const cv = canvas(im, Math.max(1, Math.round(im.width * s)), Math.max(1, Math.round(im.height * s))), o = await blobOf(cv, clear ? 'image/png' : 'image/jpeg'); if (o) small = new Uint8Array(await o.arrayBuffer()); }
        let view = small; if (tone) { const cv = A.proofed(canvas(im, Math.max(1, Math.round(im.width * s)), Math.max(1, Math.round(im.height * s)))), o = await blobOf(cv, clear ? 'image/png' : 'image/jpeg'); if (o) view = new Uint8Array(await o.arrayBuffer()); }
        im.close(); return { bytes: small, url: URL.createObjectURL(new Blob([view], { type: P.isPng(small) ? 'image/png' : 'image/jpeg' })) };
      })().catch(e => { console.error(e); return null; }).then(v => { shots.set(k, v); return v; });
      shots.set(k, run); return run;
    }
    const url = f => { const v = shots.get(look(f)); if (v === undefined) shot(f).then(() => { if (!g) paint(); }); return v?.url || ''; };
    const ready = () => Promise.all([...P.fileIds(A.B)].map(f => shot(f)));
    /* PDF에 그림을 넣는 함수. 같은 그림은 한 번만 넣는다. full이면 원본, 아니면 줄인 그림 */
    const embedder = full => { const had = new Map(); return (d, f) => { if (!had.has(f)) had.set(f, (async () => { const r = full ? await get(f) : await shot(f); return r ? P.embed(root.PDFLib, d, new Uint8Array(r.bytes)) : null; })().catch(e => { console.error(e); return null; })); return had.get(f); }; };
    async function base64() { const m = new Map(); for (const f of P.fileIds(A.B)) { const r = await get(f); if (!r) continue; const b = new Uint8Array(r.bytes); let s = ''; for (let i = 0; i < b.length; i += 32766) s += btoa(String.fromCharCode(...b.subarray(i, i + 32766))); m.set(f, s); } return m; }
    /* 책을 열 때 아무 데서도 쓰지 않는 이미지 파일을 지운다. 되돌리기 기록은 이때 이미 비어 있다 */
    async function tidy() {
      const b = A.B, a = `${b.id}/pic/ph`, l = await A.files('readonly', s => s.getAllKeys(IDBKeyRange.bound(a, a + '\uffff'))) || [], use = P.fileIds(b); for (const q of b.inserts || []) for (const f of [q.fa, q.ba]) if (f) use.add(f); // 삽지 그림도 같은 자리에 둔다
      if (A.B !== b) return; for (const k of l) { const f = k.slice(b.id.length + 5); if (f.length > 11 && !use.has(f)) await A.files('readwrite', s => s.delete(k)); }
    }

    /* 삽지 앞뒤 그림 한 장을 사진과 같은 자리에 넣고 파일 이름을 돌려준다. 못 읽으면 null */
    async function keep(f) {
      const b = A.B; let r; try { r = await read(f); } catch (e) { console.error(e); return null; } if (A.B !== b) return null;
      const id = P.fid(), name = (f.name || '삽지 그림').normalize('NFC').slice(0, 200), ok = await A.files('readwrite', s => s.put({ name, bytes: r.bytes.slice().buffer }, key(id, b.id))); if (ok === null || A.B !== b) return null; await shot(id, r.bytes); return id;
    }
    /* ---------- 넣기 ---------- */
    const marginBox = (m, side) => { const q = m.m, l = side === 'R' ? q.i : q.o, r = side === 'R' ? q.o : q.i; return { x: l, y: q.t, w: Math.max(10, A.B.w - l - r), h: Math.max(10, A.B.h - q.t - q.b) }; };
    /* 놓은 자리의 글 영역 폭에 맞추고 높이는 비율대로 */
    function boxAt(m, side, pw, ph, x, y) {
      const fr = T.areas(m, side, A.B.w), f = (x === undefined ? fr[0] : fr.find(f => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h)) || marginBox(m, side); let w = f.w, h = w * ph / pw; if (h > f.h) { h = f.h; w = h * pw / ph; }
      return { x: r2(f.x), y: r2(y === undefined ? f.y : clamp(y - h / 2, f.y, f.y + f.h - h)), w: r2(w), h: r2(h) };
    }
    const pageAt = i => { const o = A.grid[i]?.own; return o ? { i, it: o.item, k: o.k, m: K.masterOf(A.B, o.item, o.k), side: A.sideOf(i) } : null; };
    const nowPages = () => (A.spreads()[A.J.pos] || []).filter(i => i !== null && i !== undefined);
    const firstOwn = () => { const l = nowPages().filter(i => A.grid[i]?.own); return l.length ? Math.min(...l) : A.grid.findIndex((x, i) => x.own && i >= (nowPages()[0] || 0)); };
    async function take(list, to) {
      const files = list.filter(isImage), b = A.B; if (!files.length) return; $('shelf').hidden = true;
      if (!to) to = A.st.tab === 'master' ? { m: A.nowM(), side: 'R' } : { i: sel?.in === 'page' && A.st.tab === 'photo' ? nowPages().find(i => A.grid[i]?.own?.item.id === sel.oid && A.grid[i].own.k === real()?.k) ?? firstOwn() : firstOwn() };
      $('state').textContent = files.length > 1 ? `이미지 ${files.length}장을 읽는 중` : '이미지를 읽는 중'; const bad = []; let i = to.i, n = 0, last = null, left = 0;
      const old = swap && sel ? real() : null; swap = false;
      for (const f of files) {
        let r; try { r = await read(f); } catch (e) { console.error(e); bad.push(f.name); continue; } if (A.B !== b) return;
        while (!to.m && !old && i >= 0 && i < A.grid.length && !A.grid[i].own) i++;
        const p = to.m || old ? null : pageAt(i); if (!to.m && !old && !p) { left++; continue; }
        const id = P.fid(), name = (f.name || '붙인 이미지').normalize('NFC').slice(0, 200), ok = await A.files('readwrite', s => s.put({ name, bytes: r.bytes.slice().buffer }, key(id, b.id)));
        if (ok === null) { hint('이미지를 저장할 자리가 모자랍니다. 디스크 공간을 확인해 주세요.'); break; } if (A.B !== b) return; await shot(id, r.bytes);
        const info = { f: id, name, pw: r.pw, ph: r.ph, cs: r.cs };
        if (old) { const q = real(); if (q) P.set(q, { ...info, cx: .5, cy: .5, z: 1, fit: q.fit === 'free' ? 'fill' : q.fit }); n++; break; }
        const side = to.m ? to.side : p.side, m = to.m || p.m, box = boxAt(m, side, r.pw, r.ph, n ? undefined : to.x, n ? undefined : to.y), own = to.m || p.it, flip = to.m && m.mirror && side === 'L';
        const q = P.make({ ...info, ...box, ...(flip ? { x: r2(b.w - box.x - box.w) } : {}), ...(to.m ? { side: m.mirror ? 'R' : side } : { k: p.k }) }); (own.pics ||= []).push(q); n++; last = { in: to.m ? 'master' : 'page', oid: own.id, id: q.id, side, i }; if (!to.m) i++;
      }
      $('state').textContent = ''; if (last) { choose(last); if (!to.m && A.st.tab !== 'photo') A.go2('photo'); if (!to.m) A.openPage(last.i); }
      if (bad.length) hint(`${bad.length > 1 ? `이미지 ${bad.length}장을` : `‘${bad[0]}’을`} 읽지 못했습니다. JPG나 PNG로 바꿔 다시 넣어 주세요.`); else if (left) hint(n ? `${n}장을 넣었습니다. 남은 ${left}장은 놓을 쪽이 없어 넣지 않았습니다. 원고에 쪽을 더하고 다시 넣어 주세요.` : '이미지를 놓을 쪽이 없습니다. 원고를 만들거나 쪽수를 적어 주세요.'); else if (n > 1) hint(`이미지 ${n}장을 한 쪽에 하나씩 넣었습니다.`);
      if (n) await redo(); follow(); paint();
    }
    /* 끌어다 놓은 파일. 이미지가 아니면 false를 돌려주고 app.js가 맡는다 */
    function drop(e) {
      const l = [...e.dataTransfer.files]; if (!l.length || !l.every(isImage)) return false; const pg = e.target.closest?.('#book .pg, #spgrid .spp');
      if (e.target.closest?.('#phstage') && A.J.isSample) { const [x, y, i] = spot(e); if (i !== undefined && A.grid[i]?.own) { take(l, { i, x, y }); return true; } }
      if (e.target.closest?.('#mspread')) { const [x, y, side] = spot(e); take(l, { m: A.nowM(), side, x, y }); return true; }
      take(l, pg ? { i: +pg.dataset.p } : undefined); return true;
    }
    pick.onchange = e => { const l = [...e.target.files]; e.target.value = ''; take(l); };
    const ask = change => { swap = !!change; pick.multiple = !change; pick.click(); };

    /* ---------- 그리기 ---------- */
    const picture = (q, faint) => { const i = P.inner(q), u = url(q.f), im = u ? `<image href="${u}" x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" preserveAspectRatio="none"/>` : `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="#d6d6da"/>`; return `${faint ? `<g opacity=".28">${im}</g>` : ''}<svg x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" viewBox="${q.x} ${q.y} ${q.w} ${q.h}" preserveAspectRatio="none">${im}</svg>`; };
    const words = (q, m) => { if (typing && typing.id === q.id && !q.far) return ''; for (const f of ['nm', T.styleOf(m, q.cst, q.own).font]) A.screenFace(f); if (!A.faces.has('nm')) return ''; const c = P.caption(q, m, A.faceOf); return c ? A.inkOf(c.lines, c.m, 'R') + (c.over && A.st.tab === 'photo' ? more(q) : '') : ''; };
    /* 글이 넘친 글상자의 오른쪽 아래 표시. 화면에만 보인다 */
    const more = q => { const s = Math.min(4, q.w, q.h), x = q.x + q.w - s, y = q.y + q.h - s; return `<g><rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#ff2fa8"/><path d="M${x + s * .22} ${y + s / 2}h${s * .56}M${x + s / 2} ${y + s * .22}v${s * .56}" stroke="#fff" stroke-width="${s * .12}"/></g>`; };
    const frame = q => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" stroke="#ff2fa8" stroke-width="1" stroke-dasharray="4 3" ${HAIR}/>`;
    const isSel = (inn, oid, q, side) => sel && sel.in === inn && sel.oid === oid && sel.id === q.id && (inn === 'page' || sel.side === side);
    const one = (q, inn, oid, side, m) => `<g pointer-events="none">${q.box ? q.far || inn === 'master' && A.st.tab !== 'master' ? '' : frame(q) : picture(q, crop && isSel(inn, oid, q, side))}${words(q, m)}</g>${q.far ? '' : `<rect class="phpic${crop && isSel(inn, oid, q, side) ? ' crop' : ''}" data-pid="${q.id}" data-in="${inn}" data-oid="${oid}" data-side="${side}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="#0000"/>`}`;
    const master = (m, side) => P.onMaster(m, side, A.B.w).map(q => one(q, 'master', m.id, side, m)).join('');
    const shift = side => A.hasBook() && side === 'R' || A.st.tab === 'master' && side === 'R' ? A.B.w : 0;
    /* 고른 상자의 손잡이, 붙은 선, 크기 */
    function holds(where, u) {
      const q = sel?.in === where && seen(); if (!q) return ''; const x0 = shift(sel.side), v = P.ppi(q), tag = q.box ? `${r1(q.w)} × ${r1(q.h)}mm` : crop ? `${Math.round(P.inner(q).w / q.pw / Math.max(q.w / q.pw, q.h / q.ph) * 100)}%` : `${r1(q.w)} × ${r1(q.h)}mm, ${v}ppi`, W = u * (tag.length * 3.7 + 8), tagY = q.y + q.h + (q.box && q.y + q.h + u * 20 < A.B.h ? u * 6 : -u * 19); if (typing) return '';
      const snaps = g?.held ? ['x', 'y'].map(a => g.held[a] === null || g.held[a] === undefined ? '' : a === 'x' ? `M${g.held.x + x0} ${-BLEED}V${A.B.h + BLEED}` : `M0 ${g.held.y}H${A.hasBook() || where === 'master' ? 2 * A.B.w : A.B.w}`).join('') : '';
      return `${snaps ? `<path d="${snaps}" fill="none" stroke="${BLUE}" stroke-width="2.5" ${HAIR} pointer-events="none"/>` : ''}<g transform="translate(${x0} 0)"><rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" stroke="#000" stroke-width="3.5" ${HAIR} pointer-events="none"/><rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" stroke="${PT}" stroke-width="2" ${HAIR} pointer-events="none"${crop ? ' stroke-dasharray="5 4"' : ''}/>${crop ? '' : ALL.map(([a, b]) => `<rect class="phh" data-ph="${a},${b}" x="${q.x + q.w * a - u * 2.8}" y="${q.y + q.h * b - u * 2.8}" width="${u * 5.6}" height="${u * 5.6}" fill="${PT}" stroke="#000" stroke-width="1" ${HAIR} style="cursor:${a === .5 ? 'ns' : b === .5 ? 'ew' : a === b ? 'nwse' : 'nesw'}-resize"/>`).join('')}<g pointer-events="none"><rect x="${q.x + q.w / 2 - W / 2}" y="${tagY}" width="${W}" height="${u * 12}" rx="${u * 6}" fill="${PT}"/><text x="${q.x + q.w / 2}" y="${tagY + u * 8.4}" font-size="${u * 6.8}" text-anchor="middle" fill="#000">${tag}</text></g></g>`;
    }
    function draw() {
      if (A.st.tab !== 'photo') return; const { B, J, st, grid } = A, W = B.w, H = B.h, two = A.hasBook(), l = nowPages(), u = Math.max(two ? 2 * W : W, H) / 400;
      const L = [...l].sort((a, b) => (A.sideOf(a) === 'L' ? 0 : 1) - (A.sideOf(b) === 'L' ? 0 : 1)), at = J.pos, n = A.spreads().length, b = `<button type="button" class="chip phadd" data-ph="add">이미지 넣기</button><button type="button" class="chip phbox" data-ph="box" aria-pressed="${pen}" title="글상자 넣기 (T)">글상자 넣기</button><span>${pen ? '쪽 위에서 끌어 상자를 그리세요' : '이미지는 쪽 위에 끌어다 놓아도 됩니다'}</span><span id="phnav"><button type="button" class="round" data-ph="prev" aria-label="앞 펼침면"${at > 0 ? '' : ' disabled'}>‹</button><b>${L.map(A.pageName).join('–')}쪽</b><button type="button" class="round" data-ph="next" aria-label="뒤 펼침면"${at < n - 1 ? '' : ' disabled'}>›</button></span>`;
      if (b !== bar) $('phbar').innerHTML = bar = b; $('phstage').classList.toggle('pen', pen);
      if (!J.isSample) { $('phstage').innerHTML = ''; $('phnote').textContent = '지금은 넣은 PDF로 책을 만들고 있어, 여기서 놓은 이미지는 나오지 않습니다. 원고로 만드는 책에서 쓸 수 있습니다.'; return; }
      $('phnote').textContent = pen ? '누르기만 하면 보통 크기로 놓입니다. Esc로 그만둡니다.' : typing ? 'Esc나 바깥을 누르면 마칩니다.' : real()?.box ? '두 번 누르면 글을 고칩니다. ⇧를 누르고 모서리를 끌면 비율이 그대로입니다. ⌥를 누르면 안내선에 붙지 않습니다.' : crop ? '끌면 상자 안의 그림이 움직이고, 휠을 굴리면 커지거나 작아집니다. Enter나 Esc로 마칩니다.' : '모서리를 끌면 크기가 바뀌고, 변을 끌면 잘립니다. 두 번 누르면 상자 안의 그림을 옮깁니다. ⌥를 누르면 안내선에 붙지 않습니다.';
      const pg = i => {
        const side = A.sideOf(i), x0 = two && side === 'R' ? W : 0, p = pageAt(i), sheet = `<rect class="phsheet" data-i="${i}" width="${W}" height="${H}" fill="#fff"/>`; if (!p) return `<g transform="translate(${x0} 0)">${sheet}<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="${u * 9}" fill="#8a8a8e">빈 쪽</text></g>`;
        const { it, k, m } = p, all = A.picsAt(it, k), lines = (live.get(it.id) || A.laid.get(it.id))?.pages[k]?.lines || [], text = it.text ? lines : [], fonts = new Set(['nm', ...text.flatMap(l => [l.font, ...l.segs.map(s => s.font).filter(Boolean)]), ...(m.folio !== 'none' ? [m.ff || m.font] : [])]); fonts.forEach(A.screenFace);
        const fr = T.frames(m, side, W).map(f => `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="none" stroke="#ff2fa8" stroke-width=".6" ${HAIR}/>`).join('');
        const no = m.folio === 'none' ? '' : T.folio(m, { side, label: grid[i].label, head: A.headOf(m, { part: A.partOf(it.id) }) }, W, H).map(q => { const fam = A.screenFace(q.font); return `<text x="${q.x}" y="${q.y}" font-size="${q.size * T.PT}"${fam ? ` font-family="${fam}"` : ''} text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[q.a]}" fill="${T.inkCss(q.ink)}">${esc(q.t)}</text>`; }).join('');
        const fromM = new Set((m.pics || []).map(q => q.id)), mine = q => !q.far && !fromM.has(q.id);
        return `<g transform="translate(${x0} 0)">${sheet}<svg x="0" y="0" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" pointer-events="none">${all.filter(q => !mine(q)).map(q => one({ ...q, far: true }, '', '', side, q.cm)).join('')}</svg><g pointer-events="none">${fr}</g>${all.filter(mine).map(q => one(q, 'page', it.id, side, m)).join('')}<g pointer-events="none">${no}${text.length && A.faces.has('nm') ? A.inkOf(text, m, side) : ''}</g></g>`;
      };
      const R = u * 8; $('phstage').innerHTML = `<svg viewBox="${-R} ${-R} ${(two ? 2 : 1) * W + 2 * R} ${H + 2 * R}" role="img" aria-label="${L.map(A.pageName).join(', ')}쪽">${L.map(pg).join('')}${two ? `<path d="M${W} 0v${H}" stroke="#a5a5aa" stroke-width="${u * .6}" pointer-events="none"/>` : ''}${holds('page', u)}</svg>`;
    }

    /* ---------- 옆 칸 ---------- */
    const row = (id, label, ctl, small = '') => `<label class="row" for="ph-${id}"><span>${label}${small ? `<small>${small}</small>` : ''}</span><span class="ctl">${ctl}</span></label>`;
    const num = (id, label, v, unit, small) => row(id, label, `<input id="ph-${id}" type="number" step="any" inputmode="decimal" value="${r1(v)}"><em>${unit}</em>`, small);
    const sayPpi = v => v >= 300 ? '인쇄하기에 넉넉합니다' : v >= 200 ? '대체로 괜찮지만 300ppi가 더 안전합니다' : '흐리게 나올 수 있습니다. 작게 놓거나 큰 원본으로 바꿔 주세요';
    const pageOf = (it, k) => A.grid.findIndex(x => x.own?.item.id === it.id && x.own.k === k);
    function side() {
      const el = $('phside'), q = inTab() && seen(), focus = document.activeElement?.id; if (el.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA' && q) return;
      if (!q) {
        if (A.st.tab !== 'photo') return void (el.innerHTML = ''); const l = [...P.list(A.B), ...P.boxes(A.B)].map(o => ({ ...o, i: o.master ? 0 : pageOf(o.item, o.q.k) })).sort((a, b) => !!a.master - !!b.master || a.i - b.i);
        el.innerHTML = `<h3>책에 넣은 이미지와 글상자<small>${l.length ? `${l.length}개` : ''}</small></h3>${l.length ? `<div class="card">${l.map(o => { const u = o.q.box ? '' : url(o.q.f); return `<button type="button" class="phrow" data-go="${o.q.id}" data-in="${o.master ? 'master' : 'page'}" data-oid="${(o.master || o.item).id}">${u ? `<img alt="" src="${u}">` : `<i class="${o.q.box ? 'tx' : ''}">${o.q.box ? 'T' : ''}</i>`}<span>${esc(o.q.box ? o.q.cap.trim().slice(0, 40) || '빈 글상자' : o.name)}<small>${o.master ? `마스터 ${K.letter(A.B, o.master)}` : o.i < 0 ? '놓인 쪽이 없어짐. 누르면 지금 쪽으로 옮깁니다' : `${A.pageName(o.i)}쪽`}</small></span>${o.q.box ? '' : `<em${o.ppi < 200 ? ' class="low"' : ''}>${o.ppi}ppi</em>`}</button>`; }).join('')}</div>` : '<p class="note">아직 넣은 것이 없습니다. 쪽 위에 사진을 끌어다 놓거나 ‘글상자 넣기’를 눌러 상자를 그려 주세요.</p>'}`; return;
      }
      if (q.box) { boxSide(el, q); if (/^p[hb]-/.test(focus || '')) $(focus)?.focus(); return; }
      const v = P.ppi(q), i = P.inner(q), z = Math.round(i.w / q.pw / Math.max(q.w / q.pw, q.h / q.ph) * 100);
      el.innerHTML = `<h3>이미지${sel.in === 'master' ? '<small>이 마스터를 쓰는 모든 쪽</small>' : ''}</h3><div class="card"><p>${esc(q.name)}</p><div class="row"><span>해상도<small>${sayPpi(v)}</small></span><span class="ctl"><b>${v}ppi</b></span></div><div class="row"><span>원본</span><span class="ctl">${q.pw} × ${q.ph}</span></div></div>
      <h3>자리와 크기</h3><div class="card">${num('x', '왼쪽에서', q.x, 'mm')}${num('y', '위에서', q.y, 'mm')}${num('w', '폭', q.w, 'mm')}${num('h', '높이', q.h, 'mm')}<div class="acts2"><button type="button" data-ph="full">쪽에 꽉 채우기</button><button type="button" data-ph="area">글 영역에 맞추기</button></div></div>
      <h3>상자 안의 그림</h3><div class="stl phfit" role="group" aria-label="상자 안의 그림">${[['fill', '채움'], ['fit', '맞춤'], ['free', '직접']].map(([k, t]) => `<button type="button" data-fit="${k}" aria-pressed="${q.fit === k}">${t}</button>`).join('')}</div>${q.fit === 'free' ? `<div class="card">${row('z', `배율 ${z}%`, `<input id="ph-z" class="phz" type="range" min="10" max="400" value="${clamp(z, 10, 400)}">`)}</div>` : ''}
      <h3>글과 함께</h3><div class="card"><label class="check"><input type="checkbox" id="ph-wrap"${q.wrap ? ' checked' : ''}>글이 이미지를 피해 흐르기</label>${q.wrap ? num('gap', '글과의 간격', q.gap, 'mm') : ''}</div>
      <h3>캡션</h3><textarea id="ph-cap" maxlength="5000" aria-label="캡션" placeholder="그림 아래에 들어갈 글">${esc(q.cap)}</textarea><div class="card">${row('cst', '단락 스타일', `<select id="ph-cst">${opt(K.styles(A.B), q.cst)}</select>`)}${num('cgap', '그림과의 간격', q.cgap, 'mm')}</div>
      <div class="links"><button type="button" class="link" data-ph="swap">다른 이미지로 바꾸기</button><button type="button" class="link" data-ph="copy">복제</button><button type="button" class="link" data-ph="front">맨 앞으로</button><button type="button" class="link" data-ph="back">맨 뒤로</button><button type="button" class="link" data-ph="del">지우기</button></div>`;
      if (focus?.startsWith('ph-')) $(focus)?.focus();
    }
    const masterHere = () => sel.in === 'master' ? holder(sel) : K.masterOf(A.B, holder(sel), real().k);
    function boxSide(el, q) {
      const m = masterHere(), over = A.faces.has('nm') && P.caption({ ...q, sd: sel.side }, m, A.faceOf)?.over;
      el.innerHTML = `<h3>글상자${sel.in === 'master' ? '<small>이 마스터를 쓰는 모든 쪽</small>' : '<small>이 쪽에만</small>'}</h3><textarea id="ph-cap" maxlength="50000" aria-label="글상자의 글" placeholder="상자에 들어갈 글">${esc(q.cap)}</textarea>${over ? '<p class="note">글이 상자를 넘칩니다. 상자를 키우거나 글자를 줄여 주세요. <button type="button" class="link" data-ph="grow">글에 맞춰 상자 늘리기</button></p>' : ''}
      <h3>자리와 크기</h3><div class="card">${num('x', '왼쪽에서', q.x, 'mm')}${num('y', '위에서', q.y, 'mm')}${num('w', '폭', q.w, 'mm')}${num('h', '높이', q.h, 'mm')}<div class="acts2"><button type="button" data-ph="area">글 영역 폭에 맞추기</button><button type="button" data-ph="grow">글에 높이 맞추기</button></div></div>
      <h3>글자</h3><div class="card">${row('cst', '단락 스타일', `<select id="ph-cst">${opt(K.styles(A.B), q.cst)}</select>`)}${row('va', '글의 세로 자리', `<select id="ph-va">${opt([['top', '위'], ['center', '가운데'], ['bottom', '아래']], q.va)}</select>`)}${A.propRows('pb', T.styleOf(m, q.cst, q.own), q.own)}</div>${Object.keys(q.own).length ? '<div class="links"><button type="button" class="link" data-ph="plain">단락 스타일 그대로 되돌리기</button></div>' : ''}
      <h3>본문과 함께</h3><div class="card"><label class="check"><input type="checkbox" id="ph-wrap"${q.wrap ? ' checked' : ''}>본문이 글상자를 피해 흐르기</label>${q.wrap ? num('gap', '본문과의 간격', q.gap, 'mm') : ''}</div>
      <div class="links"><button type="button" class="link" data-ph="copy">복제</button><button type="button" class="link" data-ph="front">맨 앞으로</button><button type="button" class="link" data-ph="back">맨 뒤로</button><button type="button" class="link" data-ph="del">지우기</button></div>`;
    }
    /* 글상자의 글자 속성을 읽거나 통째로 준다. 단락 스타일과 같은 값은 따로 적지 않는다 */
    function dress(v) {
      const q = real(), m = masterHere(); if (!v) return { ...T.styleOf(m, q.cst, q.own) }; const s = T.styleOf(m, q.cst); q.own = Object.fromEntries(T.PROPS.filter(k => v[k] !== undefined && v[k] !== s[k]).map(k => [k, v[k]])); redo(); paint();
    }
    /* 글이 다 들어가는 가장 낮은 높이 */
    function tall(q) { const m = masterHere(), c = P.caption({ ...q, h: 3000, va: 'top', sd: sel.side }, m, A.faceOf), end = c?.lines.at(-1); return end ? Math.ceil((end.y + end.size * T.PT * .3) * 10) / 10 : q.h; }
    /* 상자 위에서 바로 글 쓰기. 쓰는 동안에는 그 상자의 글만 글 칸으로 보인다 */
    function write(at) {
      const q = real(); if (!q?.box) return; quit(); typing = { id: q.id, s: sel }; draw(); const t = document.createElement('textarea'); t.id = 'phtype'; t.value = q.cap; t.maxLength = 50000; t.spellcheck = false; t.setAttribute('aria-label', '글상자의 글'); typing.el = t; $('phpane').append(t); place(); t.focus(); const n = at ?? t.value.length; t.setSelectionRange(n, n);
      t.oninput = () => { const q = real(); if (!q) return quit(); put({ cap: t.value }); const c = $('ph-cap'); if (c) c.value = t.value; clearTimeout(late); late = setTimeout(redo, 600); };
      t.onblur = () => quit(); t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); t.blur(); } };
    }
    function place() {
      if (!typing?.el) return; const q = seen(), g = $('phstage').querySelector('svg'); if (!q || !g) return; const k = g.getScreenCTM(), o = $('phpane').getBoundingClientRect(), z = k.a, s = T.styleOf(masterHere(), q.cst, q.own), em = s.size * T.PT * z, lead = s.lead * T.PT * z, up = (lead - em) / 2;
      const al = { left: 'left', center: 'center', right: 'right', jcenter: 'justify', jright: 'justify', jall: 'justify', justify: 'justify', in: sel.side === 'R' ? 'left' : 'right', out: sel.side === 'R' ? 'right' : 'left' }[s.align], fam = A.screenFace(s.font);
      Object.assign(typing.el.style, { left: `${k.e + (q.x + shift(sel.side)) * z - o.left}px`, top: `${k.f + q.y * z - o.top - up}px`, width: `${q.w * z}px`, height: `${q.h * z + up}px`, fontFamily: fam || 'inherit', fontSize: `${em}px`, lineHeight: `${lead}px`, letterSpacing: `${s.track / 100}em`, textAlign: al, textIndent: `${s.indent}em`, color: T.inkCss(s.ink), wordBreak: s.brk === 'word' ? 'keep-all' : 'break-all' });
    }
    function quit() { if (!typing) return; const t = typing; typing = null; if (t.el) { t.el.onblur = null; t.el.remove(); } clearTimeout(late); redo(); paint(); }
    /* 글이 늘고 줄어 고른 이미지의 쪽이 밀리면 화면도 따라간다 */
    function follow() { const q = sel?.in === 'page' && A.st.tab === 'photo' && real(); if (!q) return; const i = pageOf(holder(sel), q.k); if (i < 0 || nowPages().includes(i)) return i >= 0 && (sel.side = A.sideOf(i)); A.openPage(i); sel.side = A.sideOf(i); }
    function show() { if (!['photo', 'draft', 'text'].includes(A.st.tab)) A.drip(false); if (typing && (!real() || sel.id !== typing.id || A.st.tab !== 'photo')) { typing.el?.remove(); typing = null; } if (pen && A.st.tab !== 'photo') pen = false; if (sel && (!real() || sel.in !== inTab())) { sel = null; crop = false; } document.body.toggleAttribute('data-ph', A.st.tab === 'master' && !!sel); if (!inTab()) return; if (!g) { live.clear(); follow(); } if (A.st.tab === 'photo') { draw(); place(); } side(); }

    /* ---------- 고치기 ---------- */
    /* 상자가 바뀌어도 그림은 제자리에 둔다. 빈틈이 생기면 채움으로 돌아간다 */
    function keepIn(box, was) { const q = real(), full = Math.max(box.w / q.pw, box.h / q.ph), s = was.w / q.pw; if (q.fit === 'fit') return put(box); const half = [box.w / 2 / was.w, box.h / 2 / was.h], c = [(box.x + box.w / 2 - was.x) / was.w, (box.y + box.h / 2 - was.y) / was.h]; put(s >= full - 1e-9 ? { ...box, fit: 'free', z: s / full, cx: clamp(c[0], Math.min(.5, half[0]), Math.max(.5, 1 - half[0])), cy: clamp(c[1], Math.min(.5, half[1]), Math.max(.5, 1 - half[1])) } : { ...box, fit: 'fill', z: 1, cx: c[0], cy: c[1] }); }
    function zoom(z) { const q = real(); if (!q) return; const i = P.inner(q); put({ fit: 'free', cx: i.cx, cy: i.cy, z: clamp(z, .1, 20) }); settle(); }
    /* 직접 옮길 때도 상자보다 큰 그림은 상자를 빈틈없이 덮는다 */
    function settle() { const q = real(); if (q.z < 1) return; const i = P.inner(q), a = Math.min(.5, q.w / 2 / i.w), b = Math.min(.5, q.h / 2 / i.h); put({ cx: clamp(q.cx, a, 1 - a), cy: clamp(q.cy, b, 1 - b) }); }
    function act(a) {
      if (a === 'add') return ask(); if (a === 'box') { pen = !pen; choose(null); return paint(); } if (a === 'swap') return ask(true);
      if (a === 'prev' || a === 'next') { const q = A.spreads()[A.J.pos + (a === 'prev' ? -1 : 1)]; if (!q) return; choose(null); A.openPage(Math.min(...q.filter(i => i !== null))); return paint(); }
      const o = holder(sel), q = real(); if (!q) return; const l = o.pics, at = l.indexOf(q), B = A.B, m = sel.in === 'master' ? o : K.masterOf(B, o, q.k);
      if (a === 'del') { l.splice(at, 1); if (!l.length) delete o.pics; choose(null); hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); }
      if (a === 'copy') { const c = P.make({ ...q, id: undefined }); c.id = P.make({}).id; c.x = r2(c.x + 5); c.y = r2(c.y + 5); l.push(c); sel = { ...sel, id: c.id }; }
      if (a === 'front') l.push(...l.splice(at, 1)); if (a === 'back') l.unshift(...l.splice(at, 1));
      if (a === 'full') { const lone = !A.hasBook() && sel.in === 'page', R = sel.side === 'R'; put({ x: lone || !R ? -BLEED : 0, y: -BLEED, w: B.w + (lone ? 2 : 1) * BLEED, h: B.h + 2 * BLEED, fit: 'fill' }); }
      if (a === 'plain') q.own = {}; if (a === 'grow') put({ h: tall(q) });
      if (a === 'area' && q.box) { const f = boxAt(m, sel.side, 1, 1e-3); put({ x: f.x, w: f.w }); } else if (a === 'area') put({ ...boxAt(m, sel.side, q.pw, q.ph), fit: 'fill' }); redo(); paint();
    }
    const click = e => { const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
      if (d.ph) act(d.ph); else if (d.fit) { if (d.fit === 'free') { zoom(1); crop = true; } else { put({ fit: d.fit, z: 1 }); crop = false; } redo(); paint(); }
      else if (d.go) { const s = { in: d.in, oid: d.oid, id: d.go, side: 'R' }, o = holder(s), q = o?.pics?.find(x => x.id === d.go); if (!q) return; if (d.in === 'master') { s.side = q.side; A.openMaster(o); choose(s); return paint(); } let i = pageOf(o, q.k); if (i < 0) { i = firstOwn(); const p = pageAt(i); if (!p) return; o.pics.splice(o.pics.indexOf(q), 1); if (!o.pics.length) delete o.pics; q.k = p.k; (p.it.pics ||= []).push(q); s.oid = p.it.id; redo(); } s.side = A.sideOf(i); A.openPage(i); choose(s); paint(); } };
    $('phbar').onclick = $('phside').onclick = click; $('mbar').addEventListener('click', e => { if (e.target.dataset.ph === 'add') ask(); });
    $('phside').addEventListener('change', e => { e.stopPropagation(); const t = e.target, k = t.id.slice(3), v = +t.value; if (!real()) return;
      if (k === 'cap') { clearTimeout(late); return redo(); }
      if (t.id.startsWith('pb-') && T.PROPS.includes(k)) { const q = real(), lim = K.LIM[k]; if (lim && (t.value === '' || !Number.isFinite(v))) return side(); const x = lim ? clamp(v, ...lim) : t.value; if (T.styleOf(masterHere(), q.cst)[k] === x) delete q.own[k]; else q.own = { ...q.own, [k]: x };
        if (k === 'size' && !('lead' in q.own)) { const s = T.styleOf(masterHere(), q.cst); if (x !== s.size) q.own.lead = Math.round(s.lead / s.size * x * 10) / 10; } // 크기만 키우면 줄이 겹치므로 행간도 같은 비율로
        setTimeout(() => { redo(); paint(); }); return; }
      if (k === 'va') put({ va: t.value }); else if (k === 'wrap') put({ wrap: t.checked }); else if (k === 'cst') put({ cst: t.value }); else if (k === 'z') zoom(v / 100); else if (t.value !== '' && Number.isFinite(v)) put({ [k]: k === 'w' || k === 'h' ? clamp(v, 1, 6000) : k === 'gap' || k === 'cgap' ? clamp(v, 0, 100) : clamp(v, -3000, 3000) });
      setTimeout(() => { redo(); paint(); }); });
    $('phside').addEventListener('input', e => { const k = e.target.id; if (k === 'ph-cap') { put({ cap: e.target.value }); still(); clearTimeout(late); late = setTimeout(redo, 500); } if (k === 'ph-z') { zoom(e.target.value / 100); still(); } });
    /* 화면만 다시 그린다. 앉히는 데 오래 걸리는 긴 원고는 손을 뗀 뒤에 앉힌다 */
    function still() {
      if (A.st.tab === 'master') return A.drawSpread(); if (cost < 40) { const t = performance.now(); live.clear(); for (const i of nowPages()) { const p = pageAt(i); if (p?.it.text) live.set(p.it.id, A.layItem(p.it, Math.max(p.k + 1, live.get(p.it.id)?.pages.length || 0))); } cost = performance.now() - t; } draw();
    }

    /* ---------- 끌기 ---------- */
    const svg = () => $(A.st.tab === 'master' ? 'mspread' : 'phstage').querySelector('svg');
    /* 마우스 자리를 쪽 안의 mm로: [x, y, 면, 배열의 자리] (이미지 화면에서는 셋째가 배열의 자리) */
    function raw(e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg().getScreenCTM().inverse()); return [p.x, p.y]; }
    function spot(e) { const [X, y] = raw(e), two = A.hasBook() || A.st.tab === 'master', s = two && X >= A.B.w ? 'R' : 'L', x = s === 'R' ? X - A.B.w : X; if (A.st.tab === 'master') return [x, y, s]; return [x, y, nowPages().find(i => !A.hasBook() || A.sideOf(i) === s)]; }
    /* 붙을 선: 쪽 끝, 가운데, 여백, 글 영역, 안내선, 다른 이미지, 바깥 도련, 마주 보는 쪽의 끝 */
    function rails() {
      const B = A.B, s = sel.side, q0 = real(), m = sel.in === 'master' ? holder(sel) : K.masterOf(B, holder(sel), q0.k), [X, Y] = A.lines(m, s), all = sel.in === 'master' ? P.onMaster(m, s, B.w) : A.picsAt(holder(sel), q0.k);
      for (const q of all) if (q.id !== sel.id) { X.push(q.x, q.x + q.w); Y.push(q.y, q.y + q.h); } Y.push(-BLEED, B.h + BLEED); const two = A.hasBook() || sel.in === 'master'; if (!two || s === 'L') X.push(-BLEED); if (!two || s === 'R') X.push(B.w + BLEED); if (two) X.push(s === 'R' ? -B.w : 2 * B.w, s === 'R' ? -B.w - BLEED : 2 * B.w + BLEED); return [X, Y];
    }
    /* 10px 안이면 붙고, 붙은 뒤에는 18px 넘게 끌어야 떨어진다. at은 상자에서 붙을 수 있는 자리들 */
    function snap(v, at, L, axis, free) {
      g.held ||= {}; if (free) { g.held[axis] = null; return v; } const px = svg().getScreenCTM().a || 1; let best = null;
      for (const o of at) for (const l of L) { const d = Math.abs(v + o - l) * px, lim = g.held[axis] === l && g.off?.[axis] === o ? 18 : 10; if (d < lim && (!best || d < best.d)) best = { d, o, l }; }
      (g.off ||= {})[axis] = best?.o; g.held[axis] = best ? best.l : null; return best ? best.l - best.o : Math.round(v * 2) / 2;
    }
    function down(e) {
      if (e.button) return;
      if (A.st.tab === 'photo' && document.body.hasAttribute('data-drip')) { e.preventDefault(); e.stopImmediatePropagation(); const [x, y, i] = spot(e), v = i === undefined ? null : A.seatLook(i, x, y); A.drip(false); return v ? dress(v) : hint('글이 있는 자리를 눌러 주세요.'); }
      if (pen && A.st.tab === 'photo') return fresh(e); const t = e.target, h = t.dataset?.ph, id = t.dataset?.pid;
      if (!h && !id) { if (sel && A.st.tab === 'master') { choose(null); show(); } else if (A.st.tab === 'photo') { choose(null); paint(); } return; }
      e.preventDefault(); e.stopImmediatePropagation(); if (document.activeElement !== document.body) document.activeElement.blur();
      if (id && !(sel?.id === id && sel.oid === t.dataset.oid && sel.side === t.dataset.side)) choose({ in: t.dataset.in, oid: t.dataset.oid, id, side: t.dataset.side });
      // 누를 때마다 화면을 다시 그려서 dblclick이 오지 않으므로 두 번 누르기를 직접 센다
      const twice = id && !crop && tap.id === id && e.timeStamp - tap.t < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6; tap = { id, t: e.timeStamp, x: e.clientX, y: e.clientY }; if (twice) return into();
      const q = seen(); if (!q) return; g = { kind: h ? 'size' : crop ? 'crop' : 'move', h: h?.split(',').map(Number), at: raw(e), q: { ...q }, in: P.inner(q), rails: rails() };
      e.currentTarget.setPointerCapture(e.pointerId); if (A.st.tab === 'master') A.drawMaster(); show();
    }
    /* 새 글상자: 누른 자리에서 끌어 그린다 */
    function fresh(e) {
      const [x, y, i] = spot(e), p = i === undefined ? null : pageAt(i); e.preventDefault(); e.stopImmediatePropagation(); if (!p) { hint('글상자를 놓을 쪽이 아닙니다. 원고가 있는 쪽에 그려 주세요.'); return; }
      const q = P.makeBox({ k: p.k, x: r2(x), y: r2(y), w: 3, h: 3 }); (p.it.pics ||= []).push(q); choose({ in: 'page', oid: p.it.id, id: q.id, side: p.side }); pen = false;
      g = { kind: 'size', h: [1, 1], fresh: true, at: raw(e), rails: rails() }; put({ x: snap(x, [0], g.rails[0], 'x', e.altKey), y: snap(y, [0], g.rails[1], 'y', e.altKey) }); g.q = { ...seen() }; e.currentTarget.setPointerCapture(e.pointerId); show();
    }
    function move(e) {
      if (!g) return; e.stopImmediatePropagation(); const [X, Y] = raw(e), dx = X - g.at[0], dy = Y - g.at[1], q = g.q, [LX, LY] = g.rails, free = e.altKey; if (!g.on && Math.hypot(dx, dy) * (svg().getScreenCTM().a || 1) < 3) return; g.on = true;
      if (g.kind === 'crop') { put({ fit: 'free', z: q.fit === 'free' ? q.z : 1, cx: g.in.cx - dx / g.in.w, cy: g.in.cy - dy / g.in.h }); settle(); }
      else if (g.kind === 'move') put({ x: snap(q.x + dx, [0, q.w / 2, q.w], LX, 'x', free), y: snap(q.y + dy, [0, q.h / 2, q.h], LY, 'y', free) });
      else {
        const [a, b] = g.h, r = q.x + q.w, d = q.y + q.h; let l = q.x, t = q.y, R = r, D = d; if (a === 0) l = Math.min(r - 3, snap(q.x + dx, [0], LX, 'x', free)); if (a === 1) R = Math.max(l + 3, snap(r + dx, [0], LX, 'x', free)); if (b === 0) t = Math.min(d - 3, snap(q.y + dy, [0], LY, 'y', free)); if (b === 1) D = Math.max(t + 3, snap(d + dy, [0], LY, 'y', free));
        if (a !== .5 && b !== .5) { // 모서리는 비율을 지키고, Shift를 누르면 풀린다
          if (!!e.shiftKey === !!q.box) { const kx = (R - l) / q.w, ky = (D - t) / q.h, byX = g.held.x !== null && g.held.y === null || (g.held.x === null) === (g.held.y === null) && kx >= ky, k = byX ? kx : ky, w = q.w * k, h = q.h * k; g.held[byX ? 'y' : 'x'] = null; if (a === 0) l = r - w; else R = l + w; if (b === 0) t = d - h; else D = t + h; }
          put({ x: l, y: t, w: R - l, h: D - t });
        } else if (q.box) put({ x: l, y: t, w: R - l, h: D - t }); else keepIn({ x: l, y: t, w: R - l, h: D - t }, g.in);
      }
      cancelAnimationFrame(tempo); tempo = requestAnimationFrame(() => g && still());
    }
    function up(e) {
      if (!g) return; e.stopImmediatePropagation(); cancelAnimationFrame(tempo); const was = g; g = null;
      if (was.fresh) { const q = seen(); if (!was.on || q.w < 4 && q.h < 4) put({ w: Math.max(10, Math.min(60, A.B.w - q.x - 5)), h: Math.max(8, Math.min(30, A.B.h - q.y - 5)) }); redo(); paint(); return write(); }
      if (!was.on) return paint(); if (was.kind === 'move') cross(); redo(); if (A.st.tab === 'master') A.drawMaster(); draw(); side();
    }
    /* 가운데가 마주 보는 쪽으로 넘어가면 그 쪽의 이미지가 된다 */
    function cross() {
      const q = seen(), W = A.B.w, c = q.x + q.w / 2, over = sel.side === 'R' ? c < 0 : c > W, to = sel.side === 'R' ? 'L' : 'R', x = q.x + (sel.side === 'R' ? W : -W); if (!over) return;
      if (sel.in === 'master') { const m = holder(sel); if (!m.mirror) real().side = to; sel.side = to; return put({ x }); } if (!A.hasBook()) return;
      const p = pageAt(nowPages().find(i => A.sideOf(i) === to)); if (!p) return; const o = holder(sel), l = o.pics; const raw0 = l.splice(l.indexOf(real()), 1)[0]; if (!l.length) delete o.pics; raw0.k = p.k; if (p.it.pics?.some(z => z.id === raw0.id)) raw0.id = P.make({}).id; (p.it.pics ||= []).push(raw0); sel = { ...sel, oid: p.it.id, id: raw0.id, side: to }; put({ x });
    }
    const into = () => { if (real()?.box) { if (A.st.tab === 'photo') return write(); paint(); return $('ph-cap')?.focus(); } crop = true; const q = real(); if (q.fit === 'fit') put({ fit: 'free', cx: .5, cy: .5, z: P.inner(q).w / q.pw / Math.max(q.w / q.pw, q.h / q.ph) }); paint(); };
    const wheel = e => { if (!crop || !real()) return; e.preventDefault(); const q = real(); zoom((q.fit === 'free' ? q.z : 1) * Math.exp(-e.deltaY * .002)); still(); clearTimeout(late); late = setTimeout(redo, 300); };
    for (const id of ['phstage', 'mspread']) { const el = $(id); el.addEventListener('pointerdown', down, true); el.addEventListener('pointermove', move, true); el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', up, true); el.addEventListener('wheel', wheel, { passive: false }); }

    const quiet = e => !!inTab() && $('shelf').hidden && !document.querySelector('dialog[open]') && !e.target.isContentEditable && !(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/radio|checkbox/.test(e.target.type));
    addEventListener('keydown', e => {
      if (!quiet(e)) return; const cmd = e.metaKey || e.ctrlKey, q = seen(), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (A.st.tab === 'photo' && !cmd && !e.altKey && e.code === 'KeyT') { stop(); return act('box'); } if (pen && e.key === 'Escape') { stop(); pen = false; return paint(); }
      if (!q) { if (A.st.tab === 'photo' && !cmd && !/radio/.test(e.target.type) && /^Arrow(Left|Right)$/.test(e.key)) { stop(); act((e.key === 'ArrowLeft') === (A.st.direction !== 'rtl') ? 'prev' : 'next'); } return; }
      if (cmd) { if (e.key.toLowerCase() === 'd') { stop(); act('copy'); } return; }
      const d = e.shiftKey ? 5 : .5, v = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (v) { stop(); if (crop) { const i = P.inner(q); put({ fit: 'free', z: q.fit === 'free' ? q.z : 1, cx: i.cx - v[0] / i.w, cy: i.cy - v[1] / i.h }); settle(); } else put({ x: q.x + v[0], y: q.y + v[1] }); still(); clearTimeout(late); late = setTimeout(redo, 250); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { stop(); act('del'); } else if (e.key === 'Enter' && q.box) { stop(); into(); } else if (e.key === 'Escape' || e.key === 'Enter' && crop) { stop(); if (crop) { crop = false; redo(); } else choose(null); paint(); }
    }, true);
    addEventListener('paste', e => { if (!quiet(e)) return; const l = [...e.clipboardData?.files || []].filter(isImage); if (!l.length) return; e.preventDefault(); e.stopImmediatePropagation(); take(l); }, true);

    /* 펼쳐 보기에서 두 번 누른 이미지나 글상자를 연다. 글상자는 바로 글을 고친다 */
    function open(it, k, id, i) { const q = it.pics?.find(q => q.id === id && q.k === k); if (!q) return false; A.go2('photo'); A.openPage(i); choose({ in: 'page', oid: it.id, id, side: A.sideOf(i) }); paint(); if (q.box) write(); return true; }
    /* 고른 이미지나 글상자를 복사해 다른 쪽의 같은 자리에 붙인다 */
    const MIME = 'application/x-makpan-pic';
    for (const k of ['copy', 'cut']) addEventListener(k, e => { const q = quiet(e) && A.st.tab === 'photo' && seen(); if (!q || !e.clipboardData) return; e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData(MIME, JSON.stringify({ book: A.B.id, side: sel.side, q })); e.clipboardData.setData('text/plain', q.cap || q.name); if (k === 'cut') act('del'); }, true);
    addEventListener('paste', e => {
      const s = quiet(e) && A.st.tab === 'photo' && e.clipboardData?.getData(MIME); if (!s) return; e.preventDefault(); e.stopImmediatePropagation(); let d; try { d = JSON.parse(s); } catch { return; } if (!d?.q || !d.q.box && d.book !== A.B.id) return hint('이미지는 같은 책 안에서만 붙일 수 있습니다. 파일을 다시 넣어 주세요.');
      const p = pageAt(nowPages().find(i => sel && A.grid[i]?.own?.item.id === sel.oid && A.grid[i].own.k === real()?.k) ?? nowPages().find(i => A.grid[i]?.own && A.sideOf(i) === d.side) ?? firstOwn()); if (!p) return; const l = p.it.pics ||= [], c = P.make({ ...d.q, id: P.make({}).id, k: p.k }); delete c.side; delete c.sd;
      while (l.some(q => q.k === c.k && q.x === c.x && q.y === c.y && q.w === c.w && q.h === c.h)) { c.x = r2(c.x + 5); c.y = r2(c.y + 5); } l.push(c); choose({ in: 'page', oid: p.it.id, id: c.id, side: p.side }); redo(); paint();
    }, true);
    /* 조판할 때 함께 알릴 것 */
    function notes() {
      const out = [], open = ['이미지 열기', () => A.go2('photo')], l = P.list(A.B), lost = l.filter(o => shots.get(look(o.q.f)) === null), have = new Set(K.natural(A.B)), boxes = P.boxes(A.B), full = boxes.filter(o => (!o.at || have.has(o.at)) && P.caption(o.q, o.master || K.masterOf(A.B, o.item, o.q.k), A.faceOf)?.over), away = [...l, ...boxes].filter(o => o.at && !have.has(o.at));
      if (lost.length) out.push([`이미지 파일을 찾지 못해 비워 두었습니다: ${[...new Set(lost.map(o => o.name))].slice(0, 5).join(', ')}`, open]); if (away.length) out.push([`쪽이 줄어 나오지 않는 이미지나 글상자가 ${away.length}개 있습니다.`, open]); if (full.length) out.push([`글이 넘치는 글상자가 ${full.length}개 있습니다: ${full.slice(0, 3).map(o => `‘${o.q.cap.trim().slice(0, 12)}’`).join(', ')}`, ['글상자 열기', () => A.go2('photo')]]); return out;
    }
    return { show, open, dress, draw, master, holds, take, drop, isImage, ready, embedder, base64, tidy, notes, keep, shot };
  };
})(typeof self !== 'undefined' ? self : this);
