/* 내보내기: 쪽을 낱쪽, 펼침면, 한 장에 모아 보기로 다시 앉혀 PDF로 쓰고, 원고 글은 txt, md, docx, epub으로 적는다.
   길이는 mm, 원점은 왼쪽 위 */
(function (root) {
  const MM = 72 / 25.4, PT = 1 / MM;
  const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* 고른 자리(0부터)를 펼침면으로. 첫 쪽은 혼자 오른쪽에 놓이므로 홀수 자리가 왼쪽이다 */
  function pair(at, rtl) {
    const on = new Set(at), out = [], done = new Set();
    for (const i of [...on].sort((a, b) => a - b)) { const a = i % 2 ? i : i - 1; if (done.has(a)) continue; done.add(a); const p = [on.has(a) ? a : null, on.has(a + 1) ? a + 1 : null]; out.push(rtl ? p.reverse() : p); }
    return out;
  }
  /* 펼침면 n개를 종이 몇 장에 모을 때 가장 크게 앉는 칸 수 */
  function fit(n, { w, h, W, H, sheets = 1, margin = 10, top = 9, gx = 6, gy = 5, cap = 5 }) {
    const per = Math.max(1, Math.ceil(n / sheets)); let best = null;
    for (let c = 1; c <= per; c++) {
      const r = Math.ceil(per / c), s = Math.min((W - 2 * margin - (c - 1) * gx) / c / (2 * w), ((H - 2 * margin - top - (r - 1) * gy) / r - cap) / h);
      if (s > 0 && (!best || s > best.s + 1e-9)) best = { c, r, s, per, margin, top, gx, gy, cap };
    }
    return best;
  }
  /* 한 장에 모아 보기. pairs는 펼침면, name(i)는 쪽 아래 글, part(i)는 구획이 바뀔 때 위에 적는 이름 */
  function overview(pairs, { w, h, W, H, sheets, title = '', note = '', name, part }) {
    const f = fit(pairs.length, { w, h, W, H, sheets }); if (!f) return null;
    const cw = 2 * w * f.s, ch = h * f.s, small = Math.max(3.2, Math.min(8, cw * .055 / PT)), out = [], wide = f.c * cw + (f.c - 1) * f.gx, x0 = (W - wide) / 2;
    for (let q = 0; q < pairs.length; q += f.per) {
      const p = { w: W, h: H, cells: [], texts: [{ t: title, x: f.margin, y: f.margin + 3, size: 9, bold: true }, { t: note + (pairs.length > f.per ? ` ${q / f.per + 1}/${Math.ceil(pairs.length / f.per)}` : ''), x: W - f.margin, y: f.margin + 3, size: 8, a: 'r' }] };
      pairs.slice(q, q + f.per).forEach((two, k) => {
        const cx = x0 + (k % f.c) * (cw + f.gx), cy = f.margin + f.top + Math.floor(k / f.c) * (ch + f.cap + f.gy);
        two.forEach((i, side) => { if (i === null) return; const px = cx + side * w * f.s; p.cells.push({ i, x: px, y: cy, w: w * f.s, h: ch, m: [0, 0, 0, 0], line: true });
          p.texts.push({ t: name(i), x: px + w * f.s / 2, y: cy + ch + small * PT * 1.15, size: small, a: 'c' }); const s = part(i); if (s) p.texts.push({ t: s, x: px, y: cy - .9, size: small, bold: true, max: cw - side * w * f.s }); });
      });
      out.push(p);
    }
    return out;
  }
  const single = (at, w, h, b) => at.map(i => ({ w: w + 2 * b, h: h + 2 * b, bleed: b, cells: [{ i, x: b, y: b, w, h, m: [b, b, b, b] }], texts: [] }));
  const spread = (pairs, w, h, b) => pairs.map(two => ({ w: 2 * w + 2 * b, h: h + 2 * b, bleed: b, texts: [], cells: two.map((i, s) => i === null ? null : { i, x: b + s * w, y: b, w, h, m: s ? [0, b, b, b] : [b, b, 0, b] }).filter(Boolean) }));

  /* 자리마다 원본 쪽을 앉혀 PDF로. at(i) → { src, texts }. src가 없으면 빈 쪽 */
  async function write(PDFLib, fontkit, srcDoc, sheets, { at, fonts, title, onProgress }) {
    const { PDFDocument, pushGraphicsState: push, popGraphicsState: pop, concatTransformationMatrix: cm, rectangle, clip, endPath, cmyk } = PDFLib;
    const d = await PDFDocument.create(), pages = srcDoc.getPages(), P = 20 * MM, forms = new Map(); d.setTitle(title || ''); d.setCreator('막판'); d.registerFontkit(fontkit);
    const need = new Set(sheets.flatMap(s => s.cells.map(c => at(c.i).src)).filter(s => s && pages[s.no - 1].node.Contents())), list = [...new Set([...need].map(s => s.no))];
    const full = no => [...need].find(s => s.no === no).full;
    const emb = list.length ? await d.embedPages(list.map(n => pages[n - 1]), list.map(n => { const q = full(n); return { left: q.x - P, bottom: q.y - P, right: q.x + q.width + P, top: q.y + q.height + P }; }), list.map(() => [1, 0, 0, 1, 0, 0])) : [];
    list.forEach((n, k) => forms.set(n, emb[k]));
    /* pdf-lib로 골라 심으면 한글과 숫자가 빈칸으로 찍혀 글꼴을 통째로 심는다 */
    const face = {}, use = async bold => face[+!!bold] ||= await d.embedFont(fonts[+!!bold], { subset: false }), helv = await (typeof module !== 'undefined' && module.exports ? require('./latin.js') : root.HKLatin).embed(PDFLib, d);
    let n = 0;
    for (const s of sheets) {
      const pg = d.addPage([s.w * MM, s.h * MM]), H = s.h; if (s.bleed) { const b = s.bleed * MM; pg.setTrimBox(b, b, (s.w - 2 * s.bleed) * MM, (s.h - 2 * s.bleed) * MM); }
      for (const c of s.cells) {
        const { src, texts = [] } = at(c.i), form = src && forms.get(src.no), sw = src ? src.w : c.w, z = src ? Math.min(c.w / src.w, c.h / src.h) : 1, near = Math.abs(z - 1) < .02 ? 1 : z;
        if (form) {
          const a = -src.rot * Math.PI / 180, cos = near * Math.round(Math.cos(a)), sin = near * Math.round(Math.sin(a)), mx = src.box.x + src.box.width / 2, my = src.box.y + src.box.height / 2, tx = (c.x + c.w / 2) * MM, ty = (H - c.y - c.h / 2) * MM, [l, t, r, b] = c.m;
          pg.pushOperators(push(), rectangle((c.x - l) * MM, (H - c.y - c.h - b) * MM, (c.w + l + r) * MM, (c.h + t + b) * MM), clip(), endPath(), push(), cm(cos, sin, -sin, cos, tx - cos * mx + sin * my, ty - sin * mx - cos * my));
          pg.drawPage(form, { x: 0, y: 0 }); pg.pushOperators(pop(), pop());
        }
        for (const q of texts) { const wd = helv.widthOfTextAtSize(q.t, q.size * near), k = c.w / sw; pg.drawText(q.t, { x: (c.x + q.x * k) * MM - (q.a === 'r' ? wd : q.a === 'c' ? wd / 2 : 0), y: (H - c.y - q.y * k) * MM, size: q.size * near, font: helv, color: cmyk(...q.cmyk.map(v => v / 100)) }); }
        if (c.line) pg.drawRectangle({ x: c.x * MM, y: (H - c.y - c.h) * MM, width: c.w * MM, height: c.h * MM, borderWidth: .3, borderColor: cmyk(0, 0, 0, .45) });
      }
      for (const q of s.texts) {
        if (!q.t) continue; const f = await use(q.bold); let t = q.t; const max = (q.max || 1e4) * MM; if (f.widthOfTextAtSize(t, q.size) > max) { while (t.length > 1 && f.widthOfTextAtSize(t + '…', q.size) > max) t = t.slice(0, -1); t += '…'; }
        const wd = f.widthOfTextAtSize(t, q.size); pg.drawText(t, { x: q.x * MM - (q.a === 'r' ? wd : q.a === 'c' ? wd / 2 : 0), y: (H - q.y) * MM, size: q.size, font: f, color: cmyk(0, 0, 0, 1) });
      }
      if (s.over) pg.drawImage(await d.embedPng(s.over), { x: 0, y: 0, width: s.w * MM, height: s.h * MM });
      if (onProgress && ++n % 8 === 0) { onProgress(n / sheets.length); await new Promise(r => setTimeout(r)); }
    }
    return d.save();
  }

  /* ---------- 원고 글 ----------
     parts: [{ name, items: [{ name, lines: [{ t, s }] }] }]. s는 head, quote, note, body 같은 단락 스타일, '---'은 새 쪽 */
  const all = (parts, f) => parts.flatMap(p => p.items.length ? [f.part(p.name), ...p.items.flatMap(i => [f.item(i.name), ...i.lines.map(f.line)])] : []);
  const txt = (title, parts) => '\ufeff' + [title, '', ...all(parts, { part: n => `\n[${n}]`, item: n => `\n${n}\n`, line: l => l.t })].join('\n') + '\n';
  const md = (title, parts) => [`# ${title}`, ...all(parts, { part: n => `## ${n}`, item: n => `### ${n}`, line: l => l.s === 'break' ? '---' : l.s === 'head' ? `#### ${l.t}` : l.s === 'quote' ? `> ${l.t}` : l.t.replace(/^([#>*+-]|\d+\.)(\s)/, '\\$1$2') })].filter(t => t.trim()).join('\n\n') + '\n';
  function docx(title, parts) {
    const p = (style, t) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${t ? `<w:r><w:t xml:space="preserve">${x(t)}</w:t></w:r>` : ''}</w:p>`, st = (id, name, ppr, rpr, base = 'Normal') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : `<w:basedOn w:val="${base}"/>`}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', T = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const body = [p('Title', title), ...all(parts, { part: n => p('Heading1', n), item: n => p('Heading2', n), line: l => l.s === 'break' ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : p({ head: 'Heading3', quote: 'Quote', note: 'Caption' }[l.s] || '', l.t) })].join('\n');
    return [['[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${T}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${T}styles+xml"/></Types>`],
      ['_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
      ['word/_rels/document.xml.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['word/styles.xml', `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="20"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="380" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${st('Normal', 'Normal', '', '').replace('w:type="paragraph"', 'w:type="paragraph" w:default="1"')}${st('Title', 'Title', '<w:spacing w:after="480"/>', '<w:b/><w:sz w:val="40"/>')}${st('Heading1', 'heading 1', '<w:keepNext/><w:pageBreakBefore/><w:spacing w:after="240"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="32"/>')}${st('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="360" w:after="160"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="26"/>')}${st('Heading3', 'heading 3', '<w:keepNext/><w:spacing w:before="240"/><w:outlineLvl w:val="2"/>', '<w:b/>')}${st('Quote', 'Quote', '<w:spacing w:before="200" w:after="200"/><w:ind w:left="1200"/>', '')}${st('Caption', 'caption', '', '<w:sz w:val="16"/>')}</w:styles>`],
      ['word/document.xml', `${head}<w:document ${W}><w:body>${body}<w:sectPr/></w:body></w:document>`]];
  }
  function epub(title, parts, uid, date) {
    const list = parts.filter(p => p.items.length), page = (t, body) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="ko" xml:lang="ko"><head><title>${x(t)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${body}</body></html>`;
    return [['mimetype', 'application/epub+zip'], ['META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
      ['OEBPS/book.opf', `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="ko"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:harikomi:${x(uid)}</dc:identifier><dc:title>${x(title)}</dc:title><dc:language>ko</dc:language><meta property="dcterms:modified">${date}T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${list.map((_, i) => `<item id="p${i}" href="p${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${list.map((_, i) => `<itemref idref="p${i}"/>`).join('')}</spine></package>`],
      ['OEBPS/style.css', 'body{line-height:1.9}h1,h2,h3{line-height:1.4}p{margin:0}h3{margin:1.5em 0 0;font-size:1em}blockquote{margin:1.5em 0 1.5em 20%}.note{font-size:.8em}hr{border:0;margin:2em 0}'],
      ['OEBPS/nav.xhtml', page('차례', `<nav epub:type="toc"><h1>차례</h1><ol>${list.map((p, i) => `<li><a href="p${i}.xhtml">${x(p.name || '이름 없음')}</a></li>`).join('')}</ol></nav>`)],
      ...list.map((p, i) => [`OEBPS/p${i}.xhtml`, page(p.name, `<h1>${x(p.name)}</h1>` + p.items.map(q => `<h2>${x(q.name)}</h2>` + q.lines.map(l => l.s === 'break' ? '<hr/>' : !l.t ? '<p><br/></p>' : l.s === 'head' ? `<h3>${x(l.t)}</h3>` : l.s === 'quote' ? `<blockquote><p>${x(l.t)}</p></blockquote>` : `<p${l.s === 'note' ? ' class="note"' : ''}>${x(l.t)}</p>`).join('\n')).join('\n'))])];
  }
  const api = { pair, fit, overview, single, spread, write, txt, md, docx, epub };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HKOut = api;
})(typeof self !== 'undefined' ? self : this);
