/* 삽지 그림: 끼우는 종이를 실제 크기와 자리의 비율 그대로 쪽 위에 그린다.
   x는 책등(안쪽)에서, y는 쪽 위에서 잰 mm. 비어 있으면 알맞은 자리에 놓는다. side는 그 쪽이 놓인 면('R'이면 책등이 왼쪽) */
function HKSlip(c) {
  const { esc, K, opt } = c, BLUE = '#35c3ff', r1 = v => Math.round(v * 10) / 10; let no = 0;
  const css = document.createElement('style'); css.textContent = `
#fslips{grid-template-columns:repeat(auto-fill,minmax(min(100%,560px),1fr))!important}.slg{position:relative;margin:6px 0 12px;padding:14px;border-radius:10px;background:#0b0b0d;touch-action:none;user-select:none;-webkit-user-select:none}.slg svg{display:block;width:100%;max-height:330px;font-family:inherit}.slg [data-m=move]{cursor:move}.slg [data-m=size]{cursor:nwse-resize}.slg small{display:block;margin-top:9px;color:var(--mute);font-size:12px;line-height:1.5}
.sh2.new{grid-template-columns:repeat(4,1fr)}.sh2.new label{grid-column:auto!important;grid-row:auto!important}.sh2.new .w2{grid-column:span 2!important}.sh2.new .w4{grid-column:1/-1!important}.sh2.new .key input{box-shadow:inset 0 0 0 1px ${BLUE}80}
#slipbox{width:min(760px,94vw);padding:20px 24px 24px;max-height:92vh;overflow:auto}#slipbox ul{list-style:none;margin:0;padding:0}#slipbox .oh{display:flex;align-items:center;justify-content:space-between;padding:0 0 8px}#slipbox h2{margin:0}#slipbox :is(input:not([type=checkbox]),select){width:100%;min-height:36px;padding:0 9px;border:0;border-radius:10px;background-color:#ffffff12;color:var(--ink)}#slipbox p{margin:12px 0 0;font-size:13px;line-height:1.5;color:var(--mute)}#slipbox .bad{color:#fff;font-weight:500}#slipbox p button{margin-left:8px;padding:4px 11px;border-radius:99px;background:var(--on);color:#fff}
.slv{position:absolute;inset:0;z-index:3;width:100%;height:100%;pointer-events:none;overflow:visible}.slv [data-slip]{pointer-events:auto;cursor:pointer}.pg .slv [data-slip]{pointer-events:none}
#papers{margin-top:18px}#papers h3{display:flex;align-items:center;justify-content:space-between}#papers .pr{display:grid;grid-template-columns:14px auto minmax(0,1fr);align-items:center;gap:6px 9px;padding:9px 0;border-bottom:1px solid var(--line)}#papers .pr i{width:14px;height:20px;border-radius:2px;background:repeating-linear-gradient(45deg,var(--c) 0 2px,color-mix(in srgb,var(--c) 30%,#0000) 2px 5px)}#papers .pr b{font-size:13px;font-weight:600;overflow-wrap:anywhere}#papers .pr small{justify-self:end;text-align:right;color:var(--mute);font-size:12px}#papers .pr input{grid-column:1/-1;width:100%;min-height:38px;padding:0 11px;border:0;border-radius:10px;background:var(--card);color:var(--ink);font-size:14px}#papers .pr input:placeholder-shown{box-shadow:inset 0 0 0 1px #ffffff80}#papers .chip{margin-top:10px}
.sh2.new .slp{grid-column:span 2;display:grid;gap:3px;min-width:0}.slp>div{display:flex;align-items:center;gap:8px;min-height:36px;min-width:0}.slp img{flex:none;width:36px;height:36px;object-fit:cover;border-radius:4px;background:#ffffff12}.slp .chip{flex:none;height:30px;line-height:30px;cursor:pointer}.slp em{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-style:normal;font-size:12px;color:var(--mute)}.slp .link{flex:none;font-size:13px}
@media(max-width:760px){.sh2.new{grid-template-columns:1fr 1fr}}`; document.head.append(css);

  function place(s, w, h) { const iw = +s.w || w, ih = +s.h || h; return { iw, ih, x: s.x !== '' && s.x !== undefined ? +s.x : s.how === 'loose' && iw < w ? r1((w - iw) / 2) : 0, y: s.y !== '' && s.y !== undefined ? +s.y : r1((h - ih) / 2) }; }
  /* 쪽 왼쪽 위에서 잰 네모 */
  function rect(s, side, w, h) { const p = place(s, w, h); return { x: side === 'R' ? p.x : w - p.x - p.iw, y: p.y, w: p.iw, h: p.ih }; }
  const wide = t => [...t].reduce((a, q) => a + (q.charCodeAt(0) > 255 ? .95 : .56), 0), size = s => `${s.w || '?'}×${s.h || '?'}mm`;
  function words(lines, cx, cy, w, h, most) { lines = lines.filter(Boolean); if (!lines.length) return ''; const f = Math.min(most, h * .8 / (lines.length * 1.35), ...lines.map((t, i) => w * .9 / wide(t) / (i ? .8 : 1))); if (!(f > 0)) return ''; return lines.map((t, i) => `<text x="${cx}" y="${cy + (i - (lines.length - 1) / 2) * f * 1.35 + f * .35}" text-anchor="middle" font-size="${f * (i ? .8 : 1)}" font-weight="${i ? 500 : 700}" fill="#00334a" stroke="#fff" stroke-width="${f * .22}" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`).join(''); }
  /* 쪽 하나 위의 삽지. ghost면 종이를 넘겼을 때 뒷면이 덮는 자리라 점선으로만. t는 선 굵기의 바탕(mm) */
  function shape(s, r, { ghost, t = 1, hit, pw }) {
    const id = `sl${++no}`, g = Math.max(3, Math.min(r.w, r.h, pw || 1e9) * .05), at = `x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"`, tag = hit ? ` data-slip="${s.id}"` : '';
    if (ghost) return `<rect ${at} fill="${BLUE}" fill-opacity=".07" stroke="${BLUE}" stroke-opacity=".8" stroke-width="${t}" stroke-dasharray="${t * 4} ${t * 3}"${tag}/>`;
    return `<defs><pattern id="${id}" width="${g}" height="${g}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${g * .3}" height="${g}" fill="${BLUE}" fill-opacity=".62"/></pattern></defs><rect ${at} fill="${BLUE}" fill-opacity=".3"${tag}/><rect ${at} fill="url(#${id})" stroke="${BLUE}" stroke-width="${t * 1.4}" pointer-events="none"/>`;
  }
  const info = s => [s.name, size(s), s.paper];
  /* n쪽 뒤의 삽지가 i번째 쪽에서 어떻게 보이는지: 'on' 앞면이 얹힘, 'back' 넘긴 뒷면, '' 없음 */
  const seen = (n, i, total) => n < 0 ? '' : i === (n < total ? n : n - 1) ? 'on' : n < total && i === n - 1 ? 'back' : '';
  const here = i => c.inserts().map(s => [s, seen(c.at(s), i, c.total())]).filter(q => q[1]);

  /* 펼쳐 보기와 책 띠의 쪽 위에 */
  function page(i, w, h, small) {
    const l = here(i); if (!l.length) return ''; const side = c.side(i), t = w / (small ? 130 : 260);
    return `<svg class="slv" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${l.map(([s, k]) => { const r = rect(s, side, w, h); return shape(s, r, { ghost: k === 'back', t, hit: !small, pw: w }) + (k === 'on' ? words(small ? [s.name] : info(s), r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, w), r.h, w * (small ? .13 : .062)) : ''); }).join('')}</svg>`;
  }
  /* 인쇄판의 칸 위에. 쪽이 돌아 앉은 만큼 함께 돌리고, 글씨만 바로 세운다. cell: { x, y, w, h, rot } (y는 위에서) */
  function plate(i, cell, size) {
    const l = here(i); if (!l.length) return ''; const side = c.side(i), { x, y, w, h, rot = 0 } = cell, cx = x + w / 2, cy = y + h / 2, a = rot * Math.PI / 180, id = `slp${++no}`, pw = size?.w || w, ph = size?.h || h, turned = rot % 180 !== 0, X = turned ? cx - pw / 2 : x, Y = turned ? cy - ph / 2 : y, W = turned ? pw : w, H = turned ? ph : h;
    return `<g pointer-events="none"><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><g transform="rotate(${rot} ${cx} ${cy}) translate(${X} ${Y})">${l.map(([s, k]) => shape(s, rect(s, side, W, H), { ghost: k === 'back', t: W / 260, pw: W })).join('')}</g></g>${l.filter(q => q[1] === 'on').map(([s]) => { const r = rect(s, side, W, H), L = Math.max(0, r.x), R = Math.min(W, r.x + r.w), dx = X + (L + R) / 2 - cx, dy = Y + r.y + r.h / 2 - cy; return words(info(s), cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a), R - L, r.h, W * .075); }).join('')}</g>`;
  }

  /* ---------- 정보 칸 ---------- */
  /* 3D로 보기에 쓰는 앞뒤 그림. 비워 두면 3D에서 이름과 크기만 적힌 종이로 보인다 */
  function pic(s, k) {
    const one = k === 'ba' && s.faces === 1, f = s[k];
    return `<div class="slp"><small>${k === 'fa' ? '앞면 그림' : '뒷면 그림'}</small><div>${one ? '<em>한 면만 인쇄해 뒷면은 비어 있습니다</em>' : `${f ? `<img data-pic="${f}" alt="">` : ''}<label class="chip"><input class="vh" type="file" accept="image/*" data-k="${k}" aria-label="${esc(s.name)} ${k === 'fa' ? '앞면' : '뒷면'} 그림 고르기">${f ? '바꾸기' : '이미지 고르기'}</label>${f ? `<button type="button" class="link" data-k="no${k}">빼기</button>` : '<em>비우면 3D에서 이름과 크기만 보입니다</em>'}`}</div></div>`;
  }
  async function pics(root) { for (const im of root.querySelectorAll('img[data-pic]')) { const u = await c.pic?.(im.dataset.pic); if (u && im.isConnected) im.src = u; } }
  function card(s) {
    const st = c.state(s), n = c.at(s), { w, h } = c.size(), p = place(s, w, h), f = (label, html, k = '') => `<label class="${k}"><small>${label}</small>${html}</label>`, num = (k, v, a, more = '') => `<input type="number" min="${k === 'x' || k === 'y' ? -500 : 1}" max="3000" step="any" data-k="${k}" value="${v}" aria-label="${a}"${more}>`;
    return `<li data-id="${s.id}" class="${s.done ? 'done' : ''}"><div class="sh1"><label class="ok" title="파일에 넣었으면 켜기"><input type="checkbox" data-k="done" aria-label="파일에 넣음"${s.done ? ' checked' : ''}></label><input data-k="name" class="nm" value="${esc(s.name)}" aria-label="삽지 이름" maxlength="60"><button type="button" class="round" data-k="del" aria-label="${esc(s.name)} 지우기" title="지우기">×</button></div>
      <div class="slg" data-slg="${s.id}">${picture(s)}<small>실제 비율입니다. 하늘색 종이를 끌면 자리가, 모서리를 끌면 크기가 바뀝니다. 점선은 종이를 넘겼을 때 뒷면이 덮는 자리입니다.</small></div>
      <div class="sh2 new">${f('몇 쪽 뒤', `<input data-k="n" value="${n < 0 ? '' : n === 0 ? '0' : esc(c.name(n - 1))}" inputmode="numeric" title="0을 적으면 책 맨 앞">`)}${f('면 수', `<select data-k="faces">${opt(K.FACES, s.faces)}</select>`)}${f('넣는 방법', `<select data-k="how">${opt(K.HOWS, s.how)}</select>`, 'w2')}${f('가로 (mm)', num('w', s.w, '가로'))}${f('세로 (mm)', num('h', s.h, '세로'))}${f('책등에서 (mm)', num('x', s.x ?? '', '책등에서', ` placeholder="${p.x}"`))}${f('위에서 (mm)', num('y', s.y ?? '', '위에서', ` placeholder="${p.y}"`))}${f('종이', `<input data-k="paper" value="${esc(s.paper)}" placeholder="예: 트레싱지 90g" list="papernames" maxlength="80">`, 'w2 key')}${f('메모', `<input data-k="note" value="${esc(s.note)}" placeholder="인쇄 색, 접는 방향, 붙이는 풀" maxlength="500">`, 'w2')}${pic(s, 'fa')}${pic(s, 'ba')}</div>
      <p class="${st.ok ? 'good' : 'bad'}">${st.ok ? `넣을 수 있는 자리입니다.${st.note ? ' ' + st.note : ''}` : esc(st.why)}${st.near ? `<button type="button" data-k="near" data-n="${st.near}">${c.name(st.near - 1)}쪽 뒤로 옮기기</button>` : ''}</p></li>`;
  }
  /* 펼침면 위에 놓인 모습. 앞뒤 쪽의 실제 그림을 깔고 치수를 함께 적는다 */
  function picture(s) {
    const { w, h } = c.size(), n = c.at(s), T = c.total(), rtl = c.side(0) === 'L', m = Math.max(w, h) * .09; if (n < 0) return '';
    const on = n < T ? n : n - 1, side = c.side(on), back = n > 0 && n < T ? n - 1 : null, ox = q => q === 'R' ? w : 0, r = rect(s, side, w, h), q = { ...r, x: r.x + ox(side) }, L = Math.min(0, q.x), R = Math.max(2 * w, q.x + q.w), U = Math.min(0, q.y), D = Math.max(h, q.y + q.h), t = w / 230, fz = Math.max(w, h) * .038, other = side === 'R' ? 'L' : 'R';
    const pg = (i, sd) => `<rect x="${ox(sd)}" width="${w}" height="${h}" fill="#fff"/><g data-art="${i}" data-x="${ox(sd)}"></g><text x="${ox(sd) + w / 2}" y="${h + fz * 1.5}" text-anchor="middle" font-size="${fz}" fill="#a8a8a8">${esc(c.name(i))}쪽</text>`, dim = (x1, y1, x2, y2, txt, vert) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${BLUE}" stroke-width="${t}"/><text ${vert ? `transform="translate(${x1 + (side === 'R' ? fz * 1.25 : -fz * .5)} ${(y1 + y2) / 2}) rotate(-90)"` : `x="${(x1 + x2) / 2}" y="${y1 - fz * .45}"`} text-anchor="middle" font-size="${fz}" font-weight="600" fill="${BLUE}">${txt}</text>`, vx = side === 'R' ? Math.max(2 * w, q.x + q.w) + m * .3 : Math.min(0, q.x) - m * .3;
    return `<svg viewBox="${L - m * 1.2} ${U - m} ${R - L + 2.4 * m} ${D - U + 2 * m}" role="img" aria-label="${esc(s.name)}, ${size(s)}">${back !== null && c.side(back) !== side ? pg(back, c.side(back)) : `<rect x="${ox(other)}" width="${w}" height="${h}" fill="#ffffff0a" stroke="#ffffff30" stroke-width="${t}"/>`}${pg(on, side)}<path d="M${w} 0V${h}" stroke="#0004" stroke-width="${t}"/>${back !== null && c.side(back) !== side ? `<g pointer-events="none" transform="translate(${ox(other)} 0)">${shape(s, rect(s, other, w, h), { ghost: true, t: t * 1.2 })}</g>` : ''}${shape(s, q, { t: t * 1.2, pw: w })}<rect data-m="move" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="#0000"/><g pointer-events="none">${words([s.name, s.paper], q.x + q.w / 2, q.y + q.h / 2, q.w, q.h, w * .075)}${dim(q.x, U - m * .3, q.x + q.w, U - m * .3, r1(q.w) + 'mm')}${dim(vx, q.y, vx, q.y + q.h, r1(q.h) + 'mm', true)}</g><rect data-m="size" x="${(side === 'R' ? q.x + q.w : q.x) - fz * .55}" y="${q.y + q.h - fz * .55}" width="${fz * 1.1}" height="${fz * 1.1}" rx="${fz * .15}" fill="#fff" stroke="${BLUE}" stroke-width="${t * 1.6}"/></svg>`;
  }
  async function art(root) { for (const g of root.querySelectorAll('[data-art]')) { const a = await c.art(+g.dataset.art), { w, h } = c.size(); if (a && g.isConnected) g.innerHTML = `<svg x="${g.dataset.x}" y="0" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${a.url}" x="${(w - a.w) / 2}" y="${(h - a.h) / 2}" width="${a.w}" height="${a.h}" preserveAspectRatio="none" opacity=".75"/></svg>`; } }
  function fill(ul, l, none = '') { ul.innerHTML = l.map(card).join('') || none; art(ul); pics(ul); }

  /* 그림에서 끌기: 0.5mm씩. 책등과 위아래 가장자리에는 살짝 붙는다 */
  let drag = null; const snap = v => Math.round(v * 2) / 2;
  document.addEventListener('pointerdown', e => {
    const k = e.target.dataset?.m, box = k && e.target.closest('.slg'); if (!box || e.button) return; const s = c.inserts().find(q => q.id === box.dataset.slg), svg = box.querySelector('svg'); if (!s) return; e.preventDefault(); if (/INPUT|SELECT/.test(document.activeElement?.tagName)) document.activeElement.blur();
    const { w, h } = c.size(), n = c.at(s), M = svg.getScreenCTM(); drag = { k, s, box, w, h, sx: e.clientX, sy: e.clientY, z: M.a, dir: c.side(n < c.total() ? n : n - 1) === 'R' ? 1 : -1, p: place(s, w, h), art: [...svg.querySelectorAll('[data-art]')].map(g => g.innerHTML) };
  });
  addEventListener('pointermove', e => {
    if (!drag) return; const { k, s, box, w, h, p } = drag, dx = (e.clientX - drag.sx) / drag.z * drag.dir, dy = (e.clientY - drag.sy) / drag.z, near = (v, l) => { const q = l.find(x => Math.abs(x - v) < 2.5); return q === undefined ? snap(v) : r1(q); };
    if (k === 'move') { s.x = Math.max(0, Math.min(Math.max(0, w - 5), near(p.x + dx, [0, (w - p.iw) / 2, w - p.iw]))); s.y = Math.max(Math.min(0, h - p.ih), Math.min(Math.max(0, h - p.ih), near(p.y + dy, [0, (h - p.ih) / 2, h - p.ih]))); }
    else { s.x = p.x; s.y = p.y; s.w = Math.max(10, Math.min(3000, near(p.iw + dx, [w - p.x]))); s.h = Math.max(10, Math.min(3000, near(p.ih + dy, [h - p.y]))); }
    drag.moved = true; box.querySelector('svg').outerHTML = picture(s); box.querySelectorAll('[data-art]').forEach((g, i) => { g.innerHTML = drag.art[i]; }); const li = box.closest('li'); for (const q of ['x', 'y', 'w', 'h']) li.querySelector(`[data-k=${q}]`).value = s[q];
  });
  const drop = () => { if (!drag) return; const m = drag.moved; drag = null; if (m) c.update(); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  /* ---------- 어느 화면에서나 여는 창 ---------- */
  const box = document.createElement('dialog'); box.id = 'slipbox'; box.setAttribute('aria-labelledby', 'sliph'); box.innerHTML = '<div class="oh"><h2 id="sliph">삽지</h2><button type="button" class="round" aria-label="닫기">×</button></div><ul></ul>'; document.body.append(box); let now = null;
  const names = document.createElement('datalist'); names.id = 'papernames'; names.innerHTML = ['트레싱지 90g', '미색 모조지 100g', '백색 모조지 120g', '아트지 150g', '스노우지 150g', '크라프트지 120g', '색지 120g', '한지'].map(t => `<option value="${t}">`).join(''); document.body.append(names);
  box.querySelector('.oh button').onclick = () => box.close(); box.addEventListener('close', () => { now = null; }); box.addEventListener('keydown', e => e.stopPropagation());
  function open(id) { now = id; if (!box.open) box.showModal(); redraw(); box.querySelector('[data-k=paper]')?.focus({ preventScroll: true }); }
  function redraw() { if (!box.open) return; const s = c.inserts().find(q => q.id === now); if (!s) return box.close(); const k = box.contains(document.activeElement) && document.activeElement.dataset.k; fill(box.querySelector('ul'), [s]); if (k) box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); }

  /* ---------- 인쇄판 옆 칸: 어떤 종이를 쓰는지 ---------- */
  const side = document.createElement('div'); side.id = 'papers';
  /* rows: [{ ids, pages, name, note, color(class) }] */
  function papers(rows, on) {
    side.hidden = !on; if (!on) return; const k = side.contains(document.activeElement) ? document.activeElement.dataset.p : null, ins = c.inserts();
    side.innerHTML = `<h3>다른 종이와 삽지</h3>${rows.map((r, i) => `<div class="pr"><i class="${r.color}"></i><b>${esc(r.name)}</b><small>${esc(r.pages)}</small><input data-p="${i}" value="${esc(r.note)}" placeholder="어떤 종이인가요? 예: 트레싱지 90g" aria-label="${esc(r.pages)}에 쓰는 종이" list="papernames" maxlength="500"></div>`).join('')}${ins.map(s => `<div class="pr"><i style="--c:${BLUE}"></i><b>${esc(s.name)}</b><small>${esc(c.where(s))}, ${size(s)} <button type="button" class="link" data-open="${s.id}">자세히</button></small><input data-p="${s.id}" value="${esc(s.paper)}" placeholder="어떤 종이인가요? 예: 엽서지 220g" aria-label="${esc(s.name)} 종이" list="papernames" maxlength="80"></div>`).join('')}${rows.length || ins.length ? '' : '<p class="note">책에서 쪽을 고르고 ‘가공’에서 ‘다른 종이’를 붙이면, 어떤 종이인지 여기에 적을 수 있습니다. 적은 이름은 인쇄판에도 보입니다.</p>'}<button type="button" class="chip" data-add>삽지 추가</button>`;
    side.onchange = e => { e.stopPropagation(); const p = e.target.dataset.p, v = e.target.value.trim(), s = ins.find(q => q.id === p); if (s) s.paper = v; else c.note(rows[+p].ids, v); c.update(); };
    side.onclick = e => { const id = e.target.dataset.open; if (id) open(id); if (e.target.dataset.add !== undefined) c.add(); }; if (k !== null) side.querySelector(`[data-p="${k}"]`)?.focus({ preventScroll: true });
  }
  return { page, plate, fill, open, redraw, papers, side, box, seen };
}
