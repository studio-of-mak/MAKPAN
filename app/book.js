/* 책의 원고와 일정 계산. 화면 코드와 분리되어 있어 Node에서도 그대로 돈다.
   날짜는 모두 'YYYY-MM-DD' 문자열이고, 계산은 UTC로 해서 시간대에 흔들리지 않는다. */
(function (root) {
  const Board = typeof module !== 'undefined' && module.exports ? require('./board.js') : root.HKBoard;
  const Rich = typeof module !== 'undefined' && module.exports ? require('./rich.js') : root.HKRich, Toc = typeof module !== 'undefined' && module.exports ? require('./toc.js') : root.HKToc, Note = typeof module !== 'undefined' && module.exports ? require('./note.js') : root.HKNote;
  const Riso = typeof module !== 'undefined' && module.exports ? require('./riso.js') : root.HKRiso;
  const Spec = typeof module !== 'undefined' && module.exports ? require('./spec.js') : root.HKSpec;
  const Proof = typeof module !== 'undefined' && module.exports ? require('./proof.js') : root.HKProof;
  const Photo = typeof module !== 'undefined' && module.exports ? require('./photo.js') : root.HKPhoto;
  const DAY = 864e5, id = () => Math.random().toString(36).slice(2, 9);
  const TYPES = { front: [0, '앞붙이'], title: [1, '장 시작'], text: [2, '본문'], plate: [3, '도판'], image: [4, '사진'], back: [5, '뒤붙이'] };
  const STATUS = ['대기', '작업 중', '교정', '완료'];
  // 판형(세로로 세운 크기). 국내 프린터와 복사기의 B 규격은 JIS이고, ISO B는 해외 인쇄물에 쓴다
  const SIZE_GROUPS = [
    ['A 규격', [['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148], ['A7', 74, 105], ['A8', 52, 74], ['A9', 37, 52], ['A10', 26, 37]]],
    ['B 규격 (국내 프린터, JIS)', [['B0', 1030, 1456], ['B1', 728, 1030], ['B2', 515, 728], ['B3', 364, 515], ['B4', 257, 364], ['B5', 182, 257], ['B6', 128, 182], ['B7', 91, 128], ['B8', 64, 91], ['B9', 45, 64], ['B10', 32, 45]]],
    ['B 규격 (국제, ISO)', [['ISO B0', 1000, 1414], ['ISO B1', 707, 1000], ['ISO B2', 500, 707], ['ISO B3', 353, 500], ['ISO B4', 250, 353], ['ISO B5', 176, 250], ['ISO B6', 125, 176], ['ISO B7', 88, 125], ['ISO B8', 62, 88], ['ISO B9', 44, 62], ['ISO B10', 31, 44]]],
    ['북미 프린터', [['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6], ['Tabloid', 279.4, 431.8], ['Executive', 184.2, 266.7], ['Half Letter', 139.7, 215.9]]],
    ['엽서와 사진', [['엽서', 100, 148], ['4×6인치', 101.6, 152.4], ['5×7인치', 127, 177.8], ['8×10인치', 203.2, 254]]],
    ['단행본', [['46판', 128, 188], ['신국판', 152, 225], ['크라운판', 176, 248], ['46배판', 188, 257]]],
  ];
  const SIZES = SIZE_GROUPS.flatMap(g => g[1]);
  // [단계, 걸리는 작업일]. 책과 업체에 따라 달라지는 어림값이라 화면에서 고칠 수 있다
  const STAGES = [['원고·이미지 마감', 0], ['디자인·조판', 12], ['1교', 5], ['2교', 4], ['3교와 확정', 3], ['하리꼬미·데이터 전달', 1], ['인쇄', 5], ['제본', 6], ['납품', 1]];

  const item = (type, name, pages = '', more = {}) => ({ id: id(), type, name, pages, chars: '', who: '', due: '', from: '', color: '', status: 0, text: '', master: '', pm: {}, ps: {}, n: 0, ...more });
  const part = (name, items) => ({ id: id(), name, items, plan: '', memo: '', aim: '', bx: '', by: '' });
  const stages = () => STAGES.map(([name, days]) => ({ id: id(), name, days, date: '', start: '', step: 0, color: '', done: false }));
  /* 별색과 후가공. marks의 t는 원고 쪽 이름표, 넣은 PDF의 쪽번호, 표지의 자리('cover:front') 가운데 하나 */
  const SORTS = ['잉크', '표면', '따내기', '접기', '종이', '기타'];
  const KINDS = [['별색', 0, 'pink'], ['형광 잉크', 0, 'yellow'], ['백색 잉크', 0, 'white'], ['박', 1, 'orange'], ['형압', 1, 'purple'], ['부분 UV', 1, 'blue'], ['도무송', 2, 'red'], ['타공', 2, 'gray'], ['레이저 커팅', 2, 'brown'], ['접어 넣기', 3, 'green'], ['다른 종이', 4, ''], ['리소', 0, '#1700f2']];
  const kinds = () => KINDS.map(([name, s, color]) => ({ id: id(), name, sort: SORTS[s], color }));
  /* 삽지. t쪽에서 d쪽 더 간 자리의 뒤에 들어간다. t가 비면 책 맨 앞에서 센다. x는 책등에서, y는 위에서 잰 자리(mm)이고 비면 알아서 놓는다 */
  const HOWS = [['tip', '낱장 붙이기'], ['between', '대와 대 사이에 넣기'], ['center', '접지 한가운데 끼우기'], ['loose', '붙이지 않고 끼우기']];
  const FACES = [[1, '한 면만'], [2, '2면 (낱장)'], [4, '4면 (한 번 접음)'], [6, '6면'], [8, '8면'], [12, '12면'], [16, '16면']];
  const insert = (more = {}) => ({ id: id(), name: '삽지', t: '', d: 0, w: '', h: '', x: '', y: '', faces: 2, paper: '', how: 'tip', note: '', done: false, fa: '', ba: '', ...more });
  /* n쪽 뒤에 넣을 수 있는지. sigs는 대마다의 [첫 쪽, 끝 쪽]이고 대가 없는 제본이면 null */
  function slip(how, faces, n, total, sigs) {
    if ((how === 'between' || how === 'center') && !sigs) return { ok: false, why: '이 방식은 접지가 있는 제본에서만 됩니다. ‘낱장 붙이기’를 고르세요.' };
    const fits = how === 'between' ? k => k === 0 || k === total || sigs.some(s => s[1] === k) : how === 'center' ? k => sigs.some(s => (s[1] - s[0] + 1) % 4 === 0 && (s[0] - 1 + s[1]) / 2 === k) : k => k % 2 === 0 || k === total;
    if (how === 'center' && faces % 4) return { ok: false, why: '한가운데에 끼우는 종이는 반으로 접으므로 4면, 8면처럼 4의 배수여야 합니다.' };
    if (fits(n)) return { ok: true };
    let near = null; for (let d = 1; d <= total && near === null; d++) near = n - d > 0 && fits(n - d) ? n - d : n + d < total && fits(n + d) ? n + d : null;
    return { ok: false, near, why: how === 'between' ? '이 자리는 한 대의 안쪽이라 대와 대 사이가 아닙니다.' : how === 'center' ? '이 자리는 접지 한가운데가 아닙니다.' : '앞뒤 두 쪽이 같은 종이의 양면이라 그 사이에는 넣을 수 없습니다.' };
  }
  function newBook(title, w, h, due = '', set = {}, tpl = 'book', rows = null) {
    if (!Object.hasOwn(LOOKS, tpl)) tpl = 'book';
    return { tpl, id: id(), title, plan: '', memo: '', w, h, due, off: '', perPage: 600, set, stages: stages(), hue: 2, kinds: kinds(), marks: [], inserts: [], board: [], riso: null, press: Spec.clean(), proof: Proof.clean(), masters: rows ? fromPlan(w, h, tpl, rows) : masters(w, h, tpl), styles: [], flow: { plan: null, pdf: null, out: [] }, folio: { from: 1, start: 1, before: 'none' }, parts: OPEN[tpl]() };
  }
  /* 템플릿마다 처음 놓아 두는 차례 */
  const OPEN = {
    book: () => [
      part('앞붙이', [item('front', '속표지', 2), item('front', '차례', 2)]),
      part('1장', [item('title', '1장 제목', 2), item('text', '1장 본문', 8)]),
      part('뒤붙이', [item('back', '판권', 1)])],
    zine: () => [
      part('시작', [item('title', '제목', 1)]),
      part('내용', [item('text', '글', 6), item('image', '사진', 8)]),
      part('끝', [item('back', '만든 사람', 1)])],
    mag: () => [
      part('앞부분', [item('front', '차례', 2), item('front', '편집장의 글', 2)]),
      part('기사 1', [item('title', '기사 1 시작', 2), item('text', '기사 1 본문', 6), item('image', '기사 1 화보', 4)]),
      part('기사 2', [item('title', '기사 2 시작', 2), item('text', '기사 2 본문', 6), item('image', '기사 2 화보', 4)]),
      part('뒷부분', [item('text', '짧은 소식', 3), item('back', '판권', 1)])],
    photo: () => [
      part('앞부분', [item('front', '속표지', 2), item('front', '여는 글', 2)]),
      part('도판', [item('title', '도판 시작', 2), item('image', '사진', 36)]),
      part('뒷부분', [item('text', '해설', 4), item('back', '도판 목록과 판권', 2)])],
  };
  /* 예시 책에 채우는 임의의 글 */
  const one = '이곳에는 본문이 들어갑니다. 지금 보이는 글은 글자 크기와 줄 길이, 행간을 가늠해 보려고 넣은 임의의 글이며 특별한 뜻은 없습니다. 짧은 문장도 있습니다. 조금 더 긴 문장은 줄이 바뀌는 자리와 문장 부호가 놓이는 모양을 살펴보기에 알맞습니다. “따옴표”와 (괄호), 숫자 1234도 함께 두었습니다.', two = '문단과 문단 사이는 마스터에서 정한 대로 나뉩니다. 원고 탭에서 이 글을 지우고 준비한 원고를 붙여 넣으면 쪽수와 펼침면, 인쇄판이 함께 바뀝니다. 글의 양이 늘면 쪽이 저절로 늘고, 줄면 쪽도 줄어듭니다. 글이 들어갈 자리와 글꼴은 마스터 탭에서 정합니다. 이 문단도 자리를 채우기 위한 글입니다.';
  const FILL = Array.from({ length: 24 }, (_, i) => i % 5 === 0 ? `# ${['작은 제목', '두 번째 작은 제목', '세 번째 작은 제목', '네 번째 작은 제목', '다섯 번째 작은 제목'][i / 5]}\n${one}` : i % 2 ? two : one).join('\n');
  const FILL_PS = { 3: { s: 'quote' }, 16: { s: 'quote' } }; // 임의의 글에서 인용문으로 앉힐 줄
  /* 1.1.0까지의 예시 책에 들어 있던 글을 임의의 글로 바꾼다. 옛 글은 여기 적지 않고 해시로만 알아보며, 쓰는 사람이 고친 글은 맞지 않으므로 그대로 남는다 */
  const OPENER = /^(# \d\n)?((첫째|둘째) 묶음|\d장\n제목)$/;
  const OLD = { '1wurbqp': FILL, '15rl6ym': '# 1\n첫째 묶음', '1fdhxi7': '# 2\n둘째 묶음', '8950ra': '책 제목', '1iqppyk': '1장 제목', '1tihqge': '1장\n제목', 'mydjn4': '본문 1', '1atwqah': FILL, '1s0vdop': '2장 제목', '1f1xm2f': '2장\n제목', 'te0ztg': '본문 2', '1r2f62v': '3장 제목', '28eflx': '3장\n제목', '1kyqi5p': '본문 3' };
  const hash = t => { let v = 2166136261; for (let i = 0; i < t.length; i++) v = Math.imul(v ^ t.charCodeAt(i), 16777619); return (v >>> 0).toString(36); };
  function refill(b) {
    const swap = t => { const k = hash(t); return Object.hasOwn(OLD, k) ? OLD[k] : t; };
    if (b.example) { b.title = swap(b.title); for (const p of b.parts) for (const it of p.items) { it.name = swap(it.name); if (it.text) it.text = swap(it.text); } if (untouched(b)) b.parts = sample(); }
    // 기본 조판이 바뀌었다. 아직 제 글을 넣지 않은 책에서, 손대지 않은 마스터만 새 값으로 바꾼다
    if (!b.parts.some(p => p.items.some(i => i.text && i.text !== FILL && !OPENER.test(i.text)))) for (const m of oldMasters(b)) resetMaster(b, m);
    for (const m of b.masters) if (m.pad === undefined) padOut(m, b.w, b.h);
    return b;
  }
  /* 예시 책의 차례. 이름은 모두 자리 표시이다 */
  const sample = () => [
    part('여는 쪽', [item('front', '제목 쪽', 1), item('front', '일러두기', 1), item('front', '차례', 2)]),
    part('첫째 묶음', [item('title', '첫째 묶음 시작', 1, { text: '# 1\n첫째 묶음' }), item('text', '글 하나', '', { text: FILL, ps: { ...FILL_PS }, status: 2 }), item('text', '글 둘', '', { chars: 7200, status: 1 })]),
    part('화보', [item('image', '화보 1–8', 8, { status: 1 })]),
    part('둘째 묶음', [item('title', '둘째 묶음 시작', 1, { text: '# 2\n둘째 묶음' }), item('text', '글 셋', '', { chars: 9000 }), item('text', '글 넷', '', { chars: 5400 }), item('plate', '도표', 2)]),
    part('닫는 쪽', [item('back', '찾아보기', 3), item('back', '판권', 1)])];
  /* 1.1.3까지의 예시 차례 그대로이면 새 차례로 바꾼다. 하나라도 고친 책은 건드리지 않는다 */
  const FIRST = '속표지/2,차례/2,1장 제목/2,본문 1/,도판 1–4/4,2장 제목/2,본문 2/,펼침면 사진/2,3장 제목/2,본문 3/,판권/1';
  const untouched = b => !b.flow.plan && !b.flow.pdf && b.title === '책 제목' && b.parts.map(p => p.name).join() === '앞부속,1장,2장,3장,뒷부속' && b.parts.flatMap(p => p.items).every(i => !i.master && !i.who && !i.due && !Object.keys(i.pm).length && !Object.keys(i.ps || {}).length && (!i.text || i.text === FILL || /^\d장\n제목$/.test(i.text))) && b.parts.flatMap(p => p.items).map(i => `${i.name}/${i.pages}`).join() === FIRST;
  function exampleBook(today, set = {}) {
    const b = newBook('책 제목', 148, 210, workBefore(add(today, 95), 1), { binding: 'perfect', paper: 'guk1', ...set });
    b.example = true;
    b.parts = sample();
    return b;
  }

  /* ---------- 마스터 ---------- */
  const half = v => Math.round(v * 2) / 2;
  /* 여백과 단으로 글 영역 만들기. 오른쪽에 놓이는 쪽 기준이라 안쪽이 왼쪽이다 */
  function byMargins(m, w, h) {
    const { t, b, i, o, c, g } = m, cw = (w - i - o - (c - 1) * g) / c, fh = h - t - b; if (cw < 2 || fh < 2) return [];
    return Array.from({ length: c }, (_, k) => ({ x: Math.round((i + k * (cw + g)) * 100) / 100, y: t, w: Math.round(cw * 100) / 100, h: fh }));
  }
  /* 글 상자 안쪽 여백. 글은 제자리에 둔 채 상자와 쪽 여백 선만 바깥으로 넓힌다. 상자끼리 겹치거나 쪽 끝에 닿으면 그만큼 덜 넓힌다 */
  function padOut(m, w, h, want = 4) {
    const r = v => Math.round(v * 100) / 100, all = [m.R, m.mirror ? [] : m.L]; let p = want;
    for (const l of all) l.forEach((f, i) => { p = Math.min(p, f.x - 1, f.y - 1, w - f.x - f.w - 1, h - f.y - f.h - 1); for (const q of l.slice(i + 1)) p = Math.min(p, (Math.max(q.x - f.x - f.w, f.x - q.x - q.w, q.y - f.y - f.h, f.y - q.y - q.h) - .5) / 2); });
    p = Math.min(p, m.m.t, m.m.b, m.m.i, m.m.o); if (m.m.c > 1) p = Math.min(p, (m.m.g - .5) / 2); p = Math.max(0, Math.floor(p * 2) / 2); m.pad = p; if (!p) return m;
    const f = q => ({ x: r(q.x - p), y: r(q.y - p), w: r(q.w + 2 * p), h: r(q.h + 2 * p) }); m.R = m.R.map(f); m.L = m.L.map(f); m.m = { ...m.m, t: r(m.m.t - p), b: r(m.m.b - p), i: r(m.m.i - p), o: r(m.m.o - p), ...(m.m.c > 1 ? { g: r(m.m.g - 2 * p) } : {}) }; return m;
  }
  /* 시작 템플릿. 새 책의 처음 값만 정하고, 그 뒤로는 모두 고칠 수 있다. base는 이 값들을 맞춰 본 판형이고 다른 판형에서는 비례로 옮긴다.
     단행본: 얇은 고딕을 왼끝에 맞추고 들여쓰지 않으며, 좁은 여백에 넉넉한 행간, 바깥 아래에 크고 얇은 쪽번호 */
  /* 잡지는 진(zine)으로 합쳤다. old는 책장에서 고를 수 없고, 전에 잡지로 만든 책만 그대로 쓴다 */
  const LOOKS = {
    book: { name: '단행본', note: '얇은 고딕 1단 · 자유로운 판형', size: [148, 210], binding: 'perfect', text: [10, 19], small: [9.5, 18], m: { t: 14, b: 15, i: 18, o: 14 }, font: 'pl', align: 'left', brk: 'word', indent: 0, track: -2, hs: 100, ff: 'plt', fs: 26, fi: 'k3', fx: 8, fy: 7 },
    zine: { name: '진(zine)', note: '자유로운 판형', size: [148, 210], binding: 'saddle', text: [9.5, 16], small: [8.5, 14], m: { t: 9, b: 19, i: 12, o: 9 }, font: 'pl', align: 'left', brk: 'word', indent: 0, track: -2, hs: 100, ink: 'navy', ff: 'plt', fs: 44, fi: 'green', fx: 7, fy: 7 },
    mag: { old: true, name: '잡지', note: '3단 명조', size: [210, 297], binding: 'perfect', text: [9, 14.5], small: [8.5, 13.5], m: { t: 24, b: 22, i: 18, o: 15, c: 3, g: 5 }, font: 'nm', align: 'justify', brk: 'char', indent: 1, track: -4, hs: 98, ff: 'plb', fs: 9, fi: 'k', head: 'title', fx: 15, fy: 11 },
    photo: { name: '사진집·도록', note: '도판 먼저 · 자유로운 판형', size: [203.2, 254], binding: 'perfect', text: [9, 16.5], small: [8.5, 15.5], m: { t: 22, b: 22, i: 20, o: 82 }, font: 'pl', align: 'left', brk: 'word', indent: 0, track: -2, hs: 100, ff: 'pl', fs: 8, fi: 'k', fx: 12, fy: 11 },
  };
  /* 글 영역의 높이는 행간의 배수로 맞춰 마주 보는 두 쪽의 줄이 나란하게 한다 */
  const PT = 25.4 / 72;
  function master(name, w, h, more = {}, tpl = 'book') {
    const L = LOOKS[tpl] || LOOKS.book, kx = w / L.size[0], ky = h / L.size[1], k = Math.min(kx, ky), [s0, l0] = k < .92 ? L.small : L.text, size = more.size ?? s0, lead = more.lead ?? l0, t = more.m?.t ?? half(L.m.t * ky), rows = Math.max(1, Math.floor((h - t - L.m.b * ky - size * PT) / (lead * PT) + 1e-6) + 1);
    const m = { t, b: Math.floor((h - t - ((rows - 1) * lead + size) * PT) * 10) / 10, i: half(L.m.i * kx), o: half(L.m.o * kx), c: L.m.c || 1, g: L.m.g || 5, ...more.m };
    return padOut({ v: 2, id: id(), name, auto: [], mirror: true, m, R: byMargins(m, w, h), L: [], gd: [], font: L.font, track: L.track, indent: L.indent, gap: 0, after: 0, hs: L.hs, left: 0, right: 0, styles: {}, align: L.align, brk: L.brk, ink: L.ink || 'k', folio: 'outer', head: L.head || 'none', ff: L.ff, fi: L.fi, fs: Math.max(5, half(L.fs * (L.fs > 12 ? Math.min(1.3, k) : 1))), fx: half(L.fx * kx), fy: half(L.fy * ky), ...more, size, lead, m }, w, h);
  }
  const TITLE = { book: [15, 26, 0], zine: [40, 46, 0], mag: [34, 42, .08], photo: [15, 26, .62] };
  function chapter(w, h, tpl = 'book') {
    const [size, lead, down] = TITLE[tpl] || TITLE.book, L = LOOKS[tpl] || LOOKS.book, k = Math.min(1.4, Math.max(.6, Math.min(w / L.size[0], h / L.size[1]))), z = half(size * k);
    return master('장 표제', w, h, { auto: ['title'], font: 'plb', size: z, lead: half(lead * k), track: -3, hs: 100, indent: 0, align: 'left', brk: 'word', folio: 'none', head: 'none', m: { t: half(h * down + L.m.t * h / L.size[1]), c: 1, ...(tpl === 'photo' ? { o: half(20 * w / L.size[0]) } : {}) }, styles: { head: { font: 'pl', size: Math.max(8, half(10 * k)), lead: half(lead * k), track: 0, gap: 0, after: 0 } } }, tpl);
  }
  const plain = (w, h, tpl = 'book') => {
    if (tpl !== 'photo') return master('빈 판', w, h, { auto: ['plate', 'image'], folio: 'none', head: 'none', R: [] }, tpl);
    const y = half(h - 30 * h / 254), x = half(20 * w / 203.2); return master('도판과 캡션', w, h, { auto: ['plate', 'image'], size: 7.5, lead: 12, R: [{ x, y, w: half(w * .4), h: Math.min(16, h - y - 2) }] }, tpl);
  };
  const masters = (w, h, tpl = 'book') => [master('본문', w, h, { auto: ['front', 'text', 'back'] }, tpl), chapter(w, h, tpl), plain(w, h, tpl), ...(tpl === 'mag' ? [master('본문 2단', w, h, { m: { c: 2 } }, tpl)] : [])];
  /* 책장에서 새 책을 만들 때 미리 짜는 마스터. 레이아웃(LAYS)과 쓰임(USES)을 고르면 그대로 마스터가 된다.
     쓰임은 그 마스터가 저절로 쓰일 원고 종류. 속지용은 속표지·간지 같은 앞붙이, 내지용은 차례·판권 같은 뒤붙이 */
  const LAYS = { one: '1단', two: '2단', three: '3단', title: '제목 자리', cap: '도판과 캡션', blank: '빈 판' };
  const USES = { text: ['본문용', ['text']], title: ['제목용', ['title']], sub: ['속지용', ['front']], inner: ['내지용', ['back']], plate: ['도판용', ['plate', 'image']], '': ['정하지 않음', []] };
  const PLANS = { book: [['본문', 'one', 'text'], ['장 표제', 'title', 'title'], ['빈 판', 'blank', 'plate']], zine: [['본문', 'one', 'text'], ['장 표제', 'title', 'title'], ['빈 판', 'blank', 'plate']], mag: [['본문', 'three', 'text'], ['장 표제', 'title', 'title'], ['빈 판', 'blank', 'plate']], photo: [['본문', 'one', 'text'], ['장 표제', 'title', 'title'], ['도판과 캡션', 'cap', 'plate']] };
  const half2 = v => Math.round(v * 100) / 100;
  const plan = (tpl = 'book') => (PLANS[tpl] || PLANS.book).map(([name, lay, use]) => ({ name, lay, use }));
  function layMaster(w, h, tpl, lay) {
    if (lay === 'title') return chapter(w, h, tpl);
    if (lay === 'blank') return master('', w, h, { folio: 'none', head: 'none', R: [] }, tpl);
    if (lay === 'cap') { const y = half(h - 30 * h / 254), x = half(20 * w / 203.2); return master('', w, h, { size: 7.5, lead: 12, R: [{ x, y, w: half(w * .4), h: Math.max(4, Math.min(16, h - y - 2)) }] }, tpl); }
    return master('', w, h, { m: { c: { two: 2, three: 3 }[lay] || 1 } }, tpl);
  }
  function fromPlan(w, h, tpl, rows) {
    const free = p => { const kx = w / (p.Rw || w), ky = h / (p.Rh || h), m = master('', w, h, {}, tpl); m.R = p.R.slice(0, 60).map(f => ({ x: half2(f.x * kx), y: half2(f.y * ky), w: Math.max(1, half2(f.w * kx)), h: Math.max(1, half2(f.h * ky)) })); m.L = []; m.mirror = true; return m; };
    const ms = rows.slice(0, 26).map(p => { const m = Array.isArray(p.R) ? free(p) : layMaster(w, h, tpl, Object.hasOwn(LAYS, p.lay) ? p.lay : 'one'); m.name = String(p.name || '').trim().slice(0, 60) || '마스터'; m.auto = []; m.use = Object.hasOwn(USES, p.use) ? p.use : ''; return m; });
    if (!ms.length) return masters(w, h, tpl);
    const taken = new Set(); for (const m of ms) for (const t of USES[m.use][1]) if (!taken.has(t)) { m.auto.push(t); taken.add(t); }
    const body = ms.find(m => m.use === 'text') || ms[0]; for (const t of ['front', 'text', 'back']) if (!taken.has(t)) { body.auto.push(t); taken.add(t); } // 정하지 않은 앞뒤붙이는 본문 마스터가 맡는다
    return ms;
  }
  /* 마스터를 기본 조판으로. 이름, 자동으로 쓸 원고, 안내선은 그대로 둔다 */
  function resetMaster(b, m) {
    const f = m.auto.includes('title') ? chapter : m.auto.length && m.auto.every(t => t === 'plate' || t === 'image') ? plain : (w, h, t) => master('', w, h, m.m.c === 2 && t === 'mag' ? { m: { c: 2 } } : {}, t), n = f(b.w, b.h, b.tpl);
    for (const k in n) if (!['id', 'name', 'auto', 'guides', 'net', 'styles'].includes(k)) m[k] = n[k];
    m.styles = { ...Object.fromEntries(Object.entries(m.styles).filter(([k]) => !STYLES.some(s => s[0] === k))), ...n.styles };
  }
  /* 1.5까지의 기본 조판에서 하나도 고치지 않은 마스터인지. 판형을 바꾸며 비례로 옮겨진 것도 알아본다 */
  function untuned(b, m) {
    const kind = { '본문': [10, 17.5, 'nm', 20, 'outer'], '장 표제': [20, 32, 'nmb', 210 * .26, 'none'], '빈 판': [10, 17.5, 'nm', 20, 'none'] }[m.name], k = Math.min(b.w / 148, b.h / 210); if (!kind || m.v === 2 || Object.keys(m.styles).length) return false;
    const near = (v, a, z) => Math.abs(v - a * k) <= .6 || Math.abs(v - a * z) <= .6, kx = b.w / 148, ky = b.h / 210, title = m.name === '장 표제', R = m.name === '빈 판' ? [] : byMargins(m.m, b.w, b.h);
    return m.size === kind[0] && m.lead === kind[1] && m.font === kind[2] && m.folio === kind[4] && m.track === -3 && m.hs === 100 && m.gap === 0 && m.after === 0 && m.left === 0 && m.right === 0 && m.indent === (title ? 0 : 1) && m.align === (title ? 'left' : 'justify') && m.brk === (title ? 'word' : 'char') && m.head === 'none' && m.fs === 8 && m.mirror
      && near(m.m.t, kind[3], ky) && near(m.m.b, 26, ky) && near(m.m.i, 20, kx) && near(m.m.o, 17, kx) && m.m.c === 1 && m.R.length === R.length && m.R.every((f, i) => ['x', 'y', 'w', 'h'].every(q => Math.abs(f[q] - R[i][q]) <= .6));
  }
  const oldMasters = b => b.masters.filter(m => untuned(b, m));
  /* 판형을 바꾸면 영역도 같은 비율로 옮긴다 */
  function resize(b, w, h) {
    const kx = w / b.w, ky = h / b.h, half = v => Math.round(v * 10) / 10, f = q => ({ x: half(q.x * kx), y: half(q.y * ky), w: half(q.w * kx), h: half(q.h * ky) });
    for (const m of b.masters) { m.R = m.R.map(f); m.L = m.L.map(f); m.m = { ...m.m, t: half(m.m.t * ky), b: half(m.m.b * ky), i: half(m.m.i * kx), o: half(m.m.o * kx) }; m.pad = half((m.pad || 0) * Math.min(kx, ky)); m.fx = half(m.fx * kx); m.fy = half(m.fy * ky); m.gd = (m.gd || []).map(g => ({ ...g, v: half(g.v * (g.a === 'x' ? kx : ky)) })); }
    for (const m of b.masters) Photo.resize(m.pics, kx, ky); for (const p of b.parts) for (const it of p.items) Photo.resize(it.pics, kx, ky);
    b.w = w; b.h = h;
  }
  const baseOf = (b, it, k = 0) => b.masters.find(m => m.id === it.pm?.[k]) || b.masters.find(m => m.id === it.master) || b.masters.find(m => m.auto.includes(it.type)) || b.masters[0];
  /* 쪽마다 마스터 항목 재정의: it.po[k] = { R, L }가 있으면 그 쪽에서만 마스터의 글 영역을 바꿔 쓴다 */
  const masterOf = (b, it, k = 0) => { const m = baseOf(b, it, k), o = it.po?.[k]; return o ? { ...m, R: o.R, L: o.L, over: true } : m; };
  /* 단락 스타일의 이름. 스타일은 모든 마스터에 같은 이름으로 있고 값만 마스터마다 다르다 */
  const STYLES = [['body', '본문'], ['head', '소제목'], ['quote', '인용문'], ['note', '캡션'], ['foot', '각주'], ['toc', '차례'], ['toc2', '차례 소제목']];
  const INKS = ['k', 'k3', 'navy', 'green', 'blue', 'pink', 'red', 'white']; // 색은 type.js의 INK
  const ALIGN = ['justify', 'left', 'center', 'right', 'jcenter', 'jright', 'jall', 'in', 'out'];
  const LIM = { size: [3, 200], lead: [3, 400], track: [-30, 100], hs: [30, 300], indent: [0, 20], left: [0, 900], right: [0, 900], gap: [0, 200], after: [0, 200] };
  const styles = b => [...STYLES, ...b.styles.map(s => [s.id, s.name])], hasStyle = (b, i) => styles(b).some(s => s[0] === i);
  function addStyle(b, name, valueOf) { const i = id(); b.styles.push({ id: i, name }); for (const m of b.masters) (m.styles = m.styles || {})[i] = valueOf(m); return i; }
  function dropStyle(b, i) { b.styles = b.styles.filter(s => s.id !== i); for (const m of b.masters) if (m.styles) delete m.styles[i]; for (const p of b.parts) for (const it of p.items) for (const k in it.ps) if (it.ps[k].s === i) { delete it.ps[k].s; if (!Object.keys(it.ps[k]).length) delete it.ps[k]; } }
  /* 글을 고치면 문단마다 준 스타일도 줄을 따라 옮긴다. 앞뒤로 같은 줄은 그대로 두고 바뀐 줄은 있던 자리의 것을 물려받는다 */
  function shift(ps, was, now) {
    if (!Object.keys(ps).length) return ps;
    const a = was.split('\n'), b = now.split('\n'); let p = 0, q = 0; const most = Math.min(a.length, b.length);
    while (p < most && a[p] === b[p]) p++; while (q < most - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
    const mid = a.length - q - p, out = {}, put = (i, v) => { if (v) out[i] = { ...v }; };
    for (const k in ps) { if (+k < p) put(k, ps[k]); else if (+k >= a.length - q) put(+k + b.length - a.length, ps[k]); }
    for (let i = p; i < b.length - q; i++) { const from = mid ? ps[p + Math.min(i - p, mid - 1)] : ps[p - 1]; if (mid || !['head', 'note'].includes(from?.s)) put(i, from); }
    return out;
  }
  const letter = (b, m) => { const i = b.masters.findIndex(x => x.id === m.id); return i < 26 ? String.fromCharCode(65 + i) : String(i + 1); };

  /* ---------- 쪽 배열 ----------
     쪽 하나를 이름표로 부른다. 원고 쪽은 '원고id:몇 번째', PDF 쪽은 번호, 일부러 넣은 빈 쪽은 0.
     손대지 않은 배열은 null로 두고, 손댄 뒤에 원고가 늘거나 줄면 원래 이웃 옆에 끼워 넣는다 */
  const natural = b => layout(b).map(x => `${x.item.id}:${x.k}`);
  function reconcile(order, nat, out = []) {
    if (!order) return out.length ? nat.filter(t => !out.includes(t)) : [...nat];
    const have = new Set(nat), seen = new Set(), gone = new Set(out), res = order.filter(t => t === 0 || (have.has(t) && !gone.has(t) && !seen.has(t) && seen.add(t)));
    let prev = null; const after = new Map(), head = [];
    for (const t of nat) { if (gone.has(t)) continue; if (seen.has(t)) prev = t; else if (prev === null) head.push(t); else after.set(prev, [...after.get(prev) || [], t]); }
    return [...head, ...res.flatMap(t => t !== 0 && after.has(t) ? [t, ...after.get(t)] : [t])];
  }
  const same = (a, b) => a.length === b.length && a.every((t, i) => t === b[i]);
  /* 두 쪽에 걸친 그림(펼침 그림)이 앞뒤 장으로 갈라지는 자리를 읽는 순서에서 찾는다. 첫 쪽은 혼자이므로 홀수 자리(0부터)가 먼저 오는 면이다 */
  function pairAt(b, seq, i) {
    const a = seq[i] && owner(b, seq[i]), c = seq[i + 1] && owner(b, seq[i + 1]); if (!a || !c) return false; const on = o => (o.item.pics || []).filter(q => q.k === o.k), p = on(a), q = on(c);
    return !!(p.length || q.length) && Photo.pair(p, q, b.w, b.set?.direction === 'rtl' ? 'R' : 'L', a.item === c.item && c.k === a.k + 1);
  }
  const splits = (b, seq, lead = 0) => b.set?.binding === 'nup' ? [] : seq.flatMap((_, i) => (i + lead) % 2 === 0 && pairAt(b, seq, i) ? [i] : []);
  /* 갈라진 펼침 그림을 다시 마주 보게 한다. 글 사이에 있으면 이어지는 글 한 쪽을 앞으로 당기고, 아니면 앞에 빈 쪽을 넣는다(이미 빈 쪽이 있으면 뺀다).
     저장된 배열은 건드리지 않으므로 글이 줄면 제자리로 돌아간다. { seq, moved 당긴 곳, added 넣은 빈 쪽 } */
  function hold(b, seq) {
    const text = t => { const o = t && owner(b, t); return o && o.item.text && !(o.item.pics || []).some(q => q.k === o.k) ? o : null; }, at = b.set?.blankAt; let lead = 0, out;
    for (let round = 0; round < 4; round++) { // 맞춤 빈 쪽을 책 앞에 넣는 책은 빈 쪽 수에 따라 면이 바뀐다
      const s = [...seq]; let moved = 0, added = 0;
      for (let i = 0; i < s.length - 1; i++) {
        const up = i ? lead : 0; if (!pairAt(b, s, i)) continue; if ((i + up) % 2 === 1) { i++; continue; }
        const p = text(s[i - 1]), n = text(s[i + 2]);
        if (p && n && p.item === n.item && !pairAt(b, s, i + 2)) { s.splice(i, 0, ...s.splice(i + 2, 1)); moved++; i += 2; }
        else if (i > 1 && s[i - 1] === 0) { s.splice(i - 1, 1); added--; }
        else { s.splice(i, 0, 0); added++; i += 2; }
      }
      out = { seq: s, moved, added }; const next = at === 'front' && b.set.binding !== 'nup' ? (4 - s.length % 4) % 4 : 0; if (next === lead) break; lead = next;
    }
    return out;
  }
  const rawSeq = b => reconcile(b.flow.plan, natural(b)), held = b => b.flow.hold === false || b.set?.binding === 'nup' || !b.parts.some(p => p.items.some(i => i.pics?.length)) ? { seq: rawSeq(b), moved: 0, added: 0 } : hold(b, rawSeq(b)), planSeq = b => held(b).seq;
  const setPlan = (b, seq) => { b.flow.plan = same(seq, natural(b)) ? null : seq; };
  const split = t => { const i = t.indexOf(':'); return [t.slice(0, i), +t.slice(i + 1)]; };
  const itemById = (b, i) => { for (const p of b.parts) for (const it of p.items) if (it.id === i) return { part: p, item: it }; };
  const owner = (b, t) => { if (!t) return null; const [i, k] = split(t), f = itemById(b, i); return f && { ...f, k }; };
  /* 고른 자리(at)를 to 앞으로 옮긴다 */
  function move(seq, at, to) { const s = new Set(at), pick = seq.filter((_, i) => s.has(i)), before = seq.slice(0, to).filter((_, i) => !s.has(i)), rest = seq.slice(to).filter((_, i) => !s.has(i + to)); return [...before, ...pick, ...rest]; }
  /* 원고의 쪽 번호가 바뀌면 그 쪽에 붙인 가공과 삽지도 따라간다. to(k)가 null이면 없어진 쪽 */
  function carry(b, it, to) {
    const go = t => { if (typeof t !== 'string' || t.startsWith('cover:') || split(t)[0] !== it) return t; const k = to(split(t)[1]); return k === null ? null : `${it}:${k}`; };
    Proof.carry(b.proof, go);
    const own = itemById(b, it)?.item; if (own?.pics) own.pics = own.pics.flatMap(q => { const k = to(q.k); return k === null ? [] : [{ ...q, k }]; });
    b.marks = b.marks.flatMap(m => { const t = go(m.t); return t === null ? [] : [{ ...m, t }]; }); if (b.stock?.leaves) b.stock.leaves = b.stock.leaves.map(g => ({ ...g, at: g.at.map(go).filter(t => t !== null) })).filter(g => g.at.length); if (b.riso) b.riso.pages = b.riso.pages.flatMap(p => { const t = go(p.t); return t === null ? [] : [{ ...p, t }]; });
    for (const s of b.inserts) if (s.t) { let t = go(s.t); if (t === null) { let k = split(s.t)[1]; while (k-- > 0 && (t = go(`${it}:${k}`)) === null); s.d = 0; } if (t !== null) s.t = t; }
  }
  /* 원고 쪽 빼기: 그 원고의 쪽수를 줄이고 남은 쪽의 번호를 다시 매긴다. 글이 앉은 쪽은 빼지 않는다 */
  function removePlan(b, at) {
    const seq = planSeq(b), s = new Set(at.filter(i => { const o = owner(b, seq[i]); return !o || !o.item.text; })), hit = new Set([...s].filter(i => seq[i]).map(i => split(seq[i])[0]));
    const rest = seq.filter((_, i) => !s.has(i));
    for (const i of hit) {
      const mine = rest.filter(t => t && split(t)[0] === i).map(t => split(t)[1]).sort((x, y) => x - y), { item: it } = itemById(b, i), pm = {};
      mine.forEach((k, q) => { if (it.pm[k]) pm[q] = it.pm[k]; }); it.pages = mine.length; it.pm = pm;
      carry(b, i, k => { const q = mine.indexOf(k); return q < 0 ? null : q; });
      rest.forEach((t, q) => { if (t && split(t)[0] === i) rest[q] = `${i}:${mine.indexOf(split(t)[1])}`; });
    }
    setPlan(b, rest); return s.size;
  }
  /* 원고 쪽 하나를 바로 뒤에 늘린다 */
  function growPlan(b, at) {
    const seq = planSeq(b), o = owner(b, seq[at]); if (!o || o.item.text) return false;
    const it = o.item, n = pagesOf(b, it), pm = {}; for (const k in it.pm) pm[+k > o.k ? +k + 1 : k] = it.pm[k];
    const next = seq.flatMap((t, i) => { if (!t) return [t]; const [q, k] = split(t); if (q !== it.id) return [t]; const u = `${q}:${k > o.k ? k + 1 : k}`; return i === at ? [u, `${q}:${o.k + 1}`] : [u]; });
    it.pages = n + 1; it.pm = pm; carry(b, it.id, k => k > o.k ? k + 1 : k); setPlan(b, next); return true;
  }
  /* 원고 목록에서 옮긴 원고는 배열에서도 새 이웃을 따라가게 이름표를 떼어 둔다 */
  const loosen = (b, ids) => { if (b.flow.plan) b.flow.plan = b.flow.plan.filter(t => t === 0 || !ids.includes(split(t)[0])); };
  /* 장 표제가 짝수 쪽에서 시작하면 앞에 빈 쪽을 넣는다. seq는 이름표, own은 자리마다의 원고 */
  function toOdd(seq, own) { const out = []; let n = 0; seq.forEach((t, i) => { const o = own[i]; if (o && o.item.type === 'title' && o.k === 0 && out.length % 2) { out.push(0); n++; } out.push(t); }); return [out, n]; }

  const roman = n => { let s = ''; for (const [v, r] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { s += r; n -= v; } return s; };
  const folio = (b, pos) => pos >= b.folio.from ? String(b.folio.start + pos - b.folio.from) : b.folio.before === 'roman' ? roman(pos) : '';

  /* 글이 있으면 앉힌 결과(n)를, 쪽수를 적었으면 그 값을, 아니면 글자 수로 어림한다 */
  const guessed = it => it.pages === '' && !it.text && +it.chars > 0;
  const pagesOf = (b, it) => it.pages !== '' ? Math.max(0, Math.round(+it.pages) || 0) : it.text ? it.n || Math.ceil(it.text.length / Math.max(1, +b.perPage || 1)) : guessed(it) ? Math.ceil(it.chars / Math.max(1, +b.perPage || 1)) : 0;
  const total = b => b.parts.reduce((a, p) => a + partPages(b, p), 0);
  const partPages = (b, p) => p.items.reduce((a, it) => a + pagesOf(b, it), 0);
  /* 책 순서대로 한 쪽에 하나씩: 어느 원고의 몇 번째 쪽인지 */
  const layout = b => b.parts.flatMap(p => p.items.flatMap(it => Array.from({ length: pagesOf(b, it) }, (_, k) => ({ part: p, item: it, k }))));

  /* ---------- 날짜 ---------- */
  const ms = d => Date.parse(d + 'T00:00:00Z'), str = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => str(ms(d) + n * DAY), diff = (a, b) => Math.round((ms(b) - ms(a)) / DAY), dow = d => new Date(ms(d)).getUTCDay();
  const valid = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(ms(d)) && str(ms(d)) === d;
  let lunar; const years = {};
  function lunarMD(d) {
    lunar = lunar || new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    const p = Object.fromEntries(lunar.formatToParts(ms(d)).map(x => [x.type, x.value])); // 윤달은 '4bis'처럼 나온다
    return `${p.month}/${p.day}`;
  }
  /* 한국 공휴일과 대체공휴일. 임시공휴일과 선거일은 알 수 없으므로 '쉬는 날'에 직접 적는다 */
  function holidays(y) {
    if (years[y]) return years[y];
    const set = new Set(), late = [], fix = m => `${y}-${m}`;
    ['01-01', '06-06', '05-01'].forEach(m => set.add(fix(m)));
    const single = ['03-01', '05-05', '08-15', '10-03', '10-09', '12-25'].map(fix), triple = [];
    if (y >= 2026) single.push(fix('07-17'));
    for (let d = fix('01-15'); d < fix('10-20'); d = add(d, 1)) {
      const k = lunarMD(d);
      if (k === '1/1' || k === '8/15') triple.push([add(d, -1), d, add(d, 1)]);
      if (k === '4/8') single.push(d);
    }
    triple.forEach(t => { t.forEach(d => set.add(d)); if (t.some(d => dow(d) === 0)) late.push(t[2]); });
    single.sort().forEach(d => { if (set.has(d) || dow(d) % 6 === 0) late.push(d); set.add(d); });
    late.sort().forEach(d => { do d = add(d, 1); while (set.has(d) || dow(d) % 6 === 0); set.add(d); });
    return years[y] = set;
  }
  const extra = t => new Set(String(t || '').split(/[\s,]+/).filter(valid));
  const works = (d, off) => dow(d) % 6 !== 0 && !holidays(+d.slice(0, 4)).has(d) && !off?.has(d);
  function workBefore(d, n, off) { while (n > 0) { d = add(d, -1); if (works(d, off)) n--; } while (!works(d, off)) d = add(d, -1); return d; }
  function workDays(a, b, off) { let n = 0; for (let d = add(a, 1); d <= b; d = add(d, 1)) if (works(d, off)) n++; return n; }

  /* 납품일에서 거꾸로 세어 단계마다 마감을 정한다. 직접 적은 날짜가 있으면 거기서부터 다시 센다 */
  function schedule(b) {
    if (!valid(b.due)) return [];
    const off = extra(b.off), n = b.stages.length, out = Array(n);
    for (let i = n - 1; i >= 0; i--) {
      const s = b.stages[i], next = out[i + 1], days = Math.max(0, Math.round(+s.days) || 0);
      const auto = next ? next.begin ? workBefore(next.begin, 1, off) : workBefore(next.end, next.days, off) : b.due, end = next && valid(s.date) ? s.date : auto;
      out[i] = { stage: s, days, end, auto, begin: valid(s.start) && s.start <= end ? s.start : '', pinned: (!!next && valid(s.date)) || valid(s.start), tight: !!next && end > auto };
    }
    out.forEach((o, i) => { if (o.begin) { o.start = o.begin; return; } o.start = i ? (o.days ? nextWork(out[i - 1].end, off) : o.end) : workBefore(o.end, o.days, off); if (o.start > o.end) o.start = o.end; });
    return out;
  }
  /* 타임라인에서 끌어 놓은 자리로 옮긴다. 다른 단계는 보이던 자리에 그대로 두고, together이면 앞 단계들을 같은 날수만큼 함께 옮긴다 */
  function place(b, stage, start, end, together) {
    const was = schedule(b), k = b.stages.indexOf(stage), last = b.stages.length - 1, by = together ? diff(was[k].start, start) : 0; if (k < 0 || !was.length) return;
    if (k === last) b.due = end; stage.date = k === last ? '' : end; stage.start = start; stage.days = workDays(add(start, -1), end, extra(b.off));
    for (let i = last; i >= 0; i--) {
      if (i === k) continue; const d = i < k ? by : 0, from = add(was[i].start, d), to = add(was[i].end, d), now = schedule(b)[i];
      if (now.start !== from || now.end !== to) { b.stages[i].start = from; if (i < last) b.stages[i].date = to; }
    }
  }
  const setStep = (t, v) => { t.step = v; t.done = v === 4; };
  /* 새 일정은 끝나는 날 순서에 맞는 자리에 끼운다. 마지막 단계(납품)는 늘 맨 뒤 */
  function addStage(b, name, start, end) {
    const was = schedule(b), t = { id: id(), name, days: 1, date: end, start, step: 0, color: '', done: false }; let at = was.findIndex(o => o.end > end); if (at < 0) at = b.stages.length - 1;
    was.forEach((o, i) => { o.stage.start = o.start; if (i < was.length - 1) o.stage.date = o.end; }); b.stages.splice(at, 0, t); place(b, t, start, end); return t;
  }
  const autoDates = l => l.forEach(t => { t.start = t.date = ''; });
  /* 인디자인의 쪽 색은 정해진 이름만 받는다. 직접 고른 색은 화면에서 가장 가까운 이름으로 넣는다 (RGB는 어림값) */
  const UICOLORS = { LightBlue: '#4f99ff', Red: '#ff0000', Green: '#4fff4f', Blue: '#4f4fff', Yellow: '#ffff4f', Magenta: '#ff4fff', Cyan: '#4fffff', Gray: '#808080', Black: '#000000', Orange: '#ff6600', DarkGreen: '#005400', Teal: '#009999', Tan: '#cc9966', Brown: '#993300', Violet: '#9933ff', Gold: '#ff9900', DarkBlue: '#000099', Pink: '#ff99cc', Lavender: '#9999ff', BrickRed: '#990000', OliveGreen: '#666600', Peach: '#ff9999', Burgundy: '#990033', GrassGreen: '#99cc00', Ochre: '#cc6600', Purple: '#660066', LightGray: '#bababa', White: '#ffffff' };
  function uiColor(x) { const rgb = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), a = rgb(x), far = v => { const b = rgb(v); return 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2; }; return Object.entries(UICOLORS).reduce((p, q) => far(q[1]) < far(p[1]) ? q : p)[0]; }
  const COLORS = [['', '네온그린'], ['gray', '하늘'], ['brown', '살구'], ['orange', '주황'], ['yellow', '노랑'], ['green', '민트'], ['blue', '파랑'], ['purple', '보라'], ['pink', '분홍'], ['red', '빨강'], ['white', '흰색']];
  function nextWork(d, off) { do d = add(d, 1); while (!works(d, off)); return d; }
  const dday = (today, d) => { const n = diff(today, d); return n === 0 ? '오늘' : n > 0 ? `${n}일 남음` : `${-n}일 지남`; };
  const short = d => `${+d.slice(5, 7)}/${+d.slice(8)} (${'일월화수목금토'[dow(d)]})`;

  /* 원고와 일정에서 사람이 봐야 할 것 */
  function warnings(b, today, pdfPages) {
    const out = [], items = b.parts.flatMap(p => p.items), sc = schedule(b), n = planSeq(b).length;
    if (pdfPages && pdfPages !== n) out.push(`원고로 짠 책은 ${n}쪽인데 넣은 PDF는 ${pdfPages}쪽입니다.`);
    const names = l => l.slice(0, 3).map(i => `‘${i.name || '이름 없음'}’`).join(', ') + (l.length > 3 ? ` 등 ${l.length}개` : '');
    const none = items.filter(i => !pagesOf(b, i)); if (none.length) out.push(`${names(none)}의 쪽수가 정해지지 않았습니다.`);
    const late = items.filter(i => i.status < 3 && valid(i.due) && i.due < today); if (late.length) out.push(`${names(late)}의 원고 마감이 지났습니다.`);
    if (sc.length) {
      const over = items.filter(i => i.status < 3 && valid(i.due) && i.due > sc[0].end); if (over.length) out.push(`${names(over)}의 마감이 ‘${sc[0].stage.name}’(${short(sc[0].end)})보다 늦습니다.`);
      sc.filter(s => !s.stage.done && s.end < today).forEach(s => out.push(`‘${s.stage.name}’ 날짜(${short(s.end)})가 지났습니다.`));
      sc.forEach((s, i) => { if (s.tight && sc[i + 1].begin) out.push(`‘${s.stage.name}’와 ‘${sc[i + 1].stage.name}’ 일정이 겹칩니다.`); else if (s.tight) out.push(`‘${s.stage.name}’ 날짜 다음에 ‘${sc[i + 1].stage.name}’을 할 작업일이 모자랍니다. 늦어도 ${short(s.auto)}까지 끝내야 합니다.`); });
    }
    return out;
  }

  const Stock = () => typeof module !== 'undefined' && module.exports ? require('./stock.js') : root.HKStock; // 종이와 별색. 고치지 않은 책에는 없다
  /* 남이 만든 파일이나 오래된 저장 내용도 화면이 믿고 쓸 수 있는 꼴로 */
  function clean(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.parts)) throw new Error('책 파일이 아닙니다');
    const long = v => typeof v === 'string' ? v.slice(0, 20000) : '', s = v => typeof v === 'string' ? v.slice(0, 500) : '', num = (v, d, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) && v !== '' && v !== null ? +v : d)), opt = v => v === '' || v == null || !Number.isFinite(+v) ? '' : Math.max(0, +v), date = v => valid(s(v)) ? v : '', okId = v => /^[a-z0-9]{1,12}$/.test(v) ? v : id();
    const F = l => (Array.isArray(l) ? l : []).slice(0, 60).map(f => ({ x: num(f?.x, 0, -50, 3000), y: num(f?.y, 0, -50, 3000), w: num(f?.w, 10, 1, 3000), h: num(f?.h, 10, 1, 3000) })), one = (v, l) => l.includes(v) ? v : l[0];
    const hue = v => COLORS.some(c => c[0] === v) || /^#[0-9a-f]{6}$/.test(v) ? v : '', stepOf = t => Math.round(num(t?.step, t?.done ? 4 : 0, 0, 4));
    const own = o => { const r = {}; if (o && typeof o === 'object') { for (const k in LIM) if (Number.isFinite(o[k])) r[k] = num(o[k], 0, ...LIM[k]); if (s(o.font)) r.font = s(o.font); if (ALIGN.includes(o.align)) r.align = o.align; if (['on', 'off'].includes(o.hyph)) r.hyph = o.hyph; if (['on', 'off'].includes(o.lone)) r.lone = o.lone; if (['char', 'word'].includes(o.brk)) r.brk = o.brk; if (INKS.includes(o.ink)) r.ink = o.ink; } return r; };
    const ss = (Array.isArray(x.styles) ? x.styles : []).slice(0, 100).filter(q => /^[a-z0-9]{1,12}$/.test(q?.id) && !STYLES.some(t => t[0] === q.id)).map(q => ({ id: q.id, name: s(q.name) || '스타일' })), sids = [...STYLES.map(q => q[0]), ...ss.map(q => q.id)];
    const vals = o => Object.fromEntries(sids.slice(1).filter(k => o && typeof o === 'object' && Object.hasOwn(o, k)).map(k => [k, own(o[k])]));
    const picsOf = (l, master) => { const q = Photo.clean(l, master, sids, own); return q.length ? { pics: q } : {}; }; const paraOf = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => /^\d{1,7}$/.test(k)).map(([k, v]) => [k, { ...(sids.includes(v?.s) ? { s: v.s } : {}), ...own(v) }]).filter(q => Object.keys(q[1]).length));
    const W = num(x.w, 148, 20, 2000), Hh = num(x.h, 210, 20, 2000), ms = Array.isArray(x.masters) && x.masters.length ? x.masters.slice(0, 60).map(m => ({ v: m?.v === 2 ? 2 : 1, id: okId(m?.id), name: s(m?.name) || '마스터', auto: (Array.isArray(m?.auto) ? m.auto : []).filter(t => Object.hasOwn(TYPES, t)), mirror: m?.mirror !== false,
      m: { t: num(m?.m?.t, 20, 0, 900), b: num(m?.m?.b, 26, 0, 900), i: num(m?.m?.i, 20, 0, 900), o: num(m?.m?.o, 17, 0, 900), c: Math.round(num(m?.m?.c, 1, 1, 8)), g: num(m?.m?.g, 5, 0, 100) }, R: F(m?.R), L: F(m?.L), ...(Number.isFinite(m?.pad) ? { pad: num(m.pad, 0, 0, 100) } : {}), gd: (Array.isArray(m?.gd) ? m.gd : []).slice(0, 100).map(g => ({ a: g?.a === 'x' ? 'x' : 'y', v: num(g?.v, 0, 0, 2000), s: g?.s === 'L' ? 'L' : 'R' })),
      font: s(m?.font) || 'nm', size: num(m?.size, 10, 3, 200), lead: num(m?.lead, 17.5, 3, 400), track: num(m?.track, 0, -30, 100), indent: num(m?.indent, 1, 0, 20), gap: num(m?.gap, 0, 0, 200), after: num(m?.after, 0, 0, 200), hs: num(m?.hs, 100, 30, 300), left: num(m?.left, 0, 0, 900), right: num(m?.right, 0, 0, 900), styles: vals(m?.styles), align: one(m?.align, ALIGN), ...(m?.hyph === 'on' ? { hyph: 'on' } : {}), ...(m?.lone === 'on' ? { lone: 'on' } : {}), ...(['center', 'bottom', 'justify'].includes(m?.va) ? { va: m.va } : {}), brk: one(m?.brk, ['char', 'word']),
      folio: one(m?.folio, ['outer', 'center', 'inner', 'none']), head: one(m?.head, ['none', 'title', 'part']), ink: one(m?.ink, INKS), ff: s(m?.ff), fi: one(m?.fi, INKS), fs: num(m?.fs, 8, 3, 200), fx: num(m?.fx, 17, 0, 900), fy: num(m?.fy, 13, 0, 900), ...(m?.use && Object.hasOwn(USES, m.use) ? { use: m.use } : {}), ...(Number.isInteger(m?.sb) && m.sb >= 0 && m.sb < 60 ? { sb: m.sb } : {}), ...(m?.gc > 1 ? { gc: Math.round(num(m.gc, 1, 1, 24)), gg: num(m?.gg, 4, 0, 50) } : {}), ...picsOf(m?.pics, true) })) : masters(W, Hh);
    const seq = (l, ok) => Array.isArray(l) && l.length < 1e4 ? l.filter(t => t === 0 || ok(t)) : null, isNo = t => Number.isInteger(t) && t > 0, fo = x.folio || {};
    const ks = Array.isArray(x.kinds) ? x.kinds.slice(0, 100).map(k => ({ id: okId(k?.id), name: s(k?.name) || '이름 없음', sort: one(k?.sort, SORTS), color: hue(k?.color) })) : kinds();
    // 1.5.0에서는 처음 색이 겹쳤다. 그때 색 그대로인 종류만 새 처음 색으로 옮긴다
    if (x.hue !== 2) for (const [name, was, now] of [['백색 잉크', 'gray', 'white'], ['타공', 'red', 'gray'], ['레이저 커팅', 'red', 'brown'], ['다른 종이', 'brown', '']]) for (const k of ks) if (k.name === name && k.color === was) k.color = now;
    if (!('riso' in x) && !ks.some(k => k.name === '리소') && ks.length < 100) ks.push({ id: id(), name: '리소', sort: '잉크', color: '#1700f2' }); // 리소가 없던 때의 책
    const at = t => isNo(t) || (typeof t === 'string' && /^([a-z0-9]{1,12}:\d{1,4}|cover:[a-zA-Z]{1,12})$/.test(t));
    return refill({ masters: ms, styles: ss, ...Rich.cleanBook(x), ...Note.cleanBook(x), flow: { plan: seq(x.flow?.plan, t => /^[a-z0-9]{1,12}:\d{1,4}$/.test(t)), ...(x.flow?.hold === false ? { hold: false } : {}), pdf: seq(x.flow?.pdf, isNo), out: (Array.isArray(x.flow?.out) ? x.flow.out : []).filter(isNo) }, folio: { from: Math.round(num(fo.from, 1, 1, 9999)), start: Math.round(num(fo.start, 1, 0, 99999)), before: one(fo.before, ['none', 'roman']) },
      id: okId(x.id), ...(x.stock ? { stock: Stock().clean(x.stock) } : {}), hue: 2, ...(['coated', 'uncoated', 'mine'].includes(x.space) ? { space: x.space } : {}), tpl: one(x.tpl, Object.keys(LOOKS)), title: s(x.title) || '이름 없는 책', plan: long(x.plan), memo: long(x.memo), w: num(x.w, 148, 20, 2000), h: num(x.h, 210, 20, 2000), due: date(x.due), off: s(x.off), perPage: num(x.perPage, 600, 1, 1e5), example: !!x.example, ...(typeof x.sample === 'string' && x.sample ? { sample: x.sample.slice(0, 20) } : {}), set: x.set && typeof x.set === 'object' ? x.set : {},
      parts: x.parts.map(p => ({ ...Object.fromEntries(['bx', 'by'].map(k => [k, Number.isFinite(p?.bx) && Number.isFinite(p?.by) ? Math.max(-1e5, Math.min(1e5, p[k])) : ''])), id: okId(p?.id), name: s(p?.name), fold: !!p?.fold, plan: long(p?.plan), memo: long(p?.memo), aim: opt(p?.aim) === '' ? '' : Math.min(5000, Math.round(opt(p.aim))) || '', items: (Array.isArray(p?.items) ? p.items : []).map(i => ({ id: okId(i?.id), type: Object.hasOwn(TYPES, i?.type) ? i.type : 'text', name: s(i?.name), pages: opt(i?.pages) === '' ? '' : Math.min(5000, opt(i.pages)), chars: opt(i?.chars) === '' ? '' : Math.min(3e6, opt(i.chars)), who: s(i?.who), text: typeof i?.text === 'string' ? i.text.slice(0, 3e6) : '', master: ms.some(m => m.id === i?.master) ? i.master : '', pm: Object.fromEntries(Object.entries(i?.pm && typeof i.pm === 'object' ? i.pm : {}).filter(([k, v]) => /^\d{1,4}$/.test(k) && ms.some(m => m.id === v))), ps: paraOf(i?.ps), ...(i?.po && typeof i.po === 'object' ? { po: Object.fromEntries(Object.entries(i.po).filter(([k, v]) => /^\d{1,4}$/.test(k) && v && typeof v === 'object').slice(0, 2000).map(([k, v]) => [k, { R: F(v.R), L: F(v.L) }])) } : {}), ...Rich.cleanItem(i, x), ...picsOf(i?.pics), ...Toc.clean(i), ...Note.clean(i), n: Math.round(num(i?.n, 0, 0, 5000)), due: date(i?.due), from: date(i?.from), color: hue(i?.color), status: num(Math.round(i?.status), 0, 0, 3) })) })),
      board: Board.clean(x.board), riso: Riso.clean(x.riso), press: Spec.clean(x.press), proof: Proof.clean(x.proof), kinds: ks, marks: (Array.isArray(x.marks) ? x.marks : []).slice(0, 2e4).filter(m => at(m?.t) && ks.some(k => k.id === m.kind)).map(m => ({ id: okId(m.id), t: m.t, kind: m.kind, note: s(m.note), done: !!m.done })),
      inserts: (Array.isArray(x.inserts) ? x.inserts : []).slice(0, 500).map(q => insert({ id: okId(q?.id), name: s(q?.name), t: at(q?.t) ? q.t : '', d: Math.round(num(q?.d, 0, 0, 9999)), w: opt(q?.w), h: opt(q?.h), ...Object.fromEntries(['x', 'y'].map(k => [k, Number.isFinite(q?.[k]) ? num(q[k], 0, -500, 3000) : ''])), faces: FACES.some(f => f[0] === q?.faces) ? q.faces : 2, paper: s(q?.paper), how: one(q?.how, HOWS.map(h => h[0])), note: s(q?.note), done: !!q?.done, ...Object.fromEntries(['fa', 'ba'].map(k => [k, /^ph[a-z0-9]{1,22}$/.test(q?.[k]) ? q[k] : ''])) })),
      stages: Array.isArray(x.stages) && x.stages.length ? x.stages.map(t => ({ id: okId(t?.id), name: s(t?.name), days: num(t?.days, 0, 0, 999), date: date(t?.date), start: date(t?.start), color: hue(t?.color), step: stepOf(t), done: stepOf(t) === 4 })) : stages() });
  }

  const api = { hold, held, splits, uiColor, LOOKS, LAYS, USES, plan, fromPlan, baseOf, INKS, resetMaster, oldMasters, SORTS, HOWS, FACES, insert, slip, FILL, FILL_PS, byMargins, master, masters, resize, masterOf, letter, LIM, STYLES, styles, hasStyle, addStyle, dropStyle, shift, natural, reconcile, planSeq, setPlan, owner, move, removePlan, growPlan, loosen, toOdd, folio, same, TYPES, STATUS, SIZES, SIZE_GROUPS, id, item, part, newBook, exampleBook, guessed, pagesOf, partPages, total, layout, add, diff, valid, holidays, works, workBefore, workDays, schedule, place, setStep, addStage, autoDates, COLORS, works, extra, dday, short, warnings, clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Book = api;
})(typeof self !== 'undefined' ? self : this);
