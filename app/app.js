{
const H = Harikomi, K = Book, T = Type, $ = id => document.getElementById(id), KEY = 'harikomi-books-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), r1 = v => Math.round(v * 10) / 10;
const pad = n => String(n).padStart(2, '0'), now = new Date(), today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const BIND = [
  ['saddle', '중철', '철심 박기', '<path d="M22 4v22M22 4C16 1 9 1 4 3v22c5-2 12-2 18 1M22 4c6-3 13-3 18-1v22c-5-2-12-2-18 1M20 10h4M20 19h4"/>'],
  ['perfect', '무선', '책등 풀칠', '<path d="M10 4h26v22H10zM10 4 6 7v22l4-3M6 29h26l4-3M6 7h4"/>'],
  ['sewn', '사철', '실로 엮기', '<path d="M8 3h28v6H8a3 3 0 0 1 0-6zM8 12h28v6H8a3 3 0 0 1 0-6zM8 21h28v6H8a3 3 0 0 1 0-6zM12 3v24"/>'],
  ['nup', '낱장', '명함·엽서', '<path d="M5 3h15v11H5zM24 3h15v11H24zM5 17h15v11H5zM24 17h15v11H24z"/>'],
];
const DEF = { binding: 'saddle', paper: 'guk4', cw: 500, ch: 350, set: {}, direction: 'ltr', flip: 'auto', arrange: 'repeat', thick: 0.1, range: '', srcBleed: '', shape: 'auto', blankAt: 'auto', blankPage: 2, fitPages: true,
  tab: 'body', view: 'both', zoom: 92, showImage: true, showText: true, showStep: false, showMaster: false, showList: false, span: 'month', together: false, stamp: false, cPaper: 'guk2', cSet: {}, cSlots: {}, spine: '', pages: '', flap: 0, spineText: '', spineDir: 'lie', spineSize: '', spineFont: '', cKind: 'auto', spineInk: '0 0 0 100', spineBg: '0 0 0 0', cBleedIn: '', cvUse: 'auto', cvId: 'note', cvAuthor: '', cvPub: '', cvInk: '', cvLook: '',
  cropMarks: true, foldMarks: true, regMarks: true, collate: true, label: true, numbers: true, showTags: true, showPress: true, showGuides: true, mgrid: 'none', mstep: 5, spcols: 0, spguide: false };


/* ---------- 책 ---------- */
/* 샘플 책(nalgae.js): 처음 여는 사람에게는 책장에 놓아 두고, 이미 책이 있는 사람에게는 책장 끝에서 꺼내 볼 수 있게만 한다. 치우거나 지우면 다시 놓지 않는다 */
const SAMPLE = 'makpan-sample';
let store = { cur: '', books: [] }, saved = true, fresh = null;
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) store = { cur: s.cur, books: s.books.map(K.clean) }; } catch (e) { console.error(e); }
if (!store.books.length) {
  let old = {}; try { old = JSON.parse(localStorage.getItem('harikomi-v1') || '{}') || {}; } catch {}
  delete old.range; if (Object.keys(old).length || localStorage[SAMPLE] === 'off') store.books = [K.exampleBook(today(), old)]; else store.books = [fresh = HKNalgae.make(K, today())];
}
let B, st, snap = '', undo = [], redo = [];
/* 원고와 일정은 book.js가, 하리꼬미 설정은 여기서 지킨다: 기본값과 종류가 다른 값은 버린다 */
const settings = x => { const o = { ...DEF }; for (const k in DEF) if (x && k in x && (typeof x[k] === typeof DEF[k] || (DEF[k] === '' && typeof x[k] === 'number') || (typeof DEF[k] === 'number' && typeof x[k] === 'string'))) o[k] = x[k] ?? DEF[k];
  if (x && !('cvId' in x) && x.spineText) o.cvId = ''; // 책등을 손수 꾸며 둔 옛 책은 그대로 둔다
  if (!['auto', 'long', 'short'].includes(o.flip)) o.flip = 'auto'; if (!BIND.some(b => b[0] === o.binding)) o.binding = DEF.binding;
  for (const k of ['paper', 'cPaper']) if (!['custom', 'none'].includes(o[k]) && !H.PAPERS.some(p => p.id === o[k])) { const near = o[k].replace('sagyuk', 'guk'); o[k] = H.PAPERS.some(p => p.id === near) ? near : DEF[k]; } // 없앤 46계열은 같은 절수의 국전으로
  return o; };
function bind(b) { B = b; st = B.set = settings(B.set); store.cur = B.id; }
bind(store.books.find(b => b.id === store.cur) || store.books[0]);
// 보기 상태(탭, 크기)는 되돌리기에 넣지 않는다
const LOOK = ['tab', 'view', 'zoom', 'showImage', 'showText', 'showStep', 'showMaster', 'showList', 'span', 'together', 'numbers', 'showTags', 'showPress', 'showGuides', 'mgrid', 'mstep', 'spcols', 'spguide'];
const freeze = () => JSON.stringify(B, function (k, v) { return (this === st && LOOK.includes(k)) || (k === 'n' && 'chars' in this) ? undefined : v; });
function keep() {
  const s = freeze(), sc = window.HKScrub; // 숫자 칸을 끄는 동안(scrub.js)에는 처음 한 번만 되돌리기에 쌓는다
  if (s !== snap && calm && snap) snap = s; // 되돌린 뒤 화면을 다시 그리며 채운 값(접는 선 등)은 손댄 것이 아니다
  if (s !== snap) { if (snap && !(sc?.held > 1)) { undo.push(snap); if (undo.length > 80) undo.shift(); } redo = []; if (sc?.held) sc.held = 2; snap = s; }
  $('undo').disabled = !undo.length; markSave();
  try { localStorage.setItem(KEY, JSON.stringify(store)); saved = true; } catch { if (saved) $('state').textContent = '이 브라우저에서는 책을 저장해 둘 수 없습니다. 책장에서 파일로 내보내 두세요.'; saved = false; }
}
if (window.HKScrub) HKScrub.settle = () => { if (undo.length && undo.at(-1) === snap) undo.pop(); $('undo').disabled = !undo.length; }; // 끌다가 처음 값으로 돌아왔으면 되돌릴 것도 없다
/* 되돌리거나 다시 실행한 뒤 아직 아무것도 만지지 않았는지. 그동안 달라진 값으로는 기록을 쌓거나 다시 실행을 비우지 않는다 */
let calm = false;
for (const k of ['pointerdown', 'keydown', 'input', 'change', 'drop', 'paste', 'cut']) addEventListener(k, e => { if (!/^(Meta|Control|Shift|Alt)$/.test(e.key || '')) calm = false; }, true);
/* 작업 저장. 고칠 때마다 저절로도 남지만, 누르면 바로 적고 앱에서는 백업 파일까지 새로 쓴다 */
let savedAs = ''; const workNow = () => `${B.id}/${touched}/${snap}`, FOR3D = ['stock', 'spot', 'riso', 'fx']; let aim = null;
function markSave() { const on = savedAs === workNow(), b = $('save'); b.textContent = on ? '저장됨' : '저장'; b.classList.toggle('kept', on); }
/* 저장한 화면에서 보던 쪽. 다음에 3D를 열 때 그 쪽을 펼친다 */
function spotNow() { if (st.tab === 'riso') return riso.cover ? 'cover' : riso.at; if (st.tab !== 'stock' && st.tab !== 'spot') return null; if (stock.view.cover) return 'cover'; if (st.tab === 'stock' && stock.view.side === 'body' && stock.view.sel.size) return Math.min(...stock.view.sel) * (st.binding === 'nup' ? 1 : 2); return (spotUI.views()[stock.view.pos] || []).find(Boolean)?.i ?? null; }
async function saveWork() {
  const a = document.activeElement; if (a?.tagName === 'INPUT' && !/radio|checkbox|range|file/.test(a.type)) { a.blur(); a.focus({ preventScroll: true }); } // 적던 칸의 값까지
  flushText(); keep(); const sign = workNow(), ok = saved, in3d = FOR3D.includes(st.tab); if (in3d) aim = spotNow();
  if (vault) { await keeping; await backUp(B, true); }
  if (!ok && (!vault || vaultNote)) return hint('저장하지 못했습니다. 내보내기에서 막판 책 파일로 저장해 두세요.'); savedAs = sign; markSave();
  hint(`저장했습니다.${in3d ? ' 3D로 보기에도 반영했습니다.' : ''}${vault && vaultNote ? ` ${vaultNote}` : ''}`);
  if (in3d) { const t = $('state').textContent, b = Object.assign(document.createElement('button'), { type: 'button', textContent: '3D로 보기', onclick: () => { $('state').textContent = ''; go2('view3d'); } }); $('state').append(b); clearTimeout(hintT); hintT = setTimeout(() => { if ($('state').textContent === t + b.textContent) $('state').textContent = ''; }, 8000); }
}
const goBack = () => travel(undo, redo), goFwd = () => travel(redo, undo);
function travel(from, to) {
  if (!from.length) return;
  to.push(freeze()); const look = Object.fromEntries(LOOK.map(k => [k, st[k]])), b = JSON.parse(from.pop());
  // 조판해서 센 쪽수(n)는 되돌리기에 담지 않으니 지금 값을 물려준다. 글이 달라졌으면 다시 조판하면서 고쳐진다
  const n = new Map(B.parts.flatMap(p => p.items).map(i => [i.id, i.n])); for (const i of b.parts.flatMap(p => p.items)) i.n = n.get(i.id) ?? null;
  store.books[store.books.indexOf(B)] = b; snap = ''; picks.clear(); b.set = { ...b.set, ...look }; bind(b); snap = freeze(); calm = true; refresh(true);
}

/* 넣은 PDF는 이 기기의 브라우저 저장소에 두었다가 책을 다시 열 때 불러온다 */
const db = new Promise((ok, no) => { try { const r = indexedDB.open('harikomi', 1); r.onupgradeneeded = () => r.result.createObjectStore('pdf'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
db.catch(() => {});
let touched = 0; // 넣은 파일과 그림이 바뀐 횟수. 자동 백업이 본다
const files = async (mode, f) => { if (mode === 'readwrite') touched++; try { const t = (await db).transaction('pdf', mode), r = f(t.objectStore('pdf')); return await new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } catch (e) { console.warn(e); return null; } };

// 본문과 표지는 파일과 결과를 따로 갖는다. J가 지금 보고 있는 쪽
const blank = () => ({ doc: null, js: null, name: '', isSample: true, key: '', src: [], list: [], pl: null, cur: 0, pos: 0, thumbs: new Map() });
let grid = [], picks = new Set(), setNotes = [];
let jobs = { body: blank(), cover: blank() }, J = jobs.body, o = null, job = 0, sel = null;
const isCover = () => J === jobs.cover, setKey = () => isCover() ? 'cSet' : 'set', paperKey = () => isCover() ? 'cPaper' : 'paper';

/* 자동 설정 항목: [키, 이름, 설명, 종류, 선택지/단위, 보일 조건] */
const yes = [[true, '예'], [false, '아니요']];
const AUTOS = [
  ['sheetPages', '접지', '한 장에 앉힐 쪽수. 두 배가 될 때마다 한 번 더 접음', 'sel', [], s => s.binding !== 'nup'],
  ['nest', '한 대에 겹칠 장수', '끼워서 함께 꿰맬 종이', 'num', '장', s => s.binding === 'sewn'],
  ['duplex', '양면 인쇄', '홀수 쪽이 앞, 짝수 쪽이 뒤', 'sel', yes, s => s.binding === 'nup'],
  ['turn', '돈땡', '앞뒤를 한 판에 앉혀 판 수를 절반으로', 'sel', yes],
  ['fill', '빈 자리 채우기', '남는 자리에 같은 판을 반복', 'sel', yes, s => s.binding !== 'nup'],
  ['bleed', '도련', '재단선 밖 여분', 'num', 'mm'],
  ['spineGap', '책등 갈이 여백', '풀칠하면서 갈려 나갈 몫', 'num', 'mm', s => s.binding !== 'nup'],
  ['gripper', '물림', '인쇄기가 종이를 무는 아래쪽 여백', 'num', 'mm'],
];
const EXTRA = [
  ['range', '사용할 쪽', '예: 3-98 (표지를 뺄 때)', 'text', '전체'],
  ['shape', '원본 형태', '펼침면이면 한 쪽씩 나눔', 'sel', [['auto', '알아서 판단'], ['pages', '낱쪽'], ['spreads', '펼침면']], s => s.binding !== 'nup'],
  ['blankAt', '빈 쪽 위치', '쪽수가 4의 배수가 아닐 때', 'sel', [['auto', '자동'], ['back', '뒤표지 앞'], ['front', '앞표지 뒤'], ['end', '맨 뒤'], ['at', '쪽 지정']], s => s.binding !== 'nup'],
  ['blankPage', '빈 쪽을 넣을 곳', '이 쪽 바로 앞에 들어감', 'num', '2', s => s.binding !== 'nup' && s.blankAt === 'at'],
  ['srcBleed', '원본에 든 도련', 'PDF에 재단 정보가 없을 때 입력', 'num', '자동'],
  ['arrange', '낱장 배열', '여러 종류를 앉히는 순서', 'sel', [['repeat', '판마다 한 종류'], ['sequence', '순서대로'], ['stack', '재단 후 쌓기']], s => s.binding === 'nup'],
  ['direction', '넘김 방향', '세로쓰기·만화는 오른쪽 묶음', 'sel', [['ltr', '왼쪽 묶음'], ['rtl', '오른쪽 묶음']], s => s.binding !== 'nup'],
['flip', '양면 넘김', '프린터 설정과 같아야 함', 'sel', [['auto', '자동 (용지에 맞춤)'], ['long', '긴 쪽 넘김'], ['short', '짧은 쪽 넘김']]],
  ['thick', '종이 한 장 두께', '겹칠수록 안쪽 쪽을 책등으로 당김', 'num', '0.1', s => s.binding === 'saddle' || s.binding === 'sewn'],
];
const COVER = [
  ['cKind', '파일 구성', '표지 PDF가 어떻게 되어 있는지', 'sel', [['auto', '알아서 판단'], ['pages', '앞뒤가 따로'], ['spread', '이미 펼친 표지']]],
  ['pages', '본문 쪽수', '책등 두께를 계산할 때 씀', 'num', '쪽'],
  ['thick', '본문 종이 두께', '한 장 두께. 종이 회사 표에서 확인', 'num', '0.1'],
  ['spine', '책등 두께', '본문 쪽수 ÷ 2 × 종이 두께', 'num', 'mm'],
  ['flap', '날개 폭', '없으면 0', 'num', 'mm', m => !m.spread],
  ['direction', '넘김 방향', '오른쪽 묶음이면 앞표지가 왼쪽', 'sel', [['ltr', '왼쪽 묶음'], ['rtl', '오른쪽 묶음']], m => !m.spread],
  ['spineText', '책등 글자', '제목과 지은이', 'text', '비워 두면 글자 없음', m => !m.spread && !m.slots.spine],
  ['spineDir', '글자 방향', '', 'sel', [['lie', '눕혀서'], ['stand', '세워서']], m => !m.spread && !m.slots.spine],
  ['spineSize', '글자 크기', '', 'num', 'pt', m => !m.spread && !m.slots.spine],
  ['spineFont', '글꼴', '', 'font', '', m => !m.spread && !m.slots.spine],
  ['spineInk', '글자 색', '', 'ink', '', m => !m.spread && !m.slots.spine],
  ['spineBg', '책등 바탕색', '', 'ink', '', m => !m.spread && !m.slots.spine],
];
const SLOTS = [['front', '앞표지'], ['back', '뒤표지'], ['spine', '책등'], ['flapFront', '앞날개'], ['flapBack', '뒤날개'], ['frontIn', '앞표지 안쪽'], ['backIn', '뒤표지 안쪽'], ['flapFrontIn', '앞날개 안쪽'], ['flapBackIn', '뒤날개 안쪽']];
const CHECKS = [['fitPages', '크기가 다른 쪽을 판형에 맞춰 조정'], ['cropMarks', '재단선'], ['foldMarks', '접지선'], ['regMarks', '맞춤표(돔보)'], ['collate', '접장표 (책등 순서 표시)'], ['label', '판 이름']];

$('binding').innerHTML = BIND.map(([id, n, d, p]) => `<label><input class="vh" type="radio" name="binding" value="${id}"><svg viewBox="0 0 44 31" aria-hidden="true">${p}</svg>${n}<small>${d}</small></label>`).join('');
const chip = (id, n, d) => `<label><input class="vh" type="radio" name="paper" value="${id}">${n}<small>${d}</small></label>`;
$('paper').innerHTML = H.GROUPS.filter(g => g[0]).map(([g, d, l]) => `<h3>${g}<small>${d}</small></h3><div class="opts">${l.map(([id, n, w, h]) => chip(id, n, `${w}×${h}`)).join('')}</div>`).join('')
  + `<h3>그 밖에</h3><div class="opts two">${chip('custom', '직접 입력', '원하는 크기')}${chip('none', '용지 없이', '판 크기로 저장')}</div>`;

$('others').insertAdjacentHTML('beforeend', H.PAPERS.filter(p => !p.group).map(p => `<option value="${p.id}">${p.name} (${p.w}×${p.h})</option>`).join(''));

// J.alt: 고른 용지에 판이 들어가지 않을 때 대신 쓰는 용지. 고른 값은 그대로 두므로 판형을 줄이면 원래 용지로 돌아온다
const paperId = () => J.alt || st[paperKey()];
const paperOf = (id = paperId()) => id === 'none' ? { id, name: '판 크기 종이', w: 0, h: 0 } : id === 'custom' ? { name: `${st.cw}×${st.ch}`, w: +st.cw || 1, h: +st.ch || 1 } : H.PAPERS.find(p => p.id === id);
const sheetFed = p => !!p.id && !/국전/.test(p.group); // 재단된 낱장 용지. 국전 계열과 직접 입력한 용지는 크기를 보고 옵셋인지 정한다
function options() {
  const p = paperOf(), base = { ...st, ...st[setKey()], paperW: p.w, paperH: p.h, noPaper: p.id === 'none', digital: sheetFed(p), bare: J.src.some(x => x.bleed < 2.95), thick: Math.max(0, +st.thick || 0) };
  return isCover() ? { ...base, binding: 'cover', fitPages: false, cover: J.cover, duplex: Object.entries(J.cover.slots).some(([k, v]) => /In$/.test(k) && v > 0) } : base;
}

/* ---------- 표지 ---------- */
const cmyk = t => { const a = String(t).split(/[^\d.]+/).filter(Boolean).map(v => Math.min(100, +v || 0)); return a.length === 4 ? a : null; };
const INK = [[0, 174, 239], [236, 0, 140], [255, 242, 0], [35, 31, 32]];
const rgb = a => `rgb(${[0, 1, 2].map(ch => Math.round(255 * a.reduce((p, v, i) => p * (1 - v / 100 * (1 - INK[i][ch] / 255)), 1))).join()})`;

function drawSpine(w, h, scale, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), text = st.spineText.trim();
  c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const mine = isFont(st.spineFont), fam = mine ? screenFace(st.spineFont) : st.spineFont, font = z => `${mine && fam ? 400 : 700} ${z}px ${fam ? JSON.stringify(fam) + ',' : ''}"Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
  const chars = [...text], stand = st.spineDir === 'stand';
  let z = (+st.spineSize ? +st.spineSize / H.MM : Math.min(w * 0.55, 14)) * scale;
  g.font = font(z);
  const len = stand ? chars.length * z * 1.08 : g.measureText(text).width, max = h * scale * 0.86;
  if (len > max) z *= max / len;
  g.font = font(z); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.translate(c.width / 2, c.height / 2);
  if (stand) chars.forEach((ch, i) => g.fillText(ch, 0, (i - (chars.length - 1) / 2) * z * 1.08));
  else { g.rotate(Math.PI / 2); g.fillText(text, 0, 0); }
  return c;
}
function spineMask(w, h) {
  const c = drawSpine(w, h, Math.min(1200 / 25.4, Math.sqrt(24e6 / (w * h)), 16000 / h), '#000'), W = c.width, R = Math.ceil(W / 8);
  const d = c.getContext('2d').getImageData(0, 0, W, c.height).data, bits = new Uint8Array(R * c.height);
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 127) bits[Math.floor(n / W) * R + (n % W >> 3)] |= 128 >> (n % W & 7);
  return { w: W, h: c.height, bits };
}

/* 표지 템플릿(covers.js): 표지 파일이 없을 때 쓴다. seat는 템플릿 PDF의 몇째 쪽이 어느 자리인지 */
HKCovers.face = id => faces.get(id);
const cvOn = () => HKCovers.list.find(t => t.id === st.cvId), cvInk = (x = st) => x.cvInk.split(',');
const cvSpine = () => { const n = jobs.body.src.length ? Math.ceil(jobs.body.list.length / 4) * 4 : 160; return st.spine === '' ? Math.round((+st.pages || n) / 2 * Math.max(0, +st.thick || 0) * 10) / 10 : Math.max(0, +st.spine || 0); };
const cvSize = () => { const b = jobs.body, { w, h } = b.isSample || !b.doc ? B : H.splitSpreads(H.readSource(b.doc, null), st.shape, false).src[0]; return { w, h }; };
const cvOpts = () => ({ ...cvSize(), spine: cvSpine(), flap: Math.max(0, +st.flap || 0), direction: st.direction, title: B.title, author: st.cvAuthor, publisher: st.cvPub, colors: cvInk(), look: st.cvLook });
const cvKey = () => cvOn() ? JSON.stringify([st.cvId, cvOpts()]) : Object.values(cvSize()).join('/');
async function cvPanel() {
  $('cvbox').hidden = !isCover() || !J.isSample; if ($('cvbox').hidden) return;
  for (const id of new Set(HKCovers.list.flatMap(t => t.need))) if (!faces.has(id)) await loadFace(id);
  if (isCover() && J.isSample) HKCovers.panel($('cvbox'), { id: st.cvId, title: B.title, author: st.cvAuthor, publisher: st.cvPub, colors: cvInk(), look: st.cvLook }, cvSize(), d => { if (d.look) st.cvLook = d.look; if (d.title) $('title').value = B.title = d.title; if ('id' in d) st.cvId = d.id; if ('author' in d) st.cvAuthor = d.author; if ('publisher' in d) st.cvPub = d.publisher; if (d.colors) st.cvInk = d.colors.join(); update(); }, (at, c, done) => HKPick.open(at, { value: c, swatches: SWATCH, done: v => { v = v?.[0] === '#' ? v : HUES[v]; if (v && v !== c) done(v.toLowerCase()); } }));
}

/* 표지를 따로 만들지 않는 책. 진은 처음부터 그렇고(1쪽과 마지막 쪽이 겉면), 표지 PDF를 넣었거나 표지를 꾸며 둔 진은 표지가 있는 것으로 본다 */
const noCover = () => st.cvUse === 'none' || (st.cvUse !== 'own' && B.tpl === 'zine' && jobs.cover.isSample && ![st.cvAuthor, st.cvPub, st.cvInk, st.cvLook, st.spineText.trim(), +st.flap || 0].some(Boolean) && st.cvId === DEF.cvId);
const coverSrc = () => H.readSource(jobs.cover.doc, st.cBleedIn === '' ? null : Math.max(0, +st.cBleedIn || 0));
/* 책등에 쪽이 없으면 바탕색과 글자를 직접 그린다 */
function coverSet(src) {
  const m = coverModel(src), text = st.spineText.trim();
  if (!m.spread && !m.slots.spine && m.spine > 0) m.paint = { fg: cmyk(st.spineInk) || [0, 0, 0, 100], bg: cmyk(st.spineBg), text, mask: text ? spineMask(m.spine, m.h) : null };
  return m;
}
/* 펼친 표지 한 장(뒤표지, 책등, 앞표지, 날개)을 재단선 같은 표시 없이. 안쪽 면이 있으면 2쪽. 인쇄소에 내지와 따로 넘기는 파일이다.
   look이면 화면에 보일 색으로 만든다 */
async function coverFlat(bleed, look) {
  const c = jobs.cover; if (c.isSample && c.key !== cvKey()) await refresh();
  let doc = c.doc;
  if (look) { const f = c.isSample ? null : await files('readonly', s => s.get(`${B.id}/cover`)), b = c.seat ? (await HKCovers.pdf(PDFLib, st.cvId, cvOpts(), true)).bytes : f?.look?.byteLength ? new Uint8Array(f.look) : null; if (b) doc = await PDFLib.PDFDocument.load(b, { updateMetadata: false }); }
  const src = coverSrc(), list = src.map((_, i) => i + 1), b = bleed ? Math.min(3, Math.max(0, Math.floor(Math.min(...src.map(s => s.bleed)) * 10 + .1) / 10)) : 0;
  const q = inJob(c, () => { c.cover = coverSet(src); return { ...options(), noPaper: true, paperW: 0, paperH: 0, bleed: b, turn: false, fill: false, gripper: 0, flip: 'auto', cropMarks: false, foldMarks: false, regMarks: false, collate: false, label: false, flat: true }; });
  const a = H.auto(q, list.length, src[0].w, src[0].h), pl = H.plan(a.o, list.length, src[0].w, src[0].h), s = pl.sheets[0];
  return { bytes: await H.write(PDFLib, doc, src, list, a.o, pl, `${B.title} 표지`), w: s.W - 2 * b, h: s.H - 2 * b, spine: c.cover.spine, sides: s.sides.length };
}

/* 표지 PDF의 쪽들을 앞·뒤·책등 자리에 나눠 맡긴다 */
function coverModel(src) {
  const body = jobs.body.src.length ? jobs.body : null, bs = body && body.src[(body.list[0] || 1) - 1];
  const n = src.length, p1 = src[0], widest = Math.max(...src.map(p => p.w));
  const seat = jobs.cover.isSample && jobs.cover.seat, spread = !seat && (st.cKind === 'spread' || (st.cKind === 'auto' && n <= 2 && (bs ? p1.w > 1.6 * bs.w : p1.w / p1.h > 1.25)));
  const autoPages = body ? Math.ceil(body.list.length / 4) * 4 : 160, pages = +st.pages || autoPages;
  const autoSpine = Math.round(pages / 2 * Math.max(0, +st.thick || 0) * 10) / 10, spine = st.spine === '' ? autoSpine : Math.max(0, +st.spine || 0);
  const auto = {};
  if (seat) Object.assign(auto, seat); else if (spread) { auto.front = 1; if (n > 1) auto.frontIn = 2; } else {
    const main = [];
    src.forEach((p, i) => { if (p.w < 0.35 * widest) auto.spine = auto.spine || i + 1; else if (p.w > 0.85 * widest) main.push(i + 1); });
    auto.front = main[0]; if (main.length > 1) auto.back = main[main.length - 1];
    if (main.length >= 4) { auto.frontIn = main[1]; auto.backIn = main[main.length - 2]; }
  }
  const slots = { ...auto };
  for (const [k, v] of Object.entries(st.cSlots)) if (!spread && v <= n) slots[k] = v;
  const f = src[(slots.front || slots.back || 1) - 1];
  return { spread, slots, auto, w: f.w, h: f.h, spine, autoSpine, pages, autoPages, flap: spread ? 0 : Math.max(0, +st.flap || 0), bodyW: bs?.w, bodyH: bs?.h };
}

const UNITS = { srcBleed: 'mm', cBleedIn: 'mm', thick: 'mm', flap: 'mm', blankPage: '쪽 앞' };
function field(key, label, hint, kind, arg, value, autoText) {
  const id = 'f-' + key, isAuto = autoText !== undefined, set = isAuto && value !== undefined;
  if (kind === 'ink') {
    const a = cmyk(value) || [0, 0, 0, 0];
    return `<div class="row ink" role="group" aria-label="${label}"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><i style="background:${rgb(a)}"></i>${['C', 'M', 'Y', 'K'].map((n, i) => `<label>${n}<input id="${id}-${i}" type="number" min="0" max="100" inputmode="numeric" value="${a[i]}"></label>`).join('')}</div>`;
  }
  const unit = kind === 'num' ? (isAuto ? arg : UNITS[key] || '') : '';
  if (kind === 'font') return `<div class="row"><span>${label}</span><span class="ctl">${FP.btn(id, value, value ? fontName(value) : '기본 고딕')}</span></div>`;
  const ctl = kind === 'sel'
    ? `<select id="${id}">${isAuto ? `<option value="">자동: ${esc(autoText)}</option>` : ''}${arg.map(([v, t]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${t}</option>`).join('')}</select>`
    : `<input id="${id}" type="${kind === 'num' ? 'number' : 'text'}" ${kind === 'num' ? 'min="0" step="any" inputmode="decimal"' : ''} value="${esc(value ?? '')}" placeholder="${esc(isAuto ? `자동${autoText === '' ? '' : ` ${autoText}`}` : arg)}">${unit ? `<em>${unit}</em>` : ''}`;
  return `<label class="row${set ? ' set' : ''}" for="${id}"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><span class="ctl${kind === 'text' ? ' long' : ''}">${ctl}</span>${set ? `<button type="button" class="back" data-k="${key}" aria-label="${label} 자동으로 되돌리기">자동으로</button>` : ''}</label>`;
}
/* 접지 선택지: 용지에 들어가는 가장 큰 것보다 한 단계 위까지. 상한은 없다 */
function foldSizes() {
  const a = firstPage(), out = [4, 8, 16, 32, 64];
  const fits = S => H.auto({ ...options(), sheetPages: S, turn: false }, S, a.w, a.h).ok;
  // 용지 없이 앉힐 때는 언제나 들어가므로, 고른 값의 한 단계 위까지만 보인다
  if (options().noPaper) { while (out[out.length - 1] <= (st.set.sheetPages || 0)) out.push(out[out.length - 1] * 2); return out; }
  while (fits(out[out.length - 1])) out.push(out[out.length - 1] * 2);
  while (out[out.length - 1] < (st.set.sheetPages || 0)) out.push(out[out.length - 1] * 2);
  return out;
}
function drawFields() {
  const focus = document.activeElement?.id;
  const autoList = isCover() ? AUTOS.filter(a => ['turn', 'fill', 'bleed', 'gripper'].includes(a[0])) : AUTOS.filter(a => !a[5] || a[5](st));
  $('autos').innerHTML = autoList.map(([k, l, h, kind, arg]) => {
    const v = k === 'sheetPages' ? J.pl.sizes[0] : o?.[k];
    if (k === 'sheetPages') arg = foldSizes().map(n => [n, `${n}쪽`]);
    const t = kind === 'sel' ? (k === 'sheetPages' ? `${v}쪽` : arg.find(a => a[0] === v)?.[1] ?? '') : r1(v ?? 0);
    return field(k, l, h, kind, arg, st[setKey()][k], t);
  }).join('');
  const checks = CHECKS.filter(([k]) => !isCover() || !['collate', 'fitPages'].includes(k)).map(([k, l]) => `<label class="check"><input type="checkbox" id="f-${k}"${st[k] ? ' checked' : ''}>${l}</label>`).join('');
  if (isCover()) {
    const m = J.cover, autos = { pages: m.autoPages, spine: m.autoSpine, spineSize: '' };
    $('coverbox').innerHTML = COVER.filter(a => !a[5] || a[5](m)).map(([k, l, h, kind, arg]) => k in autos ? field(k, l, h, kind, arg, st[k] === '' ? undefined : st[k], autos[k]) : field(k, l, h, kind, arg, st[k])).join('')
      + (m.spread ? '' : '<h2>쪽 맡기기</h2>' + SLOTS.filter(([k]) => m.flap > 0 || !/^flap/.test(k)).map(([k, l]) =>
        field('slot-' + k, l, '', 'sel', [[0, '비움'], ...J.src.map((_, i) => [i + 1, `${i + 1}쪽`])], st.cSlots[k], m.auto[k] ? `${m.auto[k]}쪽` : '비움')).join(''));
    $('extra').innerHTML = field('cBleedIn', '원본에 든 도련', 'PDF에 재단 정보가 없을 때 입력', 'num', '자동', st.cBleedIn) + field(...EXTRA.find(a => a[0] === 'flip').slice(0, 5), st.flip) + checks;
  } else {
    $('extra').innerHTML = EXTRA.filter(a => (!a[5] || a[5](st)) && !(J.isSample && ['range', 'shape', 'srcBleed'].includes(a[0]))).map(([k, l, h, kind, arg]) => field(k, l, h, kind, arg, st[k])).join('') + checks;
  }
  if (focus) $(focus)?.focus();
}
/* 직접 입력: 적은 숫자대로 종이 모양이 바로 바뀐다 */
function shapeSheet() {
  const w = Math.max(1, +$('cw').value || st.cw), h = Math.max(1, +$('ch').value || st.ch), k = Math.min(190 / w, 120 / h);
  $('sheet').style.width = Math.max(10, w * k) + 'px'; $('sheet').style.height = Math.max(10, h * k) + 'px';
}
function syncRadios() {
  const bare = noCover(); document.body.toggleAttribute('data-nocover', bare); $('cvuse').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.use === 'none') === bare));
  const now = { tab: st.tab === 'text' && writing ? 'draft' : st.tab, view: st.view, binding: st.binding, paper: paperId() };
  for (const k in now) for (const i of document.getElementsByName(k)) i.checked = i.value === now[k];
  $('bodybox').hidden = isCover(); $('coverwrap').hidden = !isCover();
  $('others').value = H.PAPERS.some(p => !p.group && p.id === now.paper) ? now.paper : '';
  $('custom').hidden = st[paperKey()] !== 'custom'; $('cw').value = st.cw; $('ch').value = st.ch; shapeSheet(); for (const k of ['numbers', 'showImage', 'showText', 'showStep', 'showMaster', 'showTags', 'showPress']) $(k).checked = st[k]; $('zoom').value = st.zoom;
}

const firstPage = () => J.src[(J.list.find(Boolean) || 1) - 1];
/* 들어가는 가장 작은 용지. 고른 것과 같은 갈래(국전 또는 낱장)를 먼저 본다 */
function smallest() {
  const kind = sheetFed(paperOf()), far = p => !p.group ? 2 : +(sheetFed(p) !== kind);
  const list = [...H.PAPERS].sort((a, b) => far(a) - far(b) || a.w * a.h - b.w * b.h), at = firstPage(); let tight;
  for (const p of list) {
    const r = H.auto({ ...options(), noPaper: false, digital: sheetFed(p), paperW: p.w, paperH: p.h }, J.list.length, at.w, at.h);
    if (r.ok && !r.noBleed) return p; if (r.ok) tight ||= p; // 도련까지 들어가는 용지가 먼저
  }
  return tight;
}

function update() {
  keep(); syncRadios(); drawAll();
  if (!J.doc) return;
  if (!isCover() && J.isSample && J.key !== planKey()) return void refresh(); // 빈 쪽 위치가 바뀌면 쪽번호도 다시 찍는다
  if (isCover() && J.isSample && J.key !== cvKey()) return void refresh(); // 제목, 판형, 책등이 바뀌면 템플릿을 다시 그린다
  cvPanel();
  const msgs = [], say = (t, btn) => msgs.push([t, btn]);
  const own = isCover() ? st.cBleedIn : st.srcBleed;
  J.src = H.readSource(J.doc, own === '' ? null : Math.max(0, +own || 0));
  let shape = null;
  if (!isCover() && !J.isSample && st.binding !== 'nup') { shape = H.splitSpreads(J.src, st.shape, st.direction === 'rtl'); J.src = shape.src; }
  let blanks = 0, where = '';
  if (isCover()) J.list = J.src.map((_, i) => i + 1);
  else {
    if (!J.isSample && !H.parseRange(st.range, J.src.length)) say(`사용할 쪽을 읽지 못해 전체를 씁니다. 1부터 ${J.src.length} 사이로, 예를 들어 3-98처럼 적어 주세요.`);
    const A = arrange(), plan = J.isSample ? null : K.planSeq(B); blanks = A.blanks; where = A.where;
    grid = A.idx.map((q, i) => { const f = q ? q - 1 : null, tok = q ? A.seq[f] : 0; return { no: tok === 0 ? 0 : J.isSample ? q : tok, f, tok, own: K.owner(B, plan ? plan[tok - 1] : tok), label: K.folio(B, i + 1) }; });
    J.list = grid.map(g => g.no); findSpots();
    J.seq = A.seq;
  }
  const a = firstPage(), tw = a.w, th = a.h;
  if (tw <= 0 || th <= 0) { J.pl = null; $('view').innerHTML = ''; $('sum').textContent = '원본에 든 도련 값이 쪽 크기보다 큽니다.'; $('msgs').innerHTML = ''; $('book').innerHTML = ''; return; }
  if (isCover()) {
    J.cover = coverSet(J.src);
  }
  J.alt = null; let res = H.auto(options(), J.list.length, tw, th);
  if (!res.ok) { J.alt = smallest()?.id || 'none'; res = H.auto(options(), J.list.length, tw, th); }
  o = res.o; J.pl = H.plan(o, J.list.length, tw, th); syncRadios();
  const wish = J.alt && paperOf(st[paperKey()]).name;
  $('alt').textContent = !J.alt ? '' : J.alt === 'none' ? `판형에 맞춰 ${wish} 대신 ‘용지 없이’를 골랐습니다. 판 크기 그대로 저장됩니다.` : `판형에 맞춰 용지를 ${wish}에서 ${paperOf().name}로 바꿨습니다.`;
  if (shape && shape.shape !== 'pages') say(`${shape.shape === 'spreads' ? '펼침면으로 된 PDF라' : '낱쪽과 펼침면이 섞인 PDF라'} 한 쪽씩 나눠 ${J.src.length}쪽으로 만들었습니다.${shape.cover ? ' 첫 펼침면은 표지로 보고 앞표지를 맨 앞, 뒤표지를 맨 뒤에 두었습니다.' : ''}`, st.shape === 'auto' && ['나누지 않기', () => { st.shape = 'pages'; update(); }]);
  const p = paperOf(), s0 = J.pl.sheets[0], from = { trim: 'PDF의 재단 정보', page: '쪽 크기', manual: '입력한 도련' }[a.from];
  $('fname').textContent = J.isSample ? 'PDF를 끌어다 놓거나 눌러서 고르기' : J.name;
  $('finfo').textContent = J.isSample ? (isCover() ? cvOn() ? '지금은 표지 템플릿을 씁니다. 완성한 표지 PDF가 있으면 넣으세요.' : '지금은 빈 견본 표지로 보여 줍니다.' : '지금은 원고의 글과 구성안의 쪽수로 책을 만들어 보여 줍니다. 완성한 PDF가 있으면 넣으세요.') : `${J.src.length}쪽, 재단 크기 ${r1(tw)}×${r1(th)}mm (${from} 기준)`;
  $('dropout').hidden = J.isSample; $('trim').hidden = !J.isSample || isCover(); drawTrim(); drawSpace();

  if (!J.pl.ok) $('sum').textContent = '이 설정으로는 앉힐 수 없습니다. 직접 고친 설정을 자동으로 되돌려 주세요.';
  else {
    const per = s0.up * (o.turn ? 2 : 1);
    if (isCover()) coverNotes(say, p, per);
    else {
      $('sum').textContent = H.describe(J.pl, o, p.name);
      if (st.binding !== 'nup' && J.pl.sizes.length > 1) say(`${J.pl.sizes[0]}쪽으로 나누고 남는 쪽은 ${J.pl.sizes.slice(1).join('쪽, ')}쪽 접지로 따로 앉혔습니다.`);
      if (st.binding !== 'nup' && J.pl.sizes[0] >= 64) say(`${J.pl.sizes[0]}쪽 접지는 ${Math.log2(J.pl.sizes[0]) - 1}번 접어야 합니다. 종이 두께에 따라 접지기가 받지 못할 수 있으니 제본소에 먼저 확인하세요.`);
    }
    if (res.noBleed) say('도련 3mm를 넣으면 용지를 넘어서 도련 없이 앉혔습니다. 가장자리까지 색이 차는 디자인이면 더 큰 용지를 고르세요.');
    if (blanks) say(`쪽수를 4의 배수로 맞추느라 ${{ back: '뒤표지 앞', front: '앞표지 뒤', end: '맨 뒤', at: `${Math.round(+st.blankPage) || 2}쪽 앞` }[where]}에 빈 쪽 ${blanks}쪽을 넣었습니다. 위치는 ‘원본과 표시’에서 바꿀 수 있습니다.`);
    if (J.pl.blanks > 0) say(`양면이라 맨 뒤에 빈 쪽 ${J.pl.blanks}쪽이 들어갑니다.`);
    if (o.bleed > 0 && Math.min(...J.list.filter(Boolean).map(i => J.src[i - 1].bleed)) < o.bleed - 0.05) say(`원본에 도련이 ${o.bleed}mm보다 적게 들어 있습니다. 가장자리에 흰 틈이 보일 수 있으니 도련을 포함해 다시 내보내는 편이 안전합니다.`);
    if (J.pl.tightMarks && (o.cropMarks || o.foldMarks)) say('용지 여백이 5mm보다 좁은 쪽이 있어 재단선 일부가 잘릴 수 있습니다.');
  }
  if (!isCover() && !J.isSample && J.src.length !== K.planSeq(B).length) say(`원고로 짠 책은 ${K.planSeq(B).length}쪽인데 넣은 PDF는 ${J.src.length}쪽입니다.`);
  if (!isCover() && J.isSample) setNotes.forEach(q => say(...q));
  if (!isCover() && J.pl.ok) { const bad = B.inserts.filter(q => !insertState(q).ok); if (bad.length) say(`삽지 ${bad.map(q => `‘${q.name}’`).join(', ')}의 자리를 확인해 주세요. ${insertState(bad[0]).why}`, ['가공 탭에서 고치기', () => go2('fx')]); }
  const odd = isCover() ? [] : J.list.filter(i => i && (Math.abs(J.src[i - 1].w - tw) > 0.5 || Math.abs(J.src[i - 1].h - th) > 0.5));
  if (odd.length) say(`${odd.slice(0, 5).join(', ')}쪽${odd.length > 5 ? ` 등 ${odd.length}개 쪽` : ''}의 크기가 첫 쪽과 다릅니다. ${st.fitPages ? '판형에 맞춰 줄이거나 늘렸습니다.' : '가운데를 맞춰 앉히고, 넘치는 부분은 잘립니다.'}`);
  $('msgs').innerHTML = (msgs.length ? msgs : [['없습니다']]).map(([t, b], i) => `<li>${esc(t)}${b ? `<button type="button" data-i="${i}">${esc(b[0])}</button>` : ''}</li>`).join('');
  $('msgs').querySelectorAll('button').forEach(b => { b.onclick = msgs[b.dataset.i][1][1]; });
  const edges = [...new Set(J.pl.sheets.filter(s => s.sides.length > 1).map(s => s.edge))];
  $('tip').textContent = J.pl.ok && edges.length === 1 && !o.offset ? `프린터 양면 설정은 ‘${edges[0] === 'long' ? '긴' : '짧은'} 쪽 넘김’으로 맞추세요.` : '';
  if (st.tab === 'stock') queueMicrotask(() => stock.draw()); if (st.tab === 'spot') queueMicrotask(() => spotUI.draw());
  J.cur = Math.min(J.cur, J.pl.sheets.length - 1);
  drawFields(); drawChips(); drawOver(); if (!isCover()) drawFlow(); if (hasBook()) drawGrid(); else drawActs(); draw(); if (st.tab === 'fx') drawFx(); if (st.tab === 'pages') drawParts(); if (st.tab === 'view3d') show3d(); if (st.tab === 'spread') drawSpreads();
  if (st.tab === 'riso') riso.draw();
  SL.papers(isCover() ? [] : paperRows(), st.tab === 'body' && !isCover()); SL.redraw();
  HKPlug.draw(st.tab);
}

function coverNotes(say, p, per) {
  const m = J.cover, b = o.bleed, full = m.spread ? m.w : 2 * (m.w + m.flap) + m.spine;
  $('sum').textContent = `${p.name} 한 장에 표지 ${per}벌, 책등 ${r1(m.spine)}mm, 펼친 크기 ${r1(full)}×${r1(m.h)}mm입니다.`;
  if (st.spine === '') say(`책등은 본문 ${m.pages}쪽 × 종이 ${st.thick || 0}mm로 어림한 값입니다. 인쇄 전에 제본소가 알려 준 두께로 바꾸세요.`);
  if (m.bodyW && !J.isSample && !m.spread && (Math.abs(m.bodyW - m.w) > 0.5 || Math.abs(m.bodyH - m.h) > 0.5)) say(`표지는 ${r1(m.w)}×${r1(m.h)}mm인데 본문은 ${r1(m.bodyW)}×${r1(m.bodyH)}mm입니다.`);
  if (m.bodyW && m.spread) { const real = m.w - 2 * m.bodyW; if (real < 80 && Math.abs(real - m.spine) > 0.5) say(`이 파일의 책등은 ${r1(real)}mm로 그려져 있는데, 지금 설정한 책등은 ${r1(m.spine)}mm입니다.`); }
  if (J.isSample && HKCovers.neon(st.cvId, cvInk())) say('네온색은 CMYK로 인쇄하면 화면보다 어둡습니다. 화면처럼 내려면 형광 별색으로 찍을 수 있는지 인쇄소에 물어보세요.');
  if (!m.spread && !m.slots.back) say('뒤표지로 쓸 쪽이 없어 비워 두었습니다.');
  if (!m.spread && !m.slots.spine && st.spineText.trim() && m.spine < 4) say('책등이 4mm보다 얇으면 글자가 앞뒤 표지로 밀려 보일 수 있습니다.');
  const wide = [['front', m.w], ['back', m.w], ['spine', m.spine], ['flapFront', m.flap], ['flapBack', m.flap]].filter(([k, w]) => !m.spread && w > 0 && m.slots[k] && Math.abs(J.src[m.slots[k] - 1].w - w) > 0.5).map(([k]) => SLOTS.find(x => x[0] === k)[1]);
  if (wide.length) say(`${wide.join(', ')} 쪽의 폭이 자리와 다릅니다. 가운데를 맞춰 앉혀서, 넘치면 잘리고 모자라면 빈틈이 생깁니다.`);
}

/* ---------- 미리보기 ---------- */
const planThumbs = new Map();
const thumbKey = no => `${no}/${isCover() ? st.cBleedIn : [st.srcBleed, st.shape, st.direction, st.binding === 'nup']}`;
/* px는 화면에 놓일 긴 변의 실제 화소 수. 크게 보이는 쪽은 그만큼 촘촘하게 다시 그리고, 큰 그림은 최근 것만 남긴다 */
const FINE = [420, 700, 1100, 1700, 2600, 3600];
async function thumb(no, px = 0, raw = false) { // raw: 종이·별색과 리소처럼 색을 스스로 셈하는 화면은 원본 색을 받는다
  const size = FINE.find(f => f >= px * .95) || FINE.at(-1), fine = size > FINE[0];
  const mine = J.sigs, k = (mine ? mine[no - 1] : thumbKey(no)) + (raw || !proofKey() ? '' : `~${proofKey()}`) + (fine ? `@${size}` : ''), box0 = mine ? planThumbs : J.thumbs;
  if (fine) { const had = box0.get(k); if (had) { box0.delete(k); box0.set(k, had); } else { const big = [...box0.keys()].filter(q => /@\d+$/.test(q)); big.slice(0, Math.max(0, big.length - 31)).forEach(q => box0.delete(q)); } }
  if (!box0.has(k)) box0.set(k, (async (file, at) => {
    const { box, w, h, no: phys } = at, page = await file.getPage(phys), B = 5;
    const scale = Math.min(fine ? 12 : 1.6, size / Math.max(w, h) / H.MM), v = page.getViewport({ scale });
    const [ax, ay, bx, by] = v.convertToViewportRectangle([box.x, box.y, box.x + box.width, box.y + box.height]);
    const m = B * H.MM * scale, c = document.createElement('canvas');
    c.width = Math.round(Math.abs(bx - ax) + 2 * m); c.height = Math.round(Math.abs(by - ay) + 2 * m);
    const vp = page.getViewport({ scale, offsetX: m - Math.min(ax, bx), offsetY: m - Math.min(ay, by) });
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; if (!raw) proofed(c);
    return { url: c.toDataURL('image/jpeg', fine ? .92 : .85), w: w + 2 * B, h: h + 2 * B };
  })(J.js, J.src[no - 1]).catch(() => { box0.delete(k); return null; }));
  return box0.get(k);
}
/* 종이에 찍은 쪽. 종이, 별색, 리소에서 정한 것이 그대로 들어간다. thumb과 같은 꼴을 돌려준다. at은 자리 번호나 표지 자리 */
const pressed = new WeakMap(), pressing = () => st.showPress && (st.tab === 'body' || st.tab === 'cover');
/* 그 자리의 종이: 종이 화면에서 장마다 정한 것, 가공에 적은 이름, 본문 종이 차례 */
function sheetPaper(at, cov = isCover()) {
  const S = B.stock || HKStock.fresh(), b = st.binding; if (cov) return (b === 'nup' ? false : S.own === '' ? b === 'perfect' || b === 'sewn' : S.own) ? S.cover : S.body;
  const nup = b === 'nup', n = HKStock.leafMap(S, spots, nup).get(HKStock.leafOf(at, nup)); if (n !== undefined) return S.leaves[n].paper;
  const p = paperAt(at); return p && HKStock.guess(`${p.note} ${p.k.name}`) || S.body;
}
async function pressThumb(no, px, at) {
  const W = J, cov = isCover(), size = FINE.find(f => f >= px * .95) || FINE.at(-1), paper = sheetPaper(at, cov), inks = riso.inksAt(at, cov), k = [W.sigs ? W.sigs[no - 1] : thumbKey(no), size, JSON.stringify(paper), inks.join(), inks.length ? JSON.stringify(B.riso) : '', spotUI.sign()].join('|');
  const own = W.sigs ? planThumbs : W.thumbs; let box = pressed.get(own); if (!box) pressed.set(own, box = new Map()); if (box.has(k)) { const v = box.get(k); box.delete(k); box.set(k, v); return v; }
  for (const q of [...box.keys()].slice(0, Math.max(0, box.size - 160))) box.delete(q);
  const run = pressed.line = (pressed.line || Promise.resolve()).then(async () => { const s = W.src[no - 1], m = 5, c = await spotUI.art(W, s, { k: Math.min(12 * H.MM, size / Math.max(s.w, s.h)), m, paper, inks }); return { url: c.toDataURL('image/jpeg', size > FINE[0] ? .92 : .85), w: s.w + 2 * m, h: s.h + 2 * m }; }).catch(e => { console.warn(e); box.delete(k); return null; });
  box.set(k, run); return run;
}
const hasBook = () => !isCover() && st.binding !== 'nup';
/* 읽는 순서의 펼침면: 첫 쪽과 마지막 쪽은 혼자, 나머지는 둘씩 */
function spreads() {
  const n = J.list.length, out = [[null, 0]];
  for (let i = 1; i < n - 1; i += 2) out.push([i, i + 1]);
  if (n > 1) out.push([n - 1, null]);
  if (n === 1) return [[null, 0]];
  return st.direction === 'rtl' ? out.map(([a, b]) => [b, a]) : out;
}
function nav(items, i) {
  $('pick').innerHTML = items.map((t, k) => `<option value="${k}">${esc(t)}</option>`).join('');
  $('pick').value = i; $('prev').disabled = i === 0; $('next').disabled = i === items.length - 1;
}

/* 원고 종류를 나타내는 색인표 그림 */
const mark = k => k === null ? '<i class="ix none"></i>' : `<i class="ix" style="--k:${k}"></i>`;

/* ---------- 펼침면 ---------- */
/* 책의 모든 쪽을 읽는 순서로 늘어놓고, 아래에는 어느 대(종이)에 앉는지 줄로 보인다 */
let watch = null;
function drawGrid() {
  const at = [], { w, h } = firstPage(), saddle = st.binding === 'saddle', G = $('book');
  J.pl.sheets.forEach((s, k) => s.sides.forEach(d => d.cells.forEach(c => { if (c.page) at[c.page - 1] ??= k; })));
  const S = i => J.pl.sheets[at[i]] || {}, key = i => saddle ? at[i] : S(i).sig, name = i => saddle ? `${at[i] + 1}번 장` : `${S(i).sig}대 (${S(i).last - S(i).first + 1}쪽)`;
  // 대가 바뀔 때마다 실선과 점선을 번갈아 쓴다
  let turn = 0; const mark = grid.map((_, i) => { const first = !i || key(i) !== key(i - 1); if (first && i) turn ^= 1; return { first, turn }; });
  const boxes = i => { const g = grid[i]; if (!st.showMaster || !g.own) return ''; const m = K.masterOf(B, g.own.item, g.own.k); return T.frames(m, sideOf(i), w).map(f => `<span class="fr" style="left:${f.x / w * 100}%;top:${f.y / h * 100}%;width:${f.w / w * 100}%;height:${f.h / h * 100}%"></span>`).join(''); };
  const page = i => {
    const g = grid[i], it = g.own?.item, t = it && K.TYPES[it.type], head = it && (!g.own.k || (i && grid[i - 1].own?.item !== it)), has = g.no && st.showImage && (!J.isSample || J.full[g.no - 1]);
    const text = g.f === null ? '채움 빈 쪽' : !g.no ? '빈 쪽' : it ? `${t[1]} ${it.name}` : '여분';
    return `<button type="button" draggable="${g.f !== null}" class="pg ${sideOf(i)}${g.no ? '' : ' none'}${has ? ' has' : ''}${picks.has(i) ? ' pick' : ''}" data-p="${i}" aria-pressed="${picks.has(i)}" aria-label="${i + 1}쪽, ${esc(text)}"${it ? ` data-item="${it.id}"` : ''}><span class="im" data-no="${has ? g.no : 0}" data-at="${i}"${pressing() ? ` style="background:${sheetPaper(i).color}"` : ''}></span>${boxes(i)}${it ? `<i class="ix" style="--k:${t[0]}"></i>` : ''}${head ? `<span class="tt"><span>${esc(it.name)}</span></span>` : ''}${it ? `<span class="step s${it.status}"></span>` : ''}${pageFx(i)}<b>${g.label || `<s>${i + 1}</s>`}${st.showMaster && it ? `<u>${K.letter(B, K.masterOf(B, it, g.own.k))}</u>` : ''}</b></button>`;
  };
  const line = (i, over) => `<span class="ln${mark[i].turn ? ' dot' : ''}${mark[i].first ? ' first' : ''}">${mark[i].first ? `<em>${name(i)}</em>` : over ? `<em class="mid">${over}</em>` : ''}</span>`;
  const rtl = st.direction === 'rtl';
  G.style.setProperty('--ar', w / h); G.style.setProperty('--z', st.zoom * Math.min(1.6, w / h / .705) + 'px');
  G.innerHTML = spreads().map((q, k) => {
    const [a, b] = [...q].filter(i => i !== null).sort((x, y) => x - y), s = S(a);
    const over = b === undefined ? '' : key(a) !== key(b) && !saddle ? '여기서 다음 대' : saddle ? (b === J.list.length / 2 ? '철심 자리' : '') : s.first - 1 + (s.last - s.first + 1) / 2 === b ? '접지 가운데' : '';
    const cell = f => q.map(i => i === null ? '<span></span>' : f(i)).join('');
    return `<div class="sp${rtl ? ' rtl' : ''}" data-s="${k}"><div class="pp">${cell(page)}</div><div class="ll">${cell(i => line(i, i === (rtl ? a : b) ? over : ''))}</div></div>`;
  }).join('');
  watch?.disconnect();
  watch = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return;
    const el = e.target, no = +el.dataset.no; watch.unobserve(el);
    const px = Math.max(el.clientWidth, el.clientHeight) * devicePixelRatio, show = im => { if (!im || !el.isConnected) return;
    // 미리보기 그림에는 사방 5mm가 더 들어 있다. 재단 크기만 보이게 그만큼 밀어낸다
    const p = J.src[no - 1]; if (!p) return;
    el.innerHTML = `<img alt="" src="${im.url}" style="width:${im.w / p.w * 100}%;height:${im.h / p.h * 100}%;left:${-(im.w - p.w) / 2 / p.w * 100}%;top:${-(im.h - p.h) / 2 / p.h * 100}%">`; };
    show(await thumb(no, px)); if (pressing()) show(await pressThumb(no, px, +el.dataset.at));
  }), { root: matchMedia('(max-width:1000px)').matches ? null : G, rootMargin: '300px' }); const top = G.scrollTop, left = G.scrollLeft;
  G.querySelectorAll('.im').forEach(el => { if (+el.dataset.no) watch.observe(el); });
  G.scrollTop = top; G.scrollLeft = left; G.className = `${st.showText ? 'txt ' : ''}${st.showStep ? 'stp' : ''}`; drawActs();
}
/* 자리 번호(0부터)로 왼쪽 면인지 오른쪽 면인지 */
const sideOf = i => (i % 2 === 0) !== (st.direction === 'rtl') ? 'R' : 'L';
function markOpen() {
  J.pos = Math.min(J.pos, spreads().length - 1);
  document.querySelectorAll('#book .sp.on').forEach(x => x.classList.remove('on')); $('book').children[J.pos]?.classList.add('on');
  document.querySelectorAll('#book .pg.mine').forEach(x => x.classList.remove('mine')); if (sel) document.querySelectorAll(`#book .pg[data-item="${sel}"]`).forEach(x => x.classList.add('mine'));
}
const showSpread = () => $('book').children[J.pos]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
/* 쪽 하나를 고르면 펼침면, 인쇄판, 원고 목록이 함께 따라간다 */
function openPage(i, from) {
  J.pos = Math.max(0, spreads().findIndex(q => q.includes(i)));
  if (from !== 'plate') J.cur = Math.max(0, sheetOf(i));
  sel = grid[i]?.own?.item.id || null; drawList(); draw(); if (from !== 'grid') showSpread();
}
function openItem(id) {
  sel = id; drawList();
  if (st.tab === 'text' && writing) return openWriter(id);
  if (st.tab === 'draft') return DR.reveal(id);
  if (st.tab === 'text') { const r = document.querySelector(`#text tr[data-i="${id}"]`); markRow(); r?.scrollIntoView({ block: 'nearest' }); return; }
  const i = grid.findIndex(g => g.own?.item.id === id);
  if (st.tab === 'body' && hasBook() && i >= 0) openPage(i); else if (st.tab !== 'body') go2('text', id);
}
/* 몇 번째 쪽(0부터)이 어느 판에 앉는지 */
const sheetOf = i => J.pl.sheets.findIndex(s => s.sides.some(d => d.cells.some(c => c.page === i + 1)));
let placed = null; // 지금 판에 앉힌 쪽들. 창 크기가 바뀌면 다시 선명하게 그린다
async function put(T, my) {
  placed = [T, my];
  const at = c => isCover() ? c.slot || (c.page === J.cover?.slots.frontIn ? 'frontIn' : 'front') : c.page - 1, lay = (im, [id, no, c, cx, cy]) => { const g = $(id), z = H.fitScale(o, J.src[no - 1], c); if (im && g) g.innerHTML = `<image href="${im.url}" x="${cx - im.w * z / 2}" y="${cy - im.h * z / 2}" width="${im.w * z}" height="${im.h * z}" transform="rotate(${c.rot || 0} ${cx} ${cy})"/>`; };
  for (const t of T) { if ($(t[0])?.childElementCount) continue; const im = await thumb(t[1]); if (my !== job) return; lay(im, t); }
  for (const t of T) {
    const [id, no, c] = t, m = $(id)?.getScreenCTM(), p = J.src[no - 1]; if (!m || !p) continue;
    const px = Math.hypot(m.a, m.b) * Math.max(p.w, p.h) * H.fitScale(o, p, c) * devicePixelRatio; if (px <= FINE[0]) continue;
    const im = await thumb(no, px); if (my !== job) return; lay(im, t);
  }
  if (pressing()) for (const t of T) { const [id, no, c] = t, m = $(id)?.getScreenCTM(), p = J.src[no - 1]; if (!m || !p) continue; const im = await pressThumb(no, Math.hypot(m.a, m.b) * Math.max(p.w, p.h) * H.fitScale(o, p, c) * devicePixelRatio, at(c)); if (my !== job) return; lay(im, t); }
}
let resized = 0; addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { if (placed && placed[1] === job) put(...placed); }, 250); });
const caption = (mark, text, nums) => `<figcaption><i class="dot">${mark}</i><small>${text}</small><b>${nums.map(n => String(n).padStart(2, '0')).join('.')}</b></figcaption>`;
/* 판 바탕의 종이 색. 한 판에 종이가 섞이면 가장 많은 것 */
function ground(sh) { const n = new Map(); for (const s of sh.sides) for (const c of s.cells) if (isCover() || c.page) { const v = sheetPaper(isCover() ? 'front' : c.page - 1).color; n.set(v, (n.get(v) || 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || '#fff'; }
async function draw() {
  const my = ++job, sh = J.pl.sheets[J.cur], T = [], before = J.pl.sheets.slice(0, J.cur).reduce((a, x) => a + x.sides.length, 0);
  $('stage').dataset.view = hasBook() ? st.view : 'plates'; $('viewbox').hidden = $('gridtools').hidden = !hasBook();
  if (hasBook()) markOpen();
  const open = hasBook() ? spreads()[J.pos] || [] : [];
  nav(J.pl.sheets.map(x => x.label), J.cur);
  $('view').innerHTML = sh.sides.map((side, si) => {
    const Y = y => sh.H - y, m = H.marks(o, sh, side), t = Math.max(sh.W, sh.H) / 1000;
    const line = l => `<line x1="${l[0]}" y1="${Y(l[1])}" x2="${l[2]}" y2="${Y(l[3])}"/>`;
    const cells = side.cells.map((c, i) => {
      const id = `c${si}-${i}`, no = c.page && J.list[c.page - 1], lab = isCover() ? no : grid[c.page - 1]?.label, cx = c.x + c.w / 2, cy = Y(c.y + c.h / 2), z = Math.min(c.w, c.h);
      if (no) T.push([id, no, c, cx + c.shift, cy]);
      const [x, y, w, h] = c.clip;
      let art = pressing() ? `<rect x="${x}" y="${Y(y + h)}" width="${w}" height="${h}" fill="${sheetPaper(isCover() ? 'front' : c.page - 1).color}"/>` : ''; const mult = pressing() ? ' style="mix-blend-mode:multiply"' : '';
      if (c.paint) {
        if (c.paint.bg) art += `<rect x="${x}" y="${Y(y + h)}" width="${w}" height="${h}" fill="${pressing() && spotUI.dye(c.paint.bg) || rgb(c.paint.bg)}"${mult}/>`;
        if (c.paint.text) art += `<image href="${drawSpine(c.w, c.h, Math.min(8, 1600 / c.h), pressing() && spotUI.dye(c.paint.fg) || rgb(c.paint.fg)).toDataURL()}" x="${c.x}" y="${Y(c.y + c.h)}" width="${c.w}" height="${c.h}" preserveAspectRatio="none"${mult}/>`;
      }
      return `${art}<clipPath id="${id}k"><rect x="${x}" y="${Y(y + h)}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id}k)"><g id="${id}"></g></g>
        <rect x="${c.x}" y="${Y(c.y + c.h)}" width="${c.w}" height="${c.h}" fill="none" stroke="#222" ${open.includes(c.page - 1) ? `stroke-width="${t * 5}"` : `stroke-opacity=".45" stroke-width="${t * .7}"`}/>
        ${!no ? (isCover() && (c.paint || c.w < 20)) ? '' : `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${z * .11}" fill="#777">${isCover() ? '비움' : '빈 쪽'}</text>` : st.numbers && lab && !(isCover() && J.isSample && J.seat) ? `<g transform="rotate(${c.rot} ${cx} ${cy})"><circle cx="${cx}" cy="${cy - c.h * .38}" r="${z * .09}" fill="#222"/><text x="${cx}" y="${cy - c.h * .38 + z * .032}" text-anchor="middle" font-size="${z * .09}" font-weight="700" fill="#fff">${lab}</text></g>` : ''}${stampAt(c).map(q => `<text transform="rotate(${c.rot} ${cx} ${cy})" x="${cx + c.shift * (c.rot ? -1 : 1) - c.w / 2 + q.x}" y="${cy - c.h / 2 + q.y}" font-size="${q.size * T.PT}" text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[q.a]}" fill="#111">${q.t}</text>`).join('')}${hasBook() && c.page ? `<rect class="hit" data-p="${c.page - 1}" x="${c.x}" y="${Y(c.y + c.h)}" width="${c.w}" height="${c.h}" fill="#0000"/>` : ''}`;
    }).join('') + side.cells.map(c => cellTags(c, si % 2 === 1)).join('');
    const reg = m.reg.map(([x, y]) => `<circle cx="${x}" cy="${Y(y)}" r="1.5"/>${line([x - 2.3, y, x + 2.3, y])}${line([x, y - 2.3, x, y + 2.3])}`).join('');
    const up = sh.tumble && side.key === 'BACK' ? ` transform="rotate(180 ${sh.W / 2} ${sh.H / 2})"` : '';
    const grip = o.gripper ? `<rect x="0" y="${sh.H - o.gripper}" width="${sh.W}" height="${o.gripper}" fill="#000" opacity=".08"/>` : '';
    return `<figure>${caption(side.name[0], `${sh.label} ${side.name}`, [before + si + 1, J.pl.plates])}<div class="mat"><svg viewBox="0 0 ${sh.W} ${sh.H}" role="img" aria-label="${sh.label} ${side.name}, ${side.cells.map(c => !c.page || !J.list[c.page - 1] ? '빈 쪽' : isCover() ? J.list[c.page - 1] : grid[c.page - 1].label || c.page).join(', ')}"><rect width="${sh.W}" height="${sh.H}" fill="${pressing() ? ground(sh) : '#fff'}"/><g${up}>${grip}${cells}
      <g stroke="#111" stroke-width="${t}" fill="none">${m.crop.map(line).join('')}${reg}<g stroke="#222" stroke-dasharray="1.6 1">${m.fold.map(line).join('')}</g></g>${m.bars.map(b => `<rect x="${b[0]}" y="${Y(b[1] + b[3])}" width="${b[2]}" height="${b[3]}" fill="#111"/>`).join('')}</g></svg></div></figure>`;
  }).join('');
  put(T, my);
}


/* 넣은 PDF에 찍을 쪽번호. 빈 쪽과 장 표제, 쪽번호 없는 마스터는 건너뛴다 */
function stampAt(c) {
  const g = !isCover() && !J.isSample && st.stamp && c.page && grid[c.page - 1]; if (!g || !g.no || !g.label || g.own?.item.type === 'title') return [];
  const m = g.own ? K.masterOf(B, g.own.item, g.own.k) : B.masters[0]; if (m.folio === 'none') return [];
  return T.folio(m, { side: sideOf(c.page - 1), label: g.label }, c.w, c.h);
}

/* ---------- 조판 ---------- */
const faces = new Map(), BUILTIN = [['nm', '나눔명조', 'NanumMyeongjo.ttf'], ['nmb', '나눔명조 굵게', 'NanumMyeongjoBold.ttf'], ['ng', '나눔고딕', 'NanumGothic.ttf'], ['pl', 'IBM Plex 고딕 얇게', 'IBMPlexSansKR-Light.ttf'], ['plb', 'IBM Plex 고딕 굵게', 'IBMPlexSansKR-SemiBold.ttf'], ['plt', 'IBM Plex 고딕 아주 얇게', 'IBMPlexSansKR-Thin.ttf']];
let myFonts = [];
const fontName = id => BUILTIN.find(b => b[0] === id)?.[1] || id.replace(/^u:/, '');
const isFont = id => BUILTIN.some(b => b[0] === id) || /^u:/.test(id || ''); // 책등 글꼴은 예전에 이름을 직접 적었다. 그런 값은 깔린 글꼴의 이름으로 본다
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function loadFace(id) {
  if (faces.has(id)) return true;
  let bytes = null; if (HK_FONTS[id]) { bytes = unb64(HK_FONTS[id]); delete HK_FONTS[id]; }
  else { const f = await files('readonly', s => s.get(`font/${id.slice(2)}`)); if (f) bytes = new Uint8Array(f); }
  if (!bytes) return false;
  try { faces.set(id, T.face(fontkit, bytes)); return true; } catch (e) { console.error(e); return false; }
}
const faceOf = m => faces.get(m.font) || faces.get('nm');
const planKey = () => JSON.stringify([B.w, B.h, B.title, B.perPage, B.folio, B.flow.plan, B.flow.hold, B.masters, B.styles, B.cstyles, B.fnote, st.direction, st.binding === 'nup' ? 0 : st.binding === 'saddle' ? 1 : 2, st.blankAt, st.blankPage, B.parts.map(p => [p.name, p.items.map(i => [i.id, i.type, i.pages, i.chars, HKToc.auto(i) ? '' : i.text, i.master, i.pm, HKToc.auto(i) ? '' : i.ps, i.cs, i.toc, i.fn, i.pics])])]);

/* 지금 배열과, 4의 배수로 맞추려고 끼운 빈 쪽. idx는 자리마다 seq의 몇 번째(1부터)인지이고 0은 맞춤 빈 쪽 */
function arrange(mine = jobs.body.isSample) {
  const W = jobs.body; let seq;
  if (mine) seq = K.planSeq(B); else seq = K.reconcile(B.flow.pdf, H.parseRange(st.range, W.src.length) || W.src.map((_, i) => i + 1), B.flow.out);
  if (!seq.length) seq = mine ? [null] : [1];
  // 중철은 마지막 쪽이 뒤표지이므로 그 앞에, 표지를 따로 만드는 제본은 맨 뒤에
  const where = st.binding === 'nup' ? '' : st.blankAt === 'auto' ? (st.binding === 'saddle' ? 'back' : 'end') : st.blankAt, all = seq.map((_, i) => i + 1), idx = where ? H.padList(all, where, Math.round(+st.blankPage) || 2) : all;
  return { seq, idx, where, blanks: idx.length - seq.length };
}

/* 원고를 앉혀 책 한 권을 만든다. 글이 없는 쪽에는 쪽번호만 크게 찍는다 */
const laid = new Map(); // 원고마다 앉힌 결과(문단이 시작한 쪽 등). 저장하지 않는다
/* 이 책이 쓰는 글꼴과, 그것을 처음 쓴 마스터 */
function usedFonts() {
  const u = new Map(), put = (f, m) => { if (!u.has(f)) u.set(f, m); };
  for (const m of B.masters) for (const [s] of K.styles(B)) put(T.styleOf(m, s).font, m);
  for (const m of B.masters) if (m.folio !== 'none' && m.ff) put(m.ff, m);
  for (const p of B.parts) for (const it of p.items) for (const k in it.ps) if (it.ps[k].font) put(it.ps[k].font, null);
  for (const o of HKPhoto.boxes(B)) if (o.q.own.font) put(o.q.own.font, null);
  for (const f of HKRich.fonts(B, u.keys())) put(f, null);
  return u;
}
/* 쪽마다 어느 면인지와 마주 보는 쪽. 이미지가 책등을 넘어올 때 쓴다 */
let phPlace = { sides: new Map(), mates: new Map() };
const matesOf = A => { const m = new Map(), tok = i => A.idx[i] ? A.seq[A.idx[i] - 1] : 0; if (st.binding !== 'nup') A.idx.forEach((_, i) => { const j = i % 2 ? i + 1 : i - 1; if (i && tok(i) && tok(j)) m.set(tok(i), tok(j)); }); return m; };
/* 원고의 k번째 쪽에 놓인 이미지. 마스터의 것과 마주 보는 쪽에서 넘어온 것까지 */
function picsAt(it, k) {
  const { sides, mates } = phPlace, t = `${it.id}:${k}`, side = sides.get(t) || (k % 2 ? 'L' : 'R'), o = mates.has(t) ? K.owner(B, mates.get(t)) : null;
  return HKPhoto.around({ it, k, m: K.masterOf(B, it, k), side }, o && { it: o.item, k: o.k, m: K.masterOf(B, o.item, o.k), side: side === 'R' ? 'L' : 'R' }, B.w);
}
/* 원고 하나를 앉힌다. 글이 줄어도 이미지를 놓은 쪽까지는 남긴다 */
function layItem(it, limit = Infinity, trace) {
  const c = T.compose(it.text, { trace, ps: it.ps, ...HKRich.opts(B, it), masterAt: k => K.masterOf(B, it, k), sideAt: k => phPlace.sides.get(`${it.id}:${k}`) || (k % 2 ? 'L' : 'R'), faceOf, w: B.w, limit: Math.min(limit, it.pages === '' ? Infinity : Math.max(1, +it.pages)), holes: k => HKPhoto.holes(picsAt(it, k), faceOf) });
  if (it.pages === '' && limit === Infinity) while (c.pages.length <= HKPhoto.last(it)) c.pages.push({ lines: [] }); return c;
}
async function flowText(still, mine) {
  const items = B.parts.flatMap(p => p.items), lost = [];
  await loadFace('nm'); for (const [f, m] of usedFonts()) if (!await loadFace(f)) lost.push([f, m]);
  if (!still()) return null;
  for (const f of faces.values()) f.missing.clear();
  const both = B.masters.some(m => !m.mirror || T.spineward(m)) || items.some(i => Object.values(i.ps || {}).some(p => /^(in|out)$/.test(p.align))), tocs = HKToc.list(B).length; wide = both || HKPhoto.every(B).some(o => o.q.wrap && (o.master || o.q.x < 0 || o.q.x + o.q.w > B.w)); let sides = new Map(), mates = new Map(), comps, A; // 마스터의 이미지는 면에 따라 자리가 뒤집힌다
  for (let round = 0; round < (wide || tocs ? 6 : 1); round++) { // 차례가 있으면 쪽번호가 굳을 때까지. 좌우가 다른 마스터나 이미지는 앞 원고가 늘고 주는 데 따라 면이 바뀌므로 자리가 굳을 때까지 다시 앉힌다
    const was = comps; comps = new Map(); phPlace = { sides, mates };
    for (const it of items) if (it.text) {
      const c = was && !wide && !it.toc && was.get(it.id) || layItem(it);
      comps.set(it.id, c); laid.set(it.id, c); it.n = c.pages.length;
    }
    A = arrange(mine); const next = new Map(); A.idx.forEach((q, i) => { if (q && A.seq[q - 1]) next.set(A.seq[q - 1], sideOf(i)); }); const pairs = matesOf(A);
    const calm = [...next].every(([t, s]) => sides.get(t) === s && mates.get(t) === pairs.get(t)); sides = next; mates = pairs; phPlace = { sides, mates }; if (!(tocs && round < 5 && HKToc.fill(B, comps, A.idx.map(q => q && A.seq[q - 1]))) && (calm || !wide)) break;
  }
  return { items, lost, comps, A };
}
const headOf = (m, w) => m.head === 'title' ? B.title : m.head === 'part' ? w.part.name : '';
async function typeset(still, full) {
  const flow = await flowText(still); if (!flow) return null;
  const { items, lost, comps, A } = flow, notes = [], pages = A.seq.map(() => ({}));
  A.idx.forEach((q, i) => {
    if (!q || !A.seq[q - 1]) return;
    const w = K.owner(B, A.seq[q - 1]), m = K.masterOf(B, w.item, w.k), lines = comps.get(w.item.id)?.pages[w.k]?.lines || [], label = K.folio(B, i + 1);
    pages[q - 1] = { lines, master: m, side: sideOf(i), label, head: headOf(m, w), num: w.item.text ? '' : label || String(i + 1) };
    const pics = picsAt(w.item, w.k); if (pics.length) Object.assign(pages[q - 1], { pics: pics.map(p => [p, HKPhoto.caption(p, p.cm, faceOf)]), num: '' });
  });
  await photo.ready(); const d = await T.draw(PDFLib, faceOf, pages, B.w, B.h, photo.embedder(full));
  if (!still()) return null;
  const show = it => ['원고 열기', () => { go2('text'); openWriter(it.id); }];
  for (const it of items) { const c = comps.get(it.id); if (c?.over) notes.push([c.empty ? `‘${it.name}’의 마스터에 글이 들어갈 영역이 없습니다.` : `‘${it.name}’의 글이 정해 둔 ${it.pages}쪽을 넘칩니다. 쪽수를 비우면 끝까지 앉힙니다.`, show(it)]); }
  for (const [f, m] of lost) notes.push([`${m ? `마스터 ${K.letter(B, m)}의 ` : ''}글꼴 ‘${fontName(f)}’을 찾지 못해 나눔명조로 앉혔습니다.`, ...(m ? [['마스터 열기', () => { mid = m.id; go2('master'); }]] : [])]);
  const held = K.held(B); if (held.moved || held.added > 0) notes.push([`펼침 그림이 앞뒤 장으로 갈라지지 않도록 ${[held.moved && `이어지는 글 ${held.moved}쪽을 그림 앞으로 당`, held.added > 0 && `빈 쪽 ${held.added}쪽을 넣`].filter(Boolean).join('기고 ')}${held.added > 0 ? '었' : '겼'}습니다. 쪽 배열에서 끌 수 있습니다.`]);
  notes.push(...photo.notes());
  for (const [id, f] of faces) if (f.missing.size) notes.push([`글꼴 ‘${fontName(id)}’에 없는 글자는 비어 나옵니다: ${[...f.missing].slice(0, 12).join(' ')}${f.missing.size > 12 ? ' …' : ''}`]);
  return { bytes: d.bytes, sigs: d.sigs, full: pages.map(p => !!(p.lines?.length || p.pics?.length)), draft: pages.some(p => p.num), notes };
}
let fontFor = null; // 추가한 글꼴을 받을 곳. 없으면 지금 마스터의 본문
/* 글꼴을 기기에 저장하고 이 책에서 쓸 이름(u:이름)을 돌려준다 */
async function putFont(name, bytes) {
  name = name.normalize('NFC').trim().slice(0, 76) || '글꼴'; const face = T.face(fontkit, bytes); if (!face.has('가')) hint('이 글꼴에는 한글이 없습니다.');
  if (await files('readwrite', s => s.put(bytes.slice().buffer, `font/${name}`)) === null) hint('글꼴을 저장해 두지 못했습니다. 다음에 열 때 다시 골라 주세요.');
  faces.set('u:' + name, face); mfaces.delete('u:' + name); if (!myFonts.includes(name)) myFonts.push(name); return 'u:' + name;
}
async function addFont(f) {
  const give = fontFor; fontFor = null;
  try {
    if (/\.woff2?$/i.test(f.name)) throw new Error('kind');
    const id = await putFont(f.name.replace(/\.[^.]+$/, ''), HKFontFile.pull(new Uint8Array(await f.arrayBuffer()), 0));
    if (give) { give(id); return; }
    if (st.tab !== 'master') go2('master');
    nowM().font = id; drawMaster(); refresh();
  } catch (e) { console.error(e); hint('이 글꼴은 쓸 수 없습니다. ttf, otf, ttc 글꼴 파일을 넣어 주세요.'); }
}
/* 화면에 올린 글꼴의 css 이름. 아직이면 올라올 때까지 기다린다 */
const faceCss = async id => { for (let i = 0; i < 200; i++) { const n = screenFace(id); if (n) return n; if (i > 3 && !mfaces.has(id)) return ''; await new Promise(r => setTimeout(r, 25)); } return ''; };
const FP = HKFontPick({ esc, hint: t => hint(t), builtin: () => BUILTIN, mine: () => myFonts.map(n => ['u:' + n, n]), css: faceCss, put: putFont, sample: () => {
  const L = (B.parts.flatMap(p => p.items).find(i => i.type === 'text' && i.text.trim())?.text || K.FILL).split('\n').map(t => t.replace(/^#+\s*/, '').trim()).filter(t => t && !/^-{3,}$/.test(t)), long = L.filter(t => t.length > 40), cut = (t, n) => t.length > n ? t.slice(0, n) + '…' : t;
  return { title: B.title, head: cut(L.find(t => t.length < 30) || L[0], 40), body: cut(long[0] || L.join(' '), 260), quote: cut(long[1] || long[0] || L[0], 90) }; } });
files('readonly', s => s.getAllKeys(IDBKeyRange.bound('font/', 'font/\uffff'))).then(l => { for (const k of l || []) if (!myFonts.includes(k.slice(5))) myFonts.push(k.slice(5)); });

/* ---------- 쪽 배열 ---------- */
const W2 = () => jobs.body, setSeq = seq => { if (W2().isSample) K.setPlan(B, seq); else { const nat = (H.parseRange(st.range, W2().src.length) || W2().src.map((_, i) => i + 1)).filter(t => !B.flow.out.includes(t)); B.flow.pdf = K.same(seq, nat) ? null : seq; } };
const picked = () => [...picks].filter(i => grid[i] && grid[i].f !== null).sort((a, b) => a - b).map(i => grid[i].f);
/* 배열을 고친 뒤, 고른 쪽을 새 자리에서도 고른 채로 둔다 */
async function reflow(fs) { picks.clear(); await refresh(); if (fs) { const s = new Set(fs); grid.forEach((g, i) => { if (g.f !== null && s.has(g.f)) picks.add(i); }); if (picks.size) { J.pos = Math.max(0, spreads().findIndex(q => q.includes(Math.min(...picks)))); draw(); showSpread(); } } paintPicks(); }
function movePicks(to) {
  const at = picked(); if (!at.length) return;
  const seq = J.seq, start = to - at.filter(f => f < to).length, next = K.move(seq, at, to); if (K.same(seq, next)) return;
  setSeq(next); reflow(at.map((_, i) => start + i));
}
function insertBlank() { const at = picked(); if (!at.length) return; const f = at[0], seq = [...J.seq]; seq.splice(f, 0, 0); setSeq(seq); reflow([f]); }
function growPage() { const at = picked(); if (at.length === 1 && K.growPlan(B, at[0])) reflow([at[0] + 1]); else hint('쪽 늘리기는 글이 없는 원고 쪽 하나를 골랐을 때 쓸 수 있습니다.'); }
function dropPages() {
  const at = picked(); if (!at.length) return;
  if (J.isSample) { const n = K.removePlan(B, at); if (n < at.length) hint('글이 앉은 쪽은 뺄 수 없습니다. 원고의 글이나 쪽수를 줄여 주세요.'); if (!n) return; }
  else { const s = new Set(at), left = J.seq.filter((_, i) => !s.has(i)); if (!left.some(Boolean)) return hint('마지막 한 쪽은 뺄 수 없습니다.'); B.flow.out = [...B.flow.out, ...at.map(f => J.seq[f]).filter(Boolean)]; setSeq(left); }
  reflow();
}
function setMaster(id) {
  const per = new Map(); for (const i of picks) { const w = grid[i]?.own; if (w) per.set(w.item, [...per.get(w.item) || [], w.k]); }
  for (const [it, ks] of per) { if (ks.length >= K.pagesOf(B, it)) { it.master = id; it.pm = {}; } else for (const k of ks) if (id) it.pm[k] = id; else delete it.pm[k]; }
  reflow(picked());
}
const pickAll = i => { const it = grid[i]?.own?.item; if (it) grid.forEach((g, k) => { if (g.own?.item === it) picks.add(k); }); };
function paintPicks() { document.querySelectorAll('#book .pg').forEach(p => { const on = picks.has(+p.dataset.p); p.classList.toggle('pick', on); p.setAttribute('aria-pressed', on); }); drawActs(); if (st.tab === 'spread') drawSpBar(); }
function drawActs() {
  const n = picks.size, has = [...picks].some(i => grid[i]?.own), ms = new Set([...picks].map(i => grid[i]?.own).filter(Boolean).map(w => K.masterOf(B, w.item, w.k).id));
  $('acts').hidden = !n || !hasBook() || st.view === 'plates'; if (!n) return;
  $('acts').innerHTML = `<b>${n}쪽 고름</b><button type="button" data-a="prev" title="앞으로 (⌥←)" aria-label="한 쪽 앞으로">←</button><button type="button" data-a="next" title="뒤로 (⌥→)" aria-label="한 쪽 뒤로">→</button><button type="button" data-a="blank">앞에 빈 쪽</button>${J.isSample ? '<button type="button" data-a="grow">쪽 늘리기</button>' : ''}<button type="button" data-a="drop">빼기</button>${has ? `<label><select id="actm" aria-label="마스터"><option value="">기본 마스터</option>${B.masters.map(m => `<option value="${m.id}"${ms.size === 1 && ms.has(m.id) ? ' selected' : ''}>${K.letter(B, m)} ${esc(m.name)}</option>`).join('')}</select></label>` : ''}${has || !J.isSample ? `<label><select id="actk" aria-label="가공 붙이기"><option value="">가공</option>${B.kinds.map(k => { const on = [...picks].every(i => B.marks.some(m => m.kind === k.id && spots.get(m.t) === i)); return `<option value="${k.id}">${on ? '✓ ' : ''}${esc(k.name)}</option>`; }).join('')}</select></label><button type="button" data-a="slip">뒤에 삽지</button>` : ''}<button type="button" data-a="none" aria-label="고르기 풀기">×</button>`;
}
const act = a => { const at = picked(), S = J.seq; if (a === 'prev' && at.length && at[0] > 0) movePicks(at[0] - 1); if (a === 'next' && at.length && at.at(-1) < S.length - 1) movePicks(at.at(-1) + 2); if (a === 'blank') insertBlank(); if (a === 'grow') growPage(); if (a === 'drop') dropPages(); if (a === 'none') { picks.clear(); paintPicks(); } };
$('acts').onclick = e => { const a = e.target.dataset.a; if (a === 'slip') return addInsert(Math.max(...picks) + 1); if (a) act(a); };
$('acts').onchange = e => { e.stopPropagation(); if (e.target.id === 'actk') return e.target.value && markPicks(e.target.value); setMaster(e.target.value); };
const pageKey = e => { const a = { Delete: 'drop', Backspace: 'drop', Escape: 'none' }[e.key] || (e.altKey && { ArrowLeft: st.direction === 'rtl' ? 'next' : 'prev', ArrowRight: st.direction === 'rtl' ? 'prev' : 'next' }[e.key]); if (a) act(a); return !!a; };
let anchor = 0;
$('book').onclick = e => {
  const p = e.target.closest('.pg')?.dataset.p; if (p === undefined) { if (picks.size) { picks.clear(); paintPicks(); } return; }
  const i = +p;
  if (e.shiftKey) { for (let k = Math.min(anchor, i); k <= Math.max(anchor, i); k++) picks.add(k); } else if (e.metaKey || e.ctrlKey) { picks.has(i) ? picks.delete(i) : picks.add(i); anchor = i; } else { picks = new Set([i]); anchor = i; }
  paintPicks(); openPage(i, 'grid');
};
$('book').ondblclick = e => { const p = e.target.closest('.pg')?.dataset.p; if (p !== undefined) { pickAll(+p); paintPicks(); } };
let carry = false; const clearDrop = () => document.querySelectorAll('.bef,.aft').forEach(x => x.classList.remove('bef', 'aft'));
$('book').addEventListener('dragstart', e => {
  const p = e.target.closest?.('.pg'); if (!p) return; const i = +p.dataset.p;
  if (!picks.has(i)) { picks = new Set([i]); paintPicks(); } carry = true; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `${picks.size}쪽`);
});
/* 놓을 자리: 쪽의 앞 절반이면 그 앞, 뒤 절반이면 그 뒤 */
const dropAt = e => { const p = e.target.closest?.('.pg'); if (!p) return null; const b = p.getBoundingClientRect(), after = (e.clientX > b.left + b.width / 2) !== (st.direction === 'rtl'); return { p, i: +p.dataset.p, after }; };
$('book').addEventListener('dragover', e => { if (!carry) return; clearDrop(); const d = dropAt(e); if (d) d.p.classList.add((e.clientX > d.p.getBoundingClientRect().left + d.p.offsetWidth / 2) ? 'aft' : 'bef'); const G = $('book'), b = G.getBoundingClientRect(); if (e.clientY < b.top + 50) G.scrollTop -= 14; if (e.clientY > b.bottom - 50) G.scrollTop += 14; });
$('book').addEventListener('drop', e => {
  if (!carry) return; e.preventDefault(); e.stopPropagation(); const d = dropAt(e); clearDrop(); carry = false; if (!d) return;
  // 맞춤 빈 쪽 위에 놓으면 그 앞의 진짜 쪽 뒤로
  let i = d.i, after = d.after; while (i >= 0 && grid[i].f === null) { i--; after = true; }
  movePicks(i < 0 ? 0 : grid[i].f + (after ? 1 : 0));
});
addEventListener('dragend', () => { carry = false; clearDrop(); });

/* 가장 큰 접지로 딱 떨어지게 하려면 몇 쪽이 남거나 모자라는지 */
function fitText() {
  const W = W2(), n = W.seq?.length; if (!W.pl || !n || !['perfect', 'sewn'].includes(st.binding)) return '';
  const S = Math.max(16, W.pl.sizes[0]), over = n % S; return over ? `${S}쪽 단위까지 +${S - over} 또는 −${over}쪽` : `${S}쪽 단위로 딱 맞습니다`;
}
function drawFlow() {
  const out = B.flow.out, mixed = J.isSample ? B.flow.plan : B.flow.pdf || out.length;
  $('flowbox').innerHTML = `<div class="card"><label class="row"><span>쪽번호를 시작할 쪽<small>책의 몇 번째 쪽부터 셀지</small></span><span class="ctl"><input type="number" min="1" id="fo-from" value="${B.folio.from}"><em>번째</em></span></label><label class="row"><span>시작 번호</span><span class="ctl"><input type="number" min="0" id="fo-start" value="${B.folio.start}"></span></label>${B.folio.from > 1 ? `<label class="row"><span>그 앞의 쪽</span><span class="ctl"><select id="fo-before">${opt([['none', '번호 없음'], ['roman', '로마자 i, ii']], B.folio.before)}</select></span></label>` : ''}${J.isSample && st.binding !== 'nup' ? `<label class="check"><input type="checkbox" id="fo-hold"${B.flow.hold === false ? '' : ' checked'}>펼침 그림을 늘 마주 보게 두기</label>` : ''}${J.isSample ? '' : `<label class="check"><input type="checkbox" id="fo-stamp"${st.stamp ? ' checked' : ''}>넣은 PDF에 쪽번호 찍기</label>`}${fitText() ? row('대수 맞추기', `<small>${fitText()}</small>`) : ''}</div>
    ${out.length && !J.isSample ? `<h3>뺀 쪽<small>누르면 되살아납니다</small></h3><div class="outs">${[...out].sort((a, b) => a - b).map(n => `<button type="button" data-out="${n}">${n}</button>`).join('')}</div>` : ''}
    <div class="links"><button type="button" class="link" data-w="odd">장을 홀수 쪽에서 시작하기</button><button type="button" class="link" data-w="pages">읽는 순서대로 내보내기</button>${mixed ? '<button type="button" class="link" data-w="back">쪽 배열을 처음 순서로</button>' : ''}</div>`;
}
$('flowbox').addEventListener('change', e => {
  const t = e.target, k = t.id.slice(3); e.stopPropagation();
  if (k === 'stamp') { st.stamp = t.checked; return update(); }
  if (k === 'hold') { if (t.checked) delete B.flow.hold; else B.flow.hold = false; return refresh(); }
  B.folio[k] = k === 'before' ? t.value : Math.max(k === 'from' ? 1 : 0, Math.min(9999, Math.round(+t.value) || 0)); refresh();
});
$('flowbox').addEventListener('click', async e => {
  const w = e.target.dataset?.w, n = e.target.dataset?.out;
  if (n) { B.flow.out = B.flow.out.filter(x => x !== +n); if (B.flow.pdf) setSeq(K.reconcile(B.flow.pdf, H.parseRange(st.range, J.src.length) || J.src.map((_, i) => i + 1), B.flow.out)); reflow(); }
  if (w === 'back') { if (J.isSample) B.flow.plan = null; else { B.flow.pdf = null; B.flow.out = []; } reflow(); }
  if (w === 'odd') { const plan = J.isSample ? null : K.planSeq(B), [s, n] = K.toOdd(J.seq, J.seq.map(t => K.owner(B, plan ? plan[t - 1] : t))); if (n) setSeq(s); hint(n ? `빈 쪽 ${n}쪽을 넣어 장 표제를 모두 홀수 쪽에 맞췄습니다.` : '장 표제가 모두 홀수 쪽에서 시작합니다.'); if (n) reflow(); }
  if (w === 'pages') openOut('pages');
});
/* 하리꼬미 없이, 화면에 보이는 순서 그대로 한 쪽씩 */

/* ---------- 단락 스타일 ----------
   마스터 탭과 글 쓰기 화면이 같은 속성 칸을 쓴다. px는 칸 이름의 앞글자(m: 마스터 탭, p: 글 쓰기) */
let msid = 'body'; // 마스터 탭에서 보고 있는 스타일
const plain = s => Object.fromEntries(T.PROPS.map(k => [k, typeof s[k] === 'number' ? r2(s[k]) : s[k]]));
const newName = () => { for (let i = 1; ; i++) { const n = `새 스타일 ${i}`; if (!B.styles.some(s => s.name === n)) return n; } };
const styleChips = (on, key) => `<div class="stl">${K.styles(B).filter(([i]) => key !== 'ps' || i === on || !HKRich.AUTO.includes(i)).map(([i, n]) => `<button type="button" data-${key}="${i}" aria-pressed="${i === on}">${esc(n)}</button>`).join('')}<button type="button" data-${key}="+" title="지금 모양으로 새 스타일 만들기">+ 새 스타일</button></div>`;
const INKLIST = K.INKS.map(i => [i, T.INK[i][0]]);
const ALIGNS = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽'], ['justify', '양끝, 끝줄 왼쪽'], ['jcenter', '양끝, 끝줄 가운데'], ['jright', '양끝, 끝줄 오른쪽'], ['jall', '모든 줄 양끝'], ['in', '책등 쪽'], ['out', '책 바깥쪽']];
const ALINE = { left: 'M4 5h16M4 10h10M4 15h16M4 20h8', center: 'M4 5h16M7 10h10M4 15h16M8 20h8', right: 'M4 5h16M10 10h10M4 15h16M12 20h8', justify: 'M4 5h16M4 10h16M4 15h16M4 20h8', jcenter: 'M4 5h16M4 10h16M4 15h16M8 20h8', jright: 'M4 5h16M4 10h16M4 15h16M12 20h8', jall: 'M4 5h16M4 10h16M4 15h16M4 20h16', in: 'M4 3v18M8 5h12M8 10h7M8 15h12M8 20h5', out: 'M20 3v18M4 5h12M9 10h7M4 15h12M11 20h5' };
document.addEventListener('click', e => { const b = e.target.closest?.('[data-align]'); if (!b) return; const q = $(b.dataset.align + '-align'); q.value = b.dataset.v; q.dispatchEvent(new Event('change', { bubbles: true })); });
/* 속성 옮기기: 문단, 글상자, 마스터의 스타일 어디서든 글자 속성을 통째로 복사해 다른 곳에 붙인다. 스포이트는 쪽에 앉은 글을 눌러 바로 가져온다 */
let carried = null;
const lookRow = px => `<div class="lookrow"><button type="button" data-look="copy" data-px="${px}" title="⌥⌘C">속성 복사</button><button type="button" data-look="paste" data-px="${px}" title="⌥⌘V"${carried ? '' : ' disabled'}>붙이기</button>${px === 'm' ? '' : `<button type="button" data-look="drip" data-px="${px}" aria-pressed="${document.body.hasAttribute('data-drip')}" title="쪽에 앉은 글을 눌러 그 속성을 가져옵니다">스포이트</button>`}</div>`;
const drip = on => { document.body.toggleAttribute('data-drip', on); document.querySelectorAll('[data-look=drip]').forEach(b => b.setAttribute('aria-pressed', on)); };
/* 쪽 i의 (x, y)mm에 앉은 글의 속성. 글상자가 있으면 그 글상자의 것. 글이 없으면 null */
function seatLook(i, x, y) {
  const w = grid[i]?.own; if (!w) return null; const m = K.masterOf(B, w.item, w.k), box = picsAt(w.item, w.k).filter(q => q.box && !q.far && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h).at(-1); if (box) return plain(T.styleOf(m, box.cst, box.own));
  const at = textAt(i, x, y); if (at < 0) return null; const n = w.item.text.slice(0, at).split('\n').length - 1, own = w.item.ps?.[n], { s: _, ...more } = own || {}; return plain(T.styleOf(m, T.nameOf(w.item.text.split('\n')[n], own), more));
}
function takeLook(px) { if (px === 'pb') return photo.dress(); if (px === 'm') return plain(T.styleOf(nowM(), msid)); const q = nowPara(), { s: _, ...more } = wps[q.first] || {}; return plain(T.styleOf(q.m, q.s, pmode === 'para' ? more : null)); }
function giveLook(px, v) {
  if (px === 'pb') return photo.dress(v); if (px === 'm') { for (const k of T.PROPS) putStyle(nowM(), msid, k, v[k]); drawMaster(); return refresh(); }
  const q = nowPara(); if (pmode !== 'para') { for (const k of T.PROPS) putStyle(q.m, q.s, k, v[k]); drawProps(); return refresh(); }
  if (!q.out.length) return hint('먼저 글에서 문단을 골라 주세요.'); for (const i of q.out) { const base = plain(T.styleOf(q.m, T.nameOf(q.all[i], wps[i]))); putPara(i, Object.fromEntries(T.PROPS.map(k => [k, base[k] === v[k] ? undefined : v[k]]))); } saveParas();
}
const lookNow = () => [...document.querySelectorAll('[data-look=copy]')].find(b => b.offsetParent)?.dataset.px;
function doLook(a, px) {
  if (a === 'drip') return drip(!document.body.hasAttribute('data-drip')); if (a === 'copy') { carried = plain(takeLook(px)); document.querySelectorAll('[data-look=paste]').forEach(b => b.disabled = false); return hint(`${fontName(carried.font)} ${carried.size}pt 속성을 복사했습니다. 다른 문단이나 글상자를 고르고 ‘붙이기’를 눌러 주세요.`); }
  if (carried) giveLook(px, carried);
}
document.addEventListener('mousedown', e => { if (e.target.closest?.('[data-look]')) e.preventDefault(); }); // 원고에서 고른 문단이 풀리지 않게
document.addEventListener('click', e => { const b = e.target.closest?.('[data-look]'); if (b) doLook(b.dataset.look, b.dataset.px); });
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.hasAttribute('data-drip')) { e.preventDefault(); e.stopImmediatePropagation(); return drip(false); } if (!(e.metaKey || e.ctrlKey) || !e.altKey || !/^Key[CV]$/.test(e.code)) return; const px = lookNow(); if (!px) return; e.preventDefault(); e.stopImmediatePropagation(); doLook(e.code === 'KeyC' ? 'copy' : 'paste', px); }, true);
HKCalc.bad = s => hint(`‘${s}’는 셈할 수 없어 처음 값으로 되돌렸습니다.`);
function propRows(px, s, mine = {}) {
  const lab = (k, n) => k in mine ? `<b class="ov" title="이 문단에만 준 값">${n}</b>` : n, num = (k, n, u) => { const [lo] = K.LIM[k]; return `<label class="row" for="${px}-${k}"><span>${lab(k, n)}</span><span class="ctl"><input id="${px}-${k}" type="number" step="any" min="${lo}" inputmode="decimal" value="${r2(s[k])}"><em>${u}</em></span></label>`; }, pick = (k, n, l) => `<label class="row" for="${px}-${k}"><span>${lab(k, n)}</span><span class="ctl"><select id="${px}-${k}">${opt(l, s[k])}</select></span></label>`;
  const gone = s.font.startsWith('u:') && !faces.has(s.font) && !myFonts.includes(s.font.slice(2));
  return lookRow(px) + `<div class="row"><span>${lab('font', '글꼴')}</span><span class="ctl">${FP.btn(px + '-font', s.font, fontName(s.font) + (gone ? ' (없음)' : ''))}</span></div>` + num('size', '크기', 'pt') + num('lead', '행간', 'pt') + num('track', '자간', '%') + num('hs', '장평', '%')
    + `<div class="alrow"><span class="lb">${lab('align', '정렬')}<small>${ALIGNS.find(a => a[0] === s.align)?.[1] || ''}</small></span><div class="alg" role="group" aria-label="정렬">${ALIGNS.map(([k, n]) => `<button type="button" data-align="${px}" data-v="${k}" title="${n}" aria-label="${n}" aria-pressed="${k === s.align}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ALINE[k]}"/></svg></button>`).join('')}</div><select id="${px}-align" class="vh" tabindex="-1" aria-hidden="true">${opt(ALIGNS, s.align)}</select></div>` + num('indent', '첫 줄 들여쓰기', '자') + num('left', '왼쪽 들이기', 'mm') + num('right', '오른쪽 들이기', 'mm') + num('gap', '단락 앞', 'pt') + num('after', '단락 뒤', 'pt') + pick('brk', '줄 바꿈', [['char', '글자 단위'], ['word', '낱말 단위']]) + pick('hyph', '영어 하이픈', [['off', '빼기'], ['on', '넣기']]) + (px === 'pb' ? '' : pick('lone', '외톨이 줄 막기', [['off', '빼기'], ['on', '넣기']])) + pick('ink', '색', INKLIST);
}
const styleLinks = (m, s) => s === 'body' ? '<p class="note">본문을 바꾸면 따로 고치지 않은 다른 스타일도 함께 바뀝니다.</p>' : B.styles.some(q => q.id === s) ? `<div class="card" style="margin-top:8px"><label class="row"><span>스타일 이름</span><span class="ctl long"><input class="sname" type="text" maxlength="60" value="${esc(B.styles.find(q => q.id === s).name)}"></span></label></div><div class="links"><button type="button" class="link" data-sa="drop">이 스타일 지우기</button></div>`
  : Object.keys(m.styles?.[s] || {}).length ? '<div class="links"><button type="button" class="link" data-sa="reset">처음 모양으로 되돌리기</button></div>' : '';
/* 칸에 적은 값을 읽어 use에 넘긴다. 쓸 수 없는 값이면 false */
function readProp(t, k, use) {
  if (!K.LIM[k]) { use(t.value); return true; }
  if (t.value === '' || !Number.isFinite(+t.value)) { refreshProps(); return false; }
  use(Math.min(K.LIM[k][1], Math.max(K.LIM[k][0], +t.value))); return true;
}
const refreshProps = () => { if (st.tab === 'master') drawMside(); else if (writing) drawProps(); };
function putStyle(m, s, k, v) { if (s === 'body') m[k] = v; else { m.styles = m.styles || {}; (m.styles[s] = m.styles[s] || {})[k] = v; } }
function nameStyle(i, v) { const s = B.styles.find(q => q.id === i); if (s) s.name = v.trim() || '스타일'; }
function styleAct(a, m, s) { if (a === 'reset') delete m.styles[s]; if (a === 'drop') { K.dropStyle(B, s); hint('지웠습니다. 이 스타일을 쓰던 문단은 본문으로 돌아갑니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); } }

/* ---------- 글 쓰기 ---------- */
let writing = null, typing = 0, pmode = 'style', wps = {}, wwas = ''; // pmode: 속성을 스타일 전체에 줄지(style) 고른 문단에만 줄지(para)
/* 고른 문단들. 빈 줄과 쪽 나누기는 뺀다 */
function pickedParas() {
  const v = $('wtext').value, a = $('wtext').selectionStart, b = $('wtext').selectionEnd, no = i => v.slice(0, i).split('\n').length - 1, from = no(a), to = Math.max(from, no(b > a && v[b - 1] === '\n' ? b - 1 : b)), all = v.split('\n'), out = [];
  for (let i = from; i <= to; i++) if (all[i].trim() && !/^-{3,}\s*$/.test(all[i])) out.push(i); return { out, first: out[0] ?? from, all };
}
function drawProps() {
  const it = itemOf(writing); if (!it) return; const { out, first, all } = pickedParas(), raw = all[first] || '', mine = wps[first], s = T.nameOf(raw, mine), m = K.masterOf(B, it, laid.get(it.id)?.starts?.[first] || 0), { s: _, ...ov } = mine || {}, para = pmode === 'para', name = K.styles(B).find(q => q[0] === s)?.[1] || '본문';
  const focus = document.activeElement?.id, users = B.parts.flatMap(p => p.items).reduce((a, i) => a + Array.from({ length: K.pagesOf(B, i) }, (_, k) => K.masterOf(B, i, k)).filter(q => q === m).length, 0);
  $('pside').innerHTML = `<h3>단락 스타일<small>마스터 ${K.letter(B, m)} ${esc(m.name)}</small></h3>${styleChips(s, 'ps')}<p class="note">${out.length > 1 ? `고른 ${out.length}개 문단에` : '커서가 있는 문단에'} 이 스타일을 씁니다.</p>
  <h3>속성</h3><div class="stl two" role="group" aria-label="속성을 바꿀 곳"><button type="button" data-pm="style" aria-pressed="${!para}">스타일 전체</button><button type="button" data-pm="para" aria-pressed="${para}">고른 문단만</button></div>
  <p class="note">${para ? `${out.length > 1 ? `고른 ${out.length}개 문단만` : '이 문단만'} 바뀝니다.` : `마스터 ${K.letter(B, m)}를 쓰는 ${users}쪽에서 ‘${esc(name)}’ 스타일이 모두 바뀝니다.`}</p>
  <div class="card">${propRows('p', T.styleOf(m, s, para ? ov : null), para ? ov : {})}</div>${Object.keys(ov).length ? `<div class="links"><button type="button" class="link" data-pa="clear">문단에 따로 준 속성 지우기</button><button type="button" class="link" data-pa="push">이 모양으로 ‘${esc(name)}’ 스타일 고치기</button></div>` : ''}${para ? '' : styleLinks(m, s)}`;
  $('pside').dataset.at = `${first}/${out.length}/${s}`; RU.side(); if (focus?.startsWith('p-')) $(focus)?.focus();
}
const saveParas = () => { itemOf(writing).ps = wps; drawProps(); refresh(); };
function nowPara() { flushText(); const it = itemOf(writing), q = pickedParas(), m = K.masterOf(B, it, laid.get(it.id)?.starts?.[q.first] || 0); return { ...q, it, m, s: T.nameOf(q.all[q.first] || '', wps[q.first]) }; }
/* 문단 하나에 값을 준다. 스타일과 같은 값이면 따로 적어 두지 않는다 */
function putPara(i, set) { const o = { ...wps[i], ...set }; for (const k in o) if (o[k] === undefined) delete o[k]; if (Object.keys(o).length) wps[i] = o; else delete wps[i]; }
const giveStyle = (q, s) => { for (const i of q.out) putPara(i, { s: T.nameOf(q.all[i]) === s ? undefined : s }); };
$('pside').addEventListener('change', e => {
  e.stopPropagation(); const t = e.target, k = t.id.slice(2), q = nowPara(), para = pmode === 'para'; if (t.classList.contains('sname')) { nameStyle(q.s, t.value); drawProps(); return refresh(); }
  if (!T.PROPS.includes(k)) return; if (para && !q.out.length) { hint('먼저 글에서 문단을 골라 주세요.'); return drawProps(); }
  const at = writing;
  readProp(t, k, v => { if (writing !== at) return; if (!para) { putStyle(q.m, q.s, k, v); drawProps(); return refresh(); }
    for (const i of q.out) { const s = T.nameOf(q.all[i], wps[i]), base = T.styleOf(K.masterOf(B, q.it, laid.get(q.it.id)?.starts?.[i] || 0), s)[k]; putPara(i, { [k]: (typeof v === 'number' ? r2(base) === v : base === v) ? undefined : v }); } saveParas(); });
});
$('pside').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.pm) { pmode = d.pm; return drawProps(); }
  if (!d.ps && !d.pa && !d.sa) return; const q = nowPara(), own = wps[q.first] || {};
  if (d.ps && !q.out.length) return hint('먼저 글에서 문단을 골라 주세요.');
  if (d.ps === '+') { const i = K.addStyle(B, newName(), m => plain(T.styleOf(m, q.s, own))); for (const l of q.out) wps[l] = { s: i }; pmode = 'style'; }
  else if (d.ps) giveStyle(q, d.ps);
  if (d.pa === 'clear' || d.pa === 'push') { if (d.pa === 'push') for (const k of T.PROPS) if (k in own) putStyle(q.m, q.s, k, own[k]); for (const l of q.out) putPara(l, Object.fromEntries(T.PROPS.map(k => [k, undefined]))); }
  if (d.sa) { itemOf(writing).ps = wps; styleAct(d.sa, q.m, q.s); wps = { ...itemOf(writing).ps }; }
  saveParas();
});
document.addEventListener('selectionchange', () => { if (!writing || document.activeElement !== $('wtext')) return; cancelAnimationFrame(drawProps.t); drawProps.t = requestAnimationFrame(() => { if (!writing) return; const { out, first, all } = pickedParas(); if ($('pside').dataset.at !== `${first}/${out.length}/${T.nameOf(all[first] || '', wps[first])}`) drawProps(); }); });
const RU = HKRichUI({ $, esc, K, T, hint: t => hint(t), book: () => B, item: () => itemOf(writing), itemAt: ta => ta === $('mtext') ? itemOf(srcOf(nowM())) : DR.item(ta) || itemOf(writing), flush: () => flushText(), refresh: () => refresh(), drawProps: () => drawProps(), drawSpread: () => drawSpread(), openWriter: i => openWriter(i) }); // 글자 스타일
function openWriter(id) { flushText(); writing = id; sel = id; drawList(); drawText(); $('wtext').scrollTop = 0; $('wtext').focus({ preventScroll: true }); $('wtext').setSelectionRange(0, 0); }
/* 앉힌 쪽 i의 (x, y)mm에 있는 글자가 원고의 몇 번째 글자인지. 글이 없으면 -1 */
function textAt(i, x, y) {
  const w = grid[i]?.own, it = w?.item; if (!it?.text || !J.isSample) return -1; const m = K.masterOf(B, it, w.k), fr = T.areas(m, sideOf(i), B.w), far = (v, a, b) => Math.max(a - v, 0, v - b);
  let best = null; for (const l of layItem(it, w.k + 1, 'src').pages[w.k]?.lines || []) { const f = fr[l.f]; if (l.fn || l.src === undefined || !f) continue; const d = far(x, f.x, f.x + f.w) * 9 + far(y, f.y + l.y - l.size * T.PT * .95, f.y + l.y + l.size * T.PT * .35); if (!best || d < best.d) best = { d, l, f }; }
  if (!best) return -1; const { l, f } = best; let at = l.at;
  for (const s of l.segs) { if (s.at === undefined || f.x + s.x > x) break; at = s.at; if (s.mark) continue; const A = faces.get(s.font || l.font) || faces.get('nm'), tc = (s.tc ?? l.tc) * T.PT, em = (s.size || l.size) * T.PT; let v = f.x + s.x; for (const ch of s.t) { const n = (A.adv(ch) * em + tc) * l.hs / 100; if (v + n > x) break; v += n; at += ch.length; } if (at >= s.at + s.t.length) at = s.at + Math.max(0, s.t.length - 1); }
  // 각주 표시는 앉힐 때 글자 하나로 줄어 있으므로 그만큼 뒤로
  const end = it.text.indexOf('\n', l.src), raw = it.text.slice(l.src, end < 0 ? undefined : end); for (const q of HKNote.marks(raw, it.fn)) { if (q.index >= at) break; at += q[0].length - 1; } return Math.min(it.text.length, l.src + at);
}
/* 원고 글 칸에서 그 글자가 든 낱말을 골라 가운데에 보인다 */
function goWord(at) {
  const t = $('wtext'), v = t.value; let a = at, b = at; while (a > 0 && /\S/.test(v[a - 1])) a--; while (b < v.length && /\S/.test(v[b])) b++;
  const c = t.cloneNode(); c.removeAttribute('id'); const s = getComputedStyle(t); c.style.cssText = `position:absolute;visibility:hidden;width:${t.offsetWidth}px;height:0;min-height:0;box-sizing:border-box;border:0;padding:${s.padding};font:${s.font};line-height:${s.lineHeight};letter-spacing:${s.letterSpacing};word-break:${s.wordBreak}`; c.value = v.slice(0, b); t.parentNode.append(c); const y = c.scrollHeight; c.remove();
  t.focus({ preventScroll: true }); t.setSelectionRange(a, b); t.scrollTop = Math.max(0, y - t.clientHeight / 2); drawProps();
}
/* 앉힌 쪽에서 누른 자리로: 글상자나 이미지면 그것을, 글이면 그 낱말을 연다. p는 [가로, 세로] 비율 */
function openAt(i, p) {
  const w = grid[i]?.own; if (!w) return; const x = p[0] * B.w, y = p[1] * B.h, hit = J.isSample && picsAt(w.item, w.k).filter(q => !q.far && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h).at(-1);
  if (hit && photo.open(w.item, w.k, hit.id, i)) return; if (!w.item.text) { mid = K.masterOf(B, w.item, w.k).id; return go2('master'); }
  const at = textAt(i, x, y); go2('text'); openWriter(w.item.id); if (at >= 0) goWord(at); requestAnimationFrame(() => { const el = $('wpages').querySelector(`[data-p="${i}"]`); if (el) $('wpages').scrollTop += el.getBoundingClientRect().top - $('wpages').getBoundingClientRect().top - 20; });
}
function drawWriter() {
  const it = itemOf(writing); if (!it) { writing = null; return drawText(); }
  $('wname').textContent = it.name || '이름 없음'; if ($('wtext').value !== it.text) $('wtext').value = it.text;
  wps = { ...it.ps }; wwas = $('wtext').value; RU.open(it); if (HKToc.auto(it)) pmode = 'style';
  $('wmaster').innerHTML = `<option value="">자동 (${esc(K.masterOf(B, { ...it, master: '', pm: {} }).name)})</option>` + B.masters.map(m => `<option value="${m.id}"${m.id === it.master ? ' selected' : ''}>${K.letter(B, m)} ${esc(m.name)}</option>`).join('');
  drawPages(); drawProps();
}
async function drawPages() {
  const it = itemOf(writing); if (!it) return;
  RU.sync(it); $('wcount').textContent = `${it.text.length.toLocaleString()}자, ${K.pagesOf(B, it)}쪽`;
  const mine = grid.map((g, i) => [g, i]).filter(([g]) => g.own?.item === it), id = writing;
  if (!J.isSample) { $('wpages').innerHTML = '<p class="note">지금은 넣은 PDF로 책을 보여 주고 있습니다. 앉힌 글을 보려면 인쇄판 탭에서 PDF를 빼 주세요.</p>'; return; }
  $('wpages').innerHTML = mine.length ? mine.map(([g, i]) => `<button type="button" data-p="${i}" class="wp ${sideOf(i)}" style="--r0:${B.h / B.w * 100}%"><span class="im"></span><b>${g.label || i + 1}</b></button>`).join('') : '<p class="note">글을 넣으면 앉힌 쪽이 여기에 나옵니다.</p>';
  const els = [...$('wpages').querySelectorAll('.wp')], obs = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; obs.unobserve(e.target); const g = mine[els.indexOf(e.target)][0], im = g.no && await thumb(g.no, Math.max(e.target.clientWidth, e.target.clientHeight) * devicePixelRatio); if (im && writing === id) e.target.firstChild.innerHTML = trimmed(im, J.src[g.no - 1]); }), { root: $('wpages'), rootMargin: '200px' });
  els.forEach(x => obs.observe(x));
}
const trimmed = (im, p) => p ? `<img alt="" src="${im.url}" style="width:${im.w / p.w * 100}%;height:${im.h / p.h * 100}%;left:${-(im.w - p.w) / 2 / p.w * 100}%;top:${-(im.h - p.h) / 2 / p.h * 100}%">` : '';
function flushText() { clearTimeout(typing); if (!typing) return; typing = 0; const it = itemOf(writing); if (it && it.text !== $('wtext').value) { it.text = $('wtext').value; it.ps = wps; RU.flush(it); if (!it.text) it.n = 0; refresh(); } }
$('wtext').addEventListener('input', () => { const v = $('wtext').value; wps = K.shift(wps, wwas, v); RU.typed(wwas, v); wwas = v; clearTimeout(typing); typing = setTimeout(flushText, 500); });
$('wtext').addEventListener('change', e => { e.stopPropagation(); flushText(); });
/* 붙여 넣은 글은 글자만 받는다. 원래 문서의 서체와 크기는 따라오지 않고, 그 자리에 있던 문단별 속성도 지워 늘 마스터의 단락 스타일로 앉는다 */
const cleanPaste = t => t.replace(/\r\n?|[\u2028\u2029\v\f]/g, '\n').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/[\t\u00a0]/g, ' ').replace(/ +$/gm, '');
function pasteInto(ta, e, after) {
  const raw = e.clipboardData?.getData('text/plain'); if (!raw) return; e.preventDefault(); const t = cleanPaste(raw), a = ta.selectionStart; ta.focus();
  if (t.length > 20000 || !document.execCommand('insertText', false, t)) { if (ta.value.slice(a, a + t.length) !== t || t.length > 20000) { ta.setRangeText(t, a, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } }
  const v = ta.value, no = i => v.slice(0, i).split('\n').length - 1, z = a + t.length, from = no(a), to = no(z);
  after(ps => { for (let i = from; i <= to; i++) if (ps[i]) { const whole = (i > from || !a || v[a - 1] === '\n') && (i < to || z === v.length || v[z] === '\n'), s = whole ? 0 : ps[i].s; if (s) ps[i] = { s }; else delete ps[i]; } return ps; }); RU.pasted(ta, a, z);
}
$('wtext').addEventListener('paste', e => pasteInto($('wtext'), e, fix => { wps = fix(wps); }));
const leaveWriter = tab => { const id = writing; flushText(); writing = null; go2(tab); if (tab === 'draft') DR.reveal(id); };
$('wback').onclick = () => leaveWriter('draft');
document.querySelector('[name=tab][value=draft]').addEventListener('click', () => { if (st.tab === 'text' && writing) leaveWriter('draft'); }); // 이미 켜진 단추라 change가 오지 않는다
$('wmaster').onchange = e => { e.stopPropagation(); const it = itemOf(writing); it.master = e.target.value; it.pm = {}; refresh(); };
$('wpages').onclick = e => { const p = e.target.closest('.wp')?.dataset.p; if (p === undefined) return; flushText(); const r = e.target.closest('.wp').getBoundingClientRect();
  if (document.body.hasAttribute('data-drip')) { const v = seatLook(+p, (e.clientX - r.left) / r.width * B.w, (e.clientY - r.top) / r.height * B.h); drip(false); return v ? giveLook('p', v) : hint('글이 있는 자리를 눌러 주세요.'); }
  const at = e.detail && textAt(+p, (e.clientX - r.left) / r.width * B.w, (e.clientY - r.top) / r.height * B.h); if (e.detail && at >= 0) goWord(at); else { go2('body'); if (hasBook()) openPage(+p); } };
$('wfile').onchange = e => { e.stopPropagation(); const f = e.target.files[0]; e.target.value = ''; if (f) bringText(f, writing); };
function newItem(name) { const it = K.item('text', name); (partOf(sel) || B.parts.find(p => p.items.some(i => i.type === 'text')) || B.parts[0] || (B.parts.push(K.part('1장', [])), B.parts[0])).items.push(it); return it; }
async function bringText(f, into) {
  if (!into && !writing && st.tab !== 'master') { if (st.tab !== 'draft') go2('draft'); return DR.bring([f]); }
  try {
    const t = await T.manuscript(f.name, new Uint8Array(await f.arrayBuffer())); if (!t.trim()) return hint('파일에서 글을 찾지 못했습니다.');
    if (st.tab === 'master') { const it = giveItem(f.name.replace(/\.[^.]+$/, '').normalize('NFC'), t); drawMaster(); await refresh(); return hint(`‘${it.name}’ 원고로 넣고 이 마스터로 앉혔습니다.`); }
    if (st.tab !== 'text') go2('text'); flushText();
    let it = itemOf(into || writing); if (!it || (it.text && it.text !== t && !into)) { it = newItem(f.name.replace(/\.[^.]+$/, '').normalize('NFC')); }
    it.text = t; it.ps = {}; HKRich.strip(it); it.pages = ''; $('wtext').value = t; openWriter(it.id); await refresh(); hint(`${t.length.toLocaleString()}자를 가져와 ${K.pagesOf(B, it)}쪽에 앉혔습니다.`);
  } catch (e) { console.error(e); hint(e.message === 'kind' ? '이 형식은 바로 읽지 못합니다. 한글에서는 hwpx로, 워드에서는 docx로 다시 저장해 넣어 주세요.' : '이 파일에서 글을 읽지 못했습니다.'); }
}

const DR = HKDraft({ $, esc, K, T, HKRich, hint: t => hint(t), keep: () => keep(), book: () => B, grid: () => J === jobs.body ? grid : [], item: id => itemOf(id), refresh: () => refresh(), write: id => { go2('text'); openWriter(id); }, paste: pasteInto, add: n => { const it = newItem(n); sel = it.id; return it; }, select: id => { if (sel !== id) { sel = id; drawList(); } } }); // 원고 화면

/* ---------- 마스터 ---------- */
let mid = null, mf = null; // 고른 마스터, 고른 영역 { side, i, more: 함께 고른 다른 영역들의 번호 }
const chosen = () => mf ? [mf.i, ...(mf.more || [])] : [], choose = (side, l) => { mf = l.length ? { side, i: l[0], more: l.slice(1) } : null; };
/* 쪽만 고치기(마스터 항목 재정의): ov = { id: 원고, k: 그 원고의 몇째 쪽, i: 쪽 번호 }. 마스터 탭이 그 쪽의 글 영역(it.po[k])을 고친다 */
let ov = null;
const ovItem = () => ov && itemOf(ov.id);
function ovM() {
  const it = ovItem(), o = it?.po?.[ov.k]; if (!o) { ov = null; return null; }
  const base = K.baseOf(B, it, ov.k); return new Proxy(base, { get: (t, p) => p === 'R' || p === 'L' ? o[p] : p === 'over' ? true : t[p], set: (t, p, v) => { if (p === 'R' || p === 'L') o[p] = v; else t[p] = v; return true; } });
}
const nowM = () => (ov && ovM()) || B.masters.find(m => m.id === mid) || B.masters[0];
function enterOv(i, w) {
  const it = w.item, base = K.baseOf(B, it, w.k); it.po ||= {}; if (!it.po[w.k]) it.po[w.k] = { R: base.R.map(f => ({ ...f })), L: base.L.map(f => ({ ...f })) };
  ov = { id: it.id, k: w.k, i }; mid = base.id; mf = null; msrc.set(base.id, it.id);
  const g0 = grid.findIndex(g => g.own?.item.id === it.id && g.own.k === 0), lead = g0 >= 0 && sideOf(g0) === 'L' ? 0 : 1; mat.set(base.id, Math.floor((w.k + lead) / 2)); keep(); go2('master');
}
/* 끝낼 때 마스터와 같아진 쪽은 덮어쓰기를 지운다 */
function endOv() {
  const it = ovItem(); if (it?.po?.[ov.k]) { const b = K.baseOf(B, it, ov.k), o = it.po[ov.k]; if (JSON.stringify(o.R) === JSON.stringify(b.R) && JSON.stringify(o.L) === JSON.stringify(b.L)) delete it.po[ov.k]; if (!Object.keys(it.po).length) delete it.po; }
  ov = null; mf = null;
}
const own = (m, side) => side === 'R' || m.mirror ? m.R : m.L, turnF = f => ({ ...f, x: B.w - f.x - f.w });
const getF = (m, side, i) => { const f = own(m, side)[i]; return f && (side === 'L' && m.mirror ? turnF(f) : f); };
const setF = (m, side, i, f) => { const q = { x: r2(f.x), y: r2(f.y), w: r2(f.w), h: r2(f.h) }; own(m, side)[i] = side === 'L' && m.mirror ? { ...turnF(q), x: r2(B.w - q.x - q.w) } : q; };
const r2 = v => Math.round(v * 100) / 100;
/* 마스터 위에 앉혀 보는 글. 'fill'은 임의의 글, 'none'은 줄만, 나머지는 원고의 id. 여기서 넣은 글은 그대로 책의 원고가 된다 */
let mtype = 0; const msrc = new Map(), mat = new Map(), mfaces = new Map(); let mopen = false;
const allItems = () => B.parts.flatMap(p => p.items);
function srcOf(m) {
  const v = msrc.get(m.id); if (v === 'fill' || v === 'none' || (v && itemOf(v))) return v;
  return allItems().find(i => i.text && K.masterOf(B, i) === m)?.id || 'fill';
}
/* 새 원고를 만들어 이 마스터를 입힌다 */
function giveItem(name, text) { const m = nowM(), it = newItem(name); it.text = text; if (K.masterOf(B, it) !== m) it.master = m.id; msrc.set(m.id, it.id); mat.set(m.id, 0); sel = it.id; return it; }
/* 글꼴을 화면에서도 쓸 수 있게 올린다 */
function screenFace(id) {
  if (mfaces.has(id)) return mfaces.get(id); mfaces.set(id, '');
  loadFace(id).then(async ok => { const f = ok && faces.get(id); if (!f) return; const name = `hk${mfaces.size}-${Math.random().toString(36).slice(2, 7)}`, F = new FontFace(name, f.bytes); await F.load(); document.fonts.add(F); mfaces.set(id, name); if (st.tab === 'master') drawSpread(); if (st.tab === 'photo') photo.draw(); if (st.tab === 'cover' && st.spineFont === id) update(); }).catch(e => console.error(e));
  return '';
}
/* 앉힌 글을 펼침면 둘로: { L, R, n, at, over }. 끄는 동안에는 보이는 쪽까지만 앉힌다 */
let mg = null; // 고른 안내선
function layMaster(m) {
  const src = srcOf(m); if (src === 'none') return null;
  const it = src === 'fill' ? null : itemOf(src), text = it ? it.text : K.FILL + '\n' + K.FILL;
  const fonts = new Set([T.styleOf(m).font, ...K.styles(B).map(([s]) => T.styleOf(m, s).font), ...Object.values(it?.ps || {}).map(p => p.font).filter(Boolean)]); for (const f of HKRich.fonts(B, fonts)) fonts.add(f);
  if (m.ff && m.folio !== 'none') fonts.add(m.ff);
  for (const f of ['nm', ...fonts]) screenFace(f); if (!faces.has('nm')) return null;
  const g0 = it ? grid.findIndex(g => g.own?.item.id === it.id && g.own.k === 0) : 0, lead = !it ? 0 : g0 >= 0 ? (sideOf(g0) === 'L' ? 0 : 1) : 1, rtl = st.direction === 'rtl', first = rtl ? 'R' : 'L', second = rtl ? 'L' : 'R';
  let at = mat.get(m.id) || 0; const max = grab || !it ? (at + 1) * 2 : Infinity;
  const c = T.compose(text || ' ', { ps: it ? it.ps || {} : K.FILL_PS, ...HKRich.opts(B, it), masterAt: q => !ov || !it || it.id !== ov.id || q === ov.k ? m : B.masters.find(x => x.id === m.id) || m, sideAt: k => (k + lead) % 2 ? second : first, faceOf, w: B.w, limit: max, holes: k => HKPhoto.holes(HKPhoto.onMaster(m, (k + lead) % 2 ? second : first, B.w).map(q => ({ ...q, cm: m })), faceOf) }), n = it && !grab ? c.pages.length : 2, turns = Math.max(1, Math.ceil((n + lead) / 2));
  if (!grab && at >= turns) { at = turns - 1; mat.set(m.id, at); }
  const k = at * 2 - lead, page = q => q < 0 || q >= c.pages.length || (it && !it.text) ? null : { lines: c.pages[q].lines, label: g0 >= 0 && it ? grid[g0 + q]?.label ?? '' : String(12 + q), head: it ? partOf(it.id)?.name : '1장' };
  return { [first]: page(k), [second]: page(k + 1), n, at, turns, it, empty: c.empty };
}
function inkOf(lines, m, side) {
  const fr = T.areas(m, side, B.w); let out = '';
  for (const l of lines) {
    const f = fr[l.f]; if (!f) continue; const hs = l.hs / 100, tc0 = l.tc * T.PT; if (l.rule) out += `<rect x="${r3(f.x)}" y="${r3(f.y + l.y - l.rule[1])}" width="${r3(l.rule[0])}" height="${l.rule[1]}" fill="${T.inkCss(l.ink)}"/>`;
    for (const s of l.segs) { const A = faces.get(s.font || l.font) || faces.get('nm'), fam = mfaces.get(faces.has(s.font || l.font) ? s.font || l.font : 'nm'), css = T.inkCss(s.ink || l.ink); tc = s.tc === undefined ? tc0 : s.tc * T.PT, size = s.size || l.size; if (!fam) continue; let x = 0; const xs = []; for (const ch of s.t) { xs.push(Math.round(x * 1000) / 1000); if (ch.length > 1) xs.push(xs.at(-1)); x += A.adv(ch) * size * T.PT + tc; }
      out += `<text transform="translate(${r3(f.x + s.x)} ${r3(f.y + l.y - (s.up || 0))})${hs === 1 ? '' : ` scale(${hs} 1)`}" x="${xs.join(' ')}" font-family="${fam}" font-size="${r3(size * T.PT)}" fill="${css}"${s.heavy ? ` stroke="${css}" stroke-width="${r3(s.heavy * T.PT)}"` : ''}>${esc(s.t)}</text>${s.dot ? HKRich.dotSvg(s, f.x, f.y + l.y, css) : ''}`; }
  }
  return out;
}
const r3 = v => Math.round(v * 1000) / 1000;
function drawMbar(lay) {
  const m = nowM(), src = srcOf(m), its = allItems().filter(i => i.text), mine = its.filter(i => K.masterOf(B, i) === m), rest = its.filter(i => !mine.includes(i)), o1 = i => `<option value="${i.id}"${i.id === src ? ' selected' : ''}>${esc(i.name || '이름 없음')}</option>`;
  if (!['msrc', 'mgrid', 'mstep'].includes(document.activeElement?.id)) $('mbar').innerHTML = `<button type="button" id="mput" data-mb="write" aria-pressed="${mopen}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>${lay?.it?.text ? '글 고치기' : '글 넣기'}</button>${lay?.it?.text || mopen ? '' : '<span id="mputs">눌러서 원고를 붙여 넣으면 이 마스터대로 조판됩니다</span>'}<label>앉혀 볼 글<select id="msrc"><option value="fill"${src === 'fill' ? ' selected' : ''}>임의의 글</option><option value="none"${src === 'none' ? ' selected' : ''}>글 없이 줄만</option>${mine.length ? `<optgroup label="이 마스터를 쓰는 원고">${mine.map(o1).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="다른 원고 (모양만 보기)">${rest.map(o1).join('')}</optgroup>` : ''}${lay?.it && !lay.it.text ? o1(lay.it) : ''}</select></label>${lay?.it ? `<span>${lay.n}쪽</span>` : ''}<span class="mgr"><button type="button" class="chip" data-mb="guides" aria-pressed="${st.showGuides}">안내선</button><span class="mzoom"><button type="button" class="round" data-mb="out" aria-label="작게"${mv.z > 1 ? '' : ' disabled'}>−</button><button type="button" id="mz" data-mb="fit" title="펼침면이 다 보이게 (⌘0)"></button><button type="button" class="round" data-mb="in" aria-label="크게">+</button></span><label>격자<select id="mgrid">${opt([['none', '없음'], ['lead', '줄 격자'], ['mm', '모눈']], st.mgrid)}</select></label>${st.mgrid === 'mm' ? `<label><input id="mstep" type="number" min="1" max="100" step="any" inputmode="decimal" value="${st.mstep}" aria-label="모눈 한 칸">mm</label>` : ''}</span>${lay && lay.turns > 1 ? `<div class="mnav"><button type="button" class="round" data-mb="prev" aria-label="앞 펼침면"${lay.at ? '' : ' disabled'}>‹</button><span>${lay.at + 1} / ${lay.turns}</span><button type="button" class="round" data-mb="next" aria-label="다음 펼침면"${lay.at < lay.turns - 1 ? '' : ' disabled'}>›</button></div>` : ''}`;
}
function drawMtext() {
  $('mwrite').hidden = !mopen; if (!mopen) return; const src = srcOf(nowM()), it = itemOf(src), ta = $('mtext'); ta.readOnly = HKToc.auto(it); if (ta.value !== (it?.text || '')) ta.value = it?.text || '';
  $('mnote').innerHTML = it ? `이 글은 원고 ‘${esc(it.name || '이름 없음')}’입니다. 여기서 고치면 책에도 바로 들어갑니다.` : '여기에 쓰거나 붙여 넣으면 새 원고가 되어 이 마스터로 앉습니다.'; $('mgo').hidden = !it;
}
$('mbar').addEventListener('change', e => { e.stopPropagation(); if (e.target.id === 'mgrid' || e.target.id === 'mstep') { const v = +e.target.value; if (e.target.id === 'mgrid') st.mgrid = e.target.value; else st.mstep = Math.min(100, Math.max(1, v || 5)); e.target.blur(); drawMaster(); return keep(); } if (e.target.id !== 'msrc') return; msrc.set(nowM().id, e.target.value); mat.set(nowM().id, 0); e.target.blur(); drawMaster(); });
$('mbar').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.mb, m = nowM(); if (!a) return; if (a === 'in' || a === 'out') return mzoom(mv.z * (a === 'in' ? 1.4 : 1 / 1.4)); if (a === 'fit') return mzoom(1); if (a === 'guides') { st.showGuides = !st.showGuides; mg = null; drawMaster(); return keep(); } if (a === 'write') { mopen = !mopen; drawMaster(); if (mopen) { $('mtext').focus(); $('mtext').setSelectionRange($('mtext').value.length, $('mtext').value.length); } return; } mat.set(m.id, Math.max(0, (mat.get(m.id) || 0) + (a === 'next' ? 1 : -1))); drawSpread(); });
$('mtext').addEventListener('input', () => {
  const v = $('mtext').value, it = itemOf(srcOf(nowM())); if (it) { it.ps = K.shift(it.ps, it.text, v); HKRich.put(it, HKRich.shift(it.cs, it.text, v)); it.text = v; if (!v) it.n = 0; } else if (v) { giveItem('새 글', v); drawMtext(); } else return;
  drawSpread(); clearTimeout(mtype); mtype = setTimeout(() => { mtype = 0; refresh(); }, 500);
});
$('mtext').addEventListener('change', e => { e.stopPropagation(); if (mtype) { clearTimeout(mtype); mtype = 0; refresh(); } });
$('mtext').addEventListener('paste', e => pasteInto($('mtext'), e, fix => { const it = itemOf(srcOf(nowM())); if (it) { it.ps = fix({ ...it.ps }); drawSpread(); } }));
$('mgo').onclick = () => { const it = itemOf(srcOf(nowM())); if (it) { go2('text'); openWriter(it.id); } };
$('mclose').onclick = () => { mopen = false; drawMaster(); };
/* 마스터 화면에서 그냥 ⌘V를 눌러도 글이 들어간다 */
document.addEventListener('paste', e => {
  if (st.tab !== 'master' || !$('shelf').hidden || $('guide').open || (/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !/radio|checkbox/.test(document.activeElement.type)) || !e.clipboardData?.getData('text/plain')) return;
  mopen = true; drawMaster(); const ta = $('mtext'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); pasteInto(ta, e, fix => { const it = itemOf(srcOf(nowM())); if (it) { it.ps = fix({ ...it.ps }); drawSpread(); } });
});
let mtap = { t: 0 }; // 누를 때마다 다시 그려서 dblclick이 오지 않으므로 두 번 누르기를 직접 센다
function drawMaster() {
  const m = nowM(); mid = m.id; if (mf) choose(mf.side, chosen().filter(i => getF(m, mf.side, i))); if (mf || !gds(m)[mg]) mg = null;
  if (ov) { const it = ovItem(), b = K.baseOf(B, it, ov.k); $('mlist').innerHTML = `<div class="ovbar"><b>${esc(grid[ov.i]?.label ?? ov.i + 1)}쪽만 고치는 중</b><span>마스터 ${K.letter(B, b)} ${esc(b.name)}의 글 영역을 이 쪽에서만 바꿉니다. 영역을 끌어 옮기거나, 빈 곳을 끌어 새 영역을 그리세요.</span><button type="button" class="chip" data-ov="reset">마스터대로 되돌리기</button><button type="button" class="chip on" data-ov="end">끝내기</button></div>`; }
  else $('mlist').innerHTML = B.masters.map(x => `<button type="button" data-m="${x.id}"${x === m ? ' class="on" aria-current="true"' : ''}><b>${K.letter(B, x)}</b>${esc(x.name)}</button>`).join('') + '<button type="button" data-m="+">+ 새 마스터</button><button type="button" class="idml">인디자인으로 내보내기</button>';
  drawMtext(); drawSpread(); drawMside();
}
/* 안내선과 격자. 화면에서만 보이고 저장하는 파일에는 들어가지 않는다.
   m.gd는 직접 놓은 안내선 { a: 'x' | 'y', v: mm, s: 'R' | 'L' }. 뒤집어 쓰는 마스터에서는 세로선을 오른쪽 면 자리로만 적는다 */
const PINK = '#ff2fa8', BLUE = '#1700f2', PURPLE = '#9a3dff', HAIR = 'vector-effect="non-scaling-stroke"', gds = m => m.gd ||= [];
const guideAt = (m, side, g) => g.a === 'y' ? g.v : m.mirror ? (side === 'R' ? g.v : r2(B.w - g.v)) : g.s === side ? g.v : null;
const putGuide = (m, g, side, v) => { g.v = r2(g.a === 'x' && m.mirror && side === 'L' ? B.w - v : v); g.s = g.a === 'y' || m.mirror ? 'R' : side; };
function gridAt(m) {
  if (st.mgrid === 'lead') { const Y = [], d = Math.max(1, m.lead * T.PT); for (let y = m.m.t + (m.pad || 0); y <= B.h - m.m.b - (m.pad || 0) + .01 && Y.length < 600; y += d) Y.push(r2(y)); return [[], Y]; }
  if (st.mgrid !== 'mm') return [[], []]; const d = Math.max(1, st.mstep), run = n => Array.from({ length: Math.min(2000, Math.ceil(n / d)) }, (_, k) => r2(k * d)); return [run(B.w), run(B.h)];
}
const gcols = m => { if (!(m.gc > 1)) return []; const q = m.m, g = m.gg ?? 4, cw = (B.w - q.i - q.o - (m.gc - 1) * g) / m.gc; return cw > 1 ? Array.from({ length: m.gc }, (_, k) => [q.i + k * (cw + g), cw]) : []; }; // 오른쪽 면 기준 격자 단 [x, 폭]
function gridPath(m, side, u) {
  const C = gcols(m), cols = C.length && st.showGuides ? `<g fill="${BLUE}" opacity=".07" pointer-events="none">${C.map(([x, w]) => `<rect x="${side === 'R' ? x : B.w - x - w}" y="${m.m.t}" width="${w}" height="${Math.max(0, B.h - m.m.t - m.m.b)}"/>`).join('')}</g>` : '';
  return cols + gridLines(m, side, u);
}
function gridLines(m, side, u) {
  const [X, Y] = gridAt(m); if (!X.length && !Y.length) return ''; const q = m.m, l = X.length ? 0 : side === 'R' ? q.i : q.o, e = X.length ? B.w : B.w - (side === 'R' ? q.o : q.i), five = (v, k) => X.length && k % 5 === 0;
  const path = big => X.filter((v, k) => k && !!five(v, k) === big).map(x => `M${side === 'L' ? B.w - x : x} 0v${B.h}`).join('') + Y.filter((v, k) => (k || !X.length) && !!five(v, k) === big).map(y => `M${l} ${y}H${e}`).join('');
  return `<g fill="none" stroke="${BLUE}" pointer-events="none"><path d="${path(false)}" stroke-width="${u * .35}" opacity=".6"/><path d="${path(true)}" stroke-width="${u * .6}" opacity=".8"/></g>`;
}
/* 보는 자리. z 1은 펼침면이 다 보이는 크기이고 [x, y]는 화면 한가운데에 오는 자리(mm). 눈금자는 확대해도 창 가장자리에 붙어 있다 */
let mv = { z: 1, x: 0, y: 0 }, mspace = false, mlay = null, mraf = 0;
function mview() {
  const u = Math.max(2 * B.w, B.h) / 400, R = u * 11, W = 2 * B.w + R + u * 4, H = B.h + R + u * 4, el = $('mspread'), w = W / mv.z, h = H / mv.z, s = Math.min((el.clientWidth || 1) / w, (el.clientHeight || 1) / h) || 1; if (mv.z === 1) { mv.x = W / 2 - R; mv.y = H / 2 - R; }
  return { u: u / mv.z, w, h, s, vw: el.clientWidth / s, vh: el.clientHeight / s };
}
const mlook = () => { cancelAnimationFrame(mraf); mraf = requestAnimationFrame(() => { if (st.tab === 'master') drawSpread(true); }); };
function mzoom(z, at) { const k = Math.min(16, Math.max(1, z)) / mv.z; if (at) { mv.x = at[0] + (mv.x - at[0]) / k; mv.y = at[1] + (mv.y - at[1]) / k; } mv.z *= k; if (mv.z < 1.001) mv.z = 1; mpan(0, 0); }
function mpan(dx, dy) { mv.x = Math.min(2 * B.w, Math.max(0, mv.x + dx)); mv.y = Math.min(B.h, Math.max(0, mv.y + dy)); mlook(); }
function rulers(u, R0, v) {
  const W = B.w, H = B.h, [one, big] = u > 1.1 ? [10, 50] : u > .35 ? [5, 20] : [1, 10], far = mv.z > 1, L = mv.x - v.vw / 2, U = mv.y - v.vh / 2, ox = far ? L + R0 : 0, oy = far ? U + R0 : 0; let t = '', n = '', t2 = '', n2 = '';
  for (const x0 of [0, W]) for (let v = 0; v <= W; v += one) { t += `M${x0 + v} ${-u * 1.5}v${-u * (v % big ? 1.8 : 3.4)}`; if (v % big === 0 && v < W - big * .3) n += `<text x="${x0 + v + u * 1.2}" y="${-u * 5}" font-size="${u * 4.6}">${v}</text>`; }
  for (let v = 0; v <= H; v += one) { t2 += `M${-u * 1.5} ${v}h${-u * (v % big ? 1.8 : 3.4)}`; if (v % big === 0 && v) n2 += `<text transform="translate(${-u * 5} ${v - u * 1.2}) rotate(-90)" font-size="${u * 4.6}">${v}</text>`; }
  const ink = (t, n) => `<g pointer-events="none"><path d="${t}" stroke="#8a8a8e" stroke-width="${u * .4}"/><g fill="#a9a9ae">${n}</g></g>`;
  return `<g class="rul"><g transform="translate(0 ${oy})">${far ? `<rect x="${L}" y="${-R0}" width="${v.vw}" height="${R0 - u}" fill="#000"/>` : ''}<rect data-r="y" x="0" y="${-R0}" width="${2 * W}" height="${R0 - u}" fill="#0000" style="cursor:row-resize"><title>여기서 아래로 끌면 가로 안내선</title></rect>${ink(t, n)}</g><g transform="translate(${ox} 0)">${far ? `<rect x="${-R0}" y="${U}" width="${R0 - u}" height="${v.vh}" fill="#000"/>` : ''}<rect data-r="x" x="${-R0}" y="0" width="${R0 - u}" height="${H}" fill="#0000" style="cursor:col-resize"><title>여기서 오른쪽으로 끌면 세로 안내선</title></rect>${ink(t2, n2)}</g>${far ? `<rect x="${L}" y="${U}" width="${R0 - u}" height="${R0 - u}" fill="#000"/>` : ''}</g>`;
}
function guideLines(m, u) {
  if (!st.showGuides) return ''; return gds(m).map((g, i) => { const on = mg === i, hit = d => `<path d="${d}" stroke="${PINK}" stroke-width="${on ? 1.5 : .75}" ${HAIR} pointer-events="none"/><path d="${d}" data-g="${i}" stroke="#0000" stroke-width="${u * 6}" pointer-events="stroke" style="cursor:${g.a === 'x' ? 'col' : 'row'}-resize"/>`;
    return g.a === 'y' ? hit(`M0 ${g.v}h${2 * B.w}`) : ['L', 'R'].map(s => { const v = guideAt(m, s, g); return v === null ? '' : hit(`M${v + (s === 'R' ? B.w : 0)} 0v${B.h}`); }).join(''); }).join('');
}
/* 지금 붙어 있는 선. 끄는 동안에만 굵고 밝게 보인다 */
function hitLines() {
  const h = grab?.held; if (!h) return ''; const x0 = (grab.side || 'R') === 'R' ? B.w : 0, d = Object.entries(h).filter(q => q[1] !== null).map(([k, v]) => k[0] === 'x' ? `M${x0 + v} 0v${B.h}` : `M${grab.kind === 'guide' ? 0 : x0} ${v}h${grab.kind === 'guide' ? 2 * B.w : B.w}`).join('');
  return d && `<path class="snapped" d="${d}" fill="none" stroke="${PINK}" stroke-width="5" opacity=".3" ${HAIR} pointer-events="none"/><path d="${d}" fill="none" stroke="${PINK}" stroke-width="2" ${HAIR} pointer-events="none"/>`;
}
function drawSpread(same) {
  const m = nowM(), W = B.w, Hh = B.h, see = mview(), u = see.u, lead = m.lead * T.PT, lay = same === true && mlay ? mlay : mlay = layMaster(m); drawMbar(lay);
  const m0 = m, pg = side => { const m = ov && side !== sideOf(ov.i) ? B.masters.find(x => x.id === m0.id) || m0 : m0, x0 = side === 'R' ? W : 0, q = m.m, inn = side === 'R' ? q.i : q.o, out = side === 'R' ? q.o : q.i;
    const list = own(m, side).map((_, i) => getF(m, side, i));
    return `<g transform="translate(${x0} 0)"><rect class="sheetp" data-side="${side}" width="${W}" height="${Hh}" fill="#fff"/>${gridPath(m, side, u)}<rect x="${inn}" y="${q.t}" width="${Math.max(0, W - inn - out)}" height="${Math.max(0, Hh - q.t - q.b)}" fill="none" stroke="${PINK}" stroke-width=".6" stroke-dasharray="4 3" ${HAIR} pointer-events="none"/>${st.showGuides ? `<path class="mid" d="M${W / 2} 0v${Hh}M0 ${Hh / 2}h${W}" fill="none" stroke="${PURPLE}" stroke-width=".75" ${HAIR} pointer-events="none"/>` : ''}${list.map((f, i) => { const on = mf && mf.side === side && chosen().includes(i), one = on && !mf.more?.length; let ln = ''; const a = T.area(m, f); for (let k = 0, n = lay ? 0 : T.grid(m, a).rows; k < Math.min(n, 200); k++) { const y = a.y + k * lead + m.size * T.PT * .86; ln += `M${a.x} ${y}h${a.w}`; }
      return `<path d="${ln}" stroke="#c9c9ce" stroke-width="${u * .4}" pointer-events="none"/><rect class="mf" data-side="${side}" data-i="${i}" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${on ? '#ff2fa812' : '#0000'}" stroke="${PINK}" stroke-width="${on ? 1.5 : .75}" ${HAIR}/><g pointer-events="none"><circle cx="${Math.max(u * 5, f.x - u * 6.5)}" cy="${f.y + u * 4.6}" r="${u * 4.6}" fill="${PINK}"/><text x="${Math.max(u * 5, f.x - u * 6.5)}" y="${f.y + u * 6.8}" font-size="${u * 6.4}" text-anchor="middle" fill="#000" font-weight="700">${m.sb === i ? '곁' : i + 1}</text></g>${one ? [[0, 0], [.5, 0], [1, 0], [0, .5], [1, .5], [0, 1], [.5, 1], [1, 1]].map(([a, b]) => `<rect class="hd" data-h="${a},${b}" x="${f.x + f.w * a - u * 2.6}" y="${f.y + f.h * b - u * 2.6}" width="${u * 5.2}" height="${u * 5.2}" fill="#fff" stroke="${PINK}" stroke-width="1.25" ${HAIR} style="cursor:${a === b ? 'nwse' : a + b === 1 && a !== .5 ? 'nesw' : a === .5 ? 'ns' : 'ew'}-resize"/>`).join('')  : ''}`; }).join('')}
      ${photo.master(m, side)}<g pointer-events="none">${m.folio === 'none' ? '' : T.folio(m, { side, label: lay ? lay[side]?.label || '' : side === 'R' ? '13' : '12', head: m.head === 'none' || (lay && !lay[side]) ? '' : m.head === 'title' ? B.title : lay?.[side]?.head || '1장' }, W, Hh).map(q => `<text x="${q.x}" y="${q.y}" font-size="${q.size * T.PT}"${mfaces.get(q.font) ? ` font-family="${mfaces.get(q.font)}"` : ''} text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[q.a]}" fill="${T.inkCss(q.ink)}">${esc(q.t)}</text>`).join('')}</g>${lay?.[side] ? `<g class="typed" pointer-events="none">${inkOf(lay[side].lines, m, side)}</g>` : ''}${mf?.side === side && getF(m, side, mf.i) ? sizeTag(HKBoxes.bounds(chosen().map(i => getF(m, side, i)).filter(Boolean))) : ''}</g>`; };
  const sizeTag = f => `<g pointer-events="none"><rect x="${f.x + f.w / 2 - u * 27}" y="${f.y + f.h - u * 20}" width="${u * 54}" height="${u * 12}" rx="${u * 6}" fill="${PINK}"/><text x="${f.x + f.w / 2}" y="${f.y + f.h - u * 11.4}" font-size="${u * 7}" text-anchor="middle" fill="#000">${r1(f.w)} × ${r1(f.h)}mm</text></g>`;
  const R0 = u * 11;
  $('mspread').innerHTML = `<svg viewBox="${mv.x - see.w / 2} ${mv.y - see.h / 2} ${see.w} ${see.h}" role="img" aria-label="마스터 ${esc(m.name)} 펼침면">${pg('L')}${pg('R')}${ov ? `<rect x="${sideOf(ov.i) === 'R' ? 0 : W}" y="0" width="${W}" height="${Hh}" fill="#0b0b0c" opacity=".5"><title>다른 쪽은 마스터대로입니다</title></rect>` : ''}<path d="M${W} 0v${Hh}" stroke="#a5a5aa" stroke-width="${u * .6}" pointer-events="none"/>${guideLines(m, u)}${hitLines()}${photo.holds('master', u)}${rulers(u, R0, see)}</svg>`;
  $('mspread').classList.toggle('pan', mspace); if ($('mz')) $('mz').textContent = Math.round(see.s * 2540 / 96) + '%';
}
const mrow = (id, label, ctl, small = '') => `<label class="row" for="m-${id}"><span>${label}${small ? `<small>${small}</small>` : ''}</span><span class="ctl">${ctl}</span></label>`;
const mnum = (id, label, v, unit, small, min = 0) => mrow(id, label, `<input id="m-${id}" type="number" step="any" min="${min}" inputmode="decimal" value="${r2(v)}"><em>${unit}</em>`, small);
const msel = (id, label, v, list, small) => mrow(id, label, `<select id="m-${id}">${opt(list, v)}</select>`, small);
const rowsOf = m => Math.max(1, Math.floor((B.h - m.m.t - m.m.b - m.size * T.PT) / (m.lead * T.PT) + 1e-6) + 1);
/* 줄 수로 아래 여백을 정한다. 옛 아래 여백에 닿아 있던 글 영역도 함께 줄이거나 늘린다 */
function setRows(m, n) {
  const old = B.h - m.m.b, b = Math.max(0, Math.floor((B.h - m.m.t - ((n - 1) * m.lead + m.size) * T.PT) * 10) / 10), bot = B.h - b;
  for (const l of [m.R, m.L]) for (const f of l) if (Math.abs(f.y + f.h - old) < .6 && bot - f.y > 1) f.h = r2(bot - f.y);
  m.m.b = b;
}
let mwas = ''; // 옆 칸이 보여 주던 것. 고른 것이 바뀌면 맨 위부터 보인다
/* 고른 상자만 다루는 칸 */
const MARK = { x0: ['왼쪽 맞춤', 'M4 3v18M7 7h12v4H7zM7 14h7v4H7z'], x1: ['가로 가운데 맞춤', 'M12 3v18M5 7h14v4H5zM8 14h8v4H8z'], x2: ['오른쪽 맞춤', 'M20 3v18M5 7h12v4H5zM10 14h7v4h-7z'], y0: ['위 맞춤', 'M3 4h18M7 7v12h4V7zM14 7v7h4V7z'], y1: ['세로 가운데 맞춤', 'M3 12h18M7 5v14h4V5zM14 8v8h4V8z'], y2: ['아래 맞춤', 'M3 20h18M7 5v12h4V5zM14 10v7h4v-7z'], ex: ['가로 간격 똑같이', 'M4 4v16M20 4v16M9 8h6v8H9z'], ey: ['세로 간격 똑같이', 'M4 4h16M4 20h16M8 9v6h8V9z'] };
function boxSide(m) {
  const l = chosen(), f = getF(m, mf.side, mf.i), many = l.length > 1, last = own(m, mf.side).length - 1, btn = k => `<button type="button" data-ma="al" data-al="${k}" title="${MARK[k][0]}" aria-label="${MARK[k][0]}"${k[0] === 'e' && l.length < 3 ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[k][1]}"/></svg></button>`;
  return `<h3>글상자${many ? ` ${l.length}개` : ''}<small>${mf.side === 'R' ? '오른쪽' : '왼쪽'} 면${many ? '' : ` ${mf.i + 1}번`}</small></h3><div class="card">${many ? '' : `<div class="xywh">${[['x', 'X', '왼쪽에서', f.x], ['w', 'W', '폭', f.w], ['y', 'Y', '위에서', f.y], ['h', 'H', '높이', f.h]].map(([k, s, t, v]) => `<label title="${t}"><span aria-hidden="true">${s}</span><input id="m-${k}" type="number" step="any" min="${/[xy]/.test(k) ? -50 : 0}" inputmode="decimal" aria-label="${t}, mm" value="${r2(v)}"></label>`).join('')}</div>`}
  <div class="alg" role="group" aria-label="${many ? '고른 상자끼리 맞추기' : '여백 안에서 맞추기'}">${['x0', 'x1', 'x2', 'y0', 'y1', 'y2', ...(many ? ['ex', 'ey'] : [])].map(btn).join('')}</div>
  ${many ? '<div class="acts2"><button type="button" data-ma="samew">폭 같게</button><button type="button" data-ma="sameh">높이 같게</button></div><p class="note">폭과 높이는 마지막에 고른 상자를 따릅니다.</p>' : `<label class="row" for="m-cut" data-noscrub><span>단으로 나누기<small>사이 ${r2(m.m.g)}mm</small></span><span class="ctl"><input id="m-cut" type="number" min="1" max="8" step="1" value="1"><em>단</em></span></label>${m.over ? '' : mnum('mp', '안쪽 여백', m.pad || 0, 'mm', '이 마스터의 모든 상자')}<label class="check"><input type="checkbox" id="m-sb"${m.sb === mf.i ? ' checked' : ''}>곁 상자: 본문 대신 그 쪽의 각주가 앉음</label>`}
  ${m.over ? '' : msel('va', '글의 세로 자리', m.va || 'top', [['top', '위'], ['center', '가운데'], ['bottom', '아래'], ['justify', '위아래로 고르게']], '이 마스터의 모든 상자')}
  ${many || !last ? '' : `<div class="row"><span>글이 흐르는 순서</span><span class="ctl"><button type="button" class="round" data-ma="first" aria-label="앞 순서로" title="앞 순서로"${mf.i ? '' : ' disabled'}>‹</button><span>${mf.i + 1} / ${last + 1}</span><button type="button" class="round" data-ma="last" aria-label="뒤 순서로" title="뒤 순서로"${mf.i < last ? '' : ' disabled'}>›</button></span></div>`}
  <div class="acts2"><button type="button" data-ma="dup" title="⌘D">복제</button><button type="button" data-ma="delf">지우기</button></div></div>`;
}
function drawMside() {
  if (!K.hasStyle(B, msid)) msid = 'body';
  const m = nowM(), f = mf && getF(m, mf.side, mf.i), focus = document.activeElement?.id, g = f || getF(m, 'R', 0), G = g && T.grid(m, T.area(m, g)), now = m.id + (ov ? 'o' + ov.k : '') + (f ? mf.side + chosen() : mg !== null ? 'g' + mg : '');
  const letters = `<h3>단락 스타일${G ? `<small>본문 ${G.cols}자 × ${G.rows}행</small>` : ''}</h3>${styleChips(msid, 'ms')}<div class="card">${propRows('m', T.styleOf(m, msid))}</div>${styleLinks(m, msid)}
  ${(() => { const R0 = m.R[0], C = gcols(m); if (!R0 || C.length < 2) return ''; const st0 = T.styleOf(m, msid), a = C.findIndex(([x, w]) => x + w > R0.x + (st0.left || 0) + .3), b = C.length - 1 - [...C].reverse().findIndex(([x]) => x < R0.x + R0.w - (st0.right || 0) - .3);
    const o = C.map((_, k) => [k + 1, `${k + 1}단`]); return `<div class="card" style="margin-top:8px">${mrow('ca', '앉는 단', `<select id="m-ca">${opt(o, a + 1)}</select><em>부터</em><select id="m-cb">${opt(o, b + 1)}</select><em>까지</em>`, '격자 단에 맞춰 이 스타일의 왼쪽·오른쪽 들이기를 정합니다')}</div>`; })()}`, all = '<div class="links"><button type="button" class="link" data-ma="un" title="Esc">마스터 설정 모두 보기</button></div>', whole = m.over ? '<p class="note">글자 모양은 이 마스터를 쓰는 모든 쪽에 함께 적용됩니다.</p>' : '';
  if (ov) { const side = sideOf(ov.i), n = own(m, side).length;
    $('mside').innerHTML = (f ? boxSide(m) + letters + whole : `<h3>${esc(grid[ov.i]?.label ?? '')}쪽<small>마스터 ${K.letter(B, m)} · ${esc(m.name)}</small></h3><div class="card"><p class="note" style="margin:8px 0">이 쪽의 글상자만 바꿉니다. 마스터와 다른 쪽은 그대로예요.</p></div><p class="note">${side === 'R' ? '오른쪽' : '왼쪽'} 면의 글상자 ${n}개. 상자를 누르면 속성이 나옵니다.</p>`)
      + '<div class="links"><button type="button" class="link" data-ov2="reset">마스터대로 되돌리기</button><button type="button" class="link" data-ov2="end">끝내기</button></div>'; }
  else if (f) $('mside').innerHTML = boxSide(m) + letters + all;
  else if (gds(m)[mg]) $('mside').innerHTML = `<h3>안내선<small>화면에만 보임</small></h3><div class="card">${gds(m).map((g, i) => mrow('g' + i, `${g.a === 'x' ? '세로선' : '가로선'}`, `<input id="m-g${i}" type="number" step="any" inputmode="decimal" value="${g.v}"><em>mm</em><button type="button" class="round" data-gx="${i}" aria-label="안내선 지우기">×</button>`, g.a === 'x' ? (m.mirror ? '안쪽에서' : `${g.s === 'R' ? '오른쪽' : '왼쪽'} 면`) : '위에서')).join('')}<div class="acts2"><button type="button" data-ma="gx">세로선 추가</button><button type="button" data-ma="gy">가로선 추가</button></div></div>` + all;
  else $('mside').innerHTML = `<h3>마스터 ${K.letter(B, m)}</h3><div class="card"><label class="row" for="m-name"><span>이름</span><span class="ctl long"><input id="m-name" type="text" maxlength="60" value="${esc(m.name)}"></span></label>${msel('use', '쓰임', m.use || '', Object.entries(K.USES).map(([k, [n]]) => [k, n]), '고르면 그 원고에 저절로 쓰입니다')}<div class="row autos"><span>자동으로 쓸 원고</span><div>${Object.entries(K.TYPES).map(([k, [, n]]) => `<label><input class="vh" type="checkbox" data-auto="${k}"${m.auto.includes(k) ? ' checked' : ''}>${n}</label>`).join('')}</div></div><label class="check"><input type="checkbox" id="m-mirror"${m.mirror ? ' checked' : ''}>왼쪽 면은 오른쪽 면을 뒤집어 쓰기</label></div>
  <p class="note" style="margin-top:14px">쪽 위에서 끌면 글상자가 그려집니다. 글은 번호 순서대로 흘러갑니다. 상자를 누르면 그 상자의 속성만 보입니다.</p>
  <h3>여백과 단</h3><div class="card">${[['t', '위'], ['b', '아래'], ['i', '안쪽'], ['o', '바깥쪽']].map(([k, n]) => mnum('m' + k, n, m.m[k], 'mm')).join('')}${mnum('mc', '글 단 수', m.m.c, '단', '글 영역을 몇 단으로 나눌지', 1)}${m.m.c > 1 ? mnum('mg', '단 사이', m.m.g, 'mm') : ''}${mnum('mp', '글 상자 안쪽', m.pad || 0, 'mm', '상자 선과 글 사이')}<div class="acts2"><button type="button" data-ma="fill">이 여백으로 영역 다시 만들기</button></div></div>
  <h3>줄 격자<small>${(() => { const n = rowsOf(m); return `${n}줄 = ${r1(((n - 1) * m.lead + m.size) * T.PT)}mm`; })()}</small></h3><div class="card">${mnum('glead', '줄 간격', m.lead, 'pt', '본문 행간과 같음')}${mnum('rows', '줄 수', rowsOf(m), '줄', '바꾸면 아래 여백이 맞춰집니다', 1)}${mnum('gc', '격자 단 수', m.gc || 1, '단', '안내용 단. 글 상자와 스타일이 여기에 붙습니다', 1)}${m.gc > 1 ? mnum('gg', '격자 단 사이', m.gg ?? 4, 'mm') : ''}<div class="acts2"><button type="button" data-ma="snap">줄 수에 맞춰 아래 여백 맞추기</button></div></div>
  ${letters}
  <h3>안내선<small>화면에만 보임</small></h3><div class="card">${gds(m).map((g, i) => mrow('g' + i, `${g.a === 'x' ? '세로선' : '가로선'}`, `<input id="m-g${i}" type="number" step="any" inputmode="decimal" value="${g.v}"><em>mm</em><button type="button" class="round" data-gx="${i}" aria-label="안내선 지우기">×</button>`, g.a === 'x' ? (m.mirror ? '안쪽에서' : `${g.s === 'R' ? '오른쪽' : '왼쪽'} 면`) : '위에서')).join('')}<div class="acts2"><button type="button" data-ma="gx">세로선 추가</button><button type="button" data-ma="gy">가로선 추가</button></div></div>
  <h3>쪽번호와 면주</h3><div class="card">${msel('folio', '쪽번호', m.folio, [['outer', '바깥쪽'], ['center', '가운데'], ['inner', '안쪽'], ['none', '없음']])}${m.folio === 'none' ? '' : `<div class="row"><span>쪽번호 글꼴</span><span class="ctl">${FP.btn('m-ff', m.ff || m.font, fontName(m.ff || m.font))}</span></div>` + msel('fi', '쪽번호 색', m.fi || 'k', INKLIST) + msel('head', '면주', m.head, [['none', '없음'], ['title', '책 제목'], ['part', '장 이름']]) + mnum('fs', '크기', m.fs, 'pt') + mnum('fy', '아래에서', m.fy, 'mm') + mnum('fx', '옆에서', m.fx, 'mm')}</div>
  <div class="links"><button type="button" class="link" data-ma="base">기본 조판으로 바꾸기</button><button type="button" class="link" data-ma="copy">이 마스터 복제</button>${B.masters.length > 1 ? '<button type="button" class="link" data-ma="del">이 마스터 지우기</button>' : ''}</div>`;
  if (focus?.startsWith('m-')) $(focus)?.focus(); if (now !== mwas) { mwas = now; const box = $('mside').closest('aside') || $('mside'); box.scrollTop = 0; }
}
$('mlist').onclick = e => { const o = e.target.closest('[data-ov]')?.dataset.ov; if (o && ov) { if (o === 'reset') { const it = ovItem(), b = K.baseOf(B, it, ov.k); it.po[ov.k] = { R: b.R.map(f => ({ ...f })), L: b.L.map(f => ({ ...f })) }; mf = null; hint('이 쪽을 마스터대로 되돌렸습니다.'); } else { const i = ov.i; endOv(); go2('spread'); picks.clear?.(); } drawMaster(); return refresh(); }
  const i = e.target.closest('[data-m]')?.dataset.m; if (!i) return; mf = null; if (i === '+') { const m = K.master(`새 마스터`, B.w, B.h, { font: nowM().font }, B.tpl); B.masters.push(m); mid = m.id; keep(); } else mid = i; drawMaster(); };
$('mside').addEventListener('change', e => {
  const t = e.target, m = nowM(), k = t.id.slice(2), v = +t.value; e.stopPropagation();
  if (t.dataset.auto) { for (const x of B.masters) x.auto = x.auto.filter(a => a !== t.dataset.auto); if (t.checked) m.auto.push(t.dataset.auto); }
  else if (T.PROPS.includes(k)) { const s = msid; readProp(t, k, v => { putStyle(m, s, k, v); setTimeout(() => { drawMaster(); refresh(); }); }); return; }
  else if (t.classList.contains('sname')) nameStyle(msid, t.value);
  else if (k === 'name') m.name = t.value.trim() || '마스터';
  else if (k === 'use') { const want = K.USES[t.value]?.[1] || []; m.use = t.value; for (const x of B.masters) x.auto = x.auto.filter(a => !want.includes(a)); m.auto = [...want]; }
  else if (k === 'rows') { if (t.value !== '') setRows(m, Math.min(400, Math.max(1, Math.round(v) || 1))); }
  else if (k === 'glead') { if (t.value !== '' && v > 0) { const n = rowsOf(m); m.lead = Math.min(400, Math.max(3, v)); setRows(m, Math.max(1, Math.min(n, rowsOf(m)))); } }
  else if (k === 'cut') { const n = Math.min(8, Math.max(1, Math.round(v) || 1)), q = n > 1 && HKBoxes.split(getF(m, mf.side, mf.i), n, m.m.g); if (n > 1 && !q) hint('상자가 좁아서 그만큼 나눌 수 없습니다.'); if (q) { const o = own(m, mf.side), at = mf.i; o.splice(at, 1, ...q); q.forEach((f, j) => setF(m, mf.side, at + j, f)); if (m.sb > at) m.sb += n - 1; choose(mf.side, q.map((_, j) => at + j)); } }
  else if (k === 'sb') { if (t.checked) m.sb = mf.i; else delete m.sb; }
  else if (k === 'gc') m.gc = Math.min(24, Math.max(1, Math.round(v) || 1));
  else if (k === 'gg') m.gg = Math.min(50, Math.max(0, v || 0));
  else if (k === 'ca' || k === 'cb') { const C = gcols(m), R0 = m.R[0], a = +$('m-ca').value - 1, b = Math.max(a, +$('m-cb').value - 1); if (C.length && R0) { putStyle(m, msid, 'left', Math.max(0, r2(C[a][0] - R0.x))); putStyle(m, msid, 'right', Math.max(0, r2(R0.x + R0.w - C[b][0] - C[b][1]))); } }
  else if (/^g\d+$/.test(k)) { const g = gds(m)[+k.slice(1)]; if (g && t.value !== '') g.v = r2(Math.min(g.a === 'x' ? B.w : B.h, Math.max(0, v))); st.showGuides = true; }
  else if (k === 'mirror') { m.mirror = t.checked; m.gd = t.checked ? gds(m).filter(g => g.s !== 'L') : gds(m).flatMap(g => g.a === 'x' ? [g, { ...g, s: 'L', v: r2(B.w - g.v) }] : [g]); if (!t.checked) m.L = m.R.map(turnF).map(f => ({ ...f, x: r2(f.x) })); mf = null; }
  else if (/^[xywh]$/.test(k)) { if (t.value !== '') setF(m, mf.side, mf.i, { ...getF(m, mf.side, mf.i), [k]: k === 'w' || k === 'h' ? Math.max(1, v) : v }); }
  else if (k === 'va') { if (t.value === 'top') delete m.va; else m.va = t.value; }
  else if (k === 'mp') m.pad = Math.min(100, Math.max(0, v || 0));
  else if (/^m[tbiocg]$/.test(k)) m.m[k[1]] = k === 'mc' ? Math.min(8, Math.max(1, Math.round(v) || 1)) : Math.max(0, v || 0);
  else if (['folio', 'head', 'ff', 'fi'].includes(k)) m[k] = t.value;
  else if (t.value !== '' && Number.isFinite(v)) m[k] = Math.max(k === 'fs' ? 3 : 0, Math.min(400, v));
  setTimeout(() => { drawMaster(); refresh(); });
});
$('mside').addEventListener('click', e => {
  const o2 = e.target.dataset?.ov2; if (o2) return $('mlist').querySelector(`[data-ov="${o2}"]`)?.click();
  const a = e.target.dataset?.ma, m = nowM(), ms = e.target.dataset?.ms, sa = e.target.dataset?.sa;
  if (ms) { msid = ms === '+' ? K.addStyle(B, newName(), x => ({ ...plain(T.styleOf(x, msid)) })) : ms; if (ms === '+') refresh(); return drawMaster(); }
  if (sa) { styleAct(sa, m, msid); if (!K.hasStyle(B, msid)) msid = 'body'; drawMaster(); return refresh(); }
  if (e.target.dataset?.gx) { gds(m).splice(+e.target.dataset.gx, 1); mg = null; drawMaster(); return refresh(); }
  if (!a) return;
  if (a === 'gx' || a === 'gy') { if (gds(m).length >= 100) return hint('안내선은 마스터마다 100개까지 둘 수 있습니다.'); gds(m).push({ a: a[1], v: r2((a === 'gx' ? B.w : B.h) / 2), s: 'R' }); mg = gds(m).length - 1; mf = null; st.showGuides = true; }
  if (a === 'snap') setRows(m, rowsOf(m));
  if (a === 'fill') { const q = K.byMargins(m.m, B.w, B.h); if (!q.length) return hint('여백이 판형보다 큽니다.'); m.R = q; if (!m.mirror) m.L = q.map(turnF).map(f => ({ ...f, x: r2(f.x) })).reverse(); mf = null; }
  if (a === 'first' || a === 'last') { const l = own(m, mf.side), j = mf.i + (a === 'first' ? -1 : 1); [l[mf.i], l[j]] = [l[j], l[mf.i]]; if (m.sb === mf.i) m.sb = j; else if (m.sb === j) m.sb = mf.i; choose(mf.side, [j]); }
  if (a === 'un') { mf = null; mg = null; return drawMaster(); }
  if (a === 'dup') return addBoxes(m, mf.side, pickedBoxes());
  if (a === 'al' || a === 'samew' || a === 'sameh') {
    const l = chosen(), was = pickedBoxes(), how = e.target.dataset.al, q = m.m, inn = mf.side === 'R' ? q.i : q.o, page = { x: inn, y: q.t, w: B.w - q.i - q.o, h: B.h - q.t - q.b };
    (a !== 'al' ? was.map(f => ({ ...f, [a.at(-1)]: was[0][a.at(-1)] })) : how[0] === 'e' ? HKBoxes.even(was, how[1]) : HKBoxes.align(was, how, l.length > 1 ? null : page)).forEach((f, j) => setF(m, mf.side, l[j], f));
  }
  if (a === 'delf') dropBoxes(m);
  if (a === 'base') { K.resetMaster(B, m); mf = null; hint('여백, 글 영역, 단락 스타일, 쪽번호를 기본 조판으로 바꿨습니다. 위의 되돌리기 단추로 되돌릴 수 있습니다.'); }
  if (a === 'copy') { const c = JSON.parse(JSON.stringify(m)); c.id = K.id(); c.name += ' 사본'; c.auto = []; B.masters.push(c); mid = c.id; mf = null; }
  if (a === 'del') { B.masters.splice(B.masters.indexOf(m), 1); if (m.auto.length) B.masters[0].auto.push(...m.auto); for (const p of B.parts) for (const it of p.items) { if (it.master === m.id) it.master = ''; for (const k in it.pm) if (it.pm[k] === m.id) delete it.pm[k]; } mid = B.masters[0].id; mf = null; hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); }
  drawMaster(); refresh();
});
$('ffile').onchange = e => { e.stopPropagation(); const f = e.target.files[0]; e.target.value = ''; if (f) addFont(f); else fontFor = null; };
/* 쪽 위에서 끌어 영역을 그리고, 옮기고, 크기를 바꾼다. 0.5mm와 여백, 다른 영역의 끝에 붙는다 */
let grab = null;
const spot = e => { const s = $('mspread').firstChild, p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return [p.x, p.y]; };
function lines(m, side, skip) {
  const q = m.m, inn = side === 'R' ? q.i : q.o, out = side === 'R' ? q.o : q.i, X = [0, B.w, B.w / 2, inn, B.w - out], Y = [0, B.h, B.h / 2, q.t, B.h - q.b];
  own(m, side).forEach((_, i) => { if (i === skip || Array.isArray(skip) && skip.includes(i)) return; const f = getF(m, side, i); X.push(f.x, f.x + f.w); Y.push(f.y, f.y + f.h); });
  if (st.showGuides && skip !== 'g') for (const g of gds(m)) { const v = guideAt(m, side, g); if (v !== null) (g.a === 'x' ? X : Y).push(v); }
  const [gx, gy] = gridAt(m); X.push(...(side === 'L' ? gx.map(x => r2(B.w - x)) : gx)); Y.push(...gy); return [X, Y];
}
/* 자석. 화면에서 10px 안으로 들어오면 붙고, 붙은 뒤에는 18px 넘게 끌어야 떨어진다. 더 가까운 선이 있으면 그 선으로 옮겨 붙는다. key는 붙은 자리를 기억하는 이름 */
const mmPx = () => $('mspread').firstChild.getScreenCTM().a || 1, half5 = v => Math.round(v * 2) / 2;
function pull(v, L, key) {
  const px = mmPx(), was = grab.held?.[key], near = L.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, Infinity), d = Math.abs(near - v) * px;
  return d < 10 ? near : was !== undefined && was !== null && Math.abs(was - v) * px < 18 ? was : null;
}
function stick(v, L, free, key) { grab.held ||= {}; const p = free ? null : pull(v, L, key); grab.held[key] = p; return p !== null ? p : free ? v : half5(v); }
/* 통째로 옮길 때는 두 끝과 가운데 가운데 가장 가까운 것 하나가 붙는다 */
function stickBox(v, len, L, mid, free, key) {
  grab.held ||= {}; const c = grab.at ||= {}; if (free) { grab.held[key] = null; return v; }
  const L2 = [[0, L], [len, L], [len / 2, [mid]]].map(([o, l]) => { grab.held[key] = c[key]?.o === o ? c[key].p : null; const p = pull(v + o, l, key); return p === null ? null : { o, p, d: Math.abs(p - v - o) }; }).filter(Boolean).sort((a, b) => a.d - b.d)[0];
  c[key] = L2; grab.held[key] = L2 ? L2.p : null; return L2 ? L2.p - L2.o : half5(v);
}
$('mspread').addEventListener('pointerdown', e => {
  const t = e.target, m = nowM(), [x, y] = spot(e); if (e.button) return;
  mg = null;
  if (t.dataset.r) { if (gds(m).length >= 100) return; mf = null; st.showGuides = true; grab = { kind: 'guide', a: t.dataset.r }; }
  else if (t.dataset.g) { mf = null; mg = +t.dataset.g; grab = { kind: 'guide', a: gds(m)[mg].a, i: mg }; }
  else if (t.dataset.h) grab = { kind: 'size', side: mf.side, i: mf.i, h: t.dataset.h.split(',').map(Number), f: getF(m, mf.side, mf.i), x, y };
  else if (t.dataset.i) {
    const side = t.dataset.side, i = +t.dataset.i, l = mf?.side === side ? chosen() : [], twice = !e.shiftKey && mtap.k === side + i && e.timeStamp - mtap.t < 400 && Math.hypot(e.clientX - mtap.x, e.clientY - mtap.y) < 6; mtap = { k: side + i, t: e.timeStamp, x: e.clientX, y: e.clientY };
    if (twice) { e.preventDefault(); mtap.t = 0; mopen = true; drawMaster(); return $('mtext').focus(); }
    if (e.shiftKey && l.includes(i)) { choose(side, l.filter(q => q !== i)); e.preventDefault(); return drawMaster(); }
    choose(side, e.shiftKey || l.includes(i) ? [i, ...l.filter(q => q !== i)] : [i]); const all = chosen().map(q => [q, getF(m, side, q)]), f = HKBoxes.bounds(all.map(q => q[1])); grab = { kind: 'move', side, i, all, f, x, y, only: !e.shiftKey && l.length > 1 };
  }
  else if (t.dataset.side) { mf = null; grab = { kind: 'new', side: t.dataset.side, x: x - (t.dataset.side === 'R' ? B.w : 0), y }; }
  else { mf = null; return drawMaster(); }
  e.preventDefault(); $('mspread').setPointerCapture(e.pointerId); if (document.activeElement !== document.body) document.activeElement.blur(); drawSpread();
});
$('mspread').addEventListener('pointermove', e => {
  if (grab?.kind === 'guide') {
    const m = nowM(), [px, y] = spot(e), g = grab, side = px < B.w ? 'L' : 'R', x = side === 'R' ? px - B.w : px, inside = g.a === 'x' ? px >= 0 && px <= 2 * B.w : y >= 0 && y <= B.h;
    if (g.i === undefined) { if (!inside) return; g.i = mg = gds(m).push({ a: g.a, v: 0, s: 'R' }) - 1; }
    g.on = true; g.side = side; g.out = !inside; const [X, Y] = lines(m, side, 'g'); if (inside) putGuide(m, gds(m)[g.i], side, g.a === 'x' ? stick(x, X, e.altKey, 'x') : stick(y, Y, e.altKey, 'y')); return drawSpread();
  }
  if (!grab) return; const m = nowM(), [px, y] = spot(e), g = grab, free = e.altKey, [X, Y] = lines(m, g.side, g.all ? g.all.map(q => q[0]) : g.i);
  if (g.kind === 'new') {
    const x = px - (g.side === 'R' ? B.w : 0); if (g.i === undefined) { if (Math.hypot(x - g.x, y - g.y) < 3) return; own(m, g.side).push({ x: 0, y: 0, w: 1, h: 1 }); g.i = own(m, g.side).length - 1; mf = { side: g.side, i: g.i }; g.x = stick(g.x, X, free, 'x0'); g.y = stick(g.y, Y, free, 'y0'); }
    const x2 = Math.min(B.w, Math.max(0, stick(x, X, free, 'x'))), y2 = Math.min(B.h, Math.max(0, stick(y, Y, free, 'y'))); setF(m, g.side, g.i, { x: Math.min(g.x, x2), y: Math.min(g.y, y2), w: Math.max(1, Math.abs(x2 - g.x)), h: Math.max(1, Math.abs(y2 - g.y)) });
  } else if (g.kind === 'move') {
    let x = g.f.x + px - g.x, yy = g.f.y + y - g.y; if (Math.hypot(px - g.x, y - g.y) < .8 && !g.on) return; g.on = true;
    x = stickBox(x, g.f.w, X, B.w / 2, free, 'x'); yy = stickBox(yy, g.f.h, Y, B.h / 2, free, 'y');
    if (e.shiftKey) { if (Math.abs(px - g.x) >= Math.abs(y - g.y)) { yy = g.f.y; g.held.y = null; } else { x = g.f.x; g.held.x = null; } } // ⇧는 가로나 세로로만
    for (const [i, f] of g.all) setF(m, g.side, i, { ...f, x: f.x + x - g.f.x, y: f.y + yy - g.f.y });
  } else {
    let { x, y: t, w, h } = g.f, r = x + w, b = t + h; const dx = px - g.x, dy = y - g.y; g.on = true;
    if (g.h[0] === 0) x = Math.min(r - 1, stick(x + dx, X, free, 'x')); if (g.h[0] === 1) r = Math.max(x + 1, stick(r + dx, X, free, 'x')); if (g.h[1] === 0) t = Math.min(b - 1, stick(t + dy, Y, free, 'y')); if (g.h[1] === 1) b = Math.max(t + 1, stick(b + dy, Y, free, 'y'));
    setF(m, g.side, g.i, { x, y: t, w: r - x, h: b - t });
  }
  drawSpread();
});
const letGo = () => { if (!grab) return; const g = grab, m = nowM(); grab = null; if (g.only && !g.on) choose(g.side, [g.i]); if (g.kind === 'guide' && g.out) { gds(m).splice(g.i, 1); mg = null; } if (g.kind === 'new' && g.i !== undefined) { const f = getF(m, g.side, g.i); if (f.w < 3 || f.h < 3) { own(m, g.side).splice(g.i, 1); mf = null; } } drawMaster(); if (g.on || g.i !== undefined && g.kind === 'new') refresh(); };
$('mspread').addEventListener('pointerup', letGo); $('mspread').addEventListener('pointercancel', letGo);
function masterKey(e) {
  if (e.code === 'Space' && !(e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible'))) return mhand(true), true;
  if (!mf && gds(nowM())[mg]) {
    const m = nowM(), q = gds(m)[mg], d = (e.shiftKey ? 5 : .5) * ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key] || 0);
    if (d && (q.a === 'x') === /Left|Right/.test(e.key)) q.v = r2(Math.min(q.a === 'x' ? B.w : B.h, Math.max(0, q.v + d))); else if (e.key === 'Delete' || e.key === 'Backspace') { gds(m).splice(mg, 1); mg = null; } else if (e.key === 'Escape') mg = null; else return false;
    drawMaster(); clearTimeout(masterKey.t); masterKey.t = setTimeout(refresh, 250); return true;
  }
  if (!mf) return false; const m = nowM(), d = e.shiftKey ? 5 : .5, v = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
  if (v) for (const i of chosen()) { const f = getF(m, mf.side, i); setF(m, mf.side, i, { ...f, x: f.x + v[0], y: f.y + v[1] }); } else if (e.key === 'Delete' || e.key === 'Backspace') dropBoxes(m); else if (e.key === 'Escape') { mf = null; drawMaster(); return true; } else return false;
  drawMaster(); clearTimeout(masterKey.t); masterKey.t = setTimeout(refresh, 250); return true;
}

function dropBoxes(m) { const n = HKBoxes.drop(own(m, mf.side), chosen(), m.sb); if (n === undefined) delete m.sb; else m.sb = n; mf = null; }
/* 상자들을 그 면에 더하고 고른다 */
function addBoxes(m, side, l) { const o = own(m, side), all = o.map((_, i) => getF(m, side, i)), at = o.length; HKBoxes.clear(l, all).forEach((f, k) => { o.push(f); setF(m, side, at + k, f); }); mg = null; choose(side, l.map((_, k) => at + k)); drawMaster(); refresh(); }
const pickedBoxes = () => chosen().map(i => getF(nowM(), mf.side, i));
/* ⌘와 함께 누른 글쇠 */
function masterCmd(e) {
  const k = e.key.toLowerCase(), m = nowM(); if (k === '0') return mzoom(1), true; if (k === '=' || k === '+') return mzoom(mv.z * 1.4), true; if (k === '-') return mzoom(mv.z / 1.4), true;
  if (k === 'd' && mf) return addBoxes(m, mf.side, pickedBoxes()), true;
  if (k === 'a') { const side = ov ? sideOf(ov.i) : mf?.side || 'R', l = own(m, side).map((_, i) => i); if (l.length) { mg = null; choose(side, l); drawMaster(); } return true; }
  return false;
}
/* 복사한 상자는 시스템 클립보드에 우리 이름으로 담는다. 그래서 그 뒤에 글을 복사했으면 ⌘V는 글을 붙인다 */
const BOXES = 'application/x-makpan-boxes', idle = () => st.tab === 'master' && $('shelf').hidden && !$('guide').open && !document.querySelector('dialog[open]') && !(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !/radio|checkbox/.test(document.activeElement.type));
for (const what of ['copy', 'cut']) document.addEventListener(what, e => { if (!idle() || !mf) return; e.preventDefault(); e.clipboardData.setData(BOXES, JSON.stringify({ side: mf.side, l: pickedBoxes() })); if (what === 'cut') { dropBoxes(nowM()); drawMaster(); refresh(); } });
document.addEventListener('paste', e => {
  if (!idle()) return; let d; try { d = JSON.parse(e.clipboardData?.getData(BOXES) || 'null'); } catch { } if (!Array.isArray(d?.l)) return; const l = d.l.slice(0, 100).filter(f => ['x', 'y', 'w', 'h'].every(k => Number.isFinite(f?.[k])) && f.w > 0 && f.h > 0).map(({ x, y, w, h }) => ({ x, y, w, h })); if (!l.length) return;
  e.preventDefault(); e.stopImmediatePropagation(); addBoxes(nowM(), ov ? sideOf(ov.i) : mf?.side || (d.side === 'L' ? 'L' : 'R'), l);
}, true);
/* 휠은 밀기, ⌘나 두 손가락 벌리기는 커서 자리를 중심으로 확대. 스페이스를 누른 채 끌어도 밀린다 */
let mpull = null; const mbox = $('mspread').parentElement;
mbox.addEventListener('wheel', e => { if (e.defaultPrevented || !e.target.closest('#mspread')) return; if (e.ctrlKey || e.metaKey) { e.preventDefault(); return mzoom(mv.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .008), spot(e)); } if (mv.z === 1) return; e.preventDefault(); const s = mmPx(), k = e.deltaMode ? 16 : 1; mpan((e.shiftKey ? e.deltaY : e.deltaX) * k / s, (e.shiftKey ? 0 : e.deltaY) * k / s); }, { passive: false });
mbox.addEventListener('pointerdown', e => { if (!e.target.closest('#mspread') || !(mspace && !e.button || e.button === 1)) return; e.preventDefault(); e.stopPropagation(); mbox.setPointerCapture(e.pointerId); mpull = [e.clientX, e.clientY]; }, true);
mbox.addEventListener('pointermove', e => { if (!mpull) return; const s = mmPx(); mpan((mpull[0] - e.clientX) / s, (mpull[1] - e.clientY) / s); mpull = [e.clientX, e.clientY]; });
for (const t of ['pointerup', 'pointercancel']) mbox.addEventListener(t, () => { mpull = null; });
const mhand = on => { if (mspace !== on) { mspace = on; $('mspread').classList.toggle('pan', on); } };
addEventListener('keyup', e => { if (e.code === 'Space') mhand(false); }); addEventListener('blur', () => mhand(false)); addEventListener('resize', () => { if (st.tab === 'master') mlook(); });

/* ---------- 원고 목록과 요약 ---------- */
const partOf = id => B.parts.find(p => p.items.some(i => i.id === id)), itemOf = id => partOf(id)?.items.find(i => i.id === id);
function drawList() {
  $('list').innerHTML = B.parts.map(p => `<div class="grp"><button type="button" class="gh" data-fold="${p.id}" aria-expanded="${!p.fold}"><i>${p.fold ? '▸' : '▾'}</i><span>${esc(p.name || '이름 없음')}</span><small>${K.partPages(B, p)}쪽</small></button>${p.fold ? '' : p.items.map(it =>
    `<button type="button" class="it${it.id === sel ? ' on' : ''}" data-item="${it.id}">${mark(K.TYPES[it.type][0])}<span>${esc(it.name || '이름 없음')}</span><small>${K.pagesOf(B, it)}쪽${K.guessed(it) ? '<em>(어림)</em>' : ''}</small></button>`).join('')}</div>`).join('') || '<p class="note">아직 원고가 없습니다. 위의 +를 눌러 추가하세요.</p>';
}
const bodyPages = () => jobs.body.pl?.padded || jobs.body.list.length;
const spineNow = () => st.binding === 'perfect' || st.binding === 'sewn' ? st.spine === '' ? Math.round(bodyPages() / 2 * Math.max(0, +st.thick || 0) * 10) / 10 : +st.spine || 0 : null;
function drawChips() {
  const s = spineNow(), d = K.valid(B.due), P = jobs.body.pl;
  const dim = jobs.body.src.length && !jobs.body.isSample ? jobs.body.src[0] : B, cell = (n, v, go) => `<${go ? `button type="button" data-go="${go}"` : 'span'}><small>${n}</small><b>${v}</b></${go ? 'button' : 'span'}>`;
  $('chips').innerHTML = cell('판형', `${r1(dim.w)}×${r1(dim.h)}mm`) + cell('제본', BIND.find(b => b[0] === st.binding)[1]) + cell('쪽수', `${bodyPages()}쪽`) + (P ? st.binding === 'saddle' ? cell('종이', `${P.sheets.length}장`) : st.binding === 'nup' ? cell('판', `${P.sheets.length}종`) : cell('대수', `${P.groups}대`) : '') + (s === null ? '' : cell('책등', `${r1(s)}mm`, 'cover')) + (d ? cell('납품', K.dday(today(), B.due), 'plan') : '');
}
const row = (a, b, small = '') => `<div class="kv"><span>${a}</span><b>${b}${small ? `<small>${small}</small>` : ''}</b></div>`;
function drawOver() {
  const sc = K.schedule(B), t = today(), n = jobs.body.seq?.length || K.total(B), P = jobs.body.pl, next = sc.find(s => !s.stage.done), items = B.parts.flatMap(p => p.items), s = spineNow();
  const pdf = jobs.body.isSample ? 0 : jobs.body.src.length, warn = K.warnings(B, t, pdf), all = bodyPages(), real = n;
  const kinds = Object.entries(K.TYPES).map(([k, [m, name]]) => [m, name, items.filter(i => i.type === k).reduce((a, i) => a + K.pagesOf(B, i), 0)]).filter(x => x[2]);
  if (all > real) kinds.push([null, '채움 빈 쪽', all - real]);
  const done = K.STATUS.map((x, k) => [x, items.filter(i => i.status === k)]);
  $('over').innerHTML = `<h3>일정${sc.length ? `<small>${K.dday(t, B.due)}</small>` : ''}</h3><div class="card">${sc.length ? row('납품', K.short(B.due)) + (next ? row('지금', esc(next.stage.name), K.short(next.end)) : row('지금', '모두 끝났습니다')) : '<p>납품일을 정하면 단계별 마감을 거꾸로 세어 줍니다.</p>'}</div>
    <h3>쪽</h3><div class="card">${row('전체', `${all}쪽`, all > real ? `내용 ${real} + 빈 쪽 ${all - real}` : '')}${P && st.binding !== 'nup' ? row(st.binding === 'saddle' ? '종이' : '대수', st.binding === 'saddle' ? `${P.sheets.length}장` : `${P.groups}대`, P.sizes.map(z => { const l = new Set(P.sheets.filter(q => q.S === z).map(q => `${q.sig}/${q.sub}`)); return `${z}쪽×${l.size}`; }).join(' + ')) : ''}${s === null ? '' : row('책등', `${r1(s)}mm`)}${fitText() ? row('대수 맞추기', fitText()) : ''}</div>
    <h3>쪽 구성</h3><div class="card kinds">${kinds.map(([m, a, c]) => row(`${mark(m)} ${a}`, `${c}쪽`)).join('') || '<p>아직 없습니다</p>'}</div>
    <h3>원고 진행<small>${items.length ? Math.round(done[3][1].length / items.length * 100) : 0}% 완료</small></h3><div class="card">${done.map(([a, l], k) => row(`<i class="step s${k}"></i>${a}`, `${l.length}개`)).join('')}</div>
    <h3>확인할 것</h3><ul class="card msgs">${(warn.length ? warn : ['없습니다']).map(w => `<li>${esc(w)}</li>`).join('')}</ul>`;
}

/* ---------- 가공: 별색, 후가공, 삽지 ---------- */
let spots = new Map(); // 쪽 이름표 → 지금 책에서 몇 번째 쪽(0부터). PDF를 넣거나 빼도 같은 쪽을 찾게 두 이름을 모두 담는다
function findSpots() {
  const plan = K.planSeq(B), sample = jobs.body.isSample; spots = new Map();
  grid.forEach((g, i) => { if (!g.tok) return; spots.set(g.tok, i); const other = sample ? plan.indexOf(g.tok) + 1 : plan[g.tok - 1]; if (other) spots.set(other, i); });
}
const kindOf = m => B.kinds.find(k => k.id === m.kind), coverSlot = t => typeof t === 'string' && t.startsWith('cover:') ? t.slice(6) : '';
const pageName = i => grid[i]?.label || String(i + 1);
/* 적은 쪽번호가 몇 번째 쪽인지. 책에 찍히는 번호가 먼저고, 없으면 앞에서부터 센 순서 */
const pageAt = v => { v = String(v).trim(); const i = grid.findIndex(g => g.label === v); return i >= 0 ? i : /^\d+$/.test(v) && +v >= 1 && +v <= grid.length ? +v - 1 : -1; };
function pagesIn(text) {
  const out = new Set();
  for (const part of text.replace(/쪽/g, '').split(',').map(x => x.trim()).filter(Boolean)) {
    const [a, b] = part.split(/\s*[-–~]\s*/).map(pageAt), z = b ?? a; if (a < 0 || z < a) return null; for (let i = a; i <= z; i++) out.add(i);
  }
  return out.size ? [...out] : null;
}
/* 삽지가 몇 쪽 뒤에 들어가는지(0이면 맨 앞). 기준 쪽이 없어졌으면 -1 */
const insertAt = s => { if (!s.t) return Math.min(s.d, grid.length); const i = spots.get(s.t); return i === undefined ? -1 : Math.min(i + 1 + s.d, grid.length); };
function setInsertAt(s, n) { let i = n - 1, d = 0; while (i >= 0 && !grid[i].tok) { i--; d++; } s.t = i < 0 ? '' : grid[i].tok; s.d = i < 0 ? n : d; }
function sigs() {
  const P = jobs.body.pl; if (!P?.ok || st.binding === 'nup') return null; if (st.binding === 'saddle') return [[1, grid.length]];
  const m = new Map(); for (const s of P.sheets) m.set(s.sig, [s.first, s.last]); return [...m.values()];
}
function insertState(s) {
  const n = insertAt(s); if (n < 0) return { ok: false, why: '기준이 되던 쪽이 없어졌습니다. 자리를 다시 정해 주세요.' };
  const { w, h } = jobs.body.src[(jobs.body.list.find(Boolean) || 1) - 1] || { w: B.w, h: B.h }, r = K.slip(s.how, s.faces, n, grid.length, sigs());
  if (r.ok && +s.h > h + .5) return { ok: false, why: `책보다 ${r1(s.h - h)}mm 높아서 위아래로 접거나 잘라야 합니다.` };
  return r.ok && +s.w > w + .5 ? { ...r, note: `책보다 넓으니 접었을 때 폭이 ${r1(w)}mm 안으로 들어와야 합니다.` } : r;
}
const insertWhere = s => { const n = insertAt(s); return n < 0 ? '자리 없음' : n === 0 ? '맨 앞' : `${pageName(n - 1)}쪽 뒤`; };

/* 인쇄판 위에 얹는 태그. 거꾸로 앉은 쪽에서도 읽을 수 있게 바로 세운다. 화면에만 그리고 저장하는 PDF에는 넣지 않는다 */
function tagSvg(list, cx, cy, w, h, rot, size) {
  if (!list.length) return '';
  const f = size || Math.min(Math.max(Math.min(w, h) * .12, 5), h * .12), rh = f * 1.5, max = size ? 3 : Math.max(1, Math.min(5, Math.floor(h * .5 / rh))), show = list.length > max ? [...list.slice(0, max - 1), { name: `외 ${list.length - max + 1}개`, color: 'white' }] : list;
  const len = t => [...t].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? .95 : .58), 0);
  return `<g transform="rotate(${rot || 0} ${cx} ${cy})" pointer-events="none">${show.map((q, i) => {
    let t = q.name; const room = w * .92 / f - 1; if (len(t) > room) { while (t.length > 1 && len(t) + .95 > room) t = t.slice(0, -1); t += '…'; }
    const tw = Math.min(w, (len(t) + 1) * f), y = size ? cy + (i - show.length / 2) * rh * 1.12 : cy + h * .38 - (show.length - i) * rh * 1.12;
    return `<g class="tag ${cv(q.color)}"><rect x="${cx - tw / 2}" y="${y}" width="${tw}" height="${rh}" rx="${q.slip ? 0 : rh / 2}" fill="${q.slip ? '#fff' : 'var(--c)'}" stroke="#000" stroke-width="${f * .08}"/><text x="${cx}" y="${y + rh * .7}" text-anchor="middle" font-size="${f}" font-weight="600" fill="${q.slip ? '#000' : 'var(--cf,#000)'}">${esc(t)}</text></g>`;
  }).join('')}</g>`;
}
/* 색은 미리 정한 이름이거나 직접 고른 #rrggbb이다. cv는 class 속성의 맨 끝에 쓰며, 직접 고른 색이면 style까지 이어 붙인다 */
const HUES = { '': '#39ff14', gray: '#00eaff', brown: '#ffa582', orange: '#ff8a00', yellow: '#f6ff00', green: '#00ffa2', blue: '#4d9dff', purple: '#b884ff', pink: '#ff4df0', red: '#ff4d5e', white: '#ffffff' }, hexOf = c => c?.[0] === '#' ? c : HUES[c || ''] || HUES[''];
const cv = c => c?.[0] === '#' ? `c-own" style="--c:${c};--cf:${HKPick.inkOn(c)}` : `c-${c || 'none'}`, SWATCH = K.COLORS.map(([k, n]) => [k, HUES[k], n]);
const pickColor = (at, c, o) => HKPick.open(at, { value: hexOf(c), key: c?.[0] === '#' ? undefined : c || '', swatches: SWATCH, ...o });
const tagOf = m => { const k = kindOf(m); return { name: k.name, color: k.color }; };
/* 다른 종이는 태그가 아니라 쪽 전체를 덮는 빗금이다. 종이는 앞뒤가 한 장이라 같은 장의 뒷면에도 그린다 */
const isPaper = k => k.sort === '종이';
function paperAt(i) {
  const at = j => { const m = B.marks.find(m => spots.get(m.t) === j && isPaper(kindOf(m))); return m && { k: kindOf(m), note: m.note }; }, k = at(i); if (k) return { ...k, back: false };
  const nup = st.binding === 'nup', b = nup ? null : at(i ^ 1); if (b) return { ...b, back: true };
  const n = HKStock.leafMap(B.stock, spots, nup).get(HKStock.leafOf(i, nup)); if (n === undefined) return null; const p = B.stock.leaves[n].paper; return { k: { name: `${HKStock.nameOf(p)} ${p.gsm}g`, color: '', sort: '종이' }, note: '', back: false, leaf: true }; // 종이 화면에서 장마다 정한 것
}
function paperSvg(p, x, y, w, h) {
  const f = Math.min(Math.max(Math.min(w, h) * .115, 5), h * .11), g = Math.min(w, h) * .055, id = `pp${++paperSvg.n}`, name = (p.note || p.k.name) + (p.back ? ' 뒷면' : ''), n = [...name].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? .95 : .4), 0), z = Math.min(f, w * .88 / n);
  return `<g class="paper ${cv(p.k.color)}" pointer-events="none"><defs><pattern id="${id}" width="${g}" height="${g}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${g}" height="${g}" fill="var(--c)" opacity=".22"/><rect width="${g * .42}" height="${g}" fill="var(--c)" opacity=".62"/></pattern></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})"/><text x="${x + w / 2}" y="${y + h * .32}" text-anchor="middle" font-size="${z}" font-weight="700" fill="#000" stroke="#fff" stroke-width="${z * .22}" stroke-linejoin="round" paint-order="stroke">${esc(name)}</text>${p.note ? `<text x="${x + w / 2}" y="${y + h * .32 + z * 1.05}" text-anchor="middle" font-size="${Math.min(z * .7, f * .7)}" font-weight="500" fill="#000" stroke="#fff" stroke-width="${z * .16}" stroke-linejoin="round" paint-order="stroke">${esc(p.k.name)}</text>` : ''}</g>`;
}
paperSvg.n = 0;
function cellTags(c, inside) {
  if (!st.showTags) return '';
  const cy = J.pl.sheets[J.cur].H - (c.y + c.h / 2);
  if (!isCover()) {
    if (!c.page) return ''; const i = c.page - 1, p = paperAt(i);
    return (p && !p.leaf ? paperSvg(p, c.x, cy - c.h / 2, c.w, c.h) : '') + tagSvg([...(p?.leaf ? [{ name: p.k.name, color: 'white', slip: true }] : []), ...B.marks.filter(m => spots.get(m.t) === i && !isPaper(kindOf(m))).map(tagOf)], c.x + c.w / 2, cy, c.w, c.h) + SL.plate(i, { x: c.x, y: cy - c.h / 2, w: c.w, h: c.h, rot: c.rot }, firstPage());
  }
  const on = slot => B.marks.filter(m => coverSlot(m.t) === slot).map(tagOf);
  if (c.slot) return c.w < 30 ? tagSvg(on(c.slot), c.x + c.w / 2, cy, c.h * .8, 0, 90, 9) : tagSvg(on(c.slot), c.x + c.w / 2, cy, c.w, c.h);
  // 펼친 표지 한 장이면 앞표지, 책등, 뒤표지가 놓이는 자리를 어림해 나눠 얹는다
  const cv = J.cover, k = inside ? 'In' : '', bw = cv.bodyW || (c.w - cv.spine) / 2, off = { front: (cv.spine + bw) / 2, back: -(cv.spine + bw) / 2, spine: 0, flapFront: (cv.spine + c.w / 2 + bw) / 2, flapBack: -(cv.spine + c.w / 2 + bw) / 2 }, way = inside !== (st.direction === 'rtl') ? -1 : 1;
  return Object.entries(off).map(([slot, x]) => tagSvg(on(slot + k), c.x + c.w / 2 + x * way, cy, slot === 'spine' ? c.h * .8 : bw, slot === 'spine' ? 0 : c.h, slot === 'spine' ? 90 : 0, slot === 'spine' ? 9 : 0)).join('');
}
/* 책 띠의 쪽에 얹는 작은 표시 */
function pageFx(i) {
  const l = B.marks.filter(m => spots.get(m.t) === i && !isPaper(kindOf(m))), p = paperAt(i), { w, h } = firstPage(), slips = st.showTags ? SL.page(i, w, h, true) : '';
  if (!st.showTags || !(l.length || slips || p)) return '';
  return (p?.leaf ? `<span class="plf">${esc(p.k.name)}</span>` : p ? `<span class="pap ${cv(p.k.color)}" title="${esc([p.k.name + (p.back ? ' 뒷면' : ''), p.note].filter(Boolean).join(', '))}"><b>${esc(p.note || p.k.name)}</b></span>` : '') + (l.length ? `<span class="fx" title="${esc(l.map(m => kindOf(m).name).join(', '))}">${l.slice(0, 6).map(m => `<i class="${cv(kindOf(m).color)}"></i>`).join('')}</span>` : '')
    + slips;
}
function markPicks(kind) {
  const at = [...picks].filter(i => grid[i]?.tok), has = i => B.marks.filter(m => m.kind === kind && spots.get(m.t) === i);
  if (!at.length) return hint('빈 쪽에는 가공을 붙일 수 없습니다.');
  const name = B.kinds.find(k => k.id === kind).name;
  if (at.every(i => has(i).length)) { const drop = new Set(at.flatMap(has)); B.marks = B.marks.filter(m => !drop.has(m)); hint(`‘${name}’을 뗐습니다.`); }
  else { for (const i of at) if (!has(i).length) B.marks.push({ id: K.id(), t: grid[i].tok, kind, note: '', done: false }); hint(`${at.length}쪽에 ‘${name}’을 붙였습니다. ${isPaper(B.kinds.find(k => k.id === kind)) ? '어떤 종이인지 오른쪽 칸에 적어 주세요.' : '메모는 가공 탭에서 적습니다.'}`); }
  update(); if (isPaper(B.kinds.find(k => k.id === kind))) { const i = Math.min(...at), q = paperRows().findIndex(r => r.at.includes(i)); SL.side.querySelector(`[data-p="${q}"]`)?.focus(); }
}
function addInsert(n) {
  const S = sigs(), two = n ?? (S && S.length > 1 ? S[0][1] : Math.floor(grid.length / 4) * 2), s = K.insert({ name: `삽지 ${B.inserts.length + 1}`, w: B.w, h: B.h }); setInsertAt(s, two);
  B.inserts.push(s); if (st.tab !== 'fx') { update(); return SL.open(s.id); } update(); $('fslips').lastElementChild?.scrollIntoView({ block: 'nearest' });
}
/* 다른 종이를 이어진 장끼리 묶는다. 종이는 앞뒤가 한 장이므로 두 쪽씩 센다 */
function paperRows() {
  const nup = st.binding === 'nup', m = new Map(); for (const x of B.marks) { const i = spots.get(x.t); if (i === undefined || !isPaper(kindOf(x))) continue; const q = nup ? i : i >> 1; m.set(q, [...m.get(q) || [], x]); }
  const out = []; for (const [q, l] of [...m].sort((a, b) => a[0] - b[0])) { const r = out.at(-1), x = l[0]; if (r && r.end === q - 1 && r.kind === x.kind && r.note === x.note) { r.end = q; r.ids.push(...l.map(y => y.id)); } else out.push({ from: q, end: q, kind: x.kind, note: x.note, ids: l.map(y => y.id) }); }
  return out.map(r => { const a = nup ? r.from : r.from * 2, z = Math.min(grid.length - 1, nup ? r.end : r.end * 2 + 1), k = B.kinds.find(k => k.id === r.kind); return { ...r, at: Array.from({ length: z - a + 1 }, (_, i) => a + i), name: k.name, color: cv(k.color), pages: a === z ? `${pageName(a)}쪽` : `${pageName(a)}–${pageName(z)}쪽` }; });
}
const SL = HKSlip({ esc, K, opt: (l, v) => opt(l, v), inserts: () => B.inserts, at: s => insertAt(s), total: () => grid.length, side: i => sideOf(i), size: () => { const { w, h } = jobs.body.src[(jobs.body.list.find(Boolean) || 1) - 1] || { w: B.w, h: B.h }; return { w, h }; }, state: s => insertState(s), name: pageName, where: s => insertWhere(s), update: () => update(), add: () => addInsert(picks.size ? Math.max(...picks) + 1 : undefined),
  note: (ids, v) => { for (const m of B.marks) if (ids.includes(m.id)) m.note = v; }, pic: async f => { try { return (await photo.shot(f))?.url || ''; } catch { return ''; } }, art: async i => { const no = grid[i]?.no; return !isCover() && no && (!J.isSample || J.full[no - 1]) ? thumb(no) : null; } });
$('tip').after(SL.side);

/* 같은 가공, 같은 메모끼리 한 줄로 묶는다 */
function fxRows() {
  const m = new Map();
  for (const x of B.marks) { const i = spots.get(x.t), slot = coverSlot(x.t), zone = slot ? 'cover' : i === undefined ? 'lost' : 'page', key = [zone, x.kind, x.note, x.done].join('\n'); if (!m.has(key)) m.set(key, { zone, l: [] }); m.get(key).l.push({ x, i: slot ? SLOTS.findIndex(s => s[0] === slot) : i ?? 0 }); }
  const order = { cover: 0, page: 1, lost: 2 };
  return [...m.values()].map(r => { r.l.sort((a, b) => a.i - b.i); return r; }).sort((a, b) => order[a.zone] - order[b.zone] || a.l[0].i - b.l[0].i);
}
function rowName(r) {
  if (r.zone === 'lost') return `없어진 쪽 ${r.l.length}개`; const at = [...new Set(r.l.map(q => q.i))];
  if (r.zone === 'cover') return at.map(i => SLOTS[i][1]).join(', ');
  const runs = []; for (const i of at) { const q = runs[runs.length - 1]; if (q && q[1] === i - 1) q[1] = i; else runs.push([i, i]); }
  return runs.map(([a, b]) => a === b ? pageName(a) : `${pageName(a)}–${pageName(b)}`).join(', ') + '쪽';
}
function drawFx() {
  const act = document.activeElement, back = act?.closest?.('[data-tab=fx] #mid,#fside') && act.dataset.k ? [act.closest('[data-id]')?.dataset.id, act.dataset.k] : null;
  const n = grid.length, S = sigs(), rows = fxRows(), kindOpts = v => opt(B.kinds.map(k => [k.id, esc(k.name)]), v);
  // 책 전체를 한 줄로: 대마다 바탕을 번갈아 칠하고, 가공은 색 칸으로, 삽지는 위에 꽂힌 종이로
  const stack = new Map(); for (const m of B.marks) { const i = spots.get(m.t); if (i !== undefined) stack.set(i, [...stack.get(i) || [], kindOf(m)]); }
  $('fmap').innerHTML = !n ? '' : `<svg viewBox="0 0 ${n} 60" preserveAspectRatio="none" role="img" aria-label="책 ${n}쪽 가운데 ${stack.size}쪽에 가공, 삽지 ${B.inserts.length}장">${(S || [[1, n]]).map(([a, b], i) => `<rect x="${a - 1}" y="14" width="${b - a + 1}" height="46" fill="${i % 2 ? '#ffffff24' : '#ffffff14'}"/>`).join('')}${[...stack].map(([i, l]) => l.slice(0, 6).map((k, q, a) => `<rect class="${cv(k.color)}" data-p="${i}" x="${i + .06}" y="${14 + q * 46 / a.length}" width="${Math.max(.88, n / 400)}" height="${46 / a.length}" fill="var(--c)"/>`).join('')).join('')}${B.inserts.map(s => { const q = insertAt(s); return q < 0 ? '' : `<rect x="${Math.min(q, n - n / 300) - n / 600}" y="0" width="${n / 300}" height="60" fill="${insertState(s).ok ? '#fff' : '#ff5a4f'}"/>`; }).join('')}</svg><div><span>1쪽</span><span>${pageName(n - 1)}쪽</span></div>`;
  $('fkind').innerHTML = kindOpts($('fkind').value); $('fzone').innerHTML = opt([['page', '본문 쪽'], ...SLOTS.map(([k, t]) => [k, t])], $('fzone').value || 'page'); $('fpages').hidden = $('fzone').value !== 'page';
  $('flist').innerHTML = rows.length ? rows.map(r => { const x = r.l[0].x, k = kindOf(x); return `<li data-id="${r.l.map(q => q.x.id).join(' ')}" class="${x.done ? 'done ' : ''}${cv(k.color)}"><label class="ok" title="파일에 넣었으면 켜기"><input type="checkbox" data-k="done" aria-label="파일에 넣음"${x.done ? ' checked' : ''}></label><button type="button" class="at" data-k="go"${r.zone === 'lost' ? ' disabled' : ''}>${esc(rowName(r))}</button><select data-k="kind" aria-label="가공">${kindOpts(x.kind)}</select><input data-k="note" value="${esc(x.note)}" placeholder="메모 (색 번호, 자리, 크기)" aria-label="메모" maxlength="500"><button type="button" class="round" data-k="del" aria-label="떼기" title="떼기">×</button></li>`; }).join('') : '<li class="none">아직 없습니다. 위에서 쪽과 가공을 골라 붙이거나, 인쇄판 탭 아래의 책에서 쪽을 고르고 ‘가공’을 누르세요.</li>';
  const doneN = B.marks.filter(m => m.done).length + B.inserts.filter(s => s.done).length, all = B.marks.length + B.inserts.length; $('fcount').textContent = all ? `${all}개 가운데 ${doneN}개를 파일에 넣음` : '';
  SL.fill($('fslips'), B.inserts, '<li class="none">아직 없습니다. 엽서, 화보, 정오표처럼 본문과 따로 인쇄해 끼우는 종이를 넣으세요.</li>');
  $('fside').innerHTML = `<h3>가공 종류</h3><p class="note">색은 인쇄판의 태그와 인디자인의 쪽 색으로 쓰입니다.</p><ul class="fkinds">${B.kinds.map(k => `<li data-id="${k.id}" class="${cv(k.color)}"><button type="button" class="sw" data-k="color" aria-label="${esc(k.name)}의 색 고르기" title="색 고르기"></button><input data-k="name" value="${esc(k.name)}" aria-label="이름" maxlength="30"><select data-k="sort" aria-label="구분">${opt(K.SORTS.map(x => [x, x]), k.sort)}</select><button type="button" class="round" data-k="del" aria-label="${esc(k.name)} 지우기" title="지우기">×</button></li>`).join('')}</ul><button type="button" class="link" id="fnew">종류 추가</button>`;
  if (back) document.querySelector(`#fpane [data-id="${back[0]}"] [data-k="${back[1]}"],#fside [data-id="${back[0]}"] [data-k="${back[1]}"]`)?.focus();
}
$('fadd').onsubmit = e => {
  e.preventDefault(); const kind = $('fkind').value, zone = $('fzone').value, note = $('fnote').value.trim(); if (!kind) return hint('오른쪽에서 가공 종류를 먼저 추가하세요.');
  let ts = ['cover:' + zone];
  if (zone === 'page') { const at = pagesIn($('fpages').value); if (!at) { $('fpages').focus(); return hint(`쪽번호를 12-15, 20처럼 적어 주세요. 이 책은 ${grid.length}쪽입니다.`); } ts = at.map(i => grid[i].tok).filter(Boolean); if (!ts.length) return hint('빈 쪽에는 가공을 붙일 수 없습니다.'); }
  const have = new Set(B.marks.filter(m => m.kind === kind).map(m => coverSlot(m.t) ? m.t : spots.get(m.t)));
  const fresh = ts.filter(t => !have.has(coverSlot(t) ? t : spots.get(t))); if (!fresh.length) return hint('이미 같은 가공이 붙어 있습니다.');
  B.marks.push(...fresh.map(t => ({ id: K.id(), t, kind, note, done: false }))); $('fpages').value = $('fnote').value = ''; update();
};
$('fzone').onchange = e => { e.stopPropagation(); $('fpages').hidden = e.target.value !== 'page'; };
$('fslip').onclick = () => addInsert();
$('fmap').onclick = e => { const p = e.target.dataset?.p; if (p !== undefined) { go2('body'); openPage(+p); } };
$('flist').onchange = e => { e.stopPropagation(); const li = e.target.closest('li'), ids = new Set(li.dataset.id.split(' ')), k = e.target.dataset.k, v = k === 'done' ? e.target.checked : e.target.value; for (const m of B.marks) if (ids.has(m.id)) m[k] = v; update(); };
$('flist').onclick = e => {
  const k = e.target.dataset.k, li = e.target.closest('li'); if (!li?.dataset.id) return; const ids = new Set(li.dataset.id.split(' '));
  if (k === 'del') { B.marks = B.marks.filter(m => !ids.has(m.id)); update(); }
  if (k === 'go') { const m = B.marks.find(x => ids.has(x.id)); if (coverSlot(m.t)) return go2('cover'); const i = Math.min(...B.marks.filter(x => ids.has(x.id)).map(x => spots.get(x.t))); go2('body'); openPage(i); }
};
const slipSet = e => {
  e.stopPropagation(); const s = B.inserts.find(x => x.id === e.target.closest('li').dataset.id), k = e.target.dataset.k, v = e.target.value;
  if (k === 'fa' || k === 'ba') { // 3D로 보기에 쓰는 앞뒤 그림. 사진과 같은 자리에 두어 책 파일과 백업에 함께 담긴다
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!photo.isImage(f)) return hint('JPG나 PNG 같은 이미지 파일을 골라 주세요.');
    return photo.keep(f).then(id => { if (!id) return hint('이미지를 읽지 못했습니다. JPG나 PNG로 바꿔 다시 넣어 주세요.'); if (!B.inserts.includes(s)) return; s[k] = id; update(); hint(`${s.name}의 ${k === 'fa' ? '앞면' : '뒷면'} 그림을 넣었습니다. 3D로 보기에서 보입니다.`); });
  }
  if (k === 'n') { const i = v.trim() === '0' ? 0 : pageAt(v.replace(/쪽/g, '')) + 1; if (!i && v.trim() !== '0') { hint(`책에 없는 쪽입니다. 이 책은 ${grid.length}쪽입니다.`); return st.tab === 'fx' ? drawFx() : SL.redraw(); } setInsertAt(s, i); }
  else if (k === 'x' || k === 'y') s[k] = v === '' ? '' : Math.min(3000, Math.max(-500, +v || 0)); else if (k === 'w' || k === 'h') s[k] = v === '' ? '' : Math.min(3000, Math.max(1, +v || 1)); else s[k] = k === 'done' ? e.target.checked : k === 'faces' ? +v : k === 'name' ? v.trim() || '삽지' : v;
  update();
};
const slipDo = e => { const k = e.target.dataset.k, s = B.inserts.find(x => x.id === e.target.closest('li')?.dataset.id); if (!s) return; if (k === 'del') { B.inserts.splice(B.inserts.indexOf(s), 1); update(); } if (k === 'near') { setInsertAt(s, +e.target.dataset.n); update(); } if (k === 'nofa' || k === 'noba') { s[k.slice(2)] = ''; update(); } };
for (const el of [$('fslips'), SL.box.querySelector('ul')]) { el.onchange = slipSet; el.onclick = slipDo; }
$('fside').onchange = e => { e.stopPropagation(); const k = B.kinds.find(x => x.id === e.target.closest('li').dataset.id), f = e.target.dataset.k; k[f] = f === 'name' ? e.target.value.trim() || k.name : e.target.value; update(); };
$('fside').onclick = e => {
  if (e.target.dataset.k === 'color') { const id = e.target.closest('li').dataset.id, k = B.kinds.find(x => x.id === id); return pickColor(e.target, k.color, { input: c => { k.color = c; drawFx(); }, done: update, shut: () => document.querySelector(`#fside [data-id="${id}"] .sw`)?.focus({ preventScroll: true }) }); }
  if (e.target.id === 'fnew') { B.kinds.push({ id: K.id(), name: '새 가공', sort: '기타', color: '' }); update(); const q = $('fside').querySelector('li:last-child [data-k=name]'); q.focus(); q.select(); return; }
  if (e.target.dataset.k !== 'del') return; const id = e.target.closest('li').dataset.id, n = B.marks.filter(m => m.kind === id).length;
  B.kinds = B.kinds.filter(k => k.id !== id); B.marks = B.marks.filter(m => m.kind !== id); update(); if (n) hint(`이 종류를 붙여 둔 ${n}곳에서도 뗐습니다. 위의 되돌리기 단추로 살릴 수 있습니다.`);
};
/* 인쇄소나 디자이너에게 건네는 글로 된 목록 */
function fxText() {
  const out = [B.title, `판형 ${r1(B.w)}×${r1(B.h)}mm, 본문 ${grid.length}쪽, ${BIND.find(b => b[0] === st.binding)[1]}`, '', '[별색과 후가공]'], done = x => x.done ? ' (파일에 넣음)' : '';
  for (const r of fxRows()) { const x = r.l[0].x, k = kindOf(x); out.push(`- ${rowName(r)}: ${k.name} (${k.sort})${x.note ? `, ${x.note}` : ''}${done(x)}`); } if (!B.marks.length) out.push('없음');
  out.push('', '[삽지] 본문 대수에는 들어 있지 않습니다'); for (const s of B.inserts) { const r = insertState(s); out.push(`- ${insertWhere(s)}: ${s.name}, ${s.w || '?'}×${s.h || '?'}mm, ${[s.x !== '' ? `책등에서 ${r1(s.x)}mm` : '', s.y !== '' ? `위에서 ${r1(s.y)}mm` : ''].filter(Boolean).map(t => t + ', ').join('')}${K.FACES.find(f => f[0] === s.faces)[1]}, ${K.HOWS.find(h => h[0] === s.how)[1]}${s.paper ? `, ${s.paper}` : ''}${s.note ? `, ${s.note}` : ''}${done(s)}${r.ok ? '' : ` ※ ${r.why}`}`); } if (!B.inserts.length) out.push('없음');
  return out.join('\r\n') + '\r\n';
}
$('fsave').onclick = async () => { try { if (await saveFile(`${B.title.replace(/[\/\\:*?"<>|]+/g, '-')}_가공 목록.txt`, new TextEncoder().encode('\ufeff' + fxText()), 'text/plain')) hint('목록을 저장했습니다.'); } catch (e) { console.error(e); hint('목록을 저장하지 못했습니다.'); } };

/* ---------- 페이지네이션 탭 ----------
   탭 전체가 그림판이다. 구획 카드가 판 위에 놓이고, 낙서는 카드에도 빈 자리에도 바로 그린다.
   낙서는 획의 좌표로 두고 책마다 IndexedDB에 저장한다. `board`는 판, `구획~`은 카드 위, `구획`과 `book`은 1.6.0에서 따로 그리던 1600×1000 그림이다 */
const runsOf = at => { const r = []; for (const i of [...at].sort((a, b) => a - b)) { const q = r[r.length - 1]; if (q && q[1] === i - 1) q[1] = i; else r.push([i, i]); } return r; };
const rangeText = at => runsOf(at).map(([a, b]) => a === b ? pageName(a) : `${pageName(a)}–${pageName(b)}`).join(', ') + (at.length ? '쪽' : '');
const spotsOf = it => Array.from({ length: K.pagesOf(B, it) }, (_, k) => spots.get(`${it.id}:${k}`)).filter(i => i !== undefined);
const aimText = (aim, n) => !aim ? '' : aim === n ? '목표와 같습니다' : aim > n ? `${aim - n}쪽 더 채울 수 있습니다` : `목표보다 ${n - aim}쪽 많습니다`;
const AW = 1600, AH = 1000, INKS = [['#ffffff', '흰색'], ['#39ff14', '네온그린'], ['#1700f2', '네온블루'], ['#12b5ff', '하늘색'], ['#8a8a8a', '회색'], ['#111111', '검정']];
const CARD = 614, CGAP = 28, PAGEW = 66, bd = $('bd'), world = $('bdworld'), eye = { x: 0, y: 0, z: 1, of: '' }, tool = { t: 'pick', c: '#39ff14', w: 4 };
let near = '', arts = new Map(), artsOf = '', rects = new Map(), inkBack = [], inkFwd = [], deed = null, penSeen = false, spaceOn = false;
const cleanArt = x => {
  const ok = v => Number.isFinite(v), hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#111111'; if (!x || !Array.isArray(x.s)) return null;
  return { s: x.s.slice(0, 20000).filter(q => q && Array.isArray(q.p) && q.p.length >= 3 && q.p.length % 3 === 0 && q.p.every(ok)).map(q => ({ t: ['pen', 'mark', 'rub'].includes(q.t) ? q.t : 'pen', c: hex(q.c), w: Math.min(4000, Math.max(.1, +q.w || 4)), p: q.p })),
    bg: Array.isArray(x.bg?.f) ? { ar: Math.min(5, Math.max(.2, +x.bg.ar || .7)), f: x.bg.f.slice(0, 600).map(q => (Array.isArray(q) ? q : []).slice(0, 2).map(v => String(v ?? '').slice(0, 12))) } : null };
};
const artKeys = b => ['book', 'board', ...b.parts.flatMap(p => [p.id, p.id + '~'])];
async function readArts(b) { const m = new Map(); for (const k of artKeys(b)) { const a = cleanArt(await files('readonly', s => s.get(`${b.id}/art/${k}`))); if (a && (a.s.length || a.bg)) m.set(k, a); } return m; }
const saveArt = (id, k, a) => files('readwrite', s => a && (a.s.length || a.bg) ? s.put(a, `${id}/art/${k}`) : s.delete(`${id}/art/${k}`));

/* 구획의 펼침면을 카드 안 좌표로. 화면, 이미지 저장, 한 장에 모아 보기가 함께 쓴다 */
function cellsOf(p) {
  const who = new Map(); p.items.forEach(it => spotsOf(it).forEach((i, k) => who.set(i, [it, k]))); const { w, h } = firstPage(), two = spreads().filter(q => q.some(i => i !== null && who.has(i))), wide = two.length > 24, per = wide ? 8 : 4, ph = PAGEW * h / w, list = [];
  two.forEach((q, k) => q.forEach((i, s) => { if (i === null || !who.has(i)) return; const [it, n] = who.get(i); list.push({ i, x: (k % per) * (2 * PAGEW + 14) + s * PAGEW, y: Math.floor(k / per) * (ph + 26), w: PAGEW, h: ph, name: n ? '' : it.name || K.TYPES[it.type][1], k: K.TYPES[it.type][0] }); }));
  return { list, wide, h: Math.ceil(two.length / per) * (ph + 26) };
}
function drawParts() {
  const el = document.activeElement, box = el?.closest?.('#bdworld [data-part]'), back = box && el.dataset.f ? [box.dataset.part, el.closest('[data-i]')?.dataset.i || '', el.dataset.f, el.selectionStart] : null;
  const parts = B.parts.map(p => { const items = p.items.map(it => ({ it, at: spotsOf(it) })), at = items.flatMap(q => q.at); return { p, items, at, n: K.partPages(B, p), c: cellsOf(p) }; }), n = grid.length, empty = n - parts.reduce((a, q) => a + q.at.length, 0), aims = B.parts.reduce((a, p) => a + (+p.aim || 0), 0);
  // 책 띠: 쪽 순서대로 이어 붙인 구획. 쪽을 섞어 놓았으면 섞인 대로 보인다
  const who = Array(n).fill(null); parts.forEach((q, k) => q.items.forEach((x, m) => x.at.forEach(i => { who[i] = [k, m]; })));
  const blocks = []; who.forEach((w, i) => { const q = blocks[blocks.length - 1]; if (q && (q.w?.[0] ?? -1) === (w?.[0] ?? -1)) q.b = i; else blocks.push({ w, a: i, b: i }); });
  const strip = blocks.map(({ w, a, b }) => { const q = w && parts[w[0]], len = b - a + 1, subs = []; for (let i = a; i <= b; i++) { const m = who[i]?.[1], s = subs[subs.length - 1]; if (s && s.m === m) s.n++; else subs.push({ m, n: 1 }); }
    return `<button type="button" style="flex-grow:${len}" ${q ? `data-go="${q.p.id}" class="${near === q.p.id ? 'on' : ''}"` : 'class="gap" disabled'} title="${q ? esc(q.p.name) + ', ' : '빈 쪽, '}${pageName(a)}–${pageName(b)}쪽"><b>${q ? esc(q.p.name || '이름 없음') : ''}</b><small>${len}쪽</small><span>${subs.map(s => `<i style="flex-grow:${s.n}"></i>`).join('')}</span></button>`; }).join('');
  const ideas = (id, x) => `<div class="ideas"><label><small>기획</small><textarea data-f="plan" rows="2" maxlength="20000" placeholder="${id === 'book' ? '누가 읽는 책인지, 어떤 흐름으로 갈지' : '이 구획에서 보여 줄 것, 순서, 분위기'}">${esc(x.plan)}</textarea></label><label><small>메모</small><textarea data-f="memo" rows="2" maxlength="20000" placeholder="확인할 것, 부탁할 것">${esc(x.memo)}</textarea></label></div>`;
  const sheet = (id, n) => arts.has(id) ? `<div class="sheet"><canvas width="1140" height="712" aria-label="${esc(n)}에 전에 그린 그림"></canvas><button type="button" data-do="unsheet" aria-label="전에 그린 그림 치우기" title="치우기">×</button></div>` : '';
  world.querySelectorAll('.pgc').forEach(e => e.remove());
  $('bdback').insertAdjacentHTML('afterend', `<article class="pgc whole" data-part="book"><header><h3>${esc(B.title)}</h3><small id="pgsum">모두 ${n}쪽${empty > 0 ? `, 그 가운데 빈 쪽 ${empty}쪽` : ''}${aims ? `, 목표를 더하면 ${aims}쪽` : ''}</small><button type="button" class="chip" data-do="part">+ 구획 추가</button></header><div id="pgmap">${strip}</div>${ideas('book', B)}${sheet('book', '책 전체')}</article>` + parts.map(({ p, items, at, n: c, c: L }, k) => `<article class="pgc${L.wide ? ' wide' : ''}" data-part="${p.id}">
    <header><button type="button" class="grip" data-do="grip" aria-label="${esc(p.name)} 카드 옮기기. 화살표 키로 움직입니다" title="끌어서 옮기기">⠿</button><input data-f="name" class="nm" value="${esc(p.name)}" placeholder="구획 이름" aria-label="구획 이름" maxlength="100"><b class="rg">${at.length ? rangeText(at) : '쪽 없음'}</b><span class="mv"><button type="button" data-do="up" aria-label="책에서 앞으로" title="책에서 앞으로"${k ? '' : ' disabled'}>↑</button><button type="button" data-do="down" aria-label="책에서 뒤로" title="책에서 뒤로"${k < parts.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-do="del" aria-label="구획 지우기" title="구획 지우기">×</button></span></header>
    <div class="cells" style="height:${L.h}px"><svg width="100%" height="${L.h}" aria-hidden="true">${L.list.map(q => `<rect x="${q.x + .5}" y="${q.y + .5}" width="${q.w - 1}" height="${q.h - 1}" fill="#fff" fill-opacity="${.05 + q.k * .035}"/>${q.name ? `<text x="${q.x + 5}" y="${q.y + 14}" class="cn">${esc(q.name.length > 6 ? q.name.slice(0, 6) + '…' : q.name)}</text>` : ''}<text x="${q.x + q.w / 2}" y="${q.y + q.h + 12}" text-anchor="middle">${esc(pageName(q.i))}</text>`).join('')}</svg></div>
    <div class="duo"><div class="what"><ul>${items.map(({ it, at: q }) => `<li data-i="${it.id}"><input data-f="name" value="${esc(it.name)}" placeholder="${K.TYPES[it.type][1]}" aria-label="내용" maxlength="200"><small>${q.length ? rangeText(q) : '–'}</small>${it.text ? `<b title="글 길이에 맞춰 자동으로 정해집니다">${K.pagesOf(B, it)}쪽</b>` : `<label><input data-f="pages" type="number" min="0" max="5000" inputmode="numeric" value="${it.pages}" placeholder="${K.pagesOf(B, it)}" aria-label="${esc(it.name)} 쪽수">쪽</label>`}<button type="button" data-do="idel" aria-label="${esc(it.name)} 지우기">×</button></li>`).join('')}</ul><div class="aimrow"><button type="button" class="add" data-do="add">+ 내용 추가</button><label class="aim">목표<input data-f="aim" type="number" min="0" max="5000" inputmode="numeric" value="${p.aim}" placeholder="–" aria-label="목표 쪽수">쪽</label></div>${p.aim ? `<small class="${+p.aim < c ? 'over' : ''}">${aimText(+p.aim, c)}</small>` : ''}</div>${ideas(p.id, p)}</div>${sheet(p.id, p.name)}</article>`).join(''));
  world.querySelectorAll('textarea').forEach(grow); placeCards(); drawObjs(); drawTools();
  if (back) { const e = world.querySelector(`[data-part="${back[0]}"] ${back[1] ? `[data-i="${back[1]}"] ` : ''}[data-f="${back[2]}"]`); if (e) { e.focus({ preventScroll: true }); if (e.tagName === 'TEXTAREA') e.selectionStart = e.selectionEnd = back[3]; } }
  if (artsOf !== B.id) { const id = B.id; readArts(B).then(m => { if (B.id !== id || artsOf === id) return; arts = m; artsOf = id; inkBack = []; inkFwd = []; drawParts(); }); } else paintInks();
}
/* 옮긴 적이 없으면 책 순서대로 두 줄로 흐르고, 한 번 옮기거나 낙서하면 모든 카드의 자리를 적어 둔다 */
function placeCards() {
  const cols = bd.clientWidth && bd.clientWidth < 760 ? 1 : 2, full = CARD * cols + CGAP * (cols - 1), cards = [...world.querySelectorAll('.pgc')], put = (e, x, y) => { e.style.left = x + 'px'; e.style.top = y + 'px'; rects.set(e.dataset.part, { x, y, w: e.offsetWidth, h: e.offsetHeight }); };
  rects = new Map(); cards[0].style.width = full + 'px'; put(cards[0], 0, 0); const at = Array(cols).fill(cards[0].offsetHeight + CGAP), loose = [];
  cards.slice(1).forEach((e, k) => { const p = B.parts[k]; if (cols === 1 && p.bx === '') e.classList.remove('wide'); if (p.bx !== '') put(e, p.bx, p.by); else loose.push([e, p]); });
  if (loose.length < B.parts.length) { let y = Math.max(...[...rects.values()].map(r => r.y + r.h)) + CGAP; for (const [e, p] of loose) { put(e, p.bx = 0, p.by = y); y += e.offsetHeight + CGAP; } }
  else for (const [e] of loose) { if (e.classList.contains('wide')) { const y = Math.max(...at); put(e, 0, y); at.fill(y + e.offsetHeight + CGAP); } else { const c = at.indexOf(Math.min(...at)); put(e, c * (CARD + CGAP), at[c]); at[c] += e.offsetHeight + CGAP; } }
  if (eye.of !== B.id && bd.clientWidth) { eye.of = B.id; const left = bd.clientWidth < 760 ? 10 : 24; eye.z = Math.min(1, (bd.clientWidth - left - 14) / full); eye.x = left; eye.y = 74; } look();
}
const pinCards = () => { B.parts.forEach(p => { const r = rects.get(p.id); if (p.bx === '' && r) { p.bx = Math.round(r.x); p.by = Math.round(r.y); } }); };
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };

/* 보기: 끌어서 옮기고, 두 손가락이나 ⌘와 휠로 키운다 */
let sharp = 0;
function look() { world.style.transform = `translate(${eye.x}px,${eye.y}px) scale(${eye.z})`; const g = 28 * eye.z * (eye.z < .45 ? 4 : 1); bd.style.backgroundSize = `${g}px ${g}px`; bd.style.backgroundPosition = `${eye.x}px ${eye.y}px`; $('bdz').textContent = Math.round(eye.z * 100) + '%'; drawHold(); }
function zoomAt(z, x = bd.clientWidth / 2, y = bd.clientHeight / 2) { z = Math.min(5, Math.max(.05, z)); eye.x = x - (x - eye.x) * z / eye.z; eye.y = y - (y - eye.y) * z / eye.z; eye.z = z; look(); clearTimeout(sharp); sharp = setTimeout(() => { if (!deed) paintInks(); }, 160); }
function boundsOf() { const r = [...rects.values()].map(q => [q.x, q.y, q.x + q.w, q.y + q.h]); for (const k of arts.keys()) { const b = spanOf(k), o = homeOf(k); if (b && o) r.push([o.x + b[0] * o.s, o.y + b[1] * o.s, o.x + b[2] * o.s, o.y + b[3] * o.s]); } for (const o of B.board) if (!o.hide) { const q = HKBoard.box(o); r.push([q[0], q[1], q[0] + q[2], q[1] + q[3]]); } return [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...r.map(q => q[i]))); }
function lookAt([a, b, c, d], most = 1) { const left = bd.clientWidth < 760 ? 10 : 24, w = bd.clientWidth - left - 14, h = bd.clientHeight - 74 - 180; eye.z = Math.min(most, w / (c - a), h / (d - b)); eye.x = left + (w - (c - a) * eye.z) / 2 - a * eye.z; eye.y = 74 - b * eye.z; look(); paintInks(); }
const bdSpot = e => { const r = bd.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, onBoard = e => { const [x, y] = bdSpot(e); return [(x - eye.x) / eye.z, (y - eye.y) / eye.z]; };
bd.addEventListener('scroll', () => { if (bd.scrollLeft || bd.scrollTop) { eye.x -= bd.scrollLeft; eye.y -= bd.scrollTop; bd.scrollLeft = bd.scrollTop = 0; look(); } }); // 글칸으로 초점이 옮겨 가며 브라우저가 민 만큼 판을 옮긴다
bd.addEventListener('wheel', e => { if (e.target.closest('.bdui')) return; e.preventDefault(); if (deed) return; const u = e.deltaMode ? 16 : 1, dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
  /* 위아래는 커서 자리를 중심으로 확대와 축소, 옆으로는 밀기. 두 손가락 벌리기(ctrlKey)는 움직임이 작아 더 크게 받는다 */
  if (e.ctrlKey || e.metaKey) zoomAt(eye.z * Math.exp(-Math.max(-30, Math.min(30, e.deltaY * u)) * .01), ...bdSpot(e)); else if (e.shiftKey || Math.abs(dx) > Math.abs(e.deltaY)) { eye.x -= dx * u; look(); } else zoomAt(eye.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .0028), ...bdSpot(e)); }, { passive: false });

/* ---------- 낙서 ---------- */
/* 획 하나. 펜은 필압만큼 굵기가 달라지고, 형광펜은 한 번에 그어 겹친 자리가 진해지지 않는다 */
function stroke(g, z, s, from = 0, ox = 0, oy = 0) {
  g.setTransform(z, 0, 0, z, ox, oy); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = s.t === 'rub' ? 'destination-out' : 'source-over'; g.globalAlpha = s.t === 'mark' ? .38 : 1; g.strokeStyle = g.fillStyle = s.c;
  const p = s.p, n = p.length / 3, wide = i => s.t === 'pen' ? s.w * (.25 + 1.5 * p[i * 3 + 2] / 99) : s.w, mid = i => [(p[i * 3] + p[i * 3 + 3]) / 2, (p[i * 3 + 1] + p[i * 3 + 4]) / 2];
  if (n === 1) { g.beginPath(); g.arc(p[0], p[1], wide(0) / 2, 0, 7); g.fill(); }
  else if (s.t === 'mark') { g.lineWidth = s.w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(p[i * 3], p[i * 3 + 1], ...mid(i)); g.lineTo(p[n * 3 - 3], p[n * 3 - 2]); g.stroke(); }
  else for (let i = Math.max(0, from); i < n; i++) { const a = i ? mid(i - 1) : [p[0], p[1]], b = i < n - 1 ? mid(i) : [p[i * 3], p[i * 3 + 1]]; g.lineWidth = wide(i); g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(p[i * 3], p[i * 3 + 1], ...b); g.stroke(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
/* 전에 그린 그림의 바탕: 흰 종이와 쪽 칸 */
function paintBg(g, z, bg) {
  g.setTransform(z, 0, 0, z, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, AW, AH); if (!bg?.f.length) return;
  const n = bg.f.length, gap = 34; let best = null; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), h = Math.min((AH - 60 - r * 30 - (r - 1) * gap) / r, ((AW - 60 - (c - 1) * gap) / c) / (2 * bg.ar)); if (!best || h > best.h) best = { c, r, h }; }
  const { c, r, h } = best, w = h * bg.ar, x0 = (AW - c * 2 * w - (c - 1) * gap) / 2, y0 = (AH - r * (h + 30) - (r - 1) * gap) / 2; if (h <= 0) return;
  g.strokeStyle = '#b9b9bd'; g.fillStyle = '#8a8a8f'; g.lineWidth = 1.5; g.font = '500 20px sans-serif'; g.textAlign = 'center';
  bg.f.forEach((q, i) => { const x = x0 + (i % c) * (2 * w + gap), y = y0 + Math.floor(i / c) * (h + 30 + gap); q.forEach((t, k) => { if (t === '') return; g.strokeRect(x + k * w, y, w, h); g.fillText(t, x + (k + .5) * w, y + h + 22); }); });
}
const cardOf = k => world.querySelector(`.pgc[data-part="${k.replace('~', '')}"]`), isSheet = k => k !== 'board' && !k.endsWith('~');
/* 낙서 묶음의 원점과 배율. 카드에 그린 낙서는 카드를 따라다닌다 */
function homeOf(k) { if (k === 'board') return { x: 0, y: 0, s: 1 }; const r = rects.get(k.replace('~', '')); if (!r) return null; if (!isSheet(k)) return { x: r.x, y: r.y, s: 1 }; const e = cardOf(k)?.querySelector('.sheet'); return e && { x: r.x + e.offsetLeft, y: r.y + e.offsetTop, s: e.offsetWidth / AW }; }
const spanStrokes = l => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of l) { if (s.t === 'rub') continue; const m = s.t === 'pen' ? s.w : s.w / 2 + 1; for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i] - m); c = Math.max(c, s.p[i] + m); b = Math.min(b, s.p[i + 1] - m); d = Math.max(d, s.p[i + 1] + m); } } return c > a ? [a, b, c, d] : null; };
const spanOf = k => isSheet(k) ? [0, 0, AW, AH] : spanStrokes(arts.get(k)?.s || []);
const inkEl = k => [...$('bdink').children].find(c => c.dataset.k === k);
function paintInk(k) {
  const o = homeOf(k), a = arts.get(k), b = a && spanOf(k); let c = inkEl(k); if (!o || !b) return c?.remove(); if (!c) { c = document.createElement('canvas'); c.dataset.k = k; $('bdink').append(c); }
  const w = (b[2] - b[0]) * o.s, h = (b[3] - b[1]) * o.s, z = Math.min(Math.max(.3, eye.z) * devicePixelRatio, 7000 / Math.max(w, h), Math.sqrt(2e7 / (w * h))), zz = z * o.s; c.width = Math.ceil(w * z); c.height = Math.ceil(h * z); c.hk = { z: zz, ox: -b[0] * zz, oy: -b[1] * zz, dx: b[0] * o.s, dy: b[1] * o.s };
  Object.assign(c.style, { left: o.x + c.hk.dx + 'px', top: o.y + c.hk.dy + 'px', width: w + 'px', height: h + 'px' }); const g = c.getContext('2d'); for (const s of a.s) stroke(g, zz, s, 0, c.hk.ox, c.hk.oy);
}
function paintInks() {
  const keys = new Set(arts.keys()); [...$('bdink').children].forEach(c => { if (!keys.has(c.dataset.k)) c.remove(); }); for (const k of keys) paintInk(k);
  world.querySelectorAll('.sheet canvas').forEach(c => paintBg(c.getContext('2d'), c.width / AW, arts.get(c.closest('.pgc').dataset.part)?.bg));
}
const followInks = id => { for (const k of [id, id + '~']) { const c = inkEl(k), o = homeOf(k); if (c && o) { c.style.left = o.x + c.hk.dx + 'px'; c.style.top = o.y + c.hk.dy + 'px'; } } };
/* 낙서를 바꾸고 되돌릴 것을 적는다. list는 [묶음, 새 그림이나 null] */
async function putInk(list, from = inkBack) {
  from.push(list.map(([k]) => [k, arts.get(k) || null])); if (from.length > 300) from.shift(); const id = B.id, sheets = list.some(([k, a]) => isSheet(k) && !!a !== arts.has(k)), done = [];
  for (const [k, a] of list) { const n = a && (a.s.length || a.bg) ? a : null; if (n) arts.set(k, n); else arts.delete(k); done.push(saveArt(id, k, n)); }
  if (sheets) drawParts(); else { list.forEach(([k]) => paintInk(k)); drawTools(); }
  if ((await Promise.all(done)).includes(null)) hint('낙서를 저장해 두지 못했습니다. ‘그림 저장’으로 파일을 받아 두세요.');
}
const addInk = list => { inkFwd = []; if (B.parts.some(p => p.bx === '')) { pinCards(); keep(); } return putInk(list); };
const stepInk = (from, to) => { const q = from.pop(); if (q) putInk(q, to); };
function drawTools() {
  const pen = ['pen', 'mark', 'rub'].includes(tool.t); bd.classList.toggle('drawing', pen || MAKES.includes(tool.t)); bd.classList.toggle('hand', tool.t === 'hand' || spaceOn);
  document.querySelectorAll('#bdtools [data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tool.t || b.dataset.t === 'shape' && SHAPES.includes(tool.t))); $('bdopts').hidden = !pen; drawBar(); $('bdinks').hidden = tool.t === 'rub'; $('bdw').value = tool.w; $('inkundo').disabled = !inkBack.length; $('inkredo').disabled = !inkFwd.length; $('inkclear').disabled = !arts.size;
  const d = { pen: 1, mark: 5, rub: 5 }[tool.t] * tool.w; $('bddot').style.cssText = `width:${Math.min(56, d)}px;height:${Math.min(56, d)}px;background:${tool.t === 'rub' ? 'none' : tool.c};opacity:${tool.t === 'mark' ? .5 : 1};box-shadow:inset 0 0 0 1px #ffffff90`;
  $('bdinks').innerHTML = INKS.map(([c, t]) => `<button type="button" data-c="${c}" style="--c:${c}" aria-pressed="${c === tool.c}" aria-label="${t}" title="${t}"></button>`).join('') + `<button type="button" id="bdc" class="own${INKS.some(q => q[0] === tool.c) ? '' : ' on'}" aria-label="다른 색 고르기" title="다른 색 고르기"></button>`;
}
const setTool = t => { if (t === 'shape') t = lastShape; if (SHAPES.includes(t)) lastShape = t; endEdit(); endPath(); if (t !== 'pick') hold([]); tool.t = t; drawTools(); };

/* 손대기: 도구에 따라 그리거나, 카드를 옮기거나, 판을 민다 */
const touches = new Map(), liveG = () => $('bdlive').getContext('2d');
const press = e => e.pointerType === 'pen' ? Math.round(Math.min(1, e.pressure) * 99) : 50, r1x = v => Math.round(v * 10) / 10;
function wipeLive() { const c = $('bdlive'), w = Math.round(bd.clientWidth * devicePixelRatio), h = Math.round(bd.clientHeight * devicePixelRatio); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { const g = liveG(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); } }
function dropAct() { const a = deed; deed = null; if (!a) return; if (a.k === 'draw') { wipeLive(); if (a.rubs) a.rubs.forEach(r => paintInk(r.k)); } if (a.k === 'card') placeCards(), paintInks(); if (['size', 'end', 'shift'].includes(a.k)) { B.board = a.was; drawObjs(); } if (a.k === 'make') { a.ghost?.remove(); } if (a.k === 'net') drawHold(); }
bd.addEventListener('mousedown', e => { if (spaceOn) e.preventDefault(); }, true); // 스페이스로 미는 동안에는 칸에 글자 커서가 들어가지 않는다
bd.addEventListener('pointerdown', e => {
  if (e.target.closest('.bdui')) return; const native = e.target.closest('button:not(.grip),input,textarea,select,label'), at = bdSpot(e);
  if (e.pointerType === 'touch') { touches.set(e.pointerId, at); if (touches.size === 2) { dropAct(); const [a, b] = [...touches.values()]; deed = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: eye.z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; } }
  if (deed || e.button > 1 && e.button !== 5) return; const pen = ['pen', 'mark', 'rub'].includes(tool.t); if (e.pointerType === 'pen') penSeen = true;
  const start = a => { deed = { id: e.pointerId, x: at[0], y: at[1], ...a }; bd.setPointerCapture(e.pointerId); };
  if (e.button === 1 || tool.t === 'hand' || spaceOn || (pen && e.pointerType === 'touch' && penSeen)) { e.preventDefault(); return start({ k: 'pan', ex: eye.x, ey: eye.y }); } // 펜을 쓰기 시작하면 손가락은 판만 민다
  if (pen) {
    e.preventDefault(); if (bd.contains(document.activeElement)) document.activeElement.blur(); const rub = tool.t === 'rub' || e.button === 5 || e.buttons & 32, [x, y] = onBoard(e), s = { t: rub ? 'rub' : tool.t, c: tool.c, w: r1x(tool.w * (rub || tool.t === 'mark' ? 5 : 1) / eye.z) || .1, p: [r1x(x), r1x(y), press(e)] };
    start({ k: 'draw', s }); wipeLive(); if (rub) deed.rubs = [...arts.keys()].map(k => { const o = homeOf(k), c = inkEl(k); return o && c && { k, o, c, s: { ...s, w: s.w / o.s, p: [] } }; }).filter(Boolean); return live(0);
  }
  if (MAKES.includes(tool.t)) { e.preventDefault(); return startMake(e, start); }
  if (e.target.closest('.bo [contenteditable]')) return; if (editing) endEdit(); if (startObj(e, start)) return;
  if (native) return hold([]); const card = e.target.closest('.pgc:not(.whole)'); if (card) hold([]); if (card) return start({ k: 'card', card, of: card.dataset.part, r: { ...rects.get(card.dataset.part) }, on: false }); if (e.pointerType === 'touch') { hold([]); return start({ k: 'pan', ex: eye.x, ey: eye.y }); } start({ k: 'net', from: onBoard(e), had: e.shiftKey ? [...held] : [] }); if (!e.shiftKey) hold([]); if (bd.contains(document.activeElement)) document.activeElement.blur();
});
bd.addEventListener('pointermove', e => {
  if (path && !deed) { path.to = onBoard(e); drawPath(); }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, bdSpot(e)); if (!deed) return; const [x, y] = bdSpot(e);
  if (deed.k === 'pinch') { const [a, b] = [...touches.values()]; if (!b) return; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; eye.x += mx - deed.mx; eye.y += my - deed.my; deed.mx = mx; deed.my = my; return zoomAt(deed.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / deed.d, mx, my); }
  if (deed.id !== e.pointerId) return;
  if (deed.k === 'pan') { eye.x = deed.ex + x - deed.x; eye.y = deed.ey + y - deed.y; return look(); }
  if (deed.k === 'card') { const dx = x - deed.x, dy = y - deed.y; if (!deed.on && Math.hypot(dx, dy) < 4) return; deed.on = true; deed.card.classList.add('up'); return moveCard(deed.of, deed.r.x + dx / eye.z, deed.r.y + dy / eye.z); }
  if (deed.k !== 'draw') return moveObj(e, x, y);
  const p = deed.s.p, from = p.length / 3; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [a, b] = onBoard(q), l = p.length; if (Math.hypot(a - p[l - 3], b - p[l - 2]) >= 1.2 / eye.z) p.push(r1x(a), r1x(b), Math.round((p[l - 1] + press(q)) / 2)); }
  if (p.length / 3 > from) live(from);
});
function moveCard(id, x, y) { const e = cardOf(id), r = rects.get(id); r.x = Math.round(x); r.y = Math.round(y); e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; followInks(id); }
/* 긋는 동안: 펜과 지우개는 늘어난 만큼만 이어 그리고, 반투명한 형광펜은 새로 그린다 */
function live(from) {
  const { s, rubs } = deed; if (rubs) { for (const r of rubs) { for (let i = r.s.p.length; i < s.p.length; i += 3) r.s.p.push((s.p[i] - r.o.x) / r.o.s, (s.p[i + 1] - r.o.y) / r.o.s, 50); stroke(r.c.getContext('2d'), r.c.hk.z, r.s, from - 1, r.c.hk.ox, r.c.hk.oy); } return; }
  if (s.t === 'mark') wipeLive(); const d = devicePixelRatio; stroke(liveG(), eye.z * d, s, from - 1, eye.x * d, eye.y * d);
}
/* 획의 절반 넘게 놓인 카드가 그 획의 임자다. 전에 그린 그림 위라면 그 그림에 이어 그린다 */
function ownerOf(s) {
  const n = s.p.length / 3, most = r => { let c = 0; for (let i = 0; i < s.p.length; i += 3) if (s.p[i] >= r.x && s.p[i] <= r.x + r.w && s.p[i + 1] >= r.y && s.p[i + 1] <= r.y + r.h) c++; return c > n / 2; };
  const id = [...rects].reverse().find(([, r]) => most(r))?.[0]; if (!id) return 'board'; if (arts.has(id)) { const o = homeOf(id); if (o && most({ x: o.x, y: o.y, w: AW * o.s, h: AH * o.s })) return id; } return id === 'book' ? 'board' : id + '~';
}
const lift = e => {
  touches.delete(e.pointerId); if (deed?.k === 'pinch') { if (touches.size < 2) deed = null; return; } if (!deed || deed.id !== e.pointerId) return; if (e.type === 'pointercancel') return dropAct(); const a = deed; deed = null;
  if (a.k === 'card') { a.card.classList.remove('up'); if (a.on) { const r = rects.get(a.of), p = B.parts.find(q => q.id === a.of); pinCards(); p.bx = r.x; p.by = r.y; keep(); } return; }
  if (a.k !== 'draw') return liftObj(a, e); wipeLive();
  if (a.rubs) { const hit = a.rubs.filter(r => { const b = spanStrokes(arts.get(r.k)?.s || []), q = spanStrokes([{ ...r.s, t: 'mark' }]); return b && q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]; }); a.rubs.filter(r => !hit.includes(r)).forEach(r => paintInk(r.k)); if (hit.length) addInk(hit.map(r => [r.k, { ...arts.get(r.k), s: [...arts.get(r.k).s, { ...r.s, p: r.s.p.map(r1x) }] }])); return; }
  const k = ownerOf(a.s), o = homeOf(k), was = arts.get(k) || { s: [], bg: null }; addInk([[k, { ...was, s: [...was.s, { ...a.s, w: a.s.w / o.s, p: a.s.p.map((v, i) => i % 3 === 2 ? v : r1x((v - (i % 3 ? o.y : o.x)) / o.s)) }] }]]);
};
bd.addEventListener('pointerup', lift); bd.addEventListener('pointercancel', lift);

$('pgpane').addEventListener('input', e => { if (e.target.id === 'bdw') { tool.w = +e.target.value; return drawTools(); } if (e.target.tagName === 'TEXTAREA') { grow(e.target); placeCards(); for (const k of arts.keys()) followInks(k.replace('~', '')); } });
$('pgpane').addEventListener('change', e => {
  e.stopPropagation(); if (e.target.dataset.bp) return setProp(e.target.dataset.bp, e.target.value); if (e.target.dataset.ln) return nameLayer(e.target); const f = e.target.dataset.f, id = e.target.closest('[data-part]')?.dataset.part, i = e.target.closest('[data-i]')?.dataset.i, v = e.target.value; if (!f) return;
  const p = id === 'book' ? B : B.parts.find(q => q.id === id), num = v === '' ? '' : Math.min(5000, Math.max(0, Math.round(+v) || 0));
  if (i) itemOf(i)[f] = f === 'pages' ? num : v; else p[f] = f === 'aim' ? num || '' : v;
  if (f === 'plan' || f === 'memo') keep(); else refresh();
});
$('pgpane').addEventListener('click', e => {
  const b = e.target.closest('button'); if (b && e.detail && b.closest('.bdui')) b.blur(); if (b?.id === 'bdc') return HKPick.open(b, { value: tool.c, swatches: INKS.map(([x, n]) => [x, x, n]), input: c => { tool.c = c; }, done: () => drawTools() }); if (b?.dataset.t) return setTool(b.dataset.t); if (b?.dataset.c) { tool.c = b.dataset.c; return drawTools(); } if (b?.dataset.bp) return pressProp(b); if (e.target.closest('#bdlayers')) return pressLayer(e);
  if (b?.closest('.bdui')) return boardDo(b.id); const go = e.target.closest('[data-go]')?.dataset.go; if (go) { near = go; document.querySelectorAll('#pgmap button').forEach(q => q.classList.toggle('on', q.dataset.go === go)); const r = rects.get(go); return lookAt([r.x, r.y, r.x + r.w, r.y + r.h]); }
  const what = e.target.closest('[data-do]')?.dataset.do, id = e.target.closest('[data-part]')?.dataset.part, k = B.parts.findIndex(p => p.id === id), p = B.parts[k]; if (!what || what === 'grip') return;
  let focus = ''; if (what === 'unsheet') { addInk([[id, null]]); return hint('전에 그린 그림을 치웠습니다. 낙서 되돌리기로 살릴 수 있습니다.'); }
  if (what === 'part') { const q = K.part('새 구획', [K.item('text', '', 4)]); B.parts.splice(B.parts.length - (B.parts.at(-1)?.items.length && B.parts.at(-1).items.every(i => i.type === 'back') ? 1 : 0), 0, q); focus = `[data-part="${q.id}"] .nm`; }
  if (what === 'add') { const it = K.item(p.items.at(-1)?.type === 'title' ? 'text' : p.items.at(-1)?.type || 'text', '', 1); p.items.push(it); focus = `[data-i="${it.id}"] [data-f=name]`; }
  if (what === 'idel') { p.items = p.items.filter(i => i.id !== e.target.closest('[data-i]').dataset.i); hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); }
  if (what === 'del') { B.parts.splice(k, 1); hint('구획과 그 안의 원고를 지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); }
  if (what === 'up' || what === 'down') { const to = k + (what === 'up' ? -1 : 1); K.loosen(B, p.items.map(i => i.id)); [B.parts[k], B.parts[to]] = [B.parts[to], B.parts[k]]; focus = `[data-part="${id}"] [data-do=${what}]`; }
  refresh().then(() => { const q = focus && world.querySelector(focus); if (q) { q.focus(); if (q.select) q.select(); } });
});
function boardDo(id) {
  if (id === 'inkundo') stepInk(inkBack, inkFwd); if (id === 'inkredo') stepInk(inkFwd, inkBack);
  if (id === 'inkclear' && arts.size) { addInk([...arts.keys()].map(k => [k, null])); hint('낙서를 모두 지웠습니다. 낙서 되돌리기로 살릴 수 있습니다.'); }
  if (id === 'bdout') zoomAt(eye.z / 1.25); if (id === 'bdin') zoomAt(eye.z * 1.25); if (id === 'bdz') zoomAt(1); if (id === 'bdall') lookAt(boundsOf());
  if (id === 'bdtidy') { B.parts.forEach(p => { p.bx = p.by = ''; }); keep(); placeCards(); paintInks(); lookAt(boundsOf()); } if (id === 'bdsave') saveBoard(); if (id === 'bdlay') { layersOn = !layersOn; drawLayers(); }
}
function boardKey(e) {
  const k = keyOf(e), t = !e.shiftKey && { v: 'pick', b: 'pen', h: 'mark', e: 'rub', t: 'text', n: 'note', f: 'frame', r: 'rect', o: 'oval', l: 'line', a: 'arrow', p: 'path' }[k]; if (objKey(e, k)) return true; if (t) return setTool(t), true; if (k === ' ' && (e.target.tagName !== 'BUTTON' || !e.target.matches(':focus-visible'))) { if (!spaceOn) { spaceOn = true; drawTools(); } return true; }
  if (k === '[' || k === ']') { if (held.size) return reorder(k === ']' ? 1 : -1), true; tool.w = Math.min(40, Math.max(1, tool.w + (k === ']' ? 2 : -2))); return drawTools(), true; }
  const d = { arrowleft: [-20, 0], arrowright: [20, 0], arrowup: [0, -20], arrowdown: [0, 20] }[k], id = e.target.closest?.('.grip')?.closest('.pgc').dataset.part; if (d && id) { pinCards(); const p = B.parts.find(q => q.id === id); moveCard(id, p.bx + d[0], p.by + d[1]); p.bx += d[0]; p.by += d[1]; keep(); return true; }
  return false;
}
addEventListener('keyup', e => { if (e.key === ' ' && spaceOn) { spaceOn = false; drawTools(); } }); addEventListener('blur', () => { if (spaceOn) { spaceOn = false; drawTools(); } touches.clear(); });
/* ---------- 판에 놓는 것: 글 상자, 메모, 도형, 선, 곡선, 프레임 ----------
   책(B.board)에 담겨 책과 함께 저장되고, 되돌리기도 책의 되돌리기를 따른다 */
const SHAPES = ['rect', 'oval', 'line', 'arrow'], MAKES = [...SHAPES, 'text', 'note', 'frame', 'path'], held = new Set(), folded = new Set(); let lastShape = 'rect', layersOn = false, editing = null, path = null, clip = null, naming = '';
const STY = { text: { c: '#ffffff', size: 28, bold: false, al: 'left' }, note: { f: '#39ff14', size: 16, bold: false, al: 'left' }, rect: { c: '#ffffff', f: '', sw: 3 }, oval: { c: '#ffffff', f: '', sw: 3 }, line: { c: '#ffffff', sw: 3 }, arrow: { c: '#ffffff', sw: 3 }, path: { c: '#39ff14', f: '', sw: 3 }, frame: { c: '#8a8a8a', f: '', sw: 1 } };
const keyOf = e => /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase(), wordInk = f => HKPick.inkOn(f || '#000000'); // 한글 자판이어도 단축키가 듣는다
const obj = id => B.board.find(o => o.id === id), heldObjs = () => B.board.filter(o => held.has(o.id)), labelOf = o => o.name || (o.t && o.t.trim().split('\n')[0].slice(0, 40)) || HKBoard.NAMES[o.k], boEl = id => world.querySelector(`.bo[data-o="${id}"]`);
const patch = (ids, f) => { B.board = B.board.map(o => ids.has(o.id) ? { ...o, ...f(o) } : o); };
function hold(ids) { held.clear(); for (const id of ids) held.add(id); drawHold(); drawBar(); drawLayers(); }
const withGroup = id => { const g = obj(id)?.g; return g ? B.board.filter(o => o.g === g && !o.lock && !o.hide).map(o => o.id) : [id]; };
function boHtml(o) {
  const ln = HKBoard.LINE.includes(o.k), d = o.k === 'text' ? '' : HKBoard.shape(o), p = HKBoard.PAD[o.k], body = d && `<svg aria-hidden="true"><path d="${d}" fill="${o.f && !ln ? o.f : 'none'}"${o.f && !ln ? ' class="full"' : ''} ${o.k === 'note' || !o.sw ? '' : `stroke="${o.c}" stroke-width="${o.sw}"`} stroke-linecap="round" stroke-linejoin="${['rect', 'frame'].includes(o.k) ? 'miter' : 'round'}"/><path class="grasp" d="${d}"/></svg>`;
  const words = p === undefined ? '' : `<div class="bowords${o.aw ? ' oneline' : ''}" data-ph="${o.k === 'note' ? '메모' : '글'}" style="${o.aw ? 'width:max-content;min-width:20px' : `width:${o.w}px`};box-sizing:border-box;min-height:${o.k === 'note' ? o.h : 0}px;padding:${p}px;font-family:${HKBoard.FONT.replace(/"/g, "'")};font-size:${o.size}px;font-weight:${o.bold ? 700 : 400};text-align:${o.al};color:${o.k === 'note' ? wordInk(o.f) : o.c}">${esc(o.t)}</div>`;
  return `<div class="bo${o.lock ? ' locked' : ''}" data-o="${o.id}" style="left:${o.x}px;top:${o.y}px">${body}${words}${o.k === 'frame' ? `<span class="flabel">${esc(labelOf(o))}</span>` : ''}</div>`;
}
function drawObjs() {
  for (const id of [...held]) { const o = obj(id); if (!o || o.hide) held.delete(id); } const shown = B.board.filter(o => !o.hide);
  $('bdback').innerHTML = shown.filter(o => o.k === 'frame').map(boHtml).join(''); $('bdobj').innerHTML = shown.filter(o => o.k !== 'frame').map(boHtml).join(''); drawHold(); drawLayers();
}
/* 글이 늘거나 줄면 상자도 따라간다 */
function fitWords(ids) { patch(ids, o => { const e = HKBoard.WORDS.includes(o.k) && boEl(o.id)?.querySelector('.bowords'); if (!e) return {}; const w = o.aw ? e.offsetWidth + 1 : o.w; return { w, h: e.offsetHeight, x: o.aw && o.al !== 'left' ? r1x(o.x + (o.w - w) * (o.al === 'right' ? 1 : .5)) : o.x }; }); }
const doneObjs = () => { drawObjs(); fitWords(held); drawObjs(); keep(); drawBar(); };
/* 고른 것의 테두리와 손잡이. 화면 크기로 그려 확대해도 굵기가 같다 */
const EDGE = [['nw', 0, 0], ['n', .5, 0], ['ne', 1, 0], ['e', 1, .5], ['se', 1, 1], ['s', .5, 1], ['sw', 0, 1], ['w', 0, .5]], onEye = ([x, y, w, h]) => `left:${eye.x + x * eye.z}px;top:${eye.y + y * eye.z}px;width:${w * eye.z}px;height:${h * eye.z}px`;
function drawHold() {
  const l = heldObjs(), one = l.length === 1 && l[0], ends = one && HKBoard.LINE.includes(one.k), dot = (k, x, y, c) => `<b class="hk" data-h="${k}" style="left:${eye.x + x * eye.z}px;top:${eye.y + y * eye.z}px;cursor:${c}"></b>`; let h = '';
  if (l.length && !editing) { const u = HKBoard.union(l), thin = u[2] * eye.z < 26 || u[3] * eye.z < 26; if (l.length > 1) h += l.map(o => `<i class="hthin" style="${onEye(HKBoard.box(o))}"></i>`).join('');
    if (ends) h += dot('a', one.x, one.y, 'move') + dot('b', one.x + one.w, one.y + one.h, 'move'); else h += `<i class="hbox" style="${onEye(u)}"></i>` + EDGE.filter(([k]) => (k.length === 2 && !thin) || (thin ? ['se', 'e'].includes(k) : true) && !(one && HKBoard.WORDS.includes(one.k) && ['n', 's'].includes(k))).map(([k, a, b]) => dot(k, u[0] + u[2] * a, u[1] + u[3] * b, { n: 'ns', s: 'ns', e: 'ew', w: 'ew', nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw' }[k] + '-resize')).join(''); }
  if (deed?.k === 'net' && deed.box) h += `<i class="hnet" style="${onEye(deed.box)}"></i>`; $('bdhold').innerHTML = h; if (path) drawPath();
}
/* 곡선 펜: 누른 자리가 점이 되고, 누른 채 끌면 양쪽 손잡이가 생긴다 */
function drawPath() {
  let e = $('bdhold').querySelector('svg'); if (!e) { $('bdhold').insertAdjacentHTML('beforeend', '<svg></svg>'); e = $('bdhold').lastElementChild; } const Z = eye.z, X = v => eye.x + v * Z, Y = v => eye.y + v * Z, q = path.p.map(a => a.map((v, i) => i % 2 ? Y(v) : X(v))), to = path.to && deed?.k !== 'bend' && [X(path.to[0]), Y(path.to[1])], last = q.at(-1);
  e.innerHTML = `<path d="${HKBoard.curve(to ? [...q, [...to, ...to, ...to]] : q)}" fill="none" stroke="${STY.path.c}" stroke-width="${STY.path.sw * Z}" stroke-linecap="round"/>` + (deed?.k === 'bend' ? `<path d="M${last[2]} ${last[3]}L${last[4]} ${last[5]}" stroke="#fff"/>` : '') + q.map((a, i) => `<rect x="${a[0] - 4}" y="${a[1] - 4}" width="8" height="8" fill="${i ? '#000' : '#39ff14'}" stroke="#39ff14" stroke-width="1.5"/>`).join('');
}
function endPath(shut = false) { if (!path) return; const p = path.p.filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) * eye.z > 2); path = null; if (p.length > 1) addObj({ k: 'path', ...STY.path, ...HKBoard.pathOf(p, shut) }); else drawHold(); }
function addObj(o, pick = true) { const [n] = HKBoard.clean([{ ...o, id: K.id() }]); B.board = [...B.board, n]; if (pick) { tool.t = 'pick'; held.clear(); held.add(n.id); } doneObjs(); drawTools(); return n.id; }
/* 새로 놓기 */
function startMake(e, start) {
  const at = onBoard(e); if (bd.contains(document.activeElement)) document.activeElement.blur();
  if (tool.t === 'path') { if (!path) path = { p: [], to: null }; const f = path.p[0]; if (path.p.length > 1 && Math.hypot(at[0] - f[0], at[1] - f[1]) * eye.z < 9) return endPath(true); path.p.push([at[0], at[1], at[0], at[1], at[0], at[1]].map(r1x)); start({ k: 'bend' }); return drawPath(); }
  start({ k: 'make', t: tool.t, from: at });
}
/* 고르기, 옮기기, 늘이기 */
function startObj(e, start) {
  const h = e.target.dataset?.h; if (h) { e.preventDefault(); start({ k: h.length === 1 && 'ab'.includes(h) ? 'end' : 'size', h, was: B.board, box: HKBoard.union(heldObjs()), from: onBoard(e) }); return true; }
  const el = e.target.closest('.bo'); if (!el) return false; const id = el.dataset.o, ids = withGroup(id); if (bd.contains(document.activeElement)) document.activeElement.blur(); e.preventDefault();
  if (e.shiftKey) { const has = held.has(id); hold(has ? [...held].filter(x => !ids.includes(x)) : [...held, ...ids]); if (has) return true; } else if (!held.has(id)) hold(ids);
  start({ k: 'shift', was: B.board, from: onBoard(e), who: id, copy: e.altKey }); return true;
}
/* 프레임을 옮기면 그 안에 다 들어온 것과 카드가 함께 간다 */
function cargo() { const fr = heldObjs().filter(o => o.k === 'frame').map(HKBoard.box), into = b => fr.some(f => b[0] >= f[0] - 1 && b[1] >= f[1] - 1 && b[0] + b[2] <= f[0] + f[2] + 1 && b[1] + b[3] <= f[1] + f[3] + 1); return { ids: new Set([...held, ...B.board.filter(o => !o.lock && !o.hide && into(HKBoard.box(o))).map(o => o.id)]), cards: fr.length ? [...rects].filter(([k, r]) => k !== 'book' && into([r.x, r.y, r.w, r.h])).map(([k, r]) => [k, r.x, r.y]) : [] }; }
function moveObj(e, x, y) {
  const a = deed, [bx, by] = onBoard(e); if (!a.on && Math.hypot(x - a.x, y - a.y) < 4) return; const first = !a.on; a.on = true;
  if (a.k === 'bend') { const q = path.p.at(-1), dx = bx - q[0], dy = by - q[1]; path.p[path.p.length - 1] = [q[0], q[1], q[0] - dx, q[1] - dy, bx, by].map(r1x); return drawPath(); }
  let dx = bx - (a.from?.[0] ?? 0), dy = by - (a.from?.[1] ?? 0);
  if (a.k === 'net') { a.box = [Math.min(bx, a.from[0]), Math.min(by, a.from[1]), Math.abs(dx), Math.abs(dy)]; const m = a.box, hit = B.board.filter(o => { if (o.hide || o.lock) return false; const b = HKBoard.box(o), inn = b[0] >= m[0] && b[1] >= m[1] && b[0] + b[2] <= m[0] + m[2] && b[1] + b[3] <= m[1] + m[3]; return o.k === 'frame' ? inn : b[0] <= m[0] + m[2] && b[0] + b[2] >= m[0] && b[1] <= m[1] + m[3] && b[1] + b[3] >= m[1]; }).flatMap(o => withGroup(o.id)); return hold([...a.had, ...hit]); }
  if (a.k === 'make') {
    if (e.shiftKey) { if (HKBoard.LINE.includes(a.t)) { const L = Math.hypot(dx, dy), t = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4; dx = Math.cos(t) * L; dy = Math.sin(t) * L; } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = m * Math.sign(dx || 1); dy = m * Math.sign(dy || 1); } }
    a.o = HKBoard.LINE.includes(a.t) ? { x: r1x(a.from[0]), y: r1x(a.from[1]), w: r1x(dx), h: r1x(dy) } : { x: r1x(Math.min(a.from[0], a.from[0] + dx)), y: r1x(Math.min(a.from[1], a.from[1] + dy)), w: Math.max(1, r1x(Math.abs(dx))), h: Math.max(1, r1x(Math.abs(dy))) };
    const o = { id: 'ghost', t: '', name: '', al: 'left', size: 16, sw: 0, f: '', ...STY[a.t], ...a.o, k: a.t === 'text' ? 'rect' : a.t }; if (a.t === 'text') Object.assign(o, { c: '#39ff14', sw: 1 / eye.z, f: '' }); a.ghost?.remove(); $('bdobj').insertAdjacentHTML('beforeend', boHtml(o)); a.ghost = $('bdobj').lastElementChild; return;
  }
  if (a.k === 'end') { patch(held, o => { const q = a.was.find(w => w.id === o.id), b = [q.x + q.w, q.y + q.h]; let p = a.h === 'a' ? [q.x, q.y] : b, f = a.h === 'a' ? b : [q.x, q.y], nx = p[0] + dx, ny = p[1] + dy; if (e.shiftKey) { const L = Math.hypot(nx - f[0], ny - f[1]), t = Math.round(Math.atan2(ny - f[1], nx - f[0]) / (Math.PI / 4)) * Math.PI / 4; nx = f[0] + Math.cos(t) * L; ny = f[1] + Math.sin(t) * L; } return a.h === 'a' ? { x: r1x(nx), y: r1x(ny), w: r1x(b[0] - nx), h: r1x(b[1] - ny) } : { w: r1x(nx - q.x), h: r1x(ny - q.y) }; }); return drawObjs(); }
  if (a.k === 'size') {
    const b = a.box, L = a.h.includes('w'), T = a.h.includes('n'), rx = L || a.h.includes('e'), ry = T || a.h.includes('s'); let w = rx ? Math.max(4, b[2] + (L ? -dx : dx)) : b[2], h = ry ? Math.max(4, b[3] + (T ? -dy : dy)) : b[3]; if (e.shiftKey && rx && ry && b[2] && b[3]) { const k = Math.max(w / b[2], h / b[3]); w = b[2] * k; h = b[3] * k; }
    const n = [L ? b[0] + b[2] - w : b[0], T ? b[1] + b[3] - h : b[1], w, h]; patch(held, o => HKBoard.fit(a.was.find(q => q.id === o.id), b, n)); return drawObjs();
  }
  if (first) { if (a.copy) { const back = dupe(heldObjs(), 0); B.board = [...B.board, ...back]; hold(back.map(o => o.id)); a.base = B.board; } a.base ||= a.was; a.go = cargo(); if (a.go.cards.length) pinCards(); }
  if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } B.board = a.base.map(o => a.go.ids.has(o.id) ? { ...o, x: r1x(o.x + dx), y: r1x(o.y + dy) } : o); a.go.cards.forEach(([k, cx, cy]) => moveCard(k, cx + dx, cy + dy)); a.at = [dx, dy];
  drawObjs();
}
function liftObj(a, e) {
  if (a.k === 'bend') return drawPath(); if (a.k === 'net') return drawHold();
  if (a.k === 'make') {
    a.ghost?.remove(); const ln = HKBoard.LINE.includes(a.t), [x, y] = a.from, s = STY[a.t]; if (a.t === 'text') { const o = a.o && a.o.w * eye.z > 20 ? { ...a.o, aw: false } : { x: r1x(x - 4), y: r1x(y - s.size * .7 - 4), w: 20, h: s.size, aw: true }; return edit(addObj({ k: 'text', ...s, ...o }), true); }
    const o = a.o || (a.t === 'note' ? { x, y, w: 220, h: 110 } : a.t === 'frame' ? { x, y, w: 640, h: 420 } : ln ? { x, y, w: 160, h: 0 } : { x, y, w: 140, h: 140 }); if (a.t === 'note') { o.w = Math.max(60, o.w); o.h = Math.max(44, o.h); } const id = addObj({ k: a.t, ...s, ...o }); if (a.t === 'note') edit(id, true); return;
  }
  if (!a.on) { if (a.k === 'shift' && !e.shiftKey && held.size > 1 && !withGroup(a.who).every((id, _, l) => l.length === held.size)) hold(withGroup(a.who)); return; }
  if (a.go) for (const [k] of a.go.cards) { const r = rects.get(k), p = B.parts.find(q => q.id === k); p.bx = r.x; p.by = r.y; } doneObjs();
}
/* 글 고치기 */
function edit(id, fresh = false) {
  endEdit(); const o = obj(id), e = boEl(id)?.querySelector('.bowords'); if (!o || !e || o.lock) return; editing = { id, fresh }; held.clear(); held.add(id); drawHold(); drawBar(); e.setAttribute('contenteditable', 'plaintext-only'); e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', HKBoard.NAMES[o.k]); e.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(e); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  e.addEventListener('keydown', ev => { if (ev.isComposing) return; if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); endEdit(); } });
  e.addEventListener('blur', ev => { if (editing?.id === id && !ev.relatedTarget?.closest?.('#bdprops,#hkpick') && !$('hkpick')) endEdit(); });
}
function endEdit() { if (!editing) return; const { id } = editing, e = boEl(id)?.querySelector('.bowords'), o = obj(id); editing = null; if (!o || !e) return; const t = e.textContent.replace(/\n$/, ''); if (!t.trim() && o.k === 'text') { B.board = B.board.filter(q => q.id !== id); held.delete(id); } else patch(new Set([id]), () => ({ t })); doneObjs(); }
bd.addEventListener('dblclick', e => { if (tool.t === 'path') return endPath(); if (tool.t !== 'pick' || e.target.closest('.bdui')) return; const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('.bo')?.dataset.o, o = obj(id); if (!o || editing) return; hold([id]); if (HKBoard.WORDS.includes(o.k)) edit(id); });
/* 고른 것의 모양 막대. 고른 것이 없으면 지금 도구로 놓을 것의 모양이다 */
const ICONS = { left: 'M3 5h14M3 9h9M3 13h14M3 17h7', center: 'M3 5h14M5.500 9h9M3 13h14M6.500 17h7', right: 'M3 5h14M8 9h9M3 13h14M10 17h7', rect: 'M4 5h12v10H4z', oval: 'M10 4a6 6 0 100 12 6 6 0 000-12z', line: 'M4 16L16 4', arrow: 'M4 16L16 4M9 4h7v7' }, ico = k => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
function drawBar() {
  const el = $('bdprops'), l = heldObjs(), t = MAKES.includes(tool.t) && tool.t, ks = l.length ? [...new Set(l.map(o => o.k))] : t ? [t] : []; el.hidden = !ks.length || tool.t !== 'pick' && !t; if (el.hidden) return; const src = l.length ? l : [STY[t]], v = k => src.find(o => o[k] !== undefined)?.[k], some = f => ks.some(f), pr = (k, x, on, n, h) => `<button type="button" data-bp="${k}" data-v="${x}" aria-pressed="${on}" aria-label="${n}" title="${n}">${h}</button>`;
  const dab = (k, n) => { const c = v(k); return `<button type="button" class="dab" data-bp="${k}" title="${n}"><b class="${c ? '' : 'none'}" style="--c:${c || 'none'}"></b>${n}</button>`; }, words = some(k => HKBoard.WORDS.includes(k)), line = some(k => !HKBoard.WORDS.includes(k)); let h = '';
  if (SHAPES.includes(t)) h += SHAPES.map(k => pr('shape', k, t === k, HKBoard.NAMES[k], ico(k))).join('') + '<i></i>';
  if (some(k => k !== 'note')) h += dab('c', line && !some(k => k === 'text') ? '선' : line ? '색' : '글자색'); if (some(k => !['text', 'line', 'arrow'].includes(k))) h += dab('f', some(k => k === 'note') && ks.length === 1 ? '바탕' : '채움');
  if (line) h += `<label>굵기<input type="number" data-bp="sw" min="0" max="200" step="1" value="${v('sw')}"></label>`;
  if (words) h += `<label>크기<input type="number" data-bp="size" min="4" max="800" step="1" value="${v('size')}"></label>` + pr('bold', '', !!v('bold'), '굵게', '<b>굵게</b>') + [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']].map(([k, n]) => pr('al', k, v('al') === k, n + ' 맞춤', ico(k))).join('');
  if (l.length) { const g = l.length > 1 && l.every(o => o.g && o.g === l[0].g); h += '<i></i>' + (l.length > 1 && !g ? pr('group', '', false, '묶기 (⌘G)', '묶기') : '') + (l.some(o => o.g) ? pr('ungroup', '', false, '풀기 (⇧⌘G)', '풀기') : '') + pr('dupe', '', false, '하나 더 (⌘D)', '복제') + pr('del', '', false, '지우기 (Delete)', '지우기'); }
  const f = el.contains(document.activeElement) && document.activeElement.dataset.bp; el.innerHTML = h; if (f) el.querySelector(`input[data-bp="${f}"]`)?.focus();
}
function setLook(k, val) { if (held.size) { const live = editing && boEl(editing.id)?.querySelector('.bowords'); if (live) { patch(new Set([editing.id]), () => ({ t: live.textContent.replace(/\n$/, '') })); } patch(held, o => ({ [k]: k === 'f' && HKBoard.LINE.includes(o.k) ? '' : val })); heldObjs().forEach(o => { if (k in STY[o.k]) STY[o.k][k] = val; }); } else if (STY[tool.t]) STY[tool.t][k] = val; }
const setProp = (k, val) => { const was = editing?.id; if (was) endEdit(); setLook(k, k === 'size' ? Math.min(800, Math.max(4, +val || 16)) : k === 'sw' ? Math.min(200, Math.max(0, +val || 0)) : val); if (held.size) doneObjs(); else drawBar(); };
function pressProp(b) {
  const k = b.dataset.bp, v = b.dataset.v; if (k === 'shape') return setTool(v); if (k === 'bold') return setProp('bold', b.getAttribute('aria-pressed') !== 'true'); if (k === 'al') return setProp('al', v); if (['group', 'ungroup', 'dupe', 'del'].includes(k)) { endEdit(); return { group, ungroup, dupe: again, del: wipe }[k](); }
  if (k !== 'c' && k !== 'f') return; endEdit(); const cur = (heldObjs().find(o => o[k]) || STY[tool.t] || {})[k], was = B.board, none = k === 'f' && !heldObjs().some(o => o.k === 'note') && tool.t !== 'note';
  if (none && cur) { setLook('f', ''); if (held.size) doneObjs(); else drawBar(); return; } // 채움을 다시 누르면 비운다
  HKPick.open(b, { value: cur || '#12b5ff', swatches: INKS.map(([x, n]) => [x, x, n]), input: c => { setLook(k, c); const d = $('bdprops').querySelector(`.dab[data-bp="${k}"] b`); if (d) { d.className = ''; d.style.setProperty('--c', c); } if (held.size) drawObjs(); }, done: c => { if (c) setLook(k, c); if (held.size) doneObjs(); else drawBar(); }, shut: () => { if (!held.size) drawBar(); } });
}
/* 복사, 순서, 묶기 */
const dupe = (l, d = 24) => { const g = new Map(); return l.map(o => ({ ...o, id: K.id(), x: o.x + d, y: o.y + d, lock: false, g: o.g && (g.get(o.g) || g.set(o.g, K.id()).get(o.g)) })); };
const again = () => { const n = dupe(heldObjs()); if (!n.length) return; B.board = [...B.board, ...n]; hold(n.map(o => o.id)); doneObjs(); };
const wipe = () => { if (!held.size) return; B.board = B.board.filter(o => !held.has(o.id)); hold([]); doneObjs(); };
const group = () => { const l = heldObjs(); if (l.length < 2) return; const g = K.id(), top = B.board.indexOf(l.at(-1)), rest = B.board.slice(0, top + 1).filter(o => !held.has(o.id)); B.board = [...rest, ...l.map(o => ({ ...o, g, gn: '' })), ...B.board.slice(top + 1)]; doneObjs(); };
const ungroup = () => { patch(held, () => ({ g: '', gn: '' })); doneObjs(); };
function reorder(d, all = false) { const l = B.board.slice(), n = l.length; if (all) B.board = d > 0 ? [...l.filter(o => !held.has(o.id)), ...heldObjs()] : [...heldObjs(), ...l.filter(o => !held.has(o.id))]; else { for (let i = d > 0 ? n - 2 : 1; d > 0 ? i >= 0 : i < n; i -= d) if (held.has(l[i].id) && !held.has(l[i + d].id)) [l[i], l[i + d]] = [l[i + d], l[i]]; B.board = l; } doneObjs(); }
function putObjs(l) { const u = HKBoard.union(l), [x, y] = [(bd.clientWidth / 2 - eye.x) / eye.z, (bd.clientHeight / 2 - eye.y) / eye.z], n = dupe(l, 0), seen = u[0] + 24 > -eye.x / eye.z && u[0] + 24 < (bd.clientWidth - eye.x) / eye.z && u[1] + 24 > -eye.y / eye.z && u[1] + 24 < (bd.clientHeight - eye.y) / eye.z, dx = seen ? 24 : x - u[0] - u[2] / 2, dy = seen ? 24 : y - u[1] - u[3] / 2; n.forEach(o => { o.x = r1x(o.x + dx); o.y = r1x(o.y + dy); }); B.board = [...B.board, ...n]; hold(n.map(o => o.id)); doneObjs(); clip = n; }
const boardFree = e => st.tab === 'pages' && $('shelf').hidden && !document.querySelector('dialog[open]') && !e.target.isContentEditable && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
const copyObjs = cut => e => { if (!boardFree(e) || !held.size) return; clip = heldObjs(); e.preventDefault(); e.clipboardData.setData('text/x-makpan', JSON.stringify(clip)); e.clipboardData.setData('text/plain', clip.map(o => o.t).filter(Boolean).join('\n')); if (cut) wipe(); };
addEventListener('copy', copyObjs(false)); addEventListener('cut', copyObjs(true));
addEventListener('paste', e => {
  if (!boardFree(e)) return; let l = null; try { l = HKBoard.clean(JSON.parse(e.clipboardData.getData('text/x-makpan'))); } catch { } const t = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n').slice(0, 20000); if (l?.length) { e.preventDefault(); return putObjs(l); } if (!t.trim()) return; e.preventDefault();
  const [x, y] = [(bd.clientWidth / 2 - eye.x) / eye.z, (bd.clientHeight / 2 - eye.y) / eye.z]; addObj({ k: 'text', ...STY.text, x: r1x(x - 200), y: r1x(y - 60), w: 400, h: 40, t, aw: t.length < 24 && !t.includes('\n') }); // 다른 곳에서 복사한 글은 글 상자로
});
function objKey(e, k) {
  if (path) { if (k === 'enter' || k === 'escape') return endPath(), true; if (k === 'backspace' || k === 'delete') { path.p.pop(); if (!path.p.length) path = null; drawHold(); return true; } }
  if (k === 'escape' && (held.size || tool.t !== 'pick')) { if (held.size) hold([]); else setTool('pick'); return true; } if (!held.size || tool.t !== 'pick') return false; if (k === 'backspace' || k === 'delete') return wipe(), true;
  if (k === 'enter' && held.size === 1 && e.target.tagName !== 'BUTTON' && HKBoard.WORDS.includes(heldObjs()[0].k)) return edit([...held][0]), true; const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (!d || e.target.closest?.('.grip')) return false; const s = e.shiftKey ? 10 : 1, go = cargo(); patch(go.ids, o => ({ x: r1x(o.x + d[0] * s), y: r1x(o.y + d[1] * s) })); if (go.cards.length) { pinCards(); go.cards.forEach(([c, x, y]) => { moveCard(c, x + d[0] * s, y + d[1] * s); const r = rects.get(c), p = B.parts.find(q => q.id === c); p.bx = r.x; p.by = r.y; }); } drawObjs(); keep(); return true;
}
function objCmd(e, k) {
  if (k === 'a') { tool.t = 'pick'; hold(B.board.filter(o => !o.lock && !o.hide).map(o => o.id)); drawTools(); return true; } if (!held.size) return false; if (k === 'd') return again(), true; if (k === 'g') return e.shiftKey ? ungroup() : group(), true; if (k === ']' || k === '[') return reorder(k === ']' ? 1 : -1, e.shiftKey || e.altKey), true; return false;
}
/* ---------- 레이어 ---------- 위에 있는 것이 앞에 놓인 것. 프레임은 늘 카드 뒤라 맨 아래에 모인다 */
const layerRows = () => { const l = [...B.board.filter(o => o.k !== 'frame').reverse(), ...B.board.filter(o => o.k === 'frame').reverse()], out = [], seen = new Set(); for (const o of l) { if (!o.g || l.filter(q => q.g === o.g).length < 2) { out.push({ o }); continue; } if (seen.has(o.g)) continue; seen.add(o.g); const kids = l.filter(q => q.g === o.g); out.push({ g: o.g, kids }); if (!folded.has(o.g)) kids.forEach(q => out.push({ o: q, kid: true })); } return out; };
const EYE = 'M2 10s3-5.500 8-5.500S18 10 18 10s-3 5.500-8 5.500S2 10 2 10zM10 7.800a2.200 2.200 0 100 4.400 2.200 2.200 0 000-4.400', SHUT = EYE + 'M3 17L17 3', LOCK = 'M5 9h10v8H5zM7 9V6.500a3 3 0 016 0V9', FREE = 'M5 9h10v8H5zM7 9V6.500a3 3 0 015.800-1';
function drawLayers() {
  const el = $('bdlayers'); el.hidden = !layersOn; $('bdlay').setAttribute('aria-pressed', layersOn); if (!layersOn) return; const top = el.querySelector('ul')?.scrollTop || 0, ic = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`;
  const row = ({ o, g, kids, kid }) => { const l = kids || [o], id = g || o.id, n = g ? l.find(q => q.gn)?.gn || '묶음' : labelOf(o), hide = l.every(q => q.hide), lock = l.every(q => q.lock), key = (g ? 'g:' : '') + id;
    return `<li class="lrow${kid ? ' kid' : ''}${l.every(q => held.has(q.id)) ? ' on' : ''}${hide ? ' dim' : ''}" data-l="${key}">${g ? `<button type="button" class="fold" data-la="fold" aria-label="${folded.has(g) ? '펼치기' : '접기'}" aria-expanded="${!folded.has(g)}">${ic(folded.has(g) ? 'M8 5l5 5-5 5' : 'M5 8l5 5 5-5')}</button>` : ''}${naming === key ? `<input data-ln="${key}" value="${esc(n)}" maxlength="100" aria-label="이름">` : `<span class="lname" title="두 번 눌러 이름 고치기">${esc(n)}</span>`}<button type="button" data-la="lock" class="${lock ? 'set' : ''}" aria-pressed="${lock}" aria-label="잠그기" title="${lock ? '잠금 풀기' : '잠그기'}">${ic(lock ? LOCK : FREE)}</button><button type="button" data-la="hide" class="${hide ? 'set' : ''}" aria-pressed="${hide}" aria-label="숨기기" title="${hide ? '보이기' : '숨기기'}">${ic(hide ? SHUT : EYE)}</button></li>`; };
  el.innerHTML = `<h3>레이어</h3>${B.board.length ? `<ul>${layerRows().map(row).join('')}</ul>` : '<p>글 상자나 도형을 놓으면 여기에 쌓입니다.</p>'}`; const u = el.querySelector('ul'); if (u) u.scrollTop = top; const i = el.querySelector('input'); if (i && document.activeElement !== i) { i.focus(); i.select(); }
}
const layerIds = key => key.startsWith('g:') ? B.board.filter(o => o.g === key.slice(2)).map(o => o.id) : [key];
function nameLayer(i) { const key = i.dataset.ln, v = i.value.trim(); if (naming !== key) return; naming = ''; patch(new Set(layerIds(key)), () => key.startsWith('g:') ? { gn: v } : { name: v }); doneObjs(); }
function pressLayer(e) {
  const li = e.target.closest('.lrow'), a = e.target.closest('[data-la]')?.dataset.la; if (!li || !a) return; const ids = layerIds(li.dataset.l), s = new Set(ids); if (a === 'fold') { const g = li.dataset.l.slice(2); if (!folded.delete(g)) folded.add(g); return drawLayers(); }
  const on = !ids.every(i => obj(i)[a]); patch(s, () => ({ [a]: on })); if (on) ids.forEach(i => held.delete(i)); doneObjs();
}
{ /* 줄을 누르면 고르고, 끌면 순서가 바뀌고, 두 번 누르면 이름을 고친다 */
  const el = $('bdlayers'); let g = null; const aim = e => { const rows = [...el.querySelectorAll('.lrow')]; rows.forEach(r => r.classList.remove('above', 'below')); const r = rows.find(q => e.clientY < q.getBoundingClientRect().bottom) || rows.at(-1), b = r.getBoundingClientRect(), up = e.clientY < b.top + b.height / 2; r.classList.add(up ? 'above' : 'below'); return [r.dataset.l, up]; };
  el.addEventListener('pointerdown', e => { const li = e.target.closest('.lrow'); if (!li || e.button || e.target.closest('button,input')) return; g = { key: li.dataset.l, y: e.clientY, on: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!g || !g.on && Math.abs(e.clientY - g.y) < 5) return; g.on = true; g.to = aim(e); });
  el.addEventListener('pointerup', e => {
    if (!g) return; const { key, on, to } = g, ids = layerIds(key), now = performance.now(), twice = !on && el.last?.[0] === key && now - el.last[1] < 400; g = null; el.last = [key, now]; if (twice) { naming = key; return drawLayers(); }
    if (!on) { endEdit(); if (tool.t !== 'pick') { tool.t = 'pick'; drawTools(); } const ok = ids.filter(i => !obj(i).hide && !obj(i).lock); return hold(e.shiftKey ? ids.every(i => held.has(i)) ? [...held].filter(i => !ids.includes(i)) : [...held, ...ok] : ok); }
    const [k2, up] = to; if (k2 === key || layerIds(k2).some(i => ids.includes(i))) return drawLayers(); const shown = layerRows().flatMap(r => r.kids ? folded.has(r.g) ? r.kids : [] : [r.o]), moved = shown.filter(o => ids.includes(o.id)), rest = shown.filter(o => !ids.includes(o.id)), t = layerIds(k2), tg = k2.startsWith('g:'), at = tg && !up && !folded.has(k2.slice(2)) || up ? rest.findIndex(o => t.includes(o.id)) : rest.findLastIndex(o => t.includes(o.id)) + 1;
    const join = key.startsWith('g:') ? undefined : tg ? up ? '' : k2.slice(2) : obj(k2).g, gn = join ? B.board.find(o => o.g === join)?.gn || '' : ''; rest.splice(at, 0, ...moved.map(o => join === undefined ? o : { ...o, g: join, gn })); B.board = rest.reverse(); doneObjs(); drawLayers();
  });
  el.addEventListener('pointercancel', () => { g = null; drawLayers(); }); el.addEventListener('keydown', e => { if (e.target.dataset.ln && (e.key === 'Enter' || e.key === 'Escape') && !e.isComposing) { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { naming = ''; drawLayers(); } else nameLayer(e.target); } }); el.addEventListener('focusout', e => { if (e.target.dataset.ln) nameLayer(e.target); });
}

const inkFirst = () => st.tab === 'pages' && ['pen', 'mark', 'rub'].includes(tool.t); // 펜을 쥐고 있을 때의 ⌘Z는 낙서를 되돌린다
new ResizeObserver(() => { if (st.tab === 'pages' && bd.clientWidth && !deed && world.querySelector('.pgc')) placeCards(); }).observe(bd);

/* 판을 그림 한 장으로: 화면에 놓인 카드를 자리와 글꼴 그대로 옮겨 그리고 그 위에 낙서를 얹는다 */
async function saveBoard() {
  const [a, b, c, d] = boundsOf(), m = 40, w = c - a + 2 * m, h = d - b + 2 * m, z = Math.min(2, 15000 / Math.max(w, h), Math.sqrt(12e7 / (w * h))), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = Math.round(w * z); cv.height = Math.round(h * z);
  const ox = (m - a) * z, oy = (m - b) * z; g.fillStyle = '#1e1e20'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(z, 0, 0, z, ox, oy); g.textBaseline = 'alphabetic'; for (const o of B.board) if (o.k === 'frame' && !o.hide) HKBoard.draw(g, o);
  for (const e of world.querySelectorAll('.pgc')) {
    const r = rects.get(e.dataset.part), base = e.getBoundingClientRect(), at = q => { const t = q.getBoundingClientRect(); return [r.x + (t.left - base.left) / eye.z, r.y + (t.top - base.top) / eye.z, t.width / eye.z, t.height / eye.z]; };
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 8); g.fill(); g.strokeStyle = '#00000024'; g.lineWidth = 1; g.stroke();
    for (const q of e.querySelectorAll('#pgmap button,textarea')) { g.fillStyle = getComputedStyle(q).backgroundColor; g.beginPath(); g.roundRect(...at(q), q.tagName === 'TEXTAREA' ? 10 : 6); g.fill(); }
    const p = B.parts.find(x => x.id === e.dataset.part), box = e.querySelector('.cells'); if (p && box) { const [x, y] = at(box); g.font = '10px sans-serif'; for (const q of cellsOf(p).list) { g.fillStyle = `rgba(74,74,82,${.05 + q.k * .035})`; g.fillRect(x + q.x + .5, y + q.y + .5, q.w - 1, q.h - 1); g.strokeStyle = '#1b1b1d47'; g.strokeRect(x + q.x + .5, y + q.y + .5, q.w - 1, q.h - 1); g.fillStyle = '#8a8a90'; g.textAlign = 'center'; g.fillText(pageName(q.i), x + q.x + q.w / 2, y + q.y + q.h + 12); g.textAlign = 'left'; g.fillStyle = '#1b1b1d'; if (q.name) g.fillText(q.name.length > 6 ? q.name.slice(0, 6) + '…' : q.name, x + q.x + 5, y + q.y + 14); } }
    for (const q of e.querySelectorAll('h3,small,b,input,textarea')) {
      const text = q.type === 'number' ? (q.value || q.placeholder) + '쪽' : q.value || (q.tagName === 'INPUT' && q.placeholder) || (q.value === '' ? '' : q.textContent); if (!text) continue; const cs = getComputedStyle(q), [x, y, qw, qh] = at(q), pad = parseFloat(cs.paddingLeft) || 0, fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs * 1.4, room = qw - 2 * pad; g.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`; g.fillStyle = cs.color; const right = cs.textAlign === 'right' || cs.textAlign === 'end', lines = [];
      if (q.tagName === 'TEXTAREA') for (const l of text.split('\n')) { let s = ''; for (const ch of l) { if (s && g.measureText(s + ch).width > room) { lines.push(s); s = ch; } else s += ch; } lines.push(s); } else { let s = text; if (g.measureText(s).width > room + 2) { while (s.length > 1 && g.measureText(s + '…').width > room) s = s.slice(0, -1); s += '…'; } lines.push(s); }
      const top = q.tagName === 'TEXTAREA' ? y + parseFloat(cs.paddingTop) : y + (qh - lh) / 2; lines.forEach((s, i) => g.fillText(s, right ? x + qw - pad - g.measureText(s).width : x + pad, top + i * lh + lh / 2 + fs * .35));
    }
  }
  for (const o of B.board) if (o.k !== 'frame' && !o.hide) HKBoard.draw(g, o, wordInk(o.f));
  for (const [k, art] of arts) {
    const o = homeOf(k), q = spanOf(k); if (!o || !q) continue; const l = document.createElement('canvas'), lw = (q[2] - q[0]) * o.s * z, lh = (q[3] - q[1]) * o.s * z; l.width = Math.ceil(lw); l.height = Math.ceil(lh); const y = l.getContext('2d'), zz = o.s * z; for (const s of art.s) stroke(y, zz, s, 0, -q[0] * zz, -q[1] * zz);
    if (isSheet(k)) { const u = document.createElement('canvas'); u.width = l.width; u.height = l.height; paintBg(u.getContext('2d'), zz, art.bg); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(u, ox + (o.x + q[0] * o.s) * z, oy + (o.y + q[1] * o.s) * z); } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l, ox + (o.x + q[0] * o.s) * z, oy + (o.y + q[1] * o.s) * z); g.setTransform(z, 0, 0, z, ox, oy);
  }
  const f = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (!f) return hint('그림이 너무 커서 만들지 못했습니다.');
  try { await saveFile(`${B.title.replace(/[\/\\:*?"<>|]+/g, '-')}_페이지네이션.png`, new Uint8Array(await f.arrayBuffer()), 'image/png'); } catch (err) { console.error(err); hint('그림을 저장하지 못했습니다.'); }
}
/* 쪽 칸 위의 낙서를 한 장에 모아 보기의 같은 쪽으로 옮겨 그린다. 흰 종이라 흰 펜은 검게 */
async function inkOver(sheet) {
  if (artsOf !== B.id) { const id = B.id, m = await readArts(B); if (artsOf !== id) { arts = m; artsOf = id; inkBack = []; inkFwd = []; } } const at = new Map(sheet.cells.map(c => [c.i, c])), z = Math.min(200 / 25.4, Math.sqrt(16e6 / (sheet.w * sheet.h))), cv = document.createElement('canvas'), g = cv.getContext('2d'); let any = false; cv.width = Math.round(sheet.w * z); cv.height = Math.round(sheet.h * z);
  for (const p of B.parts) { const a = arts.get(p.id + '~'); if (!a) continue; for (const q of cellsOf(p).list) { const c = at.get(q.i); if (!c) continue; const x = q.x + CELLX, y = q.y + CELLY, k = c.w / q.w * z, l = a.s.filter(s => { const b = spanStrokes([{ ...s, t: 'mark' }]); return b[0] < x + q.w && b[2] > x && b[1] < y + q.h && b[3] > y; }); if (!l.some(s => s.t !== 'rub')) continue; any = true;
    const t = document.createElement('canvas'); t.width = Math.ceil(c.w * z); t.height = Math.ceil(c.h * z); const u = t.getContext('2d'); for (const s of l) stroke(u, k, s.c === '#ffffff' ? { ...s, c: '#111111' } : s, 0, -x * k, -y * k); g.drawImage(t, c.x * z, c.y * z); } }
  if (!any) return null; const f = await new Promise(ok => cv.toBlob(ok, 'image/png')); return f && new Uint8Array(await f.arrayBuffer());
}
const CELLX = 22, CELLY = 64;

/* ---------- 펼쳐 보기 ----------
   조판이 끝난 책의 모든 펼침면을 줄지어 놓는다. 쪽 그림은 화면 가까이 온 것만 그린다 */
/* 한 쪽 위에 얹는 마스터의 글 상자와 안내선. 화면에만 보인다 */
function guideSvg(i, w, h) {
  const g = grid[i]; if (!g.own) return ''; const m = K.masterOf(B, g.own.item, g.own.k), R = sideOf(i) === 'R', frames = T.frames(m, sideOf(i), w), lines = (m.gd || []).filter(q => q.a === 'y' || m.mirror || q.s === (R ? 'R' : 'L')).map(q => { const v = q.a === 'x' && m.mirror && !R ? w - q.v : q.v; return q.a === 'x' ? `M${v} 0V${h}` : `M0 ${v}H${w}`; }).join('');
  return `<svg class="spg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${frames.map(f => `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="none" stroke="${PINK}" ${HAIR}/>`).join('')}${lines ? `<path d="${lines}" stroke="${PINK}" stroke-dasharray="3 3" ${HAIR}/>` : ''}<path d="M${w / 2 - 4} ${h / 2}h8M${w / 2} ${h / 2 - 4}v8" stroke="${PURPLE}" ${HAIR}/></svg>`;
}
const SV = HKSpreadView({ $, esc, K, get st() { return st; }, on: () => st.tab === 'spread' && !isCover() && grid.length > 0, spreads, size: () => firstPage(), grid: () => grid, picks: () => picks, setPicks: s => { picks = s; }, book: () => B, name: pageName, rtl: () => st.direction === 'rtl',
  full: i => !!grid[i].no && (!J.isSample || !!J.full[grid[i].no - 1]), guides: guideSvg, over: (i, w, h) => SL.page(i, w, h), slip: id => SL.open(id), thumb: async (no, px) => { const job0 = J, im = await thumb(no, px); return job0 === J ? [im, J.src[no - 1]] : []; }, move: to => movePicks(to), shift: k => act((k === 'ArrowLeft') !== (st.direction === 'rtl') ? 'prev' : 'next'), master: id => setMaster(id), keep: () => keep(),
  at: openAt,
  act: a => { const i = Math.min(...picks), w = grid[i]?.own; if (a === 'plate') { go2('body'); return openPage(i); } if (a === 'slip') return addInsert(Math.max(...picks) + 1); if (!w) return; if (a === 'text') { go2('text'); return openWriter(w.item.id); } if (a === 'master') { mid = K.masterOf(B, w.item, w.k).id; go2('master'); } if (a === 'over') enterOv(i, w); },
  sheet: (s, px) => sheetSvg(s, px), print: (S, say, dpi, done) => printSheets(S, say, dpi, done), pdf: async (S, tail) => saveFile(`${fileName(B.title)}_${tail}.pdf`, await outPdf(S), 'application/pdf') });
const drawSpreads = () => SV.draw(), drawSpBar = () => SV.bar();

/* ---------- 구성안 탭 ---------- */
const opt = (l, v) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('');
const hintPages = it => it.text ? K.pagesOf(B, { ...it, pages: '' }) : +it.chars ? `어림 ${Math.ceil(it.chars / B.perPage)}` : '–';
function drawText() {
  document.body.toggleAttribute('data-writing', !!writing); syncRadios(); $('listview').hidden = !!writing; $('writer').hidden = !writing; if (writing) return drawWriter();
  $('perPage').value = B.perPage;
  $('text').innerHTML = B.parts.map((p, pi) => `<section class="tb" data-part="${p.id}"><div class="th"><input data-f="name" value="${esc(p.name)}" placeholder="묶음 이름" aria-label="묶음 이름"><small>${K.partPages(B, p)}쪽</small><button type="button" data-do="up" aria-label="묶음 위로"${pi ? '' : ' disabled'}>↑</button><button type="button" data-do="down" aria-label="묶음 아래로"${pi < B.parts.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-do="del" aria-label="묶음 지우기">×</button></div>
  <table><thead><tr><th class="c0">종류</th><th>이름</th><th class="cn">글자 수</th><th class="cn">쪽수</th><th class="cw">담당</th><th class="cd">마감</th><th class="cs">진행</th><th class="cx cxx"><span class="vh">옮기기와 지우기</span></th></tr></thead><tbody>${p.items.map(it => `<tr data-i="${it.id}"${it.id === sel ? ' class="on"' : ''}>
    <td><span class="grab" draggable="true" title="끌어서 순서 바꾸기">⠿</span><select data-f="type" aria-label="종류">${opt(Object.entries(K.TYPES).map(([k, [, n]]) => [k, n]), it.type)}</select></td>
    <td><input data-f="name" value="${esc(it.name)}" placeholder="이름" aria-label="이름"></td>
    <td>${it.text ? `<button type="button" class="len" data-do="write">${it.text.length.toLocaleString()}</button>` : `<input data-f="chars" type="number" min="0" inputmode="numeric" value="${it.chars}" placeholder="–" aria-label="글자 수">`}</td>
    <td><input data-f="pages" type="number" min="0" inputmode="numeric" value="${it.pages}" placeholder="${hintPages(it)}" aria-label="쪽수"></td>
    <td><input data-f="who" value="${esc(it.who)}" placeholder="–" aria-label="담당"></td>
    <td><input data-f="due" type="date" value="${it.due}" aria-label="마감"></td>
    <td><select data-f="status" class="step s${it.status}" aria-label="진행">${opt(K.STATUS.map((s, k) => [k, s]), it.status)}</select></td>
    <td class="mv"><button type="button" data-do="write" class="wr" aria-label="글 쓰기">글</button><button type="button" data-do="up" aria-label="위로">↑</button><button type="button" data-do="down" aria-label="아래로">↓</button><button type="button" data-do="del" aria-label="지우기">×</button></td></tr>`).join('')}</tbody></table>
  <button type="button" class="add" data-do="add">+ 원고 추가</button></section>`).join('') + '<button type="button" class="add big" data-do="part">+ 장 추가</button>';
}
const markRow = () => document.querySelectorAll('#text tr[data-i]').forEach(r => r.classList.toggle('on', r.dataset.i === sel));
/* 적는 동안 초점을 잃지 않게, 표를 다시 그리지 않고 바뀐 숫자만 고친다 */
function patchText() {
  document.querySelectorAll('#text .tb').forEach(s => { const p = B.parts.find(p => p.id === s.dataset.part); s.querySelector('.th small').textContent = K.partPages(B, p) + '쪽'; });
  document.querySelectorAll('#text tr[data-i]').forEach(r => { const it = itemOf(r.dataset.i); r.querySelector('[data-f=pages]').placeholder = hintPages(it); r.querySelector('[data-f=status]').className = `step s${it.status}`; });
}
$('text').addEventListener('change', e => {
  const f = e.target.dataset.f, tr = e.target.closest('tr[data-i]'), v = e.target.value;
  if (!f) return; e.stopPropagation();
  if (!tr) B.parts.find(p => p.id === e.target.closest('.tb').dataset.part).name = v;
  else { const it = itemOf(tr.dataset.i); it[f] = f === 'status' ? +v : f === 'pages' || f === 'chars' ? (v === '' ? '' : Math.min(f === 'pages' ? 5000 : 3e6, Math.max(0, Math.round(+v)))) : v; if (f === 'pages' || f === 'chars') e.target.value = it[f]; }
  patchText(); refresh();
});
$('text').addEventListener('focusin', e => { if (writing) return; const id = e.target.closest('tr[data-i]')?.dataset.i; if (id && id !== sel) { sel = id; markRow(); drawList(); } });
$('text').addEventListener('click', e => {
  const act = e.target.closest('[data-do]')?.dataset.do; if (!act) return;
  const id = e.target.closest('tr[data-i]')?.dataset.i, pi = B.parts.findIndex(p => p.id === e.target.closest('.tb')?.dataset.part), p = B.parts[pi];
  let focus; if (act === 'write') return openWriter(id);
  if (/up|down/.test(act)) K.loosen(B, id ? [id] : p.items.map(i => i.id));
  if (act === 'part') { const n = K.part(`${B.parts.filter(q => /^\d+장/.test(q.name)).length + 1}장`, [K.item('title', '', 2)]), last = B.parts.at(-1); B.parts.splice(B.parts.length - (last?.items.every(i => i.type === 'back') && last.items.length ? 1 : 0), 0, n); focus = sel = n.items[0].id; }
  else if (act === 'add') { const n = K.item(p.items.at(-1)?.type === 'title' ? 'text' : p.items.at(-1)?.type || 'text', ''); p.items.push(n); focus = sel = n.id; }
  else if (!id) { if (act === 'del') B.parts.splice(pi, 1); else { const to = pi + (act === 'up' ? -1 : 1); [B.parts[pi], B.parts[to]] = [B.parts[to], B.parts[pi]]; } }
  else {
    const k = p.items.findIndex(i => i.id === id), it = p.items[k], d = act === 'up' ? -1 : 1;
    if (act === 'del') p.items.splice(k, 1);
    else if (p.items[k + d]) [p.items[k], p.items[k + d]] = [p.items[k + d], it];
    else if (B.parts[pi + d]) { p.items.splice(k, 1); d < 0 ? B.parts[pi + d].items.push(it) : B.parts[pi + d].items.unshift(it); }
  }
  if (act === 'del') hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.');
  drawText(); refresh();
  if (focus) document.querySelector(`#text tr[data-i="${focus}"] [data-f=name]`)?.focus();
  else if (id && act !== 'del') document.querySelector(`#text tr[data-i="${id}"] [data-do=${act}]`)?.focus();
});
let drag = null;
$('text').addEventListener('dragstart', e => { const r = e.target.closest?.('tr[data-i]'); if (!r) return; drag = r.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); e.dataTransfer.setDragImage(r, 10, 10); });
$('text').addEventListener('dragover', e => { if (!drag) return; document.querySelectorAll('.here').forEach(x => x.classList.remove('here')); (e.target.closest('tr[data-i]') || e.target.closest('.tb'))?.classList.add('here'); });
addEventListener('dragend', () => { drag = null; document.querySelectorAll('.here').forEach(x => x.classList.remove('here')); });
$('text').addEventListener('drop', e => {
  if (!drag) return; e.preventDefault(); e.stopPropagation();
  const to = e.target.closest('tr[data-i]')?.dataset.i, box = B.parts.find(p => p.id === e.target.closest('.tb')?.dataset.part); if (!box || to === drag) return;
  K.loosen(B, [drag]); const from = partOf(drag), it = itemOf(drag); from.items.splice(from.items.indexOf(it), 1);
  if (to) box.items.splice(box.items.findIndex(i => i.id === to), 0, it); else box.items.push(it);
  sel = it.id; drawText(); refresh();
});

/* ---------- 일정 탭 ---------- */
function drawPlan() {
  const sc = K.schedule(B), t = today();
  $('due').value = B.due; $('off').value = B.off;
  const dues = B.parts.flatMap(p => p.items).filter(i => K.valid(i.due)).sort((a, b) => a.due < b.due ? -1 : 1);
  drawTime(sc, dues, t); $('bystages').hidden = !sc.length;
  if (!sc.length) { $('stages').innerHTML = ''; if (popped && !dues.some(i => i.id === popped)) closePop(); return; } // 납품일이 없어도 달력과 원고 마감은 보인다
  $('stages').innerHTML = `<table><thead><tr><th class="cc">끝</th><th>단계</th><th class="cn">작업일</th><th class="cd">마감</th><th class="cn">남은 날</th><th class="cx"></th></tr></thead><tbody>${sc.map((s, i) => { const last = i === sc.length - 1; return `<tr data-t="${s.stage.id}" class="${s.stage.done ? 'dn' : s.end < t ? 'late' : ''}">
    <td><input type="checkbox" data-f="done"${s.stage.done ? ' checked' : ''} aria-label="${esc(s.stage.name)} 끝냄"></td><td><input data-f="name" value="${esc(s.stage.name)}" aria-label="단계 이름"></td><td><input data-f="days" type="number" min="0" inputmode="numeric" value="${s.days}" aria-label="작업일"></td>
    <td>${last ? `<span class="fx">${K.short(s.end)}</span>` : `<input data-f="date" type="date" value="${s.end}" aria-label="마감"${s.pinned ? ' class="pinned"' : ''}>${s.pinned ? '<button type="button" class="back" data-do="auto">자동으로</button>' : ''}`}</td><td class="r">${s.stage.done ? '끝' : K.dday(t, s.end)}</td><td class="mv">${last ? '' : '<button type="button" data-do="ins" aria-label="아래에 단계 추가">+</button><button type="button" data-do="del" aria-label="단계 지우기">×</button>'}</td></tr>`; }).join('')}</tbody></table>`;
}
/* ---------- 타임라인 ----------
   하루가 한 칸인 가로 달력. 막대를 끌면 날짜가 옮겨 가고, 양 끝을 끌면 시작일과 마감일이 바뀐다 */
const SPANS = { week: ['주', 64], month: ['월', 34], quarter: ['분기', 12] };
let tl = null, slide = null, popped = null; // tl: 그려 둔 달력 { lo, n, dw, rows }, slide: 끄는 중인 막대, popped: 열어 둔 일정
const dayAt = x => K.add(tl.lo, Math.floor(x / tl.dw)), midDay = () => tl ? dayAt($('tl').scrollLeft + $('tl').clientWidth / 2) : today();
function showDay(d, at = .12, smooth) { if (!tl) return; $('tl').scrollTo({ left: (K.diff(tl.lo, d) + .5) * tl.dw - $('tl').clientWidth * at, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' }); }
/* 처음 열 때는 오늘을 보여 주고, 거기서 막대가 하나도 안 보이면 다음 일정으로 간다 */
function showNear(t) { showDay(t); const T0 = $('tl'), a = dayAt(T0.scrollLeft), b = dayAt(T0.scrollLeft + T0.clientWidth - tl.dw), l = tl.rows; if (!l.length || l.some(r => r.start <= b && r.end >= a)) return; const next = l.filter(r => r.start > b).map(r => r.start).sort()[0], last = l.map(r => r.start).sort().at(-1); showDay(next || last); }
const nameWide = (() => { const c = document.createElement('canvas').getContext('2d'); return t => { c.font = `600 12px ${getComputedStyle(document.body).fontFamily}`; return c.measureText(t).width; }; })();
const ring = v => `<i class="ring" style="--p:${v * 25}%"></i>`, stepOf = r => r.stage ? r.stage.step : r.item.status + 1, STEPS = ['시작 전', '1/4', '2/4', '3/4', '완료'];
function drawTime(sc, dues, t) {
  const rows = [...sc.map((s, i) => ({ id: s.stage.id, stage: s.stage, name: s.stage.name, color: s.stage.color, start: s.start, end: s.end, pinned: s.pinned, last: i === sc.length - 1 })),
    ...dues.map(i => ({ id: i.id, item: i, name: i.name || '이름 없음', color: i.color, start: K.valid(i.from) && i.from <= i.due ? i.from : i.due, end: i.due }))];
  const dw = SPANS[st.span]?.[1] || 34, all = [t, ...rows.flatMap(r => [r.start, r.end])].sort(), first = !tl || tl.book !== B.id || !tl.steps && sc.length > 0, old = first ? 0 : K.diff(tl.lo, t) * tl.dw - $('tl').scrollLeft;
  const lo = K.add(all[0], -45).slice(0, 8) + '01', n = K.diff(lo, all.at(-1)) + 90, off = K.extra(B.off), W = n * dw, days = Array.from({ length: n }, (_, i) => K.add(lo, i)), x = d => K.diff(lo, d) * dw;
  tl = { lo, n, dw, rows, book: B.id, steps: sc.length };
  const months = days.filter((d, i) => !i || d.endsWith('-01')), every = st.span === 'quarter' ? 7 : 1, mon = d => new Date(d + 'T00:00:00Z').getUTCDay() === 1;
  const bar = r => { const v = stepOf(r), w = (K.diff(r.start, r.end) + 1) * dw, say = `${r.name}, ${K.short(r.start)}부터 ${K.short(r.end)}까지, ${STEPS[v]}`;
    return `<div class="tr" data-r="${r.id}"><div class="tb0 c-${r.color?.[0] === '#' ? 'own' : r.color || 'none'}${v === 4 ? ' done' : ''}${w < 30 ? ' thin' : w < nameWide(r.name) + 38 ? ' out' : ''}" data-bar="${r.id}" style="left:${x(r.start)}px;width:${w}px;--gap:${w - 18}px${r.color?.[0] === '#' ? `;--c:${r.color}` : ''}" role="group" aria-label="${esc(say)}"><i class="eg l" data-edge="l"></i><span class="tn"><button type="button" class="rb" data-step="${r.id}" title="진행: ${STEPS[v]}. 누르면 한 칸씩 채웁니다" aria-label="${esc(r.name)} 진행 ${STEPS[v]}">${ring(v)}</button><button type="button" class="tnm" data-open="${r.id}">${esc(r.name)}</button></span><i class="eg r" data-edge="r"></i></div><button type="button" class="jump" data-jump="${r.id}" hidden></button></div>`; };
  $('gantt').innerHTML = `<div class="tbar"><b id="tmon"></b>${sc.length ? `<label class="tgl"><input type="checkbox" id="together"${st.together ? ' checked' : ''}>앞 단계도 함께 옮기기</label>` : ''}${sc.some(s => s.pinned) ? '<button type="button" class="chip" data-tl="auto">모두 자동 날짜로</button>' : ''}<select id="span" aria-label="타임라인 간격">${opt(Object.entries(SPANS).map(([k, [n]]) => [k, n]), st.span)}</select><button type="button" class="round" data-tl="prev" aria-label="앞으로 넘기기">‹</button><button type="button" class="chip" data-tl="today">오늘</button><button type="button" class="round" data-tl="next" aria-label="뒤로 넘기기">›</button></div>
  <div id="tl" tabindex="-1"><div class="tw ${st.span}" style="width:${W}px;--dw:${dw}px"><div class="thd"><div class="tm">${months.map((d, i) => `<span style="left:${x(d)}px;width:${(months[i + 1] ? x(months[i + 1]) : W) - x(d)}px"><em>${+d.slice(5, 7) === 1 || !i ? `${d.slice(0, 4)}년 ` : ''}${+d.slice(5, 7)}월</em></span>`).join('')}</div><div class="td">${days.map((d, i) => every === 1 || mon(d) ? `<span class="${d === t ? 'now' : K.works(d, off) ? '' : 'off'}" style="left:${i * dw}px">${+d.slice(8)}</span>` : '').join('')}</div></div>
  <div class="tg">${days.map((d, i) => K.works(d, off) ? '' : `<i class="off" style="left:${i * dw}px"></i>`).join('')}${months.slice(1).map(d => `<i class="ml" style="left:${x(d)}px"></i>`).join('')}<i class="nl" style="left:${x(t) + dw / 2}px"></i>${rows.map(r => (r.item === dues[0] && dues.length ? '<div class="tr tt0"><span>원고 마감</span></div>' : '') + bar(r)).join('')}${sc.length ? '<div class="tr"><button type="button" class="tadd" data-tl="add">+ 새 일정</button></div>' : ''}</div></div></div>${sc.length ? '' : '<div class="nodue"><p>납품일을 정하면 단계별 일정이 여기에 놓입니다.</p><button type="button" class="chip" data-tl="due">납품일 정하기</button></div>'}`;
  if (!$('tl').clientWidth) { tl.book = ''; return; } // 다른 탭에 있을 때는 자리를 잡을 수 없으니 열릴 때 다시
  $('tl').onscroll = follow; if (first) showNear(t); else $('tl').scrollLeft = K.diff(lo, t) * dw - old; follow();
}
/* 화면 밖에 있는 막대는 그쪽 끝에 이름을 띄워 누르면 찾아가게 한다 */
function follow() {
  const T0 = $('tl'); if (!T0 || !tl) return; const a = T0.scrollLeft, b = a + T0.clientWidth, d = dayAt(a + tl.dw / 2); $('tmon').textContent = `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월`;
  for (const r of tl.rows) { const el = T0.querySelector(`[data-jump="${r.id}"]`), l = K.diff(tl.lo, r.start) * tl.dw, e = (K.diff(tl.lo, r.end) + 1) * tl.dw, left = e < a + 24, right = l > b - 24; el.hidden = !left && !right; if (el.hidden) continue;
    el.textContent = left ? `← ${r.name}` : `${r.name} →`; el.className = `jump ${left ? 'l' : 'r'}`; el.style.left = left ? `${a + 8}px` : `${b - 8}px`; }
}
const rowOf = i => tl?.rows.find(r => r.id === i);
/* 새 날짜를 책에 적는다 */
function putDates(r, start, end) { if (r.stage) K.place(B, r.stage, start, end, st.together); else { r.item.from = start === end ? '' : start; r.item.due = end; } drawPlan(); refresh(); if (popped) openPop(popped); }
function cycle(r, v) { if (r.stage) K.setStep(r.stage, v ?? (r.stage.step + 1) % 5); else r.item.status = v === undefined ? (r.item.status + 1) % 4 : v - 1; drawPlan(); refresh(); if (popped) openPop(popped); }
function moved(g, dx) { const { r, edge } = g, by = Math.round(dx / tl.dw); let a = edge === 'r' ? r.start : K.add(r.start, by), b = edge === 'l' ? r.end : K.add(r.end, by); if (a > b) { if (edge === 'l') a = b; else b = a; } return [a, b]; }
function slideTo() {
  const g = slide, dx = g.px + $('tl').scrollLeft - g.x; if (!g.on && Math.abs(dx) < 4) return; g.on = true; closePop(); [g.a, g.b] = moved(g, dx);
  g.el.classList.add('drag'); g.el.style.left = `${K.diff(tl.lo, g.a) * tl.dw}px`; g.el.style.width = `${(K.diff(g.a, g.b) + 1) * tl.dw}px`; g.el.dataset.when = g.a === g.b ? K.short(g.a) : `${K.short(g.a)} – ${K.short(g.b)}`;
}
function endSlide(ok) { const g = slide; if (!g) return; slide = null; clearInterval(g.t); if (!g.on) return; justSlid = true; setTimeout(() => { justSlid = false; }); if (ok && (g.a !== g.r.start || g.b !== g.r.end)) putDates(g.r, g.a, g.b); else drawPlan(); }
let justSlid = false;
$('gantt').addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-bar]'); if (!el || e.button) return; const r = rowOf(el.dataset.bar);
  slide = { r, el, edge: e.target.dataset.edge || '', px: e.clientX, x: e.clientX + $('tl').scrollLeft, a: r.start, b: r.end, id: e.pointerId };
  // 끝에 닿으면 달력이 저절로 넘어간다
  slide.t = setInterval(() => { const g = slide, q = $('tl').getBoundingClientRect(); if (!g?.on) return; const v = g.px < q.left + 36 ? -1 : g.px > q.right - 36 ? 1 : 0; if (v) { $('tl').scrollLeft += v * 9; slideTo(); } }, 16);
});
addEventListener('pointermove', e => { if (!slide || e.pointerId !== slide.id) return; slide.px = e.clientX; slideTo(); });
addEventListener('pointerup', () => endSlide(true)); addEventListener('pointercancel', () => endSlide(false));
$('gantt').addEventListener('click', e => {
  if (justSlid) return; const b = e.target.closest('button'), d = b?.dataset || {};
  if (d.step) return cycle(rowOf(d.step)); if (d.jump) { const r = rowOf(d.jump); return showDay(r.start, .3, true); }
  if (d.tl === 'due') { $('due').focus(); try { $('due').showPicker(); } catch { } return; }
  if (d.tl === 'today') return showDay(today(), .12, true); if (d.tl === 'prev' || d.tl === 'next') return $('tl').scrollBy({ left: (d.tl === 'prev' ? -1 : 1) * $('tl').clientWidth * .7, behavior: 'smooth' });
  if (d.tl === 'auto') { K.autoDates(B.stages); drawPlan(); refresh(); return hint('납품일에서 거꾸로 센 날짜로 되돌렸습니다.'); }
  if (d.tl === 'add') { const a = dayAt($('tl').scrollLeft + $('tl').clientWidth * .3), t = K.addStage(B, '새 일정', a, K.add(a, 4)); drawPlan(); refresh(); openPop(t.id); $('pop').querySelector('.pn').select(); return; }
  const bar = e.target.closest('[data-bar]'); if (bar) openPop(bar.dataset.bar);
});
$('gantt').addEventListener('keydown', e => {
  if (e.key === 'Escape' && slide) { e.stopPropagation(); return endSlide(false); } const i = e.target.dataset?.open, v = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!i || !v) return; e.preventDefault(); e.stopPropagation();
  const r = rowOf(i), end = K.add(r.end, v); if (e.shiftKey && end < r.start) return; putDates(r, e.shiftKey ? r.start : K.add(r.start, v), end); document.querySelector(`[data-open="${i}"]`)?.focus();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && slide) endSlide(false); else if (e.key === 'Escape' && popped) { const i = popped; closePop(); document.querySelector(`[data-open="${i}"]`)?.focus(); } });
/* 막대를 누르면 나오는 작은 창: 이름, 진행, 색, 날짜 */
function closePop() { popped = null; $('pop').hidden = true; }
function openPop(i) {
  const r = rowOf(i); if (!r) return closePop(); const same = popped === i, focus = same && document.activeElement?.dataset?.p; popped = i; const v = stepOf(r);
  $('pop').innerHTML = `<input class="pn" data-p="name" maxlength="100" value="${esc(r.name)}" aria-label="일정 이름"><div class="ps" role="group" aria-label="진행">${STEPS.map((n, k) => r.item && !k ? '' : `<button type="button" data-p="s${k}" aria-pressed="${k === v}">${ring(k)}${r.item ? K.STATUS[k - 1] : n}</button>`).join('')}</div>
  <div class="pc" role="group" aria-label="색">${K.COLORS.map(([c, n]) => `<button type="button" data-p="c${c}" class="c-${c || 'none'}" aria-pressed="${c === (r.color || '')}" aria-label="${n}" title="${n}"></button>`).join('')}<button type="button" class="pm" data-p="more" aria-pressed="${r.color?.[0] === '#'}" aria-label="다른 색 고르기" title="다른 색 고르기"></button></div>
  <div class="pd"><label>시작<input type="date" data-p="start" value="${r.start}"></label><label>마감<input type="date" data-p="end" value="${r.end}"></label></div><p class="note">${v === 4 ? '끝난 일정입니다.' : `마감까지 ${K.dday(today(), r.end)}`.replace('마감까지 오늘', '오늘 마감입니다').replace(/마감까지 (\d+)일 지남/, '마감이 $1일 지났습니다')}</p>
  <div class="pe">${r.stage ? `${r.pinned ? '<button type="button" class="link" data-p="auto">자동 날짜로</button>' : ''}${r.last ? '' : '<button type="button" class="link" data-p="del">일정 지우기</button>'}` : '<button type="button" class="link" data-p="nodate">원고 마감 비우기</button>'}<button type="button" class="chip" data-p="close">닫기</button></div>`;
  $('pop').hidden = false; const q = document.querySelector(`[data-bar="${i}"]`).getBoundingClientRect(), w = $('tl').getBoundingClientRect(), P = $('pop');
  P.style.left = `${Math.max(8, Math.min(innerWidth - P.offsetWidth - 8, Math.max(q.left, w.left + 8)))}px`; P.style.top = `${q.bottom + 8 + P.offsetHeight > innerHeight - 8 ? Math.max(8, q.top - P.offsetHeight - 8) : q.bottom + 8}px`;
  if (focus) P.querySelector(`[data-p="${focus}"]`)?.focus();
}
$('pop').addEventListener('click', e => {
  const p = e.target.closest('button')?.dataset.p, r = rowOf(popped); if (!p || !r) return;
  if (p === 'more') return pickColor(e.target, r.color, { dark: true, input: c => { (r.stage || r.item).color = c; drawPlan(); }, done: () => { drawPlan(); refresh(); if (popped) openPop(popped); } }); // 막대 위 글자는 늘 검정이라 검은 글자가 읽히는 밝기까지만 고를 수 있다
  if (p === 'close') return closePop(); if (/^s\d$/.test(p)) return cycle(r, +p[1]);
  if (p[0] === 'c') (r.stage || r.item).color = p.slice(1);
  if (p === 'auto') K.autoDates([r.stage]);
  if (p === 'nodate') { r.item.due = r.item.from = ''; closePop(); }
  if (p === 'del') { const keepAt = tl.rows.filter(q => q.stage && q !== r); B.stages.splice(B.stages.indexOf(r.stage), 1); for (const q of keepAt.reverse()) { const n = K.schedule(B).find(o => o.stage === q.stage); if (n.start !== q.start || n.end !== q.end) { q.stage.start = q.start; if (!q.last) q.stage.date = q.end; } } closePop(); hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); }
  drawPlan(); refresh(); if (popped) openPop(popped);
});
$('pop').addEventListener('change', e => {
  e.stopPropagation(); const p = e.target.dataset.p, v = e.target.value, r = rowOf(popped); if (!r) return;
  if (p === 'name') { (r.stage || r.item).name = v.trim() || '이름 없음'; drawPlan(); refresh(); return openPop(popped); }
  if (!K.valid(v)) return openPop(popped); putDates(r, p === 'start' ? v : v < r.start ? v : r.start, p === 'end' ? v : v > r.end ? v : r.end);
});
document.addEventListener('pointerdown', e => { if (popped && !e.target.closest('#pop,#hkpick,#gantt [data-bar]')) { if ($('pop').contains(document.activeElement)) document.activeElement.blur(); closePop(); } });

/* 다시 그린 뒤에도 같은 칸에 초점이 남게 */
function redrawPlan() { const a = document.activeElement, id = a?.closest?.('tr[data-t]')?.dataset.t, f = a?.dataset?.f; drawPlan(); if (id && f) document.querySelector(`#stages tr[data-t="${id}"] [data-f=${f}]`)?.focus(); }
$('plan').addEventListener('change', e => {
  const t = e.target, f = t.dataset.f; e.stopPropagation();
  if (t.id === 'together') { st.together = t.checked; return keep(); }
  if (t.id === 'span') { const d = midDay(); st.span = t.value; keep(); drawPlan(); return showDay(d, .5); }
  if (t.id === 'due') { B.due = t.value; if (B.stages.length) B.stages.at(-1).start = ''; } else if (t.id === 'off') B.off = t.value;
  else if (f) { const s = B.stages.find(s => s.id === t.closest('tr').dataset.t); if (f === 'done') K.setStep(s, t.checked ? 4 : 0); else if (f === 'days') { s.days = Math.min(999, Math.max(0, Math.round(+t.value) || 0)); s.start = ''; } else { s[f] = t.value; if (f === 'date') s.start = ''; } }
  setTimeout(() => { redrawPlan(); refresh(); });
});
$('stages').addEventListener('click', e => {
  const act = e.target.dataset?.do; if (!act) return;
  const k = B.stages.findIndex(s => s.id === e.target.closest('tr').dataset.t);
  if (act === 'auto') K.autoDates([B.stages[k]]); else if (act === 'del') { B.stages.splice(k, 1); hint('지웠습니다. 위의 되돌리기 단추로 살릴 수 있습니다.'); } else B.stages.splice(k + 1, 0, { id: K.id(), name: '새 단계', days: 3, date: '', start: '', step: 0, color: '', done: false });
  drawPlan(); refresh();
});

/* ---------- 판형 ---------- */
const sizeOpts = v => K.SIZE_GROUPS.map(([g, l]) => `<optgroup label="${g}">${opt(l.map(([n, w, h]) => [`${w}x${h}`, `${n} ${w}×${h}`]), v)}</optgroup>`).join('');
$('size').innerHTML = `<option value="">직접 입력</option>${sizeOpts('')}`;
/* 목록은 세로로 세운 크기이고, 가로로 눕힌 판형도 같은 이름으로 알아본다 */
function drawTrim() {
  const v = `${Math.min(B.w, B.h)}x${Math.max(B.w, B.h)}`, wide = B.w > B.h; $('size').value = K.SIZES.some(s => `${s[1]}x${s[2]}` === v) ? v : ''; $('tw').value = B.w; $('th').value = B.h;
  $('turn').textContent = wide ? '가로' : '세로'; $('turn').title = wide ? '세로로 세우기' : '가로로 눕히기'; $('turn').setAttribute('aria-label', `지금 ${wide ? '가로' : '세로'} 방향, ${$('turn').title}`); $('turn').disabled = B.w === B.h;
}
$('turn').onclick = () => { K.resize(B, B.h, B.w); drawTrim(); refresh(); };

/* ---------- 화면 전환 ---------- */
/* 글꼴에 없어 비어 나온 글자가 있으면 저장할 때도 알린다 */
const blanks = () => { if (!jobs.body.isSample) return ''; const l = [...new Set([...faces.values()].flatMap(f => [...f.missing]))]; return l.length ? ` 글꼴에 없는 글자 ${l.length}개(${l.slice(0, 5).join(' ')}${l.length > 5 ? ' …' : ''})는 비어 나옵니다. 점검 탭에서 자리를 볼 수 있습니다.` : ''; };
let hintT; const hint = t => { $('state').textContent = t; clearTimeout(hintT); hintT = setTimeout(() => { if ($('state').textContent === t) $('state').textContent = ''; }, 6000); };
function drawAll() {
  if (document.activeElement !== $('title')) $('title').value = B.title;
  document.title = `${B.title} – 막판`;
  document.body.dataset.tab = st.tab; document.body.toggleAttribute('data-writing', st.tab === 'text' && !!writing); document.body.toggleAttribute('data-list', st.showList); $('listbtn').setAttribute('aria-pressed', st.showList); $('listbtn').hidden = !['body', 'cover', 'master'].includes(st.tab); widen();
  drawList(); drawOver(); drawChips();
}
const risoCoverOn = tab => tab === 'cover' || (tab === 'riso' && riso.cover);
function go2(tab, focus) {
  if (ov && tab !== 'master') endOv();
  DR.flush(); if (tab !== 'plan') closePop(); st.tab = tab; J = risoCoverOn(tab) ? jobs.cover : jobs.body; update();
  if (tab === 'text') { drawText(); if (focus) openItem(focus); } if (tab === 'plan') drawPlan();
  if (tab === 'draft') DR.draw(); if (tab === 'master') drawMaster(); photo.show();
  if (tab === 'body' && hasBook()) showSpread();
}
/* 원고 목록이나 판형이 바뀌면 빈 책을 다시 만들고 화면을 맞춘다 */
let turnNo = 0;
async function refresh(all) {
  const my = ++turnNo; keep(); drawAll();
  if (all) { drawText(); DR.draw(); drawPlan(); drawMaster(); }
  const now = jobs, b = now.body, c = now.cover, kb = planKey();
  try {
    if (b.isSample && b.key !== kb) { const d = await typeset(() => my === turnNo && jobs === now); if (!d) return; await load(d.bytes, '', b, kb, () => my === turnNo); if (my !== turnNo) return; b.sigs = d.sigs; b.full = d.full; b.draft = d.draft; setNotes = d.notes; if (HKToc.list(B).length) snap = freeze(); /* 저절로 바뀐 차례는 되돌리기에 따로 넣지 않는다 */ drawAll(); }
    const s = b.isSample ? B : H.splitSpreads(H.readSource(b.doc, null), st.shape, false).src[0], kc = cvKey(), tpl = cvOn();
    if (c.isSample && c.key !== kc) {
      let d, look, seat = null; const opts = cvOpts();
      if (tpl) { for (const f of tpl.need) await loadFace(f); ({ bytes: d, seat } = await HKCovers.pdf(PDFLib, tpl.id, opts)); look = (await HKCovers.pdf(PDFLib, tpl.id, opts, true)).bytes; } else d = await H.sampleCover(PDFLib, s.w, s.h);
      if (my !== turnNo || jobs !== now) return; await load(d, '', c, kc, () => my === turnNo, look); if (my !== turnNo) return; c.seat = seat;
    }
  } catch (e) { console.error(e); return; }
  const want = risoCoverOn(st.tab) ? c : b;
  if (want === c) { J = b; update(); } // 표지의 책등은 본문 쪽수를 보고 정한다
  J = want; update(); if (all === 'text') drawText(); if (writing && st.tab === 'text') { drawPages(); if (!$('pside').contains(document.activeElement)) drawProps(); }
  if (st.tab === 'text' && !writing) patchText(); if (st.tab === 'draft') DR.patch();
  if (st.tab === 'master' && !grab) { drawSpread(); drawMtext(); }
  photo.show();
}

/* ---------- 파일 ---------- */
async function load(bytes, name, W, key, still = () => true, look = bytes) { // look: 화면에만 쓰는 PDF. 인쇄용은 CMYK, 화면은 네온 그대로
  const d = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false }), src = H.readSource(d, null);
  if (!src.length) throw new Error('empty');
  const view = await pdfjsLib.getDocument({ data: look.slice(), isEvalSupported: false }).promise;
  if (!still()) { view.destroy(); return; }
  ++job; W.js?.destroy();
  Object.assign(W, { doc: d, js: view, name, isSample: !!key, key: key || '', thumbs: new Map(), sigs: null, seat: null, src, list: src.map((_, i) => i + 1), pl: null });
}
async function openBook(b) {
  if (vault && b !== B && store.books.includes(B) && kept.sign !== signNow()) { const was = B; Promise.resolve(keeping).then(() => backUp(was, true)); }
  ++job; for (const k in jobs) jobs[k].js?.destroy();
  jobs = { body: blank(), cover: blank() }; J = jobs.body; bind(b); snap = freeze(); undo = []; redo = []; sel = null; writing = null; near = ''; picks.clear(); mid = null;
  const mine = jobs;
  $('shelf').hidden = true; $('state').textContent = '';
  for (const k of ['body', 'cover']) {
    const f = await files('readonly', s => s.get(`${b.id}/${k}`)); if (jobs !== mine) return;
    if (f && k === 'cover' && b.sample === HKNalgae.SIGN && !f.look?.byteLength && f.name === '날개 표지.pdf') { f.look = await HKNalgae.cover(PDFLib, true).catch(() => null); await files('readwrite', s => s.put(f, `${b.id}/cover`)); if (jobs !== mine) return; } // 책 파일로 옮기면 화면용은 빠지므로 다시 만든다
    if (f) try { await load(new Uint8Array(f.bytes), f.name, mine[k], undefined, () => jobs === mine, f.look?.byteLength ? new Uint8Array(f.look) : undefined); } catch (e) { console.error(e); }
    if (jobs !== mine) return;
  }
  photo.tidy(); await refresh(true);
}
async function take(f) {
  if (!f) return;
  if (photo.isImage(f)) return photo.take([f]);
  if (/\.json$/i.test(f.name)) return bring(f);
  if (/\.(ttf|otf|ttc|otc|woff2?)$/i.test(f.name)) return addFont(f);
  if (/\.(ase|acb|aco|gpl|ai)$/i.test(f.name)) { $('shelf').hidden = true; if (st.tab !== 'spot') go2('spot'); return stock.bring([f]); }
  if (/\.(txt|md|docx|hwpx|hwp|doc|rtf|pages)$/i.test(f.name)) return bringText(f);
  if (!$('shelf').hidden) $('shelf').hidden = true;
  const W = st.tab === 'cover' ? jobs.cover : jobs.body, mine = jobs, id = B.id;
  if (st.tab !== 'cover' && st.tab !== 'body') go2('body');
  $('state').textContent = '파일을 읽는 중';
  try {
    const bytes = new Uint8Array(await f.arrayBuffer()), spare = bytes.slice().buffer; const was = W.isSample ? 0 : W.src.length; await load(bytes, f.name, W); if (jobs !== mine) return;
    W.cur = 0; W.pos = 0; picks.clear();
    if (W === jobs.cover) { st.cSlots = {}; st.cBleedIn = ''; if (st.cvUse === 'none') st.cvUse = 'own'; } else { if (was === W.src.length && (B.flow.pdf || B.flow.out.length)) hint('쪽 배열은 먼저 짠 그대로 두었습니다.'); else { B.flow.pdf = null; B.flow.out = []; } st.range = ''; st.srcBleed = ''; st.shape = 'auto'; }
    if ($('state').textContent === '파일을 읽는 중') $('state').textContent = ''; await refresh();
    const ok = await files('readwrite', s => s.put({ name: f.name, bytes: spare }, `${id}/${W === mine.cover ? 'cover' : 'body'}`));
    if (ok === null) hint('PDF가 커서 저장해 두지 못했습니다. 다음에 열 때 PDF를 다시 넣어 주세요.');
  } catch (e) { console.error(e); $('state').textContent = /encrypt/i.test(e.message) ? '암호나 편집 제한이 걸린 PDF입니다. 제한을 풀고 다시 넣어 주세요.' : '이 파일을 PDF로 읽지 못했습니다. 다시 내보낸 파일로 시도해 주세요.'; }
}
for (const b of document.querySelectorAll('[data-use]')) b.onclick = () => { st.cvUse = b.dataset.use; update(); };
$('file').onchange = e => { take(e.target.files[0]); e.target.value = ''; };
$('dropout').onclick = async () => { const k = isCover() ? 'cover' : 'body'; await files('readwrite', s => s.delete(`${B.id}/${k}`)); jobs[k].isSample = true; jobs[k].key = ''; jobs[k].cur = jobs[k].pos = 0; if (k === 'cover') st.cSlots = {}; else { st.range = ''; B.flow.pdf = null; B.flow.out = []; } picks.clear(); refresh(); };
const isFile = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', e => { e.preventDefault(); if (isFile(e)) document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); if (!isFile(e) || photo.drop(e)) return; const l = [...e.dataTransfer.files]; if (st.tab === 'draft' && l.every(f => /\.(txt|md|docx|hwpx|hwp|doc|rtf|pages)$/i.test(f.name))) return DR.bring(l); take(l[0]); });

/* 저장: 맥 앱, claude.ai, 브라우저가 저마다 다르다. 저장하지 않고 닫으면 false */
async function saveFile(filename, data, type) {
  filename = filename.replace(/[\/\\:*?"<>|]+/g, '-');
  if (window.harikomiApp) return harikomiApp.save(filename, data);
  const blob = new Blob([data], { type });
  if (window.claude?.use) { const dl = await claude.use('downloads'); if (!dl) throw new Error('nodl'); await dl.save({ filename, data: blob }); return true; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
/* 원고와 마스터로 만든 책을 인디자인 문서(IDML)로. 내장 글꼴은 문서 옆 'Document fonts' 폴더에 넣어 설치하지 않아도 보이게 한다 */
async function toInDesign() {
  flushText(); const s = $('state'), items = B.parts.flatMap(p => p.items);
  if (!items.some(i => i.text.trim()) && !HKPhoto.every(B).length) return hint('원고 탭에서 글을 넣으면 인디자인 파일로 내보낼 수 있습니다.');
  if (toInDesign.on) return; toInDesign.on = true; s.textContent = '인디자인 파일을 만드는 중';
  try {
    const book = B, { comps, A } = await flowText(() => true, true), fonts = new Map(), pack = [];
    for (const id of ['nm', ...usedFonts().keys()]) {
      const f = faces.get(id); if (!f || fonts.has(id)) continue; const nm = (a, b) => f.font.getName?.(a) || f.font[b];
      fonts.set(id, { family: nm('preferredFamily', 'familyName'), style: nm('preferredSubfamily', 'subfamilyName') || 'Regular', ps: f.font.postscriptName, cff: f.cff });
    }
    const pages = A.idx.map((q, i) => {
      const w = q ? K.owner(B, A.seq[q - 1]) : null, side = sideOf(i); if (!w) return { side };
      const m = K.masterOf(B, w.item, w.k); return { side, master: m, item: w.item.id, k: w.k, label: K.folio(B, i + 1), head: headOf(m, w), part: w.part.name, pics: (w.item.pics || []).filter(q => q.k === w.k).map(q => HKPhoto.turn(q, side, B.w)) };
    });
    { const UI = { '': 'GrassGreen', white: 'White', gray: 'Cyan', brown: 'Peach', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', purple: 'Purple', pink: 'Pink', red: 'Red' }; for (const m of B.marks) { const i = spots.get(m.t), k = kindOf(m).color, c = k?.[0] === '#' ? K.uiColor(k) : UI[k]; if (c && pages[i]) pages[i].color ||= c; } }
    const list = items.map(it => { const c = comps.get(it.id), tops = new Map(); c?.pages.forEach((p, k) => p.lines.forEach(l => { const t = `${k}:${l.f}`; if (!l.fn && !tops.has(t)) tops.set(t, l.size); })); return { id: it.id, name: it.name, text: it.text, ps: it.ps, ...HKRich.opts(B, it), starts: c?.starts, tops }; });
    const data = { w: B.w, h: B.h, title: B.title, rtl: st.direction === 'rtl', masters: B.masters.map(m => ({ ...m, letter: K.letter(B, m) })), styles: K.styles(B), cstyles: B.cstyles, fonts, pages, items: list, photo: await photo.base64(), capOf: (q, m) => HKPhoto.caption(q, m, faceOf), spots: await spotUI.plates() };
    data.pages.forEach(p => { if (p.master) p.master = data.masters.find(m => m.id === p.master.id); });
    const name = book.title.replace(/[\/\\:*?"<>|]+/g, '-').trim() || '책'; pack.push([`${name}/${name}.idml`, HKIdml.build(data)]);
    if (B.marks.length || B.inserts.length) pack.push([`${name}/가공 목록.txt`, '\ufeff' + fxText()]);
    const live = new Set(usedFonts().keys()); for (const [id, , file] of BUILTIN) if (live.has(id)) pack.push([`${name}/Document fonts/${file}`, faces.get(id).bytes]);
    const ok = await saveFile(`${name}_인디자인.zip`, HKIdml.zip(pack), 'application/zip');
    s.textContent = ''; const plates = HKSpot.platesOf(data.spots).map(k => k.name), lost = HKSpot.warn(B.stock?.spots || [], B.stock?.way);
    if (ok) hint(`인디자인 파일을 저장했습니다. 압축을 풀고 안에 있는 idml 파일을 인디자인에서 열어 주세요.${plates.length ? ` 별색 견본: ${plates.join(', ')}.` : ''}${lost.length ? ' ' + lost[0].replace('PDF에', '인디자인 파일에') : ''}`);
  } catch (e) { console.error(e); s.textContent = ''; hint('인디자인 파일을 만들지 못했습니다.'); } finally { toInDesign.on = false; }
}
/* 책 하나를 파일 하나로: 원고와 설정과 그림은 book.json에, 넣은 PDF와 사진과 글꼴은 그대로 담은 zip */
const keysOf = id => files('readonly', s => s.getAllKeys(IDBKeyRange.bound(id + '/', id + '/\uffff'))).then(l => l || []), u8 = v => v instanceof Uint8Array ? v : new Uint8Array(v);
async function bookBytes(b) {
  const text = JSON.stringify({ ...b, art: Object.fromEntries(await readArts(b)) }), list = [], data = [];
  for (const k of [...(await keysOf(b.id)).filter(k => !k.startsWith(b.id + '/art/')), ...new Set([...text.matchAll(/"u:((?:[^"\\]|\\.)*)"/g)].map(m => 'font/' + JSON.parse(`"${m[1]}"`)))]) {
    const f = await files('readonly', s => s.get(k)); if (!f) continue; const own = k.startsWith(b.id + '/'), { bytes, look, ...rest } = own ? f : { bytes: f }, path = `files/${list.length + 1}`, seen = look?.byteLength ? { lookAt: path + 'b' } : {}; list.push({ key: own ? k.slice(b.id.length + 1) : k, path, own, ...rest, ...seen }); data.push([path, u8(bytes)], ...(seen.lookAt ? [[seen.lookAt, u8(look)]] : []));
  }
  return HKIdml.zip([['book.json', text], ['files.json', JSON.stringify(list)], ...data]);
}
async function readBook(bytes) {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return { raw: JSON.parse(new TextDecoder().decode(bytes)), list: [] };
  const all = new Map(await T.unzip(bytes, /./, true)), json = n => JSON.parse(new TextDecoder().decode(all.get(n)));
  return { raw: json('book.json'), list: json('files.json').filter(f => f && typeof f.key === 'string' && all.has(f.path) && (f.own ? /^(body|cover|(pic|bg)\/[a-z0-9]{1,24})$/ : /^font\/.{1,80}$/).test(f.key)).map(({ path, look, lookAt, ...f }) => ({ ...f, bytes: all.get(path).slice(), ...(all.has(lookAt) ? { look: all.get(lookAt).slice().buffer } : {}) })) };
}
const dropBook = async id => { for (const k of await keysOf(id)) await files('readwrite', s => s.delete(k)); };
async function copyFiles(from, to) { for (const k of await keysOf(from)) { const f = await files('readonly', s => s.get(k)); if (f) await files('readwrite', s => s.put(f, to + k.slice(from.length))); } }

/* ---------- 내보내기 창 ---------- */
const OUTS = [['인쇄', [['pages', '낱쪽 PDF', '인쇄소에 보낼 때'], ['plate', '인쇄판 PDF', '직접 찍을 때']]], ['보기', [['spreads', '펼침면 PDF'], ['map', '한 장에 모아 보기'], ['png', 'PNG 이미지'], ['jpg', 'JPG 이미지'], ['webp', 'WebP 이미지']]], ['고칠 수 있는 파일', [['idml', '인디자인 IDML'], ['docx', '워드 DOCX'], ['epub', '전자책 EPUB'], ['md', '마크다운 MD'], ['txt', '글만 TXT'], ['json', '막판 책 파일']]]];
const MAPS = [['A4', 210, 297], ['A3', 297, 420], ['A2', 420, 594], ['A1', 594, 841], ['A0', 841, 1189], ['B4', 257, 364], ['B3', 364, 515], ['Letter', 215.9, 279.4], ['Tabloid', 279.4, 431.8]];
const out = { kind: 'pages', range: '', paper: 'A3', turn: 'auto', sheets: 1, mapAs: 'pdf', ink: true, unit: 'pages', dpi: 150, bleed: true, what: 'body' }; let outJob = 0;
$('outkinds').innerHTML = OUTS.map(([h, l]) => `<h3>${h}</h3>` + l.map(([k, n, s]) => `<label><input class="vh" type="radio" name="outkind" value="${k}">${n}${s ? `<small>${s}</small>` : ''}</label>`).join('')).join('');
const isImg = k => ['png', 'jpg', 'webp'].includes(k), paged = k => isImg(k) || ['map', 'pages', 'spreads'].includes(k), fileName = s => (s.replace(/[\/\\:*?"<>|]+/g, '-').trim() || '책');
/* 내지, 표지, 둘 다. 표지 없는 책과 표지를 담지 않는 형식은 언제나 내지 */
const parted = k => k === 'plate' || (k !== 'map' && paged(k)), outWhat = () => parted(out.kind) && !noCover() ? out.what : 'body', coverEmpty = () => jobs.cover.isSample && !cvOn();
/* 작업 색과 PDF/X(press.js). 작업 색은 책마다 B.space로 남는다(없으면 RGB, 'coated'·'uncoated'는 CMYK, 'mine'은 불러온 프로파일).
   내보내기에서는 이번에 저장할 색과 규격만 따로 고른다(inks.color, inks.x). 불러온 프로파일은 이 기기에만 둔다 */
const inks = { color: '', x: '', icc: null, last: null }, prints = k => ['pages', 'spreads', 'plate'].includes(k);
const spaceOf = () => B.space === 'mine' && !inks.icc ? 'coated' : B.space || 'keep', inkNow = () => inks.color || spaceOf();
const spaceOpts = first => [['keep', first], ['coated', 'CMYK, 코팅지'], ['uncoated', 'CMYK, 비코팅지'], ...(inks.icc ? [['mine', `CMYK, ${inks.icc.name}`]] : []), ['load', '색 프로파일 불러오기…']];
const spaceName = () => (spaceOpts('').find(q => q[0] === spaceOf()) || [])[1] || '';
const pressReady = (async () => { try { const f = await files('readonly', s => s.get('press/icc')); if (f) { inks.icc = HKPress.icc(new Uint8Array(f.bytes)); if (B?.space === 'mine') respace(); } } catch (e) { console.error(e); } })();
function setPress(k, v) { inks[k] = v; if (k === 'color' && v === 'keep') inks.x = ''; if (k === 'x' && v && inkNow() === 'keep') inks.color = 'coated'; }
/* CMYK로 작업하는 책은 화면의 쪽도 인쇄에 가까운 색으로 보인다. 저장된 원본은 그대로라 언제든 되돌릴 수 있다 */
const proofKey = () => { const s = spaceOf(); return s === 'keep' ? '' : s === 'mine' ? `mine:${inks.icc.name}` : s; };
function proofed(c) { const s = spaceOf(); if (s === 'keep') return c; const g = c.getContext('2d'), m = g.getImageData(0, 0, c.width, c.height); HKPress.proof(s === 'mine' ? inks.icc : HKPress.profile(s), m.data); g.putImageData(m, 0, 0); return c; }
function respace() { inks.color = ''; flatPic.key = ''; keep(); update(); photo.show(); if (st.tab === 'text') { drawText(); if (writing) drawPages(); } if (st.tab === 'master') drawMaster(); }
function setSpace(v) { if (v === 'load') { drawSpace(); iccFor = 'book'; return iccFile.click(); } if (v === 'keep') delete B.space; else B.space = v; respace(); hint(v === 'keep' ? 'RGB로 작업합니다. 화면의 색 그대로 저장합니다.' : `이제 ${spaceName()} 기준으로 작업합니다. 화면은 인쇄에 가까운 색으로 보이고, 저장할 때 CMYK로 바꿉니다.`); }
function drawSpace() { $('space').innerHTML = opt(spaceOpts('RGB'), spaceOf()); }
$('space').onchange = e => { e.stopPropagation(); setSpace(e.target.value); };
/* 별색까지 넣은 PDF의 남은 RGB를 CMYK로 바꾸고 PDF/X의 형식을 갖춘다 */
async function toPress(data, say = () => {}) {
  await pressReady; const color = inkNow(); if (color === 'keep') return data; say('색을 CMYK로 바꾸는 중'); const r = await HKPress.apply(PDFLib, data, { color, x: inks.x, mine: inks.icc, title: B.title, onProgress: p => say(`색을 CMYK로 바꾸는 중 ${Math.round(p * 100)}%`) }), l = inks.last;
  inks.last = l ? { images: l.images + r.images, colors: l.colors + r.colors, left: l.left + r.left, why: [...new Set([...l.why, ...r.why])] } : { images: r.images, colors: r.colors, left: r.left, why: r.why }; return r.data;
}
let iccFor = 'out'; const iccFile = Object.assign(document.createElement('input'), { type: 'file', accept: '.icc,.icm', hidden: true, id: 'iccfile' }); document.body.append(iccFile);
iccFile.onchange = async () => {
  const f = iccFile.files[0]; iccFile.value = ''; if (!f) return; let bad = '';
  try { const b = new Uint8Array(await f.arrayBuffer()), p = HKPress.icc(b); await pressReady; inks.icc = p; if (iccFor === 'book') B.space = 'mine'; else setPress('color', 'mine'); if (await files('readwrite', s => s.put({ name: f.name, bytes: b.slice().buffer }, 'press/icc')) === null) bad = '색 프로파일을 저장해 두지 못했습니다. 다음에 열 때 다시 골라 주세요.'; }
  catch (e) { console.error(e); bad = e.message === 'kind' ? '인쇄용 CMYK 프로파일이 아닙니다. 인쇄소가 준 파일인지 확인해 주세요.' : '이 색 프로파일은 읽지 못했습니다. 다른 .icc 파일을 골라 주세요.'; }
  if (iccFor === 'book') { if (B.space === 'mine') respace(); hint(bad || `이제 ${spaceName()} 기준으로 작업합니다.`); } else { await drawOut(); if (bad) $('outnote').textContent = bad; }
};
/* 고른 쪽의 자리(0부터). 읽을 수 없으면 null */
const outAt = () => { const l = H.parseRange(out.range, grid.length); return l && [...new Set(l)].map(n => n - 1).sort((a, b) => a - b); };
const partStart = at => { const m = new Map(); let was = null; for (const i of at) { const p = grid[i].own?.part; if (p && p !== was) { m.set(i, p.name); was = p; } } return i => m.get(i); };
function outSheets(at) {
  const { w, h } = firstPage(), rtl = st.direction === 'rtl', b = !out.bleed ? 0 : J.isSample ? 3 : Math.min(3, Math.max(0, ...J.src.slice(0, 1).map(s => Math.floor(s.bleed)))), k = out.kind, two = k === 'spreads' || (isImg(k) && out.unit === 'spreads');
  if (k !== 'map') return two ? HKOut.spread(HKOut.pair(at, rtl), w, h, isImg(k) ? 0 : b) : HKOut.single(at, w, h, isImg(k) ? 0 : b);
  const [, W, Hh] = MAPS.find(p => p[0] === out.paper), pairs = HKOut.pair(at, rtl), size = (a, z) => HKOut.fit(pairs.length, { w, h, W: a, H: z, sheets: out.sheets })?.s || 0;
  const wide = out.turn === 'wide' || (out.turn === 'auto' && size(Hh, W) > size(W, Hh)); return HKOut.overview(pairs, { w, h, W: wide ? Hh : W, H: wide ? W : Hh, sheets: out.sheets, title: B.title, note: `${r1(w)}×${r1(h)}mm, ${grid.length}쪽${at.length < grid.length ? ` 가운데 ${at.length}쪽` : ''}`, name: pageName, part: partStart(at) });
}
async function sheetSvg(s, px) {
  const cells = await Promise.all(s.cells.map(async c => { const no = grid[c.i].no, src = no && J.src[no - 1], t = no && await thumb(no, c.h * px), k = src ? Math.min(c.w / src.w, c.h / src.h) : 1; return `<svg x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" overflow="hidden">${t ? `<image href="${t.url}" x="${(c.w - t.w * k) / 2}" y="${(c.h - t.h * k) / 2}" width="${t.w * k}" height="${t.h * k}" preserveAspectRatio="none"/>` : ''}</svg><rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="none" stroke="#9a9a9f" stroke-width="${s.w / 1400}"/>`; }));
  return `<svg viewBox="0 0 ${s.w} ${s.h}" style="aspect-ratio:${s.w}/${s.h}" role="img" aria-label="미리보기">${cells.join('')}${s.texts.map(q => `<text x="${q.x}" y="${q.y}" font-size="${q.size * T.PT}" fill="#111"${q.bold ? ' font-weight="600"' : ''} text-anchor="${{ r: 'end', c: 'middle' }[q.a] || 'start'}">${esc(q.t || '')}</text>`).join('')}${s.ink ? `<image href="${s.ink}" width="${s.w}" height="${s.h}"/>` : ''}</svg>`;
}
async function drawOut() {
  const k = out.kind, my = ++outJob, what = outWhat(), withBody = what !== 'cover', withCover = what !== 'body', at = !paged(k) ? [] : withBody ? outAt() : [0], note = $('outnote'), sel = (id, n, l, v) => `<label>${n}<select data-o="${id}">${opt(l, v)}</select></label>`;
  $('outkinds').querySelector(`[value=${k}]`).checked = true; const focus = document.activeElement?.dataset?.o;
  $('outset').innerHTML = (parted(k) && !noCover() ? sel('what', '내보낼 것', [['body', '내지만'], ['cover', '표지만'], ['both', '내지와 표지 따로']], out.what) : '') + (paged(k) && withBody ? `<label>쪽 범위<input data-o="range" value="${esc(out.range)}" placeholder="전체 (1-${grid.length})"></label>` : '')
    + (k === 'map' ? sel('paper', '종이', MAPS.map(p => [p[0], `${p[0]} ${p[1]}×${p[2]}`]), out.paper) + sel('turn', '방향', [['auto', '크게 앉는 쪽으로'], ['tall', '세로'], ['wide', '가로']], out.turn) + sel('sheets', '나눌 장수', [[1, '한 장에 모두'], [2, '2장'], [3, '3장'], [4, '4장'], [6, '6장'], [8, '8장']], out.sheets) + sel('mapAs', '저장 형식', [['pdf', 'PDF'], ['png', 'PNG'], ['jpg', 'JPG']], out.mapAs) + sel('ink', '낙서', [[1, '쪽 위의 낙서도 담기'], ['', '낙서 없이']], out.ink ? 1 : '') : '')
    + (isImg(k) && withBody ? sel('unit', '단위', [['pages', '한 쪽씩'], ['spreads', '펼침면씩']], out.unit) : '') + (isImg(k) || (k === 'map' && out.mapAs !== 'pdf') ? sel('dpi', '해상도', [[72, '72dpi (화면)'], [150, '150dpi (시안)'], [300, '300dpi (인쇄)']], out.dpi) : '')
    + (k === 'pages' || k === 'spreads' ? sel('bleed', '도련', [[1, '도련 포함'], ['', '재단 크기로']], out.bleed ? 1 : '') : '')
    + (prints(k) ? sel('color', '색', spaceOpts('원본 그대로'), inkNow()) + sel('x', 'PDF 규격', [['', '일반 PDF'], ['x4', 'PDF/X-4'], ['x1a', 'PDF/X-1a']], inks.x) : '');
  if (focus) $('outset').querySelector(`[data-o=${focus}]`)?.focus();
  $('outprint').hidden = k !== 'map'; $('outgo').disabled = $('outprint').disabled = paged(k) && !at; $('outgo').textContent = '내보내기';
  if (withCover && coverEmpty()) { $('outview').innerHTML = '<p>표지가 비어 있습니다. ‘표지’ 화면에서 템플릿을 고르거나 표지 PDF를 넣어 주세요.</p>'; note.textContent = ''; $('outgo').disabled = true; return; }
  const empty = !B.parts.some(p => p.items.some(i => i.text.trim()));
  const say = { plate: [{ body: '지금 고른 제본과 용지대로 앉힌 내지 인쇄판입니다. 프린터나 리소로 직접 찍을 때 씁니다. 인쇄소는 보통 낱쪽 PDF를 받아 직접 앉히므로, 인쇄판으로 달라고 할 때만 보내세요.', cover: '표지를 찍을 용지에 앉힌 표지 인쇄판입니다. 직접 찍을 때 씁니다.', both: '내지 인쇄판과 표지 인쇄판을 PDF 두 개로 만듭니다.' }[what], noCover() ? '표지 없는 책이라 내지만 나갑니다.' : what === 'both' ? 'PDF 두 개를 zip 하나로 묶습니다.' : ''], idml: ['원고, 마스터, 단락 스타일, 쪽번호가 그대로 이어지는 문서입니다. 인디자인에서 열어 indd로 저장할 수 있습니다. indd 파일은 인디자인만 만들 수 있어 바로 저장하지는 못합니다.', 'zip 안에 idml과 글꼴이 들어 있습니다.'], docx: ['원고 탭의 글을 묶음과 제목, 단락 스타일을 살려 적습니다.', '한글과 워드에서 열 수 있습니다.'], epub: ['원고 탭의 글로 만든 전자책입니다. 묶음 하나가 한 장이 됩니다.', '쪽 모양과 이미지는 담기지 않습니다.'], md: ['원고 탭의 글을 마크다운으로 적습니다.', ''], txt: ['원고 탭의 글만 순서대로 적습니다.', ''], json: ['원고, 마스터, 배열, 일정, 낙서, 넣은 PDF와 글꼴까지 모두 담은 책 파일입니다. 다른 기기의 책장에서 불러올 수 있습니다.', ''] }[k];
  if (say) { $('outview').innerHTML = `<p>${say[0]}</p>`; note.textContent = empty && !['plate', 'json'].includes(k) ? '원고 탭에 글이 아직 없습니다.' : say[1]; if (empty && !['plate', 'json'].includes(k)) $('outgo').disabled = true; if (k === 'plate') $('outgo').disabled = !J.pl?.ok; return; }
  if (!at) { note.textContent = `쪽 범위를 1-16, 20처럼 적어 주세요. 이 책은 ${grid.length}쪽입니다.`; return; }
  const flat = withCover ? await coverPic() : null; if (my !== outJob) return;
  const S = withBody ? outSheets(at) : []; if (!S) { note.textContent = '이 종이에는 모두 앉힐 수 없습니다. 더 큰 종이를 고르거나 장수를 나눠 주세요.'; $('outgo').disabled = true; return; }
  const box = $('outview').getBoundingClientRect(), pics = k === 'map' ? S.slice(0, 1) : S.slice(0, 5), px = !S.length ? 0 : (k === 'map' ? Math.min((box.width - 40) / S[0].w, (box.height - 40) / S[0].h) : 170 / S[0].h) * devicePixelRatio;
  note.textContent = flat ? `펼친 표지 ${r1(flat.w)}×${r1(flat.h)}mm, 책등 ${r1(flat.spine)}mm.${!withBody ? '' : isImg(k) ? ` 내지 이미지 ${S.length}개와 zip 하나로 묶습니다.` : ` 내지 ${S.length}쪽 PDF와 따로 만들어 zip 하나로 묶습니다.`}` : k === 'map' ? `${S.length > 1 ? `${S.length}장으로 나뉩니다. ` : ''}쪽 하나가 ${r1(S[0].cells[0].w)}×${r1(S[0].cells[0].h)}mm로 앉습니다.` : isImg(k) ? `이미지 ${S.length}개${S.length > 1 ? '를 zip 하나로 묶습니다.' : ''}` : `${S.length}쪽짜리 PDF${noCover() ? '. 표지 없는 책이라 내지만 나갑니다.' : k === 'pages' ? '. 판에 앉히는 일은 인쇄소가 합니다.' : ''}`;
  if (k === 'map' && out.ink) for (const s of pics) { const f = await inkOver(s); s.ink = f && URL.createObjectURL(new Blob([f], { type: 'image/png' })); }
  const svg = (await Promise.all(pics.map(s => sheetSvg(s, px)))).join(''); pics.forEach(s => s.ink && setTimeout(() => URL.revokeObjectURL(s.ink), 5000)); if (my !== outJob) return;
  $('outview').innerHTML = k === 'map' ? svg : `<div class="many">${flat ? `<img class="flat" src="${flat.url}" alt="펼친 표지 미리보기">` : ''}${svg}</div>${S.length > 5 ? `<p>외 ${S.length - 5}개</p>` : ''}`;
}
/* 펼친 표지 미리보기. 저장할 때와 같은 PDF를 작게 그린다 */
let flatPic = { key: '' };
async function coverPic() {
  const key = JSON.stringify([B.id, proofKey(), jobs.cover.name, jobs.cover.isSample && cvKey(), touched, st.cSlots, st.cKind, st.spine, st.pages, st.thick, st.flap, st.direction, st.cBleedIn, st.spineText, st.spineDir, st.spineSize, st.spineFont, st.spineInk, st.spineBg, jobs.body.list.length]); if (flatPic.key === key) return flatPic;
  const f = await coverFlat(false, true); let url = ''; await shoot(f.bytes, 60, 'image/png', (b, i) => { if (!i) url = URL.createObjectURL(new Blob([b], { type: 'image/png' })); }, proofed);
  if (flatPic.url) URL.revokeObjectURL(flatPic.url); return flatPic = { key, url, w: f.w, h: f.h, spine: f.spine };
}
async function openOut(kind) {
  flushText(); if (kind) out.kind = kind; if (st.tab === 'cover') { out.what = 'cover'; if (!parted(out.kind)) out.kind = 'pages'; } else if (out.what === 'cover') out.what = 'body'; if (isCover()) { go2('body'); await new Promise(r => setTimeout(r, 60)); } if (!grid.length || !J.pl) return;
  inks.color = inks.x = ''; $('outbox').showModal(); drawOut();
}
/* 화면에서 쓰는 책에는 줄인 그림이 들어 있다. 저장할 때는 원본 그림으로 다시 만든다 */
const fulls = new WeakMap(), fullDoc = W => { if (!W.isSample || !HKPhoto.list(B).length) return W.doc; if (!fulls.has(W.doc)) fulls.set(W.doc, typeset(() => true, true).then(d => PDFLib.PDFDocument.load(d.bytes, { updateMetadata: false }))); return fulls.get(W.doc); };
const finalDoc = async () => isCover() ? J.doc : fullDoc(J);
/* 앉힌 종이를 PDF로. 넣은 PDF에 찍는 쪽번호도 함께 */
async function outPdf(S, onProgress, ink) {
  if (ink) for (const s of S) s.over = await inkOver(s);
  await loadFace('pl'); await loadFace('plb');
  const data = await HKOut.write(PDFLib, fontkit, out.kind === 'map' ? J.doc : await finalDoc(), S, { title: B.title, fonts: [faces.get('pl').bytes, faces.get('plb').bytes], onProgress, at: i => { const no = grid[i].no, src = no ? J.src[no - 1] : null; return { src, texts: src && !src.rot ? stampAt({ page: i + 1, w: src.w, h: src.h }).map(q => ({ ...q, cmyk: T.inkCmyk(q.ink) })) : [] }; } });
  const done = out.kind === 'map' ? data : await spotUI.apply(data); return prints(out.kind) ? toPress(done, t => { $('outnote').textContent = t; }) : done;
}
/* PDF를 쪽마다 그림으로. 도련 없이 만든 PDF라 쪽 전체를 그린다 */
async function shoot(bytes, dpi, type, each, tone) {
  const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
  try { for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i), v0 = p.getViewport({ scale: 1 }), scale = Math.min(dpi / 72, 16000 / Math.max(v0.width, v0.height)), v = p.getViewport({ scale }), c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: g, viewport: v }).promise; tone?.(c);
    const blob = await new Promise(r => c.toBlob(r, type, .92)); if (!blob) throw new Error('big'); await each(new Uint8Array(await blob.arrayBuffer()), i - 1, doc.numPages); c.width = c.height = 0; p.cleanup();
  } } finally { doc.destroy(); }
}
const manuscript = () => B.parts.map(p => ({ name: p.name, items: p.items.filter(i => i.text.trim()).map(i => ({ name: i.name, lines: HKNote.plain(B, i, i.text.replace(/\r\n?/g, '\n').replace(/\s+$/, '').split('\n').map((raw, k) => /^-{3,}\s*$/.test(raw) ? { t: '', s: 'break' } : { t: raw.replace(/^#{1,3}\s+/, '').trim(), s: T.nameOf(raw, i.ps[k]) })) })) }));
/* 펼친 표지 파일: PDF 하나, 또는 면마다 그림 하나 */
async function coverFiles(k, name, mime, say) {
  say('표지를 만드는 중'); const f = await coverFlat(!isImg(k) && out.bleed, isImg(k)); f.bytes = await spotUI.apply(f.bytes); if (!isImg(k)) return [[`${name}_표지_펼침.pdf`, await toPress(f.bytes, say)]];
  const l = []; await shoot(f.bytes, +out.dpi, mime[k], (b, i, n) => { l.push([`${name}_표지_펼침${n > 1 ? i ? '_안쪽' : '_바깥쪽' : ''}.${b[0] === 0x89 ? 'png' : k}`, b]); }); return l;
}
async function runOut() {
  const k = out.kind, name = fileName(B.title), say = t => { $('outnote').textContent = t; }, enc = t => new TextEncoder().encode(t), mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
  const what = outWhat();
  if (k === 'plate' && what !== 'both') { $('outbox').close(); if (what === 'cover') { if (jobs.cover.isSample && jobs.cover.key !== cvKey()) await refresh(); go2('cover'); } else if (st.tab !== 'body') go2('body'); return savePlate(); } if (k === 'idml') { $('outbox').close(); return toInDesign(); }
  $('outgo').disabled = $('outprint').disabled = true; let ok = false; spotUI.begin(); inks.last = null;
  try {
    if (k === 'json') ok = await saveFile(`${name}.makpan`, await bookBytes(B), 'application/zip');
    else if (k === 'txt') ok = await saveFile(`${name}.txt`, enc(HKOut.txt(B.title, manuscript())), 'text/plain');
    else if (k === 'md') ok = await saveFile(`${name}.md`, enc(HKOut.md(B.title, manuscript())), 'text/markdown');
    else if (k === 'docx') ok = await saveFile(`${name}.docx`, HKIdml.zip(HKOut.docx(B.title, manuscript())), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    else if (k === 'epub') ok = await saveFile(`${name}.epub`, HKIdml.zip(HKOut.epub(B.title, manuscript(), B.id, today())), 'application/epub+zip');
    else if (k === 'plate') {
      const was = st.tab, list = []; if (jobs.cover.isSample && jobs.cover.key !== cvKey()) await refresh();
      try { for (const t of ['body', 'cover']) { go2(t); const f = await plateFile(p => say(`${t === 'body' ? '내지' : '표지'} 만드는 중 ${Math.round(p * 100)}%`)); list.push([f.name, f.data]); } } finally { go2(was); }
      ok = await saveFile(`${name}_하리꼬미_내지와 표지.zip`, HKIdml.zip(list), 'application/zip');
    } else if (what === 'cover') { const l = await coverFiles(k, name, mime, say); ok = l.length === 1 ? await saveFile(...l[0], isImg(k) ? mime[k] : 'application/pdf') : await saveFile(`${name}_표지_${k}.zip`, HKIdml.zip(l), 'application/zip'); }
    else {
      const both = what === 'both', inner = parted(k) && !noCover() ? '_내지' : '', at = outAt(), S = outSheets(at), span = at.length < grid.length ? `_${out.range.replace(/\s/g, '')}쪽` : '', img = k === 'map' ? (out.mapAs === 'pdf' ? '' : out.mapAs) : isImg(k) ? k : '', tail = k === 'map' ? '모아보기' : k === 'pages' ? '낱쪽' : k === 'spreads' ? '펼침면' : out.unit === 'spreads' ? '펼침면' : '쪽';
      const pdf = await outPdf(S, p => say(`만드는 중 ${Math.round(p * (img ? 20 : 100))}%`), k === 'map' && out.ink);
      const extra = both ? await coverFiles(k, name, mime, say) : [], pack = l => saveFile(`${name}_내지와 표지${img ? '_' + img : ''}.zip`, HKIdml.zip([...l, ...extra]), 'application/zip');
      if (!img) ok = both ? await pack([[`${name}${inner}_${tail}${span}.pdf`, pdf]]) : await saveFile(`${name}${inner}_${tail}${span}.pdf`, pdf, 'application/pdf');
      else {
        const list = [], pad = String(S.length).length; let type = '';
        await shoot(pdf, +out.dpi, mime[img], (b, i, n) => { type ||= b[0] === 0x89 ? 'png' : img; list.push([`${name}${inner}_${tail}${span}/${k === 'map' ? String(i + 1) : S[i].cells.map(c => String(c.i + 1).padStart(Math.max(3, pad), '0')).join('-')}.${type}`, b]); say(`그리는 중 ${i + 1}/${n}`); return new Promise(r => setTimeout(r)); });
        ok = both ? await pack(list) : list.length === 1 ? await saveFile(`${name}${inner}_${tail}${span}${k === 'map' ? '' : '_' + (S[0].cells[0].i + 1)}.${type}`, list[0][1], mime[type]) : await saveFile(`${name}${inner}_${tail}${span}_${img}.zip`, HKIdml.zip(list), 'application/zip');
      }
    }
    say(ok ? '저장했습니다.' + blanks() + spotUI.said() + HKPress.said(inks.last) : '저장하지 않았습니다.');
  } catch (e) { console.error(e); say(e.message === 'big' ? '이미지가 너무 커서 만들지 못했습니다. 해상도를 낮춰 주세요.' : '저장하지 못했습니다. 다시 눌러 주세요.'); }
  $('outgo').disabled = $('outprint').disabled = false;
}
/* 앉힌 종이를 그대로 인쇄 창에 넘긴다. done은 인쇄 창을 열기 직전에 부른다 */
async function printSheets(S, say, dpi, done, ink) {
  const box = $('sheets'), urls = [];
  try {
    await shoot(await outPdf(S, null, ink), dpi, 'image/png', (d, i, n) => { urls.push(URL.createObjectURL(new Blob([d], { type: 'image/png' }))); say(`인쇄 준비 ${i + 1}/${n}`); });
    box.innerHTML = `<style>@page{size:${S[0].w}mm ${S[0].h}mm;margin:0}</style>` + urls.map(u => `<img src="${u}" alt="">`).join(''); await Promise.all([...box.querySelectorAll('img')].map(i => i.decode()));
    done(); document.body.classList.add('printing'); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); window.print();
  } catch (e) { console.error(e); hint('인쇄 창을 열지 못했습니다. PDF로 저장해서 인쇄해 주세요.'); }
  document.body.classList.remove('printing'); box.innerHTML = ''; urls.forEach(u => URL.revokeObjectURL(u));
}
const printMap = async () => { const b = $('outprint'); b.disabled = true; await printSheets(outSheets(outAt()), t => { $('outnote').textContent = t; }, 200, () => $('outbox').close(), out.kind === 'map' && out.ink); b.disabled = false; };
$('export').onclick = () => openOut(); $('outx').onclick = () => $('outbox').close(); $('outgo').onclick = runOut; $('outprint').onclick = printMap;
$('outkinds').addEventListener('change', e => { e.stopPropagation(); out.kind = e.target.value; drawOut(); });
$('outset').addEventListener('change', e => { e.stopPropagation(); const k = e.target.dataset.o; if (k === 'color' && e.target.value === 'load') { e.target.value = inkNow(); iccFor = 'out'; return iccFile.click(); } if (k === 'color' || k === 'x') setPress(k, e.target.value); else out[k] = k === 'bleed' || k === 'ink' ? !!e.target.value : k === 'sheets' ? +e.target.value : e.target.value; drawOut(); });
document.addEventListener('click', e => { if (e.target.closest?.('.idml')) toInDesign(); });
/* 지금 보는 판(내지 또는 표지)을 PDF로 */
async function plateFile(onProgress, say) {
  const base = J.isSample ? `${B.title}${isCover() || !J.draft ? '' : '_가제본'}` : J.name.replace(/\.pdf$/i, ''), plates = J.pl.plates, name = `${base}_하리꼬미_${isCover() ? '표지' : BIND.find(x => x[0] === st.binding)[1]}_${paperOf().name.replace(/ /g, '-')}.pdf`.replace(/[\/\\:*?"<>|]+/g, '-');
  return { name, plates, data: await toPress(await spotUI.apply(await H.write(PDFLib, await finalDoc(), J.src, J.list, { ...o, stamp: stampAt }, J.pl, base, onProgress)), say) };
}
$('save').onclick = saveWork; let plating = false;
const plateNow = () => { inks.color = inks.x = ''; return savePlate(); }; // 단추로 바로 저장할 때는 책의 작업 색으로
async function savePlate() {
  if (st.tab === 'riso') return riso.save();
  if (st.tab !== 'body' && st.tab !== 'cover') go2('body');
  const s = $('state'); if (plating || !J.pl?.ok || (st.tab === 'cover' && noCover())) return; plating = true; s.textContent = 'PDF를 만드는 중'; spotUI.begin(); inks.last = null;
  try {
    const { name, plates, data } = await plateFile(p => { s.textContent = `PDF를 만드는 중 ${Math.round(p * 100)}%`; }, t => { s.textContent = t; }), ok = await saveFile(name, data, 'application/pdf');
    s.textContent = ''; if (ok) hint(`${plates}쪽짜리 PDF를 저장했습니다.${isCover() ? '' : blanks()}${spotUI.said()}${HKPress.said(inks.last)}`);
  } catch (e) { s.textContent = '저장하지 못했습니다. 다시 눌러 보고, 계속 안 되면 다른 위치에 저장해 주세요.'; console.error(e); }
  plating = false;
}

/* ---------- 자동 백업 ----------
   앱에서는 바뀐 책을 2분마다, 그리고 다른 창으로 옮겨 갈 때 Mac 폴더에 파일로 남긴다 */
const vault = window.harikomiApp?.backup; let kept = { at: 0, sign: '', id: '' }, keeping = null;
const signNow = () => `${B.id}/${touched}/${freeze()}`;
async function backUp(b = B, asked) {
  if (!vault || keeping) return keeping; const sign = b === B ? signNow() : ''; if (!asked && sign && kept.sign === sign) return null;
  return keeping = (async () => { try { const r = await vault.write(b.id, b.title, await bookBytes(b)); if (sign) kept = { at: r.at, sign }; vaultNote = ''; } catch (e) { console.error(e); vaultNote = '백업하지 못했습니다. 폴더를 다시 골라 주세요.'; } finally { keeping = null; if (!$('shelf').hidden) drawVault(); } })();
}
let vaultNote = '';
async function drawVault() {
  $('vault').hidden = false; if (!vault) { $('vaultsay').textContent = window.harikomiApp ? '자동 백업은 새 앱에서 켜집니다. 그때까지는 책마다 ‘파일로 저장’을 눌러 두세요.' : '이 책들은 이 브라우저에만 저장됩니다. 중요한 책은 ‘파일로 저장’을 눌러 두세요.'; $('vaultdo').hidden = true; return; }
  const q = await vault.info(), at = q.books[B.id]; $('vaultsay').textContent = vaultNote || `자동 백업이 켜져 있습니다. ${at ? `마지막 저장 ${new Date(at).toLocaleString('ko', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. ` : ''}${q.dir}`;
}
$('vaultdo').onclick = async e => { const k = e.target.dataset.v; if (k === 'now') { $('vaultsay').textContent = '저장하는 중'; await keeping; await backUp(B, true); } if (k === 'open') await vault.open(); if (k === 'move' && await vault.move()) { await keeping; for (const b of store.books) await backUp(b, true); } drawVault(); };
if (vault) {
  setInterval(() => backUp(), 120000); addEventListener('blur', () => { if (Date.now() - kept.at > 30000) backUp(); });
  setTimeout(async () => { const { books } = await vault.info(); for (const b of [...store.books]) if (!books[b.id]) { await keeping; await backUp(b, true); } }, 8000);
}

/* ---------- 넓은 화면 ----------
   책의 옆 칸 없이 화면 전체를 쓰는 탭. 여는 함수와 닫는 함수를 적어 둔다 */
const WIDE = { graphic: { open: openGraphic }, view3d: { open: () => { v3 ||= HKView3D.start($('w-view3d'), { save: saveFile, hint, pick: (at, c) => HKPick.open(at, { ...c, swatches: SWATCH }) }); }, shut: () => { v3?.stop(); v3 = null; } }, maker: {} };
let wideNow = '', v3 = null;
/* 3D로 보기. 책이 바뀔 때마다 update()가 부른다. 책을 읽는 일은 view3d.js가 한다 */
const inPrint = {
  paper: (at, cov) => sheetPaper(at, cov), art: (W, at, k, where, cov) => spotUI.art(W, at, { k, paper: sheetPaper(where, cov), inks: riso.inksAt(where, cov), bare: !B.stock?.under }), dye: v => spotUI.dye(v), get under() { return !!B.stock?.under; }, inks: (at, cov) => riso.inksAt(at, cov),
  sign: () => JSON.stringify([spotUI.sign(), B.stock?.body, B.stock?.cover, B.stock?.own, B.stock?.leaves, B.riso])
};
function show3d() { if (v3 && jobs.body.pl) v3.show(HKView3D.fromApp({ B, st, H, K, jobs, grid, spots, kindOf, coverModel, drawSpine, rgb, cmyk, spineNow, press: inPrint, bare: noCover(), names: { page: pageName, bind: BIND.find(b => b[0] === st.binding)[1], key: () => jobs.body.isSample ? jobs.body.key : jobs.body.name }, slips: B.inserts.map(q => ({ ...q, n: insertAt(q) })), pic: async f => (await photo.shot(f))?.url || '' })); if (v3 && jobs.body.pl && aim !== null) { v3.reveal(aim); aim = null; } }
function widen() {
  const t = Object.hasOwn(WIDE, st.tab) ? st.tab : ''; document.body.toggleAttribute('data-wide', !!t); document.querySelectorAll('.wide').forEach(e => { e.hidden = e.id !== 'w-' + t; });
  if (t !== wideNow) { WIDE[wideNow]?.shut?.(); wideNow = t; WIDE[t]?.open?.(); }
}
/* 바깥 주소는 새 앱이면 기본 브라우저로, 웹이면 새 창으로 연다 */
async function visit(url) {
  if (window.harikomiApp?.link) { if (!await harikomiApp.link(url)) hint(`열지 못했습니다. ${url}`); return; }
  if (window.harikomiApp) { // 1.7까지의 설치본은 바깥 주소를 열 수 없다
    const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); $('oldbox').showModal();
    $('oldlink').textContent = ok ? `방금 누른 주소는 복사해 두었습니다. 브라우저에 붙여 넣으면 열립니다. ${url}` : url; return;
  }
  window.open(url, '_blank', 'noopener');
}
$('oldapp').hidden = !window.harikomiApp || !!harikomiApp.link; $('oldapp').onclick = () => { $('oldlink').textContent = ''; $('oldbox').showModal(); };
document.addEventListener('click', e => { const a = e.target.closest?.('a[data-out]'); if (a) { e.preventDefault(); visit(a.href); } });

/* ---------- 오늘의 그래픽 ---------- */
const gfx = window.harikomiApp?.graphic, GP = { style: '스타일', color: '색', subject: '소재', frame: '구도' }, GERR = { nokey: 'API 키를 먼저 넣어 주세요.', key: '힉스필드가 이 키를 받지 않았습니다. 아래에서 ‘키 지우기’를 누르고, 새 키를 만들어 키 ID와 Secret을 함께 다시 넣어 주세요.', balance: 'API 잔액이 모자랍니다. 콘솔에서 충전해 주세요.', busy: '지금은 요청이 많습니다. 잠시 뒤 다시 눌러 주세요.', nsfw: '심사에 걸려 만들지 못했습니다. 요금은 빠지지 않습니다. 조합을 바꿔 보세요.', failed: '힉스필드에서 만들지 못했습니다. 요금은 빠지지 않습니다.', slow: '아직 만들고 있습니다. 조금 뒤 ‘이어서 받기’를 눌러 주세요.', net: '인터넷에 연결하지 못했습니다. ‘이어서 받기’가 보이면 눌러 주세요. 두 번 청구되지 않습니다.', server: '힉스필드가 응답하지 않습니다. 잠시 뒤 다시 눌러 주세요.', input: '힉스필드가 이 요청을 받지 않았습니다.', lock: 'Mac이 비밀번호를 안전하게 보관하는 것을 허락하지 않아 저장하지 못했습니다. 다시 누르고, 창이 뜨면 Mac 로그인 암호를 넣은 뒤 ‘항상 허용’을 눌러 주세요.', twice: '이미 하나를 만들고 있습니다.', none: '이어 받을 그림이 없습니다.', host: '힉스필드의 응답이 이상해서 멈췄습니다.' };
const gx = { day: '', mix: null, model: 'graphic', size: '4:5', busy: false, say: '', price: null, key: false, pending: false, show: '' }; let gpics = [], gurl = new Map(), gask = 0;
const gtell = r => r.code === 'input' && r.more ? `${GERR.input} (${r.more})` : GERR[r.code] || GERR.server;
async function openGraphic() {
  const d = today(); if (gx.day !== d) { gx.day = d; gx.mix = HKGraphic.today(d); } if (gfx) { const r = await gfx.state(); if (r.ok) { gx.key = r.value.key; gx.pending = r.value.pending; } }
  const keys = await files('readonly', s => s.getAllKeys(IDBKeyRange.bound('graphic/', 'graphic/\uffff'))) || []; gpics = keys.sort().reverse(); gx.show ||= gpics[0] || ''; drawGraphic(); price();
}
async function gimg(k) { if (!gurl.has(k)) { const f = await files('readonly', s => s.get(k)); if (!f) return null; gurl.set(k, { url: URL.createObjectURL(new Blob([f.bytes], { type: `image/${f.type === 'jpg' ? 'jpeg' : f.type}` })), ...f, bytes: null }); } return gurl.get(k); }
async function price() { if (!gfx || !gx.key || gx.busy) return; const my = ++gask; gx.price = null; const r = await gfx.estimate(HKGraphic.MODELS[gx.model].ep, HKGraphic.body(gx.mix, gx.model, gx.size)); if (my !== gask) return; if (r.ok) gx.price = r.value; else if (r.code === 'key') gx.say = gtell(r); drawGraphic(); }
const usd = v => '$' + v.toFixed(4).replace(/0{1,2}$/, ''), dayName = d => new Date(d + 'T12:00:00').toLocaleDateString('ko', { month: 'long', day: 'numeric', weekday: 'long' });
async function drawGraphic() {
  const M = HKGraphic.MODELS[gx.model], on = gx.show && await gimg(gx.show), strip = await Promise.all(gpics.slice(0, 24).map(async k => [k, await gimg(k)])); if (st.tab !== 'graphic') return;
  $('gday').textContent = dayName(gx.day);
  $('gart').innerHTML = on ? `<img src="${on.url}" alt="${esc(on.note?.names || '만든 그래픽')}"><p>${esc(on.note?.names || '')}</p>` : `<div class="gnone">${Object.keys(GP).map(k => `<b>${HKGraphic.PARTS[k][gx.mix[k]][0]}</b>`).join('')}</div>`; $('gart').classList.toggle('busy', gx.busy);
  $('gmix').innerHTML = Object.entries(GP).map(([k, n]) => `<li><small>${n}</small><b>${HKGraphic.PARTS[k][gx.mix[k]][0]}</b><button type="button" class="round" data-mix="${k}" aria-label="${n} 바꾸기" title="바꾸기">↻</button></li>`).join('');
  $('gmodel').innerHTML = opt(Object.entries(HKGraphic.MODELS).map(([k, m]) => [k, m.name]), gx.model); $('gsize').innerHTML = opt(M.sizes.map(s => [s, s]), gx.size);
  $('ggo').disabled = !gx.key || gx.busy; $('ggo').textContent = gx.busy ? '만드는 중' : gx.price != null ? `뽑기 ${usd(gx.price)}` : '뽑기'; $('gmore').hidden = !gx.pending || gx.busy;
  $('gsay').textContent = gx.say || (!gfx ? '' : gx.key ? '‘뽑기’를 누를 때마다 힉스필드 API 잔액에서 요금이 빠집니다. 조합을 바꾸는 것은 무료입니다.' : '‘모두 섞기’는 지금도 됩니다. ‘뽑기’는 아래에 키를 한 번 넣으면 켜집니다.');
  $('gstrip').innerHTML = strip.filter(q => q[1]).map(([k, q]) => `<li><button type="button" data-pic="${k}" aria-pressed="${k === gx.show}" aria-label="${esc(q.note?.names || '그래픽')}"><img src="${q.url}" alt="" loading="lazy"></button><button type="button" class="gx" data-drop="${k}" aria-label="목록에서 빼기">×</button></li>`).join(''); $('gpast').hidden = !strip.length;
  $('gkeyform').hidden = !gfx || gx.key; $('gkeyon').hidden = !gx.key; $('gkeyold').hidden = !!gfx; $('gfolder').hidden = !gfx;
}
async function takeGraphic(job) {
  gx.busy = true; gx.say = '힉스필드에서 만들고 있습니다. 보통 1분 안에 끝납니다. 다른 화면으로 가도 계속됩니다.'; drawGraphic(); const r = await job; gx.busy = false;
  if (r.ok) { const k = `graphic/${new Date().toISOString()}`; await files('readwrite', s => s.put({ bytes: new Uint8Array(r.value.bytes), type: r.value.type, note: r.value.note }, k)); gpics.unshift(k); gx.show = k; gx.say = '그림 폴더 안의 ‘막판 그래픽’에도 저장했습니다.'; } else gx.say = gtell(r);
  const s = await gfx.state(); if (s.ok) { gx.key = s.value.key; gx.pending = s.value.pending; } if (st.tab === 'graphic') { drawGraphic(); price(); } else hint(r.ok ? '오늘의 그래픽이 나왔습니다.' : gx.say);
}
$('w-graphic').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const { mix, pic, drop } = b.dataset;
  if (mix) { gx.mix = { ...gx.mix, [mix]: HKGraphic.other(mix, gx.mix[mix]) }; gx.say = ''; drawGraphic().then(() => $('gmix').querySelector(`[data-mix=${mix}]`).focus()); return price(); }
  if (b.id === 'gshuffle') { for (const k in gx.mix) gx.mix[k] = HKGraphic.other(k, gx.mix[k]); gx.say = ''; drawGraphic(); return price(); } if (b.id === 'gtoday') { gx.mix = HKGraphic.today(gx.day); gx.say = ''; drawGraphic(); return price(); }
  if (pic) { gx.show = pic; return drawGraphic(); } if (drop) { await files('readwrite', s => s.delete(drop)); const q = gurl.get(drop); if (q) URL.revokeObjectURL(q.url); gurl.delete(drop); gpics = gpics.filter(k => k !== drop); if (gx.show === drop) gx.show = gpics[0] || ''; gx.say = '목록에서 뺐습니다. 폴더에 저장한 파일은 그대로 있습니다.'; return drawGraphic(); }
  if (b.id === 'ggo' && !gx.busy) takeGraphic(gfx.run(HKGraphic.MODELS[gx.model].ep, HKGraphic.body(gx.mix, gx.model, gx.size), { names: Object.keys(GP).map(k => HKGraphic.PARTS[k][gx.mix[k]][0]).join(', '), day: gx.day })); if (b.id === 'gmore' && !gx.busy) takeGraphic(gfx.resume());
  if (b.id === 'gfolder') gfx.open(); if (b.id === 'gkeydel') { await gfx.clearKey(); gx.key = false; gx.price = null; gx.say = '이 Mac에서 키를 지웠습니다. 콘솔에서도 지우면 완전히 못 쓰게 됩니다.'; drawGraphic(); }
});
$('w-graphic').addEventListener('change', e => { e.stopPropagation(); if (e.target.id === 'gmodel') { gx.model = e.target.value; const l = HKGraphic.MODELS[gx.model].sizes; if (!l.includes(gx.size)) gx.size = l[0]; } else if (e.target.id === 'gsize') gx.size = e.target.value; else return; drawGraphic(); price(); });
/* 키는 두 값이 한 벌이다. ‘ID:Secret’처럼 한꺼번에 붙여 넣으면 나눠 담는다. 저장에 실패하면 적은 값을 그대로 둔다 */
const gkeySay = (t, el) => { $('gkeysay').textContent = t; el?.focus(); };
for (const el of [$('gkid'), $('gksec')]) el.addEventListener('paste', e => { const m = (e.clipboardData?.getData('text/plain') || '').trim().replace(/^(authorization:\s*)?key\s+/i, '').match(/^([^\s:]{4,300}):([^\s:]{4,600})$/); if (!m) return; e.preventDefault(); $('gkid').value = m[1]; $('gksec').value = m[2]; gkeySay('붙여 넣은 값을 두 칸에 나눠 넣었습니다. ‘저장’을 누르세요.'); });
$('gkeysee').onclick = e => { const on = $('gksec').type === 'password'; $('gksec').type = on ? 'text' : 'password'; e.target.textContent = on ? '숨기기' : '보기'; e.target.setAttribute('aria-pressed', on); };
$('gkeyform').onsubmit = async e => {
  e.preventDefault(); const a = $('gkid'), b = $('gksec'), id = a.value.trim(), sec = b.value.trim(), odd = t => /[^\x21-\x7e]/.test(t);
  if (!id) return gkeySay('위 칸이 비어 있습니다. 힉스필드에서 만든 키의 ID를 붙여 넣어 주세요.', a); if (!sec) return gkeySay('아래 칸이 비어 있습니다. 키를 만들 때 ID와 함께 나온 Secret이 필요합니다. 적어 두지 않았다면 새 키를 만들어 두 값을 모두 넣어 주세요.', b);
  if (id === sec) return gkeySay('두 칸에 같은 값이 들어 있습니다. 위에는 ID, 아래에는 Secret을 넣어 주세요.', b); if (odd(id) || id.includes(':') || id.length < 4) return gkeySay('위 칸에 빈칸이나 다른 글자가 섞였습니다. ID만 다시 복사해 넣어 주세요.', a); if (odd(sec) || sec.length < 4) return gkeySay('아래 칸에 빈칸이나 다른 글자가 섞였습니다. Secret만 다시 복사해 넣어 주세요.', b);
  gkeySay('저장하는 중'); const r = await gfx.setKey(id, sec); if (!r.ok) return gkeySay(r.code === 'input' ? '두 값을 힉스필드에 보이는 그대로 다시 복사해 넣어 주세요.' : gtell(r)); a.value = b.value = ''; b.type = 'password'; $('gkeysee').textContent = '보기'; gkeySay(''); gx.key = true; gx.say = ''; drawGraphic(); price(); $('w-graphic').scrollTo({ top: 0, behavior: 'smooth' });
};

/* ---------- 책장 ---------- */
let armed = '';
/* 샘플의 그림과 글꼴을 저장소에 넣는다. 같은 이름의 글꼴을 이미 쓰고 있으면 그대로 둔다 */
async function putSample(b) {
  for (const p of HKNalgae.pics()) await files('readwrite', s => s.put({ name: p.name, bytes: p.bytes() }, `${b.id}/pic/${p.f}`));
  for (const f of HKNalgae.fonts()) { if (await files('readonly', s => s.getKey('font/' + f.name)) === undefined) await files('readwrite', s => s.put(f.bytes(), 'font/' + f.name)); if (!myFonts.includes(f.name)) myFonts.push(f.name); }
  /* 표지 PDF. look은 화면에만 쓰는 RGB판으로, 인쇄 파일에는 bytes(CMYK)가 들어간다 */
  try { const f = { name: '날개 표지.pdf', bytes: await HKNalgae.cover(PDFLib, false), look: await HKNalgae.cover(PDFLib, true) }; await files('readwrite', s => s.put(f, `${b.id}/cover`)); } catch (e) { console.error(e); } return b;
}
/* 3.0.16까지의 48쪽 샘플을 가진 사람에게는 새 샘플을 그 앞에 한 번만 놓는다. 예전 샘플은 고친 데가 있을 수 있으니 건드리지 않는다 */
async function newSample() {
  const at = store.books.findIndex(b => b.sample === 'nalgae'); if (at < 0 || hasSample() || localStorage[SAMPLE + '-72']) return null;
  const b = await putSample(HKNalgae.make(K, today())); store.books.splice(at, 0, b); localStorage[SAMPLE + '-72'] = 'put'; return b;
}
const hasSample = () => store.books.some(b => b.sample === HKNalgae.SIGN);
/* 표지 템플릿을 쓰는 책은 그 앞표지를, 비운 책은 흰 종이에 제목을. 글꼴이 아직이면 불러온 뒤 다시 그린다 */
function shelfArt(b, x) {
  if (fronts.get(b.id)) return ` class="art"><img src="${fronts.get(b.id)}" alt="">`;
  const t = HKCovers.list.find(q => q.id === x.cvId); if (!t || !t.need.every(f => faces.has(f))) return `><b>${esc(b.title)}</b>`;
  return ` class="art">${HKCovers.svg(t.id, { w: b.w, h: b.h, spine: 0, flap: 0, direction: x.direction, title: b.title, author: x.cvAuthor, publisher: x.cvPub, colors: cvInk(x), look: x.cvLook, part: 'front' })}`;
}
async function shelfFaces() { const need = new Set(store.books.flatMap(b => HKCovers.list.find(q => q.id === settings(b.set).cvId)?.need || [])); let got = false; for (const f of need) if (!faces.has(f)) { await loadFace(f); got = true; } if (got && !$('shelf').hidden) drawShelf(); }
/* 표지 PDF를 넣은 책은 그 PDF의 앞표지가 책장에 선다. 한 번 그린 것은 기억하고, 지금 연 책만 책장을 열 때마다 다시 본다 */
const fronts = new Map();
async function frontPic(f, b, x) {
  const src = H.readSource(await PDFLib.PDFDocument.load(f.bytes, { updateMetadata: false }), x.cBleedIn === '' ? null : Math.max(0, +x.cBleedIn || 0)), js = await pdfjsLib.getDocument({ data: new Uint8Array(f.look?.byteLength ? f.look : f.bytes).slice(), isEvalSupported: false }).promise;
  try {
    const wide = x.cKind === 'spread' || (x.cKind === 'auto' && src.length <= 2 && src[0].w > 1.6 * b.w), most = Math.max(...src.map(p => p.w));
    const no = wide ? 1 : src[(+x.cSlots.front || 0) - 1] ? +x.cSlots.front : src.findIndex(p => p.w > .85 * most) + 1, p = src[no - 1], page = await js.getPage(no);
    /* 펼친 표지는 한가운데가 책등. 날개가 있으면 남는 폭이 크므로 책등 값을 쓰고, 없으면 남는 폭이 곧 책등이다 */
    const w = wide ? Math.min(b.w, p.w / 2) : p.w, rest = p.w - 2 * w, back = wide ? rest > 60 ? (+x.spine || 0) : rest : 0, left = wide ? x.direction === 'rtl' ? p.w / 2 - back / 2 - w : p.w / 2 + back / 2 : 0;
    const scale = 520 / Math.max(w, p.h) / H.MM, [ax, ay, bx, by] = page.getViewport({ scale }).convertToViewportRectangle([p.box.x, p.box.y, p.box.x + p.box.width, p.box.y + p.box.height]), c = document.createElement('canvas');
    c.width = Math.round(w * H.MM * scale); c.height = Math.round(p.h * H.MM * scale);
    await page.render({ canvasContext: c.getContext('2d'), viewport: page.getViewport({ scale, offsetX: -Math.min(ax, bx) - left * H.MM * scale, offsetY: -Math.min(ay, by) }) }).promise;
    return c.toDataURL('image/jpeg', .9);
  } finally { js.destroy(); }
}
async function shelfFronts() {
  fronts.delete(B.id);
  if (!hasSample() && !fronts.has('sample')) { fronts.set('sample', ''); try { fronts.set('sample', await frontPic({ bytes: await HKNalgae.cover(PDFLib, true) }, { w: HKNalgae.size[0], h: HKNalgae.size[1] }, DEF)); if (!$('shelf').hidden) drawShelf(); } catch (e) { console.warn(e); } }
  for (const b of [B, ...store.books.filter(b => b !== B)]) {
    if (fronts.has(b.id)) continue;
    const f = await files('readonly', s => s.get(`${b.id}/cover`)); let url = '';
    if (f) try {
      url = await frontPic(f, b, b === B ? st : settings(b.set));
    } catch (e) { console.warn(e); }
    fronts.set(b.id, url); if (url && !$('shelf').hidden) drawShelf();
  }
}
function drawShelf() {
  $('books').innerHTML = store.books.map(b => { const n = K.total(b), x = settings(b.set); return `<article class="bk${b === B ? ' on' : ''}" data-b="${b.id}"><button type="button" class="cv" data-do="open" aria-label="${esc(b.title)} 열기"><span style="aspect-ratio:${b.w}/${b.h}"${shelfArt(b, x)}</span></button><h3>${esc(b.title)}${b.sample ? `<small class="smp">${b.sample === HKNalgae.SIGN ? '샘플 책' : '예전 샘플'}</small>` : ''}</h3><p>${r1(b.w)}×${r1(b.h)}mm · ${BIND.find(z => z[0] === x.binding)[1]} · ${n}쪽${K.valid(b.due) ? ` · ${K.dday(today(), b.due)}` : ''}</p><div><button type="button" data-do="copy">복제</button><button type="button" data-do="out">파일로 저장</button><button type="button" data-do="del"${armed === b.id ? ' class="arm"' : ''}>${armed === b.id ? '정말 지우기' : '지우기'}</button></div></article>`; }).join('') + (hasSample() || localStorage[SAMPLE] === 'off' ? '' : `<article class="bk smpc"><button type="button" class="cv" data-do="sample"><span style="aspect-ratio:${HKNalgae.size.join('/')}"${fronts.get('sample') ? ` class="art"><img src="${fronts.get('sample')}" alt="">` : '><b>날개</b><small>이상</small>'}</span></button><h3>샘플 책</h3><p>글, 그림, 일정, 가공까지 채운 책을 꺼내 볼 수 있습니다. 지금 있는 책은 그대로입니다.</p><div><button type="button" data-do="sample">꺼내 보기</button><button type="button" data-do="nosample">치우기</button></div></article>`);
  $('getsample').hidden = hasSample() || localStorage[SAMPLE] !== 'off';
}
async function takeSample() { if (hasSample()) return; localStorage.removeItem(SAMPLE); const b = await putSample(HKNalgae.make(K, today())); store.books.push(b); await openBook(b); }
$('getsample').onclick = takeSample;
$('shelfbtn').onclick = () => { armed = ''; keep(); drawShelf(); drawVault(); $('shelf').hidden = false; $('closeshelf').focus(); shelfFaces(); shelfFronts(); };
$('closeshelf').onclick = () => { $('shelf').hidden = true; $('shelfbtn').focus(); };
$('books').onclick = async e => {
  const act = e.target.closest('[data-do]')?.dataset.do; if (act === 'sample') return takeSample(); if (act === 'nosample') { localStorage[SAMPLE] = 'off'; drawShelf(); return $('getsample').focus(); }
  const b = store.books.find(b => b.id === e.target.closest('.bk')?.dataset.b); if (!act || !b) return;
  if (act === 'open') return b === B ? $('closeshelf').click() : openBook(b);
  if (act === 'out') { try { await saveFile(`${b.title}.makpan`, await bookBytes(b), 'application/zip'); } catch (err) { console.error(err); hint('내보내지 못했습니다.'); } return; }
  if (act === 'copy') { const c = K.clean({ ...JSON.parse(JSON.stringify(b)), sample: '', id: K.id(), title: `${b.title} 사본` }); store.books.splice(store.books.indexOf(b) + 1, 0, c); await copyFiles(b.id, c.id); }
  if (act === 'del') {
    if (armed !== b.id) { armed = b.id; drawShelf(); document.querySelector('.arm').focus(); return; }
    armed = ''; store.books.splice(store.books.indexOf(b), 1); await dropBook(b.id); if (b.sample && !hasSample()) localStorage[SAMPLE] = 'off';
    if (b === B) { if (!store.books.length) store.books.push(K.newBook('새 책', 148, 210)); await openBook(store.books[0]); $('shelf').hidden = false; }
  }
  keep(); drawShelf();
};
async function bring(f) {
  try {
    const { raw, list } = await readBook(new Uint8Array(await f.arrayBuffer())), b = K.clean(raw); if (store.books.some(x => x.id === b.id)) b.id = K.id(); for (const k of artKeys(b)) { const x = cleanArt(raw.art?.[k]); if (x) await saveArt(b.id, k, x); }
    let lost = false; for (const { key, own, bytes, ...rest } of list) { if (own) lost ||= await files('readwrite', s => s.put({ ...rest, bytes }, `${b.id}/${key}`)) === null; else if (!await files('readonly', s => s.get(key))) { await files('readwrite', s => s.put(bytes.buffer, key)); const n = key.slice(5); if (!myFonts.includes(n)) myFonts.push(n); } }
    store.books.unshift(b); await openBook(b); if (lost) hint('책은 불러왔지만 함께 든 파일 일부를 저장하지 못했습니다.');
  }
  catch (e) { console.error(e); $('shelf').hidden = true; hint('막판에서 저장한 책 파일이 아닙니다.'); }
}
$('bring').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) bring(f); };
$('nsize').innerHTML = `<option value="">직접 입력</option>${sizeOpts('148x210')}`; $('nspace').innerHTML = opt([['', 'RGB'], ['coated', 'CMYK, 코팅지'], ['uncoated', 'CMYK, 비코팅지']], ''); $('nbind').innerHTML = opt(BIND.slice(0, 3).map(b => [b[0], b[1]]), 'perfect');
/* 판형: 목록에서 고르거나 가로·세로를 mm로 직접 */
const nSize = (w, h) => { $('nw').value = r2(w); $('nh').value = r2(h); const k = `${r2(w)}x${r2(h)}`; $('nsize').value = [...$('nsize').options].some(o => o.value === k) ? k : ''; drawNPlan(); };
const nWH = () => [Math.min(2000, Math.max(20, +$('nw').value || 148)), Math.min(2000, Math.max(20, +$('nh').value || 210))];
$('nsize').onchange = e => { e.stopPropagation(); if (e.target.value) nSize(...e.target.value.split('x').map(Number)); else $('nw').focus(); };
for (const id of ['nw', 'nh']) $(id).oninput = () => { const k = `${+$('nw').value}x${+$('nh').value}`; $('nsize').value = [...$('nsize').options].some(o => o.value === k) ? k : ''; clearTimeout(nSize.t); nSize.t = setTimeout(drawNPlan, 250); };
/* 템플릿 고르기. 그림은 samples.js */
$('ntpl').innerHTML = Object.entries(K.LOOKS).filter(([, L]) => !L.old).map(([k, L], i) => `<label><input class="vh" type="radio" name="tpl" value="${k}"${i ? '' : ' checked'}><span><img src="${HKSamples[k]}" alt="" width="640" height="427"></span><b>${L.name}</b><small>${L.note}</small></label>`).join('');
$('ntpl').addEventListener('change', e => { e.stopPropagation(); if (e.target.name !== 'tpl') return; const L = K.LOOKS[e.target.value]; nplan = K.plan(e.target.value); nSize(...L.size); $('nbind').value = L.binding; });
/* 마스터 미리 짜기: 레이아웃 A·B·C와 쓰임. 만들 때 K.fromPlan이 마스터로 바꾼다 */
let nplan = K.plan('book');
const nTpl = () => $('newform').elements.tpl.value || 'book';
function planThumb(row) {
  const [w, h] = nWH(), m = K.fromPlan(w, h, nTpl(), [row])[0], L = m.mirror ? m.R.map(f => ({ ...f, x: w - f.x - f.w })) : m.L, u = w / 60;
  const box = (f, dx) => `<rect x="${f.x + dx}" y="${f.y}" width="${f.w}" height="${f.h}" fill="#ff2fa81f" stroke="#ff2fa8" stroke-width="${u * .7}"/>`;
  return `<svg viewBox="${-u * 2} ${-u * 2} ${2 * w + u * 4} ${h + u * 4}" aria-hidden="true"><rect width="${2 * w}" height="${h}" fill="#fff"/>${L.map(f => box(f, 0)).join('')}${m.R.map(f => box(f, w)).join('')}<path d="M${w} 0v${h}" stroke="#bbb" stroke-width="${u * .4}"/></svg>`;
}
function drawNPlan() {
  const L = i => i < 26 ? String.fromCharCode(65 + i) : String(i + 1), [w, h] = nWH();
  $('nrows').innerHTML = nplan.map((r, i) => { const n = K.fromPlan(w, h, nTpl(), [r])[0].R.length; return `<li data-i="${i}"><b>${L(i)}</b><button type="button" class="nth" data-np="edit" aria-label="마스터 ${L(i)} 직접 짜기">${planThumb(r)}</button><input data-np="name" value="${esc(r.name)}" maxlength="60" aria-label="마스터 ${L(i)} 이름"><button type="button" class="chip nedit" data-np="edit">직접 짜기<small>글 상자 ${n}개</small></button><div class="uses" role="radiogroup" aria-label="마스터 ${L(i)} 쓰임">${Object.entries(K.USES).filter(([k]) => k).map(([k, [nm]]) => `<label><input class="vh" type="radio" name="use${i}" value="${k}" data-np="use"${r.use === k ? ' checked' : ''}><span>${nm}</span></label>`).join('')}</div>${nplan.length > 1 ? `<button type="button" class="x" data-np="del" aria-label="마스터 ${L(i)} 빼기">×</button>` : '<span></span>'}</li>`; }).join('');
}
$('nplan').addEventListener('change', e => { e.stopPropagation(); const t = e.target, r = nplan[+t.closest('li')?.dataset.i]; if (!r) return; if (t.dataset.np === 'name') r.name = t.value; if (t.dataset.np === 'use') r.use = t.value; });
$('nplan').addEventListener('input', e => { const t = e.target, r = nplan[+t.closest('li')?.dataset.i]; if (r && t.dataset.np === 'name') r.name = t.value; });
$('nplan').addEventListener('click', e => { const a = e.target.closest('[data-np]')?.dataset.np; if (a === 'add') { if (nplan.length >= 26) return; nplan.push({ name: '새 레이아웃', lay: 'one', use: '' }); drawNPlan(); $('nrows').lastElementChild.querySelector('input').select(); } if (a === 'base') { nplan = K.plan(nTpl()); drawNPlan(); } if (a === 'del') { nplan.splice(+e.target.closest('li').dataset.i, 1); drawNPlan(); } if (a === 'edit') openNPop(+e.target.closest('li').dataset.i); });
/* 마스터 직접 짜기: 팝업에서 글 상자를 끌어 그리고, 옮기고, 모서리로 크기를 바꾼다. 오른쪽 면에서 짜고 왼쪽 면은 뒤집어 보여 준다 */
const NP = { i: 0, R: [], sel: -1, drag: null };
const npop = document.createElement('dialog'); npop.id = 'npop'; npop.setAttribute('aria-labelledby', 'npt'); document.body.append(npop);
npop.innerHTML = `<header><h2 id="npt">마스터 짜기</h2><span id="npsize"></span></header><div class="npb"><div id="npsvg"></div><aside><p class="npn">빈 곳을 끌면 글 상자가 생기고, 상자를 끌면 옮겨지고, 모서리를 끌면 크기가 바뀝니다. 0.5mm와 여백 선에 붙습니다. 글은 상자 번호 순서대로 흘러갑니다.</p><div id="npside"></div><h3>처음 모양</h3><div class="npst">${[['one', '1단'], ['two', '2단'], ['three', '3단'], ['title', '제목 자리'], ['cap', '도판과 캡션'], ['blank', '비우기']].map(([k, n]) => `<button type="button" class="chip" data-nps="${k}">${n}</button>`).join('')}</div></aside></div><footer><button type="button" class="chip" data-npa="cancel">취소</button><button type="button" class="chip on" data-npa="ok">다 됐어요</button></footer>`;
function openNPop(i) {
  const r = nplan[i], [w, h] = nWH(); NP.i = i; NP.sel = -1; NP.R = K.fromPlan(w, h, nTpl(), [r])[0].R.map(f => ({ ...f }));
  $('npt').textContent = `마스터 ${i < 26 ? String.fromCharCode(65 + i) : i + 1} · ${r.name || '이름 없음'} 짜기`; $('npsize').textContent = `${r2(w)} × ${r2(h)}mm`; drawNPop(); npop.showModal();
}
function npMargins() { const [w, h] = nWH(), m = K.fromPlan(w, h, nTpl(), [{ lay: 'one' }])[0].m; return m; }
function drawNPop() {
  const [w, h] = nWH(), q = npMargins(), u = Math.max(2 * w, h) / 400, Rr = NP.R, Lr = Rr.map(f => ({ ...f, x: w - f.x - f.w }));
  const box = (f, i, ed) => `<rect class="${ed ? 'npf' : ''}" ${ed ? `data-b="${i}"` : ''} x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${ed && i === NP.sel ? '#ff2fa82a' : '#ff2fa812'}" stroke="#ff2fa8" stroke-width="${ed && i === NP.sel ? u * .9 : u * .45}"/><g pointer-events="none"><circle cx="${f.x + u * 6}" cy="${f.y + u * 6}" r="${u * 4.4}" fill="#ff2fa8"/><text x="${f.x + u * 6}" y="${f.y + u * 8.2}" font-size="${u * 6}" text-anchor="middle" fill="#000" font-weight="700">${i + 1}</text></g>` + (ed && i === NP.sel ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => `<rect class="nph" data-h="${a}${b}" data-b="${i}" x="${f.x + a * f.w - u * 3}" y="${f.y + b * f.h - u * 3}" width="${u * 6}" height="${u * 6}" fill="#fff" stroke="#111" stroke-width="${u * .4}"/>`).join('') : '');
  const marg = (x0, side) => `<rect x="${x0 + (side === 'R' ? q.i : q.o)}" y="${q.t}" width="${w - q.i - q.o}" height="${h - q.t - q.b}" fill="none" stroke="#9a3dff" stroke-width="${u * .35}" stroke-dasharray="${u * 3} ${u * 2}" pointer-events="none"/>`;
  $('npsvg').innerHTML = `<svg viewBox="${-u * 4} ${-u * 4} ${2 * w + u * 8} ${h + u * 12}"><rect width="${w}" height="${h}" fill="#fff"/><rect class="npbg" x="${w}" width="${w}" height="${h}" fill="#fff"/>${marg(0, 'L')}${marg(w, 'R')}<g opacity=".45" pointer-events="none">${Lr.map((f, i) => box(f, i, false)).join('')}</g><g transform="translate(${w} 0)">${Rr.map((f, i) => box(f, i, true)).join('')}</g><path d="M${w} 0v${h}" stroke="#aaa" stroke-width="${u * .4}" pointer-events="none"/><text x="${w / 2}" y="${h + u * 6.5}" font-size="${u * 4.2}" text-anchor="middle" fill="#888">왼쪽 면 (거울처럼 따라옴)</text><text x="${w * 1.5}" y="${h + u * 6.5}" font-size="${u * 4.2}" text-anchor="middle" fill="#888">오른쪽 면에서 짜기</text></svg>`;
  const f = Rr[NP.sel], num = (k, n, v) => `<label class="row"><span>${n}</span><span class="ctl"><input data-npk="${k}" type="number" step="any" inputmode="decimal" value="${r2(v)}"><em>mm</em></span></label>`;
  $('npside').innerHTML = f ? `<h3>${NP.sel + 1}번 글 상자</h3><div class="card">${num('x', '왼쪽에서', f.x)}${num('y', '위에서', f.y)}${num('w', '폭', f.w)}${num('h', '높이', f.h)}</div><div class="npst"><button type="button" class="chip" data-npa="up"${NP.sel ? '' : ' disabled'}>앞 순서로</button><button type="button" class="chip" data-npa="dn"${NP.sel < Rr.length - 1 ? '' : ' disabled'}>뒤 순서로</button><button type="button" class="chip" data-npa="del">지우기</button></div>` : `<p class="npn">글 상자 ${Rr.length}개. 상자를 누르면 숫자로도 고칠 수 있습니다.</p>`;
}
const npAt = e => { const s = $('npsvg').firstChild, p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return [p.x - nWH()[0], p.y]; };
const npSnap = (v, lines) => { for (const l of lines) if (Math.abs(v - l) < 1.2) return l; return Math.round(v * 2) / 2; };
function npLines() { const [w, h] = nWH(), q = npMargins(), X = [0, w, q.i, w - q.o, w / 2], Y = [0, h, q.t, h - q.b, h / 2]; NP.R.forEach((f, i) => { if (i !== NP.sel) { X.push(f.x, f.x + f.w); Y.push(f.y, f.y + f.h); } }); return [X, Y]; }
$('npsvg').addEventListener('pointerdown', e => {
  const t = e.target, [x, y] = npAt(e), [w] = nWH(); if (x < 0 || x > w) return; e.preventDefault(); $('npsvg').setPointerCapture(e.pointerId);
  if (t.dataset.h) { NP.sel = +t.dataset.b; NP.drag = { k: 'size', h: t.dataset.h, f0: { ...NP.R[NP.sel] } }; }
  else if (t.dataset.b) { NP.sel = +t.dataset.b; NP.drag = { k: 'move', x, y, f0: { ...NP.R[NP.sel] } }; }
  else { if (NP.R.length >= 60) return; NP.R.push({ x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, w: 1, h: 1 }); NP.sel = NP.R.length - 1; NP.drag = { k: 'new', x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 }; }
  drawNPop();
});
$('npsvg').addEventListener('pointermove', e => {
  const d = NP.drag; if (!d) return; const [x, y] = npAt(e), [w, h] = nWH(), f = NP.R[NP.sel], [X, Y] = npLines();
  if (d.k === 'move') { let nx = d.f0.x + x - d.x, ny = d.f0.y + y - d.y; const sx = npSnap(nx, X), ex = npSnap(nx + f.w, X); nx = Math.abs(sx - nx) <= Math.abs(ex - f.w - nx) ? sx : ex - f.w; const sy = npSnap(ny, Y), ey = npSnap(ny + f.h, Y); ny = Math.abs(sy - ny) <= Math.abs(ey - f.h - ny) ? sy : ey - f.h; f.x = Math.min(w - 1, Math.max(-f.w + 1, nx)); f.y = Math.min(h - 1, Math.max(-f.h + 1, ny)); }
  else { const ax = d.k === 'new' ? d.x : d.h[0] === '1' ? d.f0.x : d.f0.x + d.f0.w, ay = d.k === 'new' ? d.y : d.h[1] === '1' ? d.f0.y : d.f0.y + d.f0.h, bx = npSnap(Math.min(w, Math.max(0, x)), X), by = npSnap(Math.min(h, Math.max(0, y)), Y); f.x = Math.min(ax, bx); f.y = Math.min(ay, by); f.w = Math.max(1, Math.abs(bx - ax)); f.h = Math.max(1, Math.abs(by - ay)); }
  drawNPop();
});
const npUp = () => { const d = NP.drag; NP.drag = null; if (d?.k === 'new') { const f = NP.R[NP.sel]; if (f.w < 4 || f.h < 4) { NP.R.splice(NP.sel, 1); NP.sel = -1; } } drawNPop(); };
$('npsvg').addEventListener('pointerup', npUp); $('npsvg').addEventListener('pointercancel', npUp);
npop.addEventListener('change', e => { e.stopPropagation(); const k = e.target.dataset.npk, f = NP.R[NP.sel]; if (!k || !f || e.target.value === '') return; const v = +e.target.value; f[k] = k === 'w' || k === 'h' ? Math.max(1, r2(v)) : r2(v); drawNPop(); });
npop.addEventListener('click', e => {
  const a = e.target.closest('[data-npa]')?.dataset.npa, st0 = e.target.closest('[data-nps]')?.dataset.nps;
  if (st0) { const [w, h] = nWH(); NP.R = K.fromPlan(w, h, nTpl(), [{ lay: st0 }])[0].R.map(f => ({ ...f })); NP.sel = -1; return drawNPop(); }
  if (e.target === npop) return npop.close(); if (!a) return;
  if (a === 'cancel') return npop.close();
  if (a === 'ok') { const [w, h] = nWH(), r = nplan[NP.i]; r.R = NP.R.map(f => ({ x: r2(f.x), y: r2(f.y), w: r2(f.w), h: r2(f.h) })); r.Rw = w; r.Rh = h; r.lay = 'free'; npop.close(); return drawNPlan(); }
  const l = NP.R, i = NP.sel; if (a === 'del') { l.splice(i, 1); NP.sel = -1; } if (a === 'up' || a === 'dn') { const j = i + (a === 'up' ? -1 : 1); [l[i], l[j]] = [l[j], l[i]]; NP.sel = j; } drawNPop();
});
document.addEventListener('keydown', e => { if (!npop.open || NP.sel < 0 || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; const f = NP.R[NP.sel], d = e.shiftKey ? 5 : .5; if (e.key === 'Backspace' || e.key === 'Delete') { NP.R.splice(NP.sel, 1); NP.sel = -1; } else if (e.key.startsWith('Arrow')) { f.x += e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0; f.y += e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0; } else return; e.preventDefault(); drawNPop(); });
nSize(148, 210);
$('newform').onsubmit = e => { e.preventDefault(); const [w, h] = nWH(), tpl = nTpl(), b = K.newBook($('ntitle').value.trim() || '새 책', w, h, $('ndue').value, { binding: $('nbind').value }, tpl, nplan); if ($('nspace').value) b.space = $('nspace').value; $('nspace').value = ''; store.books.unshift(b); $('ntitle').value = $('ndue').value = ''; nplan = K.plan(tpl); drawNPlan(); b.set.tab = 'text'; openBook(b); };

/* ---------- 입력 ---------- */
document.addEventListener('change', e => {
  const t = e.target, k = t.id.replace(/^f-/, '');
  if (t.name === 'tab') { $('state').textContent = ''; if (writing) { flushText(); writing = null; } return go2(t.value); }
  else if (t.name === 'view') st.view = t.value;
  else if (t.id === 'title') { B.title = t.value.trim() || '이름 없는 책'; t.blur(); }
  else if (t.id === 'perPage') { B.perPage = Math.max(1, Math.round(+t.value) || 600); drawText(); return void refresh(); }
  else if (t.id === 'size') { if (t.value) { const q = t.value.split('x').map(Number); if (B.w > B.h) q.reverse(); K.resize(B, ...q); return void refresh(); } $('tw').focus(); return; }
  else if (t.id === 'tw' || t.id === 'th') { const v = t.value ? Math.min(2000, Math.max(20, +t.value)) : 0; if (v) K.resize(B, t.id === 'tw' ? v : B.w, t.id === 'th' ? v : B.h); return void refresh(); }
  else if (t.id === 'others') { if (!t.value) return; st[paperKey()] = t.value; J.cur = 0; }
  else if (t.name === 'binding' || t.name === 'paper') { st[t.name === 'paper' ? paperKey() : 'binding'] = t.value; J.cur = 0; }
  else if (k.startsWith('slot-')) { const m = { ...st.cSlots }; if (t.value === '') delete m[k.slice(5)]; else m[k.slice(5)] = +t.value; st.cSlots = m; }
  else if (t.id === 'cw' || t.id === 'ch') st[t.id] = t.value ? Math.min(3000, Math.max(50, +t.value)) : st[t.id];
  else if (/^spine(Ink|Bg)-\d$/.test(k)) { const [q, i] = k.split('-'), a = cmyk(st[q]) || [0, 0, 0, 0]; a[i] = Math.min(100, Math.max(0, +t.value || 0)); st[q] = a.join(' '); }
  else if (['numbers', 'showImage', 'showText', 'showStep', 'showMaster', 'showTags', 'showPress'].includes(t.id)) { st[t.id] = t.checked; }
  else if (AUTOS.some(a => a[0] === k)) {
    const set = { ...st[setKey()] }, kind = AUTOS.find(a => a[0] === k)[3];
    if (t.value === '') delete set[k];
    else set[k] = kind === 'sel' ? JSON.parse(t.value) : k === 'nest' ? Math.max(1, Math.round(+t.value)) : Math.max(0, +t.value);
    st[setKey()] = set;
  } else if ([...EXTRA, ...COVER].some(a => a[0] === k) || k === 'cBleedIn') st[k] = t.value;
  else if (CHECKS.some(a => a[0] === k)) st[k] = t.checked;
  else return;
  update();
});
$('title').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('zoom').addEventListener('input', e => { st.zoom = +e.target.value; const { w, h } = firstPage(); $('book').style.setProperty('--z', st.zoom * Math.min(1.6, w / h / .705) + 'px'); });
$('zoom').addEventListener('change', keep);
$('reset').onclick = () => { st[setKey()] = {}; if (isCover()) { st.cSlots = {}; st.spine = ''; st.pages = ''; } update(); };
$('swap').onclick = () => { [st.cw, st.ch] = [st.ch, st.cw]; update(); };
$('undo').onclick = goBack;
$('listbtn').onclick = () => { st.showList = !st.showList; keep(); update(); };
// 한 줄로 늘어놓은 책은 세로 휠로도 넘긴다
$('book').addEventListener('wheel', e => { if ($('stage').dataset.view === 'both' && !e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('book').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
$('help').onclick = () => $('guide').showModal();
$('guide').onclick = e => { if (e.target === $('guide')) $('guide').close(); };
$('chips').onclick = e => { const t = e.target.dataset.go; if (t) go2(t); };
$('addtext').onclick = () => { if (st.tab === 'draft') return document.querySelector('[data-dr=new]').click(); if (st.tab !== 'text') go2('text'); const p = partOf(sel) || B.parts.at(-1), el = p && document.querySelector(`.tb[data-part="${p.id}"] [data-do=add]`) || document.querySelector('[data-do=part]'); el.click(); };
$('list').onclick = e => {
  const f = e.target.closest('[data-fold]')?.dataset.fold, i = e.target.closest('[data-item]')?.dataset.item;
  if (f) { const p = B.parts.find(p => p.id === f); p.fold = !p.fold; keep(); drawList(); document.querySelector(`[data-fold="${f}"]`)?.focus(); }
  if (i) { openItem(i); document.querySelector(`#list [data-item="${i}"]`)?.focus(); }
};
$('list').ondblclick = e => { const i = e.target.closest('[data-item]')?.dataset.item; if (i && st.tab !== 'draft') go2('text', i); };
$('custom').addEventListener('input', shapeSheet);
$('side').addEventListener('click', e => {
  const k = e.target.dataset?.k;
  if (!k) return;
  e.preventDefault();
  if (k.startsWith('slot-')) { const m = { ...st.cSlots }; delete m[k.slice(5)]; st.cSlots = m; }
  else if (AUTOS.some(a => a[0] === k)) { const m = { ...st[setKey()] }; delete m[k]; st[setKey()] = m; }
  else st[k] = '';
  update();
});
$('pick').onchange = e => { e.stopPropagation(); J.cur = +e.target.value; draw(); };
const go = d => { if (J.pl && J.cur + d >= 0 && J.cur + d < J.pl.sheets.length) { J.cur += d; draw(); } };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
const step = d => { if (picks.size) { picks.clear(); paintPicks(); } if (!hasBook() || st.view === 'plates') return go(d); const q = spreads()[J.pos + (st.direction === 'rtl' ? -d : d)]; if (q) { openPage(Math.min(...q.filter(i => i !== null))); } };
$('view').onclick = e => { const p = e.target.dataset?.p; if (p !== undefined) openPage(+p, 'plate'); };

addEventListener('keydown', e => {
  const typing = e.target.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !/radio|checkbox|range/.test(e.target.type), cmd = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape' && !$('shelf').hidden) return $('closeshelf').click();
  if (cmd && e.key === 's') { e.preventDefault(); return void saveWork(); }
  if (cmd && e.key === 'o') { e.preventDefault(); return $('file').click(); }
  if (cmd && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); return !inkFirst() ? (e.shiftKey ? goFwd() : goBack()) : e.shiftKey ? stepInk(inkFwd, inkBack) : stepInk(inkBack, inkFwd); }
  if (st.tab === 'pages' && !typing && cmd && $('shelf').hidden && !document.querySelector('dialog[open]') && objCmd(e, keyOf(e))) return e.preventDefault();
  if (st.tab === 'pages' && !typing && !cmd && !e.altKey && $('shelf').hidden && !document.querySelector('dialog[open]') && boardKey(e)) return e.preventDefault();
  if (cmd && !e.shiftKey && !e.altKey && idle() && masterCmd(e)) return e.preventDefault();
  if (st.tab === 'master' && !typing && !cmd && $('shelf').hidden && !$('guide').open && masterKey(e)) return e.preventDefault();
  if (st.tab === 'spread' && !typing && $('shelf').hidden && !document.querySelector('dialog[open]') && SV.key(e)) return e.preventDefault();
  if (typing || cmd || /radio|range/.test(e.target.type) || !['body', 'cover'].includes(st.tab) || !$('shelf').hidden || $('guide').open) return;
  if (st.tab === 'body' && picks.size && pageKey(e)) return e.preventDefault();
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
});
function offerUpdate(u) {
  $('newver').hidden = false; $('newver').textContent = u.state === 'shell' ? '새 앱 받기' : `${u.version} 업데이트`; $('newver').title = u.notes || '';
  $('newver').onclick = () => { flushText(); if (document.activeElement !== document.body) document.activeElement.blur(); setTimeout(async () => { await keep(); harikomiApp.apply(); }, 200); };
}
/* ---------- 종이와 별색 ----------
   계산과 화면은 stock.js에 있고, 여기서는 지금 책의 쪽을 넘겨준다. 표지 쪽은 본문을 보던 중에도 꺼낼 수 있게 J를 잠깐만 바꾼다 */
const inJob = (j, f) => { const was = J; J = j; try { return f(); } finally { J = was; } };
const stock = HKStock.mount({ get B() { return B; }, get st() { return st; }, pick: HKPick, esc, opt, hint, files, saveFile, update: () => update(), name: pageName, list: () => jobs.body.list,
  book: () => { const s = jobs.body.src[0] || B; return { pages: bodyPages(), w: s.w, h: s.h, binding: st.binding, flap: +st.flap || 0 }; }, page: (no, px) => inJob(jobs.body, () => thumb(no, px, true)), coverPage: (no, px) => inJob(jobs.cover, () => thumb(no, px, true)),
  spot: { draw: () => spotUI.draw(), views: () => spotUI.views(), ready: () => spotUI.ready(), show: id => spotUI.show(id), paintTo: (...a) => spotUI.paintTo(...a) }, where: () => spots, tok: i => grid[i]?.tok, sigs: () => sigs(), cover: () => coverSeats() });
/* 표지에서 볼 쪽들 */
function coverSeats() { const c = jobs.cover; if (!c.doc || noCover() || (c.isSample && !cvOn())) return []; return inJob(c, () => { const src = c.src.length ? c.src : (c.src = H.readSource(c.doc, st.cBleedIn === '' ? null : Math.max(0, +st.cBleedIn || 0))), m = coverModel(src), at = (k, name) => m.slots[k] && src[m.slots[k] - 1] ? [{ no: m.slots[k], name, w: src[m.slots[k] - 1].w, h: src[m.slots[k] - 1].h }] : []; return m.spread ? [{ no: 1, name: '펼친 표지', w: src[0].w, h: src[0].h }] : st.direction === 'rtl' ? [...at('front', '앞표지'), ...at('back', '뒤표지')] : [...at('back', '뒤표지'), ...at('front', '앞표지')]; }); }
const spotUI = HKSpot.mount({ get B() { return B; }, get st() { return st; }, get jobs() { return jobs; }, INK: T.INK, stock, riso: () => riso, pick: HKPick, esc, opt, hint, update: () => update(), name: pageName, list: () => jobs.body.list, cover: coverSeats, draw: () => update(),
  book: () => { const s = jobs.body.src[0] || B; return { w: s.w, h: s.h }; }, ready: async () => { if (jobs.cover.isSample && jobs.cover.key !== cvKey()) await refresh(); } });

if (window.harikomiApp) {
  document.documentElement.classList.add('app');
  harikomiApp.on((what, arg) => { if (what === 'open') $('file').click(); if (what === 'work') saveWork(); if (what === 'save') plateNow(); if (what === 'undo') { if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) document.execCommand('undo'); else if (inkFirst()) stepInk(inkBack, inkFwd); else goBack(); } if (what === 'export') openOut(); if (what === 'help') $('help').click(); if (what === 'update') offerUpdate(arg); if (what === 'file') take(new File([arg.bytes], arg.name)); if (what === 'full') document.documentElement.classList.toggle('full', arg); });
}

/* ---------- 리소 ----------
   계산과 화면은 riso.js에 있고, 여기서는 지금 책과 판을 넘겨준다 */
const riso = HKRiso.mount({ get B() { return B; }, get st() { return st; }, get J() { return J; }, get o() { return o; }, get grid() { return grid; }, get spots() { return spots; }, H, K, PDFLib, pdfjs: pdfjsLib, thumb: (no, px) => thumb(no, px, true), esc, opt, hint, update, saveFile, isCover, rgb, zip: HKIdml.zip, spine: drawSpine, stamp: stampAt, runs: rangeText,
  name: k => isCover() ? SLOTS.find(s => s[0] === k)?.[1] || k : pageName(k), file: fileName, paper: () => paperOf().name, setPaper: id => { st[paperKey()] = id; J.cur = 0; update(); }, go: go2, finalDoc });
const photo = HKPhotoUI({ get B() { return B; }, get st() { return st; }, get J() { return J; }, get grid() { return grid; }, get busy() { return !!grab; }, K, T, $, esc, opt, r1, r2, files, faces, faceOf, laid, proofKey, proofed, sideOf, spreads, pageName, partOf, hasBook, headOf, inkOf, screenFace, propRows, seatLook, drip, lines, nowM, refresh, keep, hint, go2, openPage, layItem, picsAt, drawMaster, drawSpread, openMaster: m => { mid = m.id; go2('master'); }, unpick: () => { mf = null; mg = null; } });

/* 따로 만든 화면(plug.js)에 건네는 문. 책과 결과는 바뀌므로 그때그때 읽는다 */
HKPlug.start({ $, esc, K, T, H, INK: T.INK, get B() { return B; }, get st() { return st; }, get jobs() { return jobs; }, get grid() { return grid; }, get spots() { return spots; }, fullDoc, laid, faces, loadFace, usedFonts, fontName, kindOf, coverSlot, noCover, pageName, sideOf, spineNow, cmyk, press: () => spaceName(),
  visit, fxRows, rowName, insertWhere, saveFile, hint, today, keep, thumb, trimmed,
  showPage: i => { go2('body'); openPage(i); }, openAt: (tab, id) => { if (tab === 'master' && id) mid = id; go2(tab); if (tab === 'text' && id) openWriter(id); } });
HKMenu.start($('mode'), { say: hint }); // 탭이 모두 생긴 뒤에
HKLook.start(); // 메뉴 차례가 정해진 뒤에
const embedded = $('pdf-worker');
pdfjsLib.GlobalWorkerOptions.workerSrc = embedded ? URL.createObjectURL(new Blob([embedded.textContent], { type: 'text/javascript' })) : 'vendor/pdf.worker.min.js';
window.harikomiApp?.alive?.();
/* 시작 화면은 앱을 켤 때 한 번. 움직임을 줄인 Mac과 자동 시험에서는 건너뛴다 */
const INTRO = 'harikomi-intro'; $('introon').checked = localStorage[INTRO] !== 'off'; $('introon').onchange = e => { e.stopPropagation(); localStorage[INTRO] = e.target.checked ? 'on' : 'off'; };
$('introgo').onclick = () => { $('guide').close(); HKIntro.play(); };
if (localStorage[INTRO] !== 'off' && !navigator.webdriver) HKIntro.play(); // 동작 줄이기에서는 멈춘 글자만 잠깐 보인다
(fresh ? putSample(fresh) : newSample()).then(b => { const add = !fresh && b; return openBook(add && B.sample ? add : B).then(() => add); }).then(add => { if (fresh) hint('이상의 「날개」로 채운 샘플 책입니다. 탭을 차례로 눌러 둘러보고, 새 책은 책장에서 만드세요.'); if (add) hint('샘플 책이 72쪽 아트북으로 새로 나왔습니다. 전에 있던 샘플은 책장에 그대로 있습니다.'); window.harikomiApp?.ready(); }).catch(e => { $('sum').textContent = '프로그램을 시작하지 못했습니다. 페이지를 새로 고쳐 주세요.'; console.error(e); });
}
