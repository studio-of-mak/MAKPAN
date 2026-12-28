/* 따로 만든 화면을 왼쪽 메뉴에 끼우는 자리. 화면마다 파일 하나이고, app.js는 HKPlug에 문(A)을 건네고 탭이 열리면 그리라고 알리기만 한다.
   add({ id 탭 이름, group 묶음 이름, after 이 탭 뒤에, name, icon SVG 속, css, main 가운데 HTML, side 오른쪽 HTML, help 쓰는 법에 보탤 글, open(A) 한 번, draw(A) 그릴 때마다, shut(A) 떠날 때, check(A) 점검에 보탤 줄 }) */
(function (root) {
  const list = []; let A = null, on = '';
  function build(p) {
    const q = document, css = q.createElement('style');
    css.textContent = `body:not([data-tab=${p.id}]) :is(#p-${p.id},#s-${p.id}),[data-tab=${p.id}] :is(#stagebox,#side,#over)${p.side ? '' : `,[data-tab=${p.id}] #right`}{display:none}${p.side ? '' : `[data-tab=${p.id}] main{grid-template-columns:minmax(0,1fr)}`}${p.css || ''}`; q.head.append(css);
    const l = q.createElement('label'); l.innerHTML = `<input class="vh" type="radio" name="tab" value="${p.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${p.icon}</svg>${p.name}`;
    const near = q.querySelector(`#mode [value="${p.after}"]`)?.closest('label'), box = [...q.querySelectorAll('#mode .grpm')].find(g => g.querySelector('h2').textContent === p.group); if (near) near.after(l); else box?.append(l);
    const m = q.createElement('section'); m.className = 'pane'; m.id = 'p-' + p.id; m.setAttribute('aria-label', p.name); m.innerHTML = p.main; q.getElementById('mid').append(m);
    if (p.side) { const s = q.createElement('div'); s.id = 's-' + p.id; s.innerHTML = p.side; q.getElementById('right').append(s); }
    if (p.help) { const t = q.createElement('p'); t.textContent = p.help; (q.querySelector(`#guide [data-part="${p.group}"]`) || q.querySelector('#guide > details:last-of-type'))?.append(t); }
  }
  /* 앱에서는 클립보드 권한이 막혀 있어 옛 방식으로 복사한다 */
  async function copy(t) { const a = document.activeElement, e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } e.remove(); a?.focus?.({ preventScroll: true }); if (!ok) try { await navigator.clipboard.writeText(t); ok = true; } catch { } return ok; }
  root.HKPlug = {
    list, add: p => { list.push(p); if (root.document) build(p); },
    start(a) { A = a; A.copy = copy; for (const p of list) p.open?.(A); },
    draw(tab) { if (!A) return; if (on !== tab) { list.find(p => p.id === on)?.shut?.(A); on = tab; } list.find(p => p.id === tab)?.draw(A); },
  };
})(typeof window === 'undefined' ? globalThis : window);
