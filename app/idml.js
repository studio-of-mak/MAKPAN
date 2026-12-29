/* 인디자인으로 내보내기: 원고, 마스터, 쪽 배열을 IDML 문서로 적는다.
   원고 하나가 이어진 글 한 줄기(스토리)가 되므로 인디자인에서 고치면 뒤쪽으로 다시 흐른다.
   앱의 길이는 mm, IDML은 pt. 펼침면의 원점은 책등 한가운데. */
(function (root) {
  const T = root.Type || require('./type.js'), X = root.HKRich || require('./rich.js'), N = root.HKNote || require('./note.js');
  const MM = 72 / 25.4, PT = 1 / MM, ASC = .86, BLEED = 3;
  const n = v => String(Math.round(v * 1e4) / 1e4 || 0);
  const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', DOM = 'DOMVersion="8.0"';
  const pkg = (tag, body) => `${HEAD}<idPkg:${tag} xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" ${DOM}>\n${body}\n</idPkg:${tag}>`;

  /* 원고 글 → 문단. '---'은 다음 문단을 새 쪽에서 시작하게 한다. at은 원고의 몇 번째 줄인지, s는 단락 스타일 */
  function paras(text, ps = {}) {
    const out = []; let jump = false, next = 0;
    text.replace(/\r\n?/g, '\n').replace(/\s+$/, '').split('\n').forEach((raw, at) => {
      const full = raw.length, base = next; next += full + 1;
      if (/^-{3,}\s*$/.test(raw)) { if (jump || !out.length) out.push({ t: '', jump, at }); jump = true; return; }
      const bare = raw.replace(/^#{1,3}\s+/, ''), t = bare.trim().replace(/\s+/g, s => s.replace(/[^ \u3000]/g, ' '));
      out.push({ t, s: t ? T.nameOf(raw, ps[at]) : 'body', own: t ? ps[at] : null, jump, at, bare, base: base + full - bare.length }); jump = false;
    });
    if (jump) out.push({ t: '', jump, at: -1 });
    return out;
  }

  /* 앱의 스타일 값 → 인디자인 속성. 행간을 앱은 줄 아래에, 인디자인은 줄 위에 두므로 단락 앞뒤 간격에서 그 차이를 메운다 */
  function attrs(m, s, f) {
    const ind = /^(j|left)/.test(s.align), off = s.lead - m.lead - ASC * (s.size - m.size);
    return { p: { Justification: { justify: 'LeftJustified', jcenter: 'CenterJustified', jright: 'RightJustified', jall: 'FullyJustified', left: 'LeftAlign', center: 'CenterAlign', right: 'RightAlign', in: 'ToBindingSide', out: 'AwayFromBindingSide' }[s.align], ...(s.hyph === 'on' ? { Hyphenation: 'true', AppliedLanguage: '$ID/English: USA' } : { Hyphenation: 'false', AppliedLanguage: '$ID/Korean' }), LeftIndent: n(s.left * MM), RightIndent: n(s.right * MM), FirstLineIndent: n(ind ? s.indent * s.size : 0), SpaceBefore: n(Math.max(0, s.gap - off)), SpaceAfter: n(Math.max(0, s.after + off)), KeepWithNext: s.keep ? 1 : 0, KeepLinesTogether: String(s.lone === 'on'), KeepAllLinesTogether: 'false', KeepFirstLines: 2, KeepLastLines: 2 },
      c: { PointSize: n(s.size), Tracking: n(s.track * 10), HorizontalScale: n(s.hs), FontStyle: f.style, FillColor: colorOf(s.ink) }, font: f.family, lead: n(s.lead) };
  }
  /* 이 책에 정한 별색. files()가 처음에 채우고, 별색으로 정한 색은 4도 견본 대신 그 별색 견본을 가리킨다 */
  let spots = null;
  const colorOf = i => spots?.ref[i && T.INK[i] ? i : 'k'] || (i && i !== 'k' && T.INK[i] ? i === 'white' ? 'Color/Paper' : `Color/hk-${i}` : 'Color/Black');
  const flat = o => Object.entries(o).map(([k, v]) => ` ${k}="${x(v)}"`).join(''), differ = (a, b) => Object.fromEntries(Object.entries(a).filter(([k, v]) => v !== b[k]));
  const fontProps = (font, lead) => font === undefined && lead === undefined ? '' : `<Properties>${lead === undefined ? '' : `<Leading type="unit">${lead}</Leading>`}${font === undefined ? '' : `<AppliedFont type="string">${x(font)}</AppliedFont>`}</Properties>`;

  /* d: { w, h, title, rtl, masters: [{ ...마스터, letter }], styles: [[id, 이름]], fonts: Map(글꼴 id → { family, style, ps, cff }),
          pages: [{ side, master, item, k, label, head, part }], items: [{ id, name, text, ps, starts, tops }] }
     starts는 문단(줄)마다 시작한 쪽, tops는 '쪽:영역'마다 첫 줄의 글자 크기 */
  function files(d) {
    spots = d.spots?.length ? (root.HKSpot || require('./spot.js')).idml(d.spots, T.INK, x) : null;
    const { w, h } = d, noted = d.items.find(i => i.rich?.fn), W = w * MM, H = h * MM, out = [], stories = [], designs = { masters: [], spreads: [] };
    const sty = (m, s = 'body') => `ParagraphStyle/hk-${m.id}-${s}`, face = m => d.fonts.get(m.font) || d.fonts.get('nm'), help = { x, flat, fontProps, colorOf, font: i => d.fonts.get(i) };
    const story = (id, name, body) => { stories.push(id); out.push([`Stories/Story_${id}.xml`, pkg('Story', `<Story Self="${id}" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="${x(name)}" AppliedNamedGrid="n"><StoryPreference OpticalMarginAlignment="false" OpticalMarginSize="12" FrameType="TextFrameType" StoryOrientation="Horizontal" StoryDirection="LeftToRightDirection"/>${body}</Story>`)]); };
    const range = (style, content, attr = '', br = false, chars = '', props = '') => `<ParagraphStyleRange AppliedParagraphStyle="${style}"${attr}><CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]"${chars}>${props}${content ? `<Content>${content}</Content>` : ''}${br ? '<Br/>' : ''}</CharacterStyleRange></ParagraphStyleRange>`;
    /* 글상자. x, y, fw, fh는 쪽 안의 mm, side는 어느 쪽에 놓이는지, first는 첫 밑줄까지의 pt */
    const frame = ({ id, st, side, f, pad = 0, prev = 'n', next = 'n', first, va = 'top', name = '', skip = false, wrap = '' }) => {
      const x0 = (side === 'L' ? -W : 0) + f.x * MM, y0 = f.y * MM - H / 2, x1 = x0 + f.w * MM, y1 = y0 + f.h * MM;
      return `<TextFrame Self="${id}" ParentStory="${st}" PreviousTextFrame="${prev}" NextTextFrame="${next}" ContentType="TextType" AppliedObjectStyle="ObjectStyle/$ID/[None]" ItemLayer="hkLayer" Name="${x(name)}" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0" ItemTransform="1 0 0 1 0 0"><Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>${[[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(p => { const q = `${n(p[0])} ${n(p[1])}`; return `<PathPointType Anchor="${q}" LeftDirection="${q}" RightDirection="${q}"/>`; }).join('')}</PathPointArray></GeometryPathType></PathGeometry></Properties>${wrap}<TextFramePreference${skip ? ' IgnoreWrap="true"' : ''} TextColumnCount="1" FirstBaselineOffset="FixedHeight" MinimumFirstBaselineOffset="${n(first)}" VerticalJustification="${{ top: 'TopAlign', center: 'CenterAlign', bottom: 'BottomAlign', justify: 'JustifyAlign' }[va]}" AutoSizingType="Off"><Properties><InsetSpacing type="list">${`<ListItem type="unit">${n(pad * MM)}</ListItem>`.repeat(4)}</InsetSpacing></Properties></TextFramePreference></TextFrame>`;
    };
    const page = (id, name, side, m, master, color) => { const q = m?.m || { t: 0, b: 0, i: 0, o: 0, c: 1, g: 0 }, left = side === 'L';
      return `<Page Self="${id}" Name="${x(name)}" AppliedMaster="${master}" OverrideList="" MasterPageTransform="1 0 0 1 0 0" TabOrder="" GridStartingPoint="TopOutside" UseMasterGrid="true" GeometricBounds="0 0 ${n(H)} ${n(W)}" ItemTransform="1 0 0 1 ${n(left ? -W : 0)} ${n(-H / 2)}">${color ? `<Properties><PageColor type="enumeration">${color}</PageColor></Properties>` : ''}<MarginPreference ColumnCount="${q.c || 1}" ColumnGutter="${n((q.g || 0) * MM)}" Top="${n(q.t * MM)}" Bottom="${n(q.b * MM)}" Left="${n(q.i * MM)}" Right="${n(q.o * MM)}" ColumnDirection="Horizontal"/></Page>`; };

    /* 이미지와 캡션. 캡션 상자는 그림의 글 피하기에 밀리지 않게 한다 */
    const Ph = root.HKPhoto || require('./photo.js'), pics = (list, m, side, key) => (list || []).map((q, i) => { const o = { to: (a, b) => [(side === 'L' ? -W : 0) + a * MM, b * MM - H / 2], data: f => d.photo?.get(f), n, x }, c = q.cap.trim() && d.capOf?.(q, m), g = n(q.gap * MM), s = T.styleOf(m, q.cst);
      if (q.box) { // 글상자: 본문과 잇지 않은 자기 글
        const st = `${key}c${i}`, z = T.styleOf(m, q.cst, q.own), A = attrs(m, s, face(s)), Z = attrs(m, z, face(z)); story(st, '글상자', q.cap.replace(/\s+$/, '').split('\n').map((t, a, l) => range(sty(m, q.cst), x(t), flat(differ(Z.p, A.p)), a < l.length - 1, flat(differ(Z.c, A.c)), fontProps(Z.font === A.font ? undefined : Z.font, Z.lead === A.lead ? undefined : Z.lead))).join('\n'));
        return frame({ id: `${key}t${i}`, st, side, name: '글상자', f: q, va: q.va, first: z.size * ASC, skip: true, wrap: Ph.wrap(q.wrap, g, g, g, g) });
      }
      let out = Ph.idml(q, `${key}${i}`, o);
      if (c) { const st = `${key}c${i}`; story(st, q.name, q.cap.replace(/\s+$/, '').split('\n').map((t, a, l) => range(sty(m, q.cst), x(t.trim()), '', a < l.length - 1)).join('\n')); out += frame({ id: `${key}t${i}`, st, side, name: '캡션', f: { x: c.x, y: c.y, w: c.w, h: c.h + s.size * PT * .3 }, first: s.size * ASC, skip: true, wrap: Ph.wrap(q.wrap, '0', g, g, g) }); } return out; }).join('');

    /* 마스터. 쪽번호나 면주가 빠지는 쪽(앞부분 등)에는 그것만 뺀 마스터를 따로 둔다 */
    const kinds = new Map(), longest = Math.max(1, ...d.pages.map(p => (p.label || '').length));
    const kind = (m, num, head) => {
      num = num && m.folio !== 'none'; head = head && m.folio !== 'none' && m.head !== 'none';
      const key = `${m.id}-${+num}${+head}`; if (!kinds.has(key)) kinds.set(key, { id: `hkM${kinds.size}`, m, num, head }); return kinds.get(key).id;
    };
    for (const m of d.masters) kind(m, true, true);
    for (const p of d.pages) p.applied = p.master ? kind(p.master, !!p.label, !!p.head) : 'n';
    for (const { id, m, num, head } of kinds.values()) {
      const full = kinds.get(`${m.id}-${+(m.folio !== 'none')}${+(m.folio !== 'none' && m.head !== 'none')}`).id === id, name = m.name + (full ? '' : num ? ' (면주 없음)' : head ? ' (쪽번호 없음)' : ' (쪽번호와 면주 없음)');
      let body = '';
      for (const side of ['L', 'R']) {
        body += pics(Ph.onMaster(m, side, w), m, side, `${id}p${side}`);
        T.frames(m, side, w).forEach((f, i) => { const st = `${id}s${side}${i}`; story(st, '', range(sty(m), '')); body += frame({ id: `${id}f${side}${i}`, st, side, f, pad: m.pad, va: m.va, first: m.size * ASC }); });
        if (m.folio === 'none') continue;
        const mark = { label: num ? '0'.repeat(longest) : '', head: head ? '면주' : '', side };
        for (const q of T.folio(m, mark, w, h)) {
          const isNum = !!q.no, st = `${id}${isNum ? 'n' : 't'}${side}`, wide = isNum ? Math.min(w / 3, 40) : Math.max(10, w - Math.abs((q.a === 'r' ? w : 0) - q.x) - m.fx), size = q.size * PT;
          story(st, '', range(`ParagraphStyle/hk-${m.id}-${isNum ? 'f' : 'h'}`, isNum ? '<?ACE 18?>' : m.head === 'title' ? x(d.title) : '<?ACE 19?>', ` Justification="${{ l: 'LeftAlign', c: 'CenterAlign', r: 'RightAlign' }[q.a]}"`));
          body += frame({ id: `${id}${isNum ? 'N' : 'T'}${side}`, st, side, name: isNum ? '쪽번호' : '면주', skip: true, first: q.size * ASC, f: { x: q.x - (q.a === 'r' ? wide : q.a === 'c' ? wide / 2 : 0), y: q.y - size * ASC, w: wide, h: size * 1.6 } });
        }
      }
      const sfx = [...kinds.values()].filter(q => q.m === m).findIndex(q => q.id === id), prefix = m.letter + (sfx || '');
      designs.masters.push(id);
      out.push([`MasterSpreads/MasterSpread_${id}.xml`, pkg('MasterSpread', `<MasterSpread Self="${id}" Name="${x(`${prefix}-${name}`)}" NamePrefix="${x(prefix)}" BaseName="${x(name)}" ShowMasterItems="true" PageCount="2" ItemTransform="1 0 0 1 0 0">${page(id + 'pL', prefix, 'L', m, 'n')}${page(id + 'pR', prefix, 'R', m, 'n')}${body}</MasterSpread>`)]);
    }

    /* 원고마다 글상자를 쪽 순서대로 잇는다 */
    const on = d.pages.map((p, i) => p.master ? pics(p.pics, p.master, p.side, `hkG${i}p`) : '');
    d.items.forEach((it, q) => {
      const chain = [], byK = new Map(); d.pages.forEach((p, i) => { if (p.item === it.id) byK.set(p.k, i); });
      for (const k of [...byK.keys()].sort((a, b) => a - b)) { const i = byK.get(k), p = d.pages[i]; T.frames(p.master, p.side, w).forEach((f, a) => chain.push({ i, f, side: p.side, first: (it.tops?.get(`${k}:${a}`) || p.master.size) * ASC, m: p.master })); }
      if (!chain.length) return;
      const st = `hkS${q}`, id = a => a < 0 || a >= chain.length ? 'n' : `${st}f${a}`, list = paras(it.text || '', it.ps);
      chain.forEach((c, a) => { on[c.i] += frame({ id: id(a), st, side: c.side, f: c.f, pad: c.m.pad, va: c.m.va, prev: id(a - 1), next: id(a + 1), first: c.first, name: a ? '' : it.name }); });
      const mOf = k => d.pages[byK.get(k)]?.master || chain[0].m; let k = 0; const Q = X.begin(it.rich);
      story(st, it.name, list.map((p, a) => { k = it.starts?.[p.at] ?? k; const m = mOf(k);
        const jump = p.jump ? ' StartParagraph="NextPage"' : '', br = a < list.length - 1; if (!p.t) return range(sty(m), '', jump + ' SpaceBefore="0" SpaceAfter="0"', br);
        const base = T.styleOf(m, p.s), s = T.styleOf(m, p.s, p.own), A = attrs(m, base, face(base)), Z = attrs(m, s, face(s)), R = Q && X.para(Q, p.bare, p.base, p.s);
        if (R) return `<ParagraphStyleRange AppliedParagraphStyle="${sty(m, p.s)}"${jump}${flat(differ(Z.p, A.p))}>${X.tabs(R, (T.areas(m, 'R', w)[0].w - s.right) * MM)}${X.idml(R, { foot: sty(m, 'foot'), chars: differ(Z.c, A.c), S: s, font: Z.font === A.font ? undefined : Z.font, lead: Z.lead === A.lead ? undefined : Z.lead, h: help, br })}</ParagraphStyleRange>`;
        return range(sty(m, p.s), x(p.t), jump + flat(differ(Z.p, A.p)), br, flat(differ(Z.c, A.c)), fontProps(Z.font === A.font ? undefined : Z.font, Z.lead === A.lead ? undefined : Z.lead)); }).join('\n'));
    });

    /* 펼침면 */
    const spreads = []; d.pages.forEach((p, i) => { const last = spreads[spreads.length - 1]; if (last && i % 2 === 0 && last.length === 1 && i > 1) last.push(i); else spreads.push([i]); });
    spreads.forEach((list, q) => { const id = `hkP${q}`; designs.spreads.push(id);
      out.push([`Spreads/Spread_${id}.xml`, pkg('Spread', `<Spread Self="${id}" FlattenerOverride="Default" ShowMasterItems="true" PageCount="${list.length}" BindingLocation="${d.pages[list[0]].side === (d.rtl ? 'R' : 'L') ? 1 : 0}" AllowPageShuffle="true" ItemTransform="1 0 0 1 0 ${n(q * (H + 72))}">${list.map(i => page(`hkPg${i}`, d.pages[i].label || String(i + 1), d.pages[i].side, d.pages[i].master, d.pages[i].applied, d.pages[i].color)).join('')}${list.map(i => on[i]).join('')}</Spread>`)]); });

    /* 구역: 쪽번호가 이어지지 않거나 면주로 쓸 묶음 이름이 바뀌는 곳 */
    const secs = []; let was = null; const byPart = d.masters.some(m => m.head === 'part');
    d.pages.forEach((p, i) => { const roman = !/^\d/.test(p.label || ''), num = roman ? i + 1 : +p.label, part = byPart ? p.part || was?.part || '' : '';
      if (!was || was.roman !== roman || num !== was.num + 1 || part !== was.part) secs.push({ i, roman, num, part, go: !!was && was.roman === roman && num === was.num + 1 }); was = { roman, num, part }; });
    secs.forEach((s, q) => { s.len = (secs[q + 1]?.i ?? d.pages.length) - s.i; });

    /* 글꼴, 색, 스타일, 문서 설정 */
    const fams = new Map(); for (const f of d.fonts.values()) fams.set(f.family, [...fams.get(f.family) || [], f]);
    out.push(['Resources/Fonts.xml', pkg('Fonts', [...fams].map(([fam, l], i) => `<FontFamily Self="hkF${i}" Name="${x(fam)}">${l.map((f, j) => `<Font Self="hkF${i}Font${j}" FontFamily="${x(fam)}" Name="${x(`${fam} ${f.style}`)}" PostScriptName="${x(f.ps)}" Status="Installed" FontStyleName="${x(f.style)}" FontType="${f.cff ? 'OpenTypeCFF' : 'TrueType'}" WritingScript="0" FullName="${x(`${fam} ${f.style}`)}" FullNameNative="${x(`${fam} ${f.style}`)}" FontStyleNameNative="${x(f.style)}" PlatformName="$ID/" Version="1.0"/>`).join('')}</FontFamily>`).join('\n'))]);
    const color = (id, name, cmyk, extra) => `<Color Self="Color/${id}" Model="${id === 'Registration' ? 'Registration' : 'Process'}" Space="CMYK" ColorValue="${cmyk}" ColorOverride="${extra}" AlternateSpace="NoAlternateColor" AlternateColorValue="" Name="${name}" ColorEditable="${id === 'Paper'}" ColorRemovable="false" Visible="true" SwatchCreatorID="7937"/>`;
    out.push(['Resources/Graphic.xml', pkg('Graphic', color('Black', 'Black', '0 0 0 100', 'Specialblack') + color('Paper', 'Paper', '0 0 0 0', 'Specialpaper') + Object.entries(T.INK).filter(([i]) => i !== 'k' && i !== 'white' && !spots?.ref[i]).map(([i, [name, , c]]) => color(`hk-${i}`, name, c.join(' '), 'Normal').replace('ColorEditable="false" ColorRemovable="false"', 'ColorEditable="true" ColorRemovable="true"')).join('') + color('Registration', 'Registration', '100 100 100 100', 'Specialregistration') + (spots?.xml || '') + '<Swatch Self="Swatch/None" Name="None" ColorEditable="false" ColorRemovable="false" Visible="true" SwatchCreatorID="7937"/><StrokeStyle Self="StrokeStyle/$ID/Solid" Name="$ID/Solid"/>')]);
    const pstyle = (id, name, a, based = '') => `<ParagraphStyle Self="ParagraphStyle/${id}" Name="${x(name)}" Imported="false" NextStyle="ParagraphStyle/${id}" Ligatures="false" KerningMethod="$ID/None" MinimumWordSpacing="100" DesiredWordSpacing="100" MaximumWordSpacing="200" MinimumLetterSpacing="0" DesiredLetterSpacing="0" MaximumLetterSpacing="10"${flat(a.p)}${flat(a.c)}><Properties><BasedOn type="${based ? 'object' : 'string'}">${based ? `ParagraphStyle/${based}` : '$ID/[No paragraph style]'}</BasedOn><PreviewColor type="enumeration">Nothing</PreviewColor><Leading type="unit">${a.lead}</Leading><AppliedFont type="string">${x(a.font)}</AppliedFont></Properties></ParagraphStyle>`;
    const styles = d.masters.map(m => { const title = `${m.letter} ${m.name}`;
      return d.styles.map(([id, name]) => { const s = T.styleOf(m, id); return pstyle(`hk-${m.id}-${id}`, `${title} ${name}`, attrs(m, s, face(s)), id === 'body' ? '' : `hk-${m.id}-body`); }).join('\n')
        + T.folio(m, { side: 'R', label: '0', head: '면주' }, w, h).map(q => { const v = { font: q.font, size: q.size, lead: q.size * 1.2, track: 0, hs: 100, align: 'left', indent: 0, left: 0, right: 0, gap: 0, after: 0, ink: q.ink }; return pstyle(`hk-${m.id}-${q.no ? 'f' : 'h'}`, `${title} ${q.no ? '쪽번호' : '면주'}`, attrs(m, v, face(v))); }).join('\n'); }).join('\n');
    out.push(['Resources/Styles.xml', pkg('Styles', `<RootCharacterStyleGroup Self="hkCS"><CharacterStyle Self="CharacterStyle/$ID/[No character style]" Imported="false" Name="$ID/[No character style]"/>${X.idmlStyles(d.cstyles, help)}</RootCharacterStyleGroup>
<RootParagraphStyleGroup Self="hkPS"><ParagraphStyle Self="ParagraphStyle/$ID/[No paragraph style]" Name="$ID/[No paragraph style]" Imported="false" FillColor="Color/Black" PointSize="10" Justification="LeftAlign"><Properties><Leading type="enumeration">Auto</Leading><AppliedFont type="string">${x([...fams.keys()][0])}</AppliedFont></Properties></ParagraphStyle>
${styles}</RootParagraphStyleGroup>
<RootObjectStyleGroup Self="hkOS"><ObjectStyle Self="ObjectStyle/$ID/[None]" Name="$ID/[None]" AppliedParagraphStyle="ParagraphStyle/$ID/[No paragraph style]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0"/></RootObjectStyleGroup>`)]);
    out.push(['Resources/Preferences.xml', pkg('Preferences', `<DocumentPreference PageHeight="${n(H)}" PageWidth="${n(W)}" PagesPerDocument="${d.pages.length}" FacingPages="true" DocumentBleedTopOffset="${n(BLEED * MM)}" DocumentBleedBottomOffset="${n(BLEED * MM)}" DocumentBleedInsideOrLeftOffset="${n(BLEED * MM)}" DocumentBleedOutsideOrRightOffset="${n(BLEED * MM)}" DocumentBleedUniformSize="true" AllowPageShuffle="true" PageBinding="${d.rtl ? 'RightToLeft' : 'LeftToRight'}" ColumnDirection="Horizontal" Intent="PrintIntent"/><TextPreference SmartTextReflow="false" AbutTextToTextWrap="false"${noted ? ` SuperscriptSize="${N.SMALL * 100}" SuperscriptPosition="${N.UP * 100}"` : ''}/>${noted ? N.option(T.styleOf(d.masters[0], 'foot'), noted.rich.tail, sty(d.masters[0], 'foot'), n) : ''}<ViewPreference HorizontalMeasurementUnits="Millimeters" VerticalMeasurementUnits="Millimeters" RulerOrigin="PageOrigin"/>`)]);
    out.push(['XML/BackingStory.xml', pkg('BackingStory', '<XmlStory Self="hkBack" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/" AppliedNamedGrid="n"/>')]);
    const src = (tag, dir, id) => `<idPkg:${tag} src="${dir}/${tag}_${id}.xml"/>`;
    out.unshift(['mimetype', 'application/vnd.adobe.indesign-idml-package'],
      ['META-INF/container.xml', `${HEAD}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="designmap.xml" media-type="text/xml"/></rootfiles></container>`],
      ['designmap.xml', `${HEAD}<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="8.0(370)" ?>
<Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" ${DOM} Self="d" StoryList="${stories.join(' ')} hkBack" Name="${x(d.title)}" ZeroPoint="0 0" ActiveLayer="hkLayer">
<Language Self="Language/$ID/Korean" Name="$ID/Korean" SingleQuotes="‘’" DoubleQuotes="“”" PrimaryLanguageName="$ID/Korean" SublanguageName="$ID/" Id="274" HyphenationVendor="$ID/" SpellingVendor="$ID/"/>
<Language Self="Language/$ID/English%3a USA" Name="$ID/English: USA" SingleQuotes="‘’" DoubleQuotes="“”" PrimaryLanguageName="$ID/English" SublanguageName="$ID/USA" Id="269" HyphenationVendor="Hunspell" SpellingVendor="Hunspell"/>
<idPkg:Graphic src="Resources/Graphic.xml"/><idPkg:Fonts src="Resources/Fonts.xml"/><idPkg:Styles src="Resources/Styles.xml"/><idPkg:Preferences src="Resources/Preferences.xml"/>
<Layer Self="hkLayer" Name="본문" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="false" UI="true" Expendable="true" Printable="true"><Properties><LayerColor type="enumeration">LightBlue</LayerColor></Properties></Layer>
${designs.masters.map(i => src('MasterSpread', 'MasterSpreads', i)).join('\n')}
${designs.spreads.map(i => src('Spread', 'Spreads', i)).join('\n')}
${secs.map((s, q) => `<Section Self="hkSec${q}" Length="${s.len}" Name="" ContinueNumbering="${s.go}" IncludeSectionPrefix="false" ${s.go ? '' : `PageNumberStart="${s.num}" `}Marker="${x(s.part)}" PageStart="hkPg${s.i}" SectionPrefix=""><Properties><PageNumberStyle type="enumeration">${s.roman ? 'LowerRoman' : 'Arabic'}</PageNumberStyle></Properties></Section>`).join('\n')}
<idPkg:BackingStory src="XML/BackingStory.xml"/>
${stories.map(i => src('Story', 'Stories', i)).join('\n')}
</Document>`]);
    return out;
  }

  /* 압축하지 않는 zip. IDML은 mimetype이 맨 앞에 그대로 있어야 한다 */
  const CRC = Uint32Array.from({ length: 256 }, (_, c) => { for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  function zip(list) {
    const enc = new TextEncoder(), parts = [], dir = []; let at = 0, dirLen = 0;
    for (const [name, data] of list) {
      const nm = enc.encode(name), body = typeof data === 'string' ? enc.encode(data) : data; let c = ~0; for (let i = 0; i < body.length; i++) c = CRC[(c ^ body[i]) & 255] ^ (c >>> 8); c = ~c >>> 0;
      const flag = nm.length === name.length ? 0 : 0x800, head = (sig, central) => { const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let p = 0; const s = q => { v.setUint16(p, q, true); p += 2; }, l = q => { v.setUint32(p, q, true); p += 4; };
        l(sig); if (central) s(20); s(20); s(flag); s(0); s(0); s(0x21); l(c); l(body.length); l(body.length); s(nm.length); s(0); if (central) { s(0); s(0); s(0); l(0); l(at); } return new Uint8Array(v.buffer); };
      dir.push(head(0x02014b50, true), nm); dirLen += 46 + nm.length; const loc = head(0x04034b50); parts.push(loc, nm, body); at += loc.length + nm.length + body.length;
    }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, dirLen, true); e.setUint32(16, at, true);
    const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(at + dirLen + 22); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
  }
  const api = { paras, files, zip, build: d => zip(files(d)) };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.HKIdml = api;
})(typeof self !== 'undefined' ? self : this);
