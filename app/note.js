/* 각주: 본문의 '[^12]' 자리에 번호를 달고, 그 줄이 놓인 글 영역의 아래에 주를 앉힌다. 마스터에 곁 상자(m.sb)가 있으면 그 쪽의 주는 곁 상자 위에서부터 앉는다. 다 들어가지 않으면 다음 영역이나 쪽으로 잇는다.
   주의 글은 원고에 따로 둔다: item.fn = { 12: '주 글' }. 여기 없는 번호는 보통 글자로 보므로 예전 원고에 우연히 있던 '[^1]'은 바뀌지 않는다.
   대괄호 속 숫자는 이름표일 뿐이고, 찍히는 번호는 원고마다 나온 차례대로 1부터 매긴다. 번호 모양은 book.fnote = { tail } */
(function (root) {
  const PT = 25.4 / 72, MARK = '\ue0f1', RE = /\[\^(\d{1,5})\]/g, SMALL = .6, UP = .34;
  const marks = (text, fn) => fn && text.includes('[^') ? [...text.matchAll(RE)].filter(m => Object.hasOwn(fn, m[1])) : [];
  const tailOf = B => B.fnote?.tail ?? ')';
  const next = B => 1 + Math.max(0, ...B.parts.flatMap(p => p.items.flatMap(i => Object.keys(i.fn || {}).map(Number))));
  const list = (it, text = it.text) => marks(text, it.fn).map((m, i) => ({ id: m[1], no: i + 1, t: it.fn[m[1]], at: m.index, len: m[0].length }));

  /* 쪽 아래의 주. compose가 영역을 열고 닫을 때와, 번호가 든 줄을 놓기 앞서 부른다.
     used는 지금 영역에서 주가 차지한 높이(mm). 길이는 모두 mm, 자리는 영역의 왼쪽 위에서 */
  function feet(X, { styleOf, compose, faceOf }) {
    let f = null, m = null, S, lead, size, after, rows = [], total = 0, queue = []; const memo = new Map();
    const lay = (id, no, from) => {
      const key = `${id}/${no}/${from}/${m.id}/${f.w}`; if (memo.has(key)) return memo.get(key);
      const text = `${no}${X.tail} ${X.fn[id]}`.slice(from), M = { ...m, ...S, ...(from ? { indent: 0 } : {}), styles: {}, mirror: true, pad: 0, va: 'top', R: [{ x: 0, y: 0, w: f.w, h: 1e7 }], L: [] };
      const l = compose(text, { masterAt: () => M, sideAt: () => 'R', faceOf, w: f.w, trace: true }).pages[0].lines.map(q => ({ ...q, at: q.at + from })); memo.set(key, l); return l;
    };
    const height = (n, gaps) => n ? lead + n * lead - (lead - size) + gaps * after : 0; // 첫 lead는 본문과 떼는 자리. 선도 여기에 긋는다
    const api = {
      used: 0, rest: () => queue.length,
      open(master, area, side = false) {
        rows = []; total = 0; api.used = 0; api.side = side; f = area && area.w > 1 ? area : null; m = master; if (!f) return;
        S = styleOf(m, 'foot'); lead = S.lead * PT; size = S.size * PT; after = S.after * PT;
        for (const q of queue) q.lines = lay(q.id, q.no, q.from).slice(); if (queue.length) put(side ? f.h : f.h - m.size * PT); // 넘어온 주가 길어도 본문 한 줄은 들어가게
      },
      refs: (R, run) => run.flatMap(r => { const l = []; for (let i = r.at; i < r.at + r.t.length; i++) if (R.refs.has(i)) l.push(R.refs.get(i)); return l; }),
      /* 번호가 든 줄의 아래 끝이 bottom일 때 주를 놓는다. 주를 두 줄도 못 놓으면 false를 돌려 그 줄을 다음 영역으로 보낸다 */
      take(refs, bottom, busy) {
        const add = refs.map(r => ({ ...r, from: 0, lines: lay(r.id, r.no, 0).slice() }));
        if (api.side) { if (!f) return true; queue.push(...add); put(f.h); return true; } // 곁 상자: 본문 줄과 상관없이 위에서부터 쌓고, 넘치면 다음 쪽 곁 상자로
        if (!queue.length) { const n = add.slice(0, -1).reduce((a, q) => a + q.lines.length, 0) + Math.min(2, add[add.length - 1].lines.length); if ((busy || api.used) && height(rows.length + n, total + add.length - 1) > f.h - bottom + 1e-6) return false; }
        else if (busy) return false;
        queue.push(...add); put(f.h - bottom); return true;
      },
      /* 영역을 떠날 때 아래 끝에 맞춰 줄을 내놓는다 */
      close(lines, fi) {
        if (!rows.length) return; const top = api.side ? -lead : f.h - api.used; let y = top + lead;
        if (!api.side) lines.push({ f: fi, y: top + lead * .4, size: S.size, tc: 0, hs: 100, segs: [], font: S.font, ink: S.ink, fn: true, rule: [Math.min(f.w * .3, 22), .1] });
        for (const r of rows) { const { at, ...l } = r.line; lines.push({ ...l, f: fi, y: y + size * .86, fn: true }); y += lead + (r.last ? after : 0); }
        rows = []; api.used = 0;
      },
    };
    function put(room) {
      while (queue.length) {
        const q = queue[0]; while (q.lines.length && height(rows.length + 1, total) <= room + 1e-6) rows.push({ line: q.lines.shift() });
        if (q.lines.length) { q.from = q.lines[0].at; break; }
        if (rows.length) rows[rows.length - 1].last = true; total++; queue.shift();
      }
      api.used = rows.length ? height(rows.length, total - (queue.length ? 0 : 1)) : 0;
    }
    return api;
  }

  /* txt, docx, epub처럼 쪽이 없는 파일에는 번호를 글에 적고 주를 원고 끝에 모은다 */
  function plain(B, it, lines) {
    if (!marks(it.text, it.fn).length) return lines; let no = 0; const tail = tailOf(B), end = [];
    const out = lines.map(l => ({ ...l, t: l.t.replace(RE, (a, id) => { if (!Object.hasOwn(it.fn, id)) return a; end.push({ t: `${++no}${tail} ${it.fn[id]}`, s: 'note' }); return `${no}${tail}`; }) }));
    return [...out, { t: '', s: 'body' }, ...end];
  }
  const flat = t => String(t).replace(/\s+/g, ' ').trim();
  function clean(i) { const text = typeof i?.text === 'string' ? i.text : '', fn = i?.fn && typeof i.fn === 'object' ? i.fn : null, r = {}; for (const m of marks(text, fn)) if (typeof fn[m[1]] === 'string') r[m[1]] = fn[m[1]].slice(0, 20000); return Object.keys(r).length ? { fn: r } : {}; }
  const cleanBook = x => x.fnote && ['', ')'].includes(x.fnote.tail) ? { fnote: { tail: x.fnote.tail } } : {};
  /* 다른 원고에서 번호까지 복사해 붙였으면 주의 글도 데려온다 */
  function adopt(B, it, text) { for (const m of text.matchAll(RE)) { if (it.fn && Object.hasOwn(it.fn, m[1])) continue; for (const p of B.parts) for (const o of p.items) if (o !== it && o.fn && Object.hasOwn(o.fn, m[1])) it.fn = { ...it.fn, [m[1]]: o.fn[m[1]] }; } }

  /* ---------- 인디자인 ---------- */
  const idml = (t, style, x) => `<Footnote><ParagraphStyleRange AppliedParagraphStyle="${style}"><CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]"><Content><?ACE 4?> ${x(t)}</Content></CharacterStyleRange></ParagraphStyleRange></Footnote>`;
  const OPT = (S, tail, style, n) => `<FootnoteOption StartAt="1" Prefix="" Suffix="${tail}" FootnoteTextStyle="${style}" FootnoteMarkerStyle="CharacterStyle/$ID/[No character style]" SeparatorText=" " SpaceBetween="${n(S.after)}" Spacer="${n(S.lead)}" FootnoteFirstBaselineOffset="LeadingOffset" FootnoteMinimumFirstBaselineOffset="0" EosPlacement="false" NoSplitting="false" RuleOn="true" RuleLineWeight="0.283" RuleTint="100" RuleLeftIndent="0" RuleWidth="62.36" RuleOffset="${n(S.lead * .4)}" ContinuingRuleOn="true" ContinuingRuleLineWeight="0.283" ContinuingRuleTint="100" ContinuingRuleLeftIndent="0" ContinuingRuleWidth="62.36" ContinuingRuleOffset="${n(S.lead * .4)}"><Properties><FootnoteNumberingStyle type="enumeration">Arabic</FootnoteNumberingStyle><RestartNumbering type="enumeration">DontRestart</RestartNumbering><ShowPrefixSuffix type="enumeration">${tail ? 'PrefixSuffixBoth' : 'NoPrefixSuffix'}</ShowPrefixSuffix><MarkerPositioning type="enumeration">SuperscriptMarker</MarkerPositioning></Properties></FootnoteOption>`;

  const api = { MARK, SMALL, UP, marks, tailOf, next, list, feet, plain, flat, clean, cleanBook, adopt, idml, option: OPT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKNote = api;
})(typeof self !== 'undefined' ? self : this);
