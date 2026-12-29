/* 공지사항. 메뉴 맨 아래의 화면과 '별색 견본과 글꼴 안내.txt'가 같은 글(LIST)을 쓴다. 글을 고치면 `node app/notice.js`로 txt를 다시 적는다.
   견본 파일과 색값은 여기에도 담지 않고, 받을 수 있는 곳의 주소만 적는다 */
(function (root) {
  const FILE = '별색 견본과 글꼴 안내.txt';
  /* 새 공지는 맨 앞에. links: [이름, 주소, 덧붙일 말] */
  const LIST = [{
    id: 'bring', date: '2026. 12. 29.', title: '별색 견본, 두성종이 목록, 글꼴은 직접 넣어야 합니다',
    lead: '팬톤 견본, 바인엑스트라컬러 형광 견본, 두성종이 목록, 기본 글꼴이 아닌 글꼴은 저작권과 이용 조건 때문에 앱에 담지 않았습니다. 아래에서 받거나 가지고 있는 파일을 넣어 주세요. 넣은 파일은 이 기기에만 저장됩니다.',
    parts: [
      { h: '바인엑스트라컬러 형광 견본', p: ['아래 페이지에서 일러스트 파일(.ai)을 받아 [인쇄] > [별색]의 ‘견본 파일 불러오기’로 넣습니다.', '넣기 전에는 어림한 형광색으로 보입니다.'],
        links: [['그래픽 스타일 받기', 'https://vineextracolor.com/graphicstyles', '세 파일이 모두 있습니다'], ['t5 형광 인쇄 안내와 파일', 'https://vineextracolor.com/85', '4도에 형광 분홍(fM)이나 형광 노랑(fY) 하나'], ['i6 형광 인쇄 안내와 파일', 'https://vineextracolor.com/86', '4도에 형광 분홍과 형광 노랑 모두']] },
      { h: '팬톤 견본', p: ['가지고 있는 견본 파일(.acb, .ase)을 같은 단추로 넣습니다. 여러 개를 한꺼번에 고를 수 있습니다.', '파일이 없으면 팬톤 커넥트(Pantone Connect)를 씁니다. 어도비 앱에 확장을 설치해 쓸 색을 견본 패널에 더한 다음, 일러스트레이터의 견본 패널 메뉴에서 견본을 ASE 파일로 저장해 막판에 넣습니다.', '팬톤 계정이 필요합니다. 무료로 쓸 수 있는 범위와 요금은 팬톤 안내에서 확인해 주세요.'],
        links: [['팬톤 커넥트', 'https://www.pantone.com/pantone-connect', ''], ['어도비 앱에 설치하는 법', 'https://support.pantone.com/en/how-do-i-install-the-pantone-connect-extension-within-adobe-creative-cloud', '영어'], ['무료로 쓸 수 있는 범위', 'https://support.pantone.com/en/can-i-use-pantone-connect-for-free', '영어'], ['견본을 다른 앱과 나누는 법', 'https://helpx.adobe.com/illustrator/desktop/manage-colors/use-swatches/share-swatches-between-applications.html', '어도비 도움말, 영어']] },
      { h: '두성종이 목록', p: ['두성종이의 종이 이름, 평량, 색 이름을 모은 목록입니다. [인쇄] > [종이]의 ‘두성종이 목록 불러오기’로 넣어야 종이에 적용됩니다. 이미 목록 파일(.json)이 있으면 그 파일을 넣습니다.',
          '목록 파일은 이렇게 만듭니다. 1) 아래 ‘종이 전체 리스트’에서 쓸 종이의 제품 화면을 엽니다. 2) 브라우저 메뉴의 파일에서 그 화면을 저장합니다. 크롬은 형식을 ‘웹페이지, HTML만’으로, 사파리는 ‘페이지 소스’로 고릅니다. 3) 저장한 파일(.html)을 ‘두성종이 목록 불러오기’로 넣습니다. 여러 개를 한꺼번에 고를 수 있습니다. 4) 종이 목록을 ‘두성종이’로 고르고 ‘목록 파일로 저장’을 누르면 .json 파일이 됩니다.',
          '넣은 종이는 ‘종이 고르기’에 기본 용지와 함께 나오고, 색은 그 종이에 있는 색 가운데서 고릅니다.',
          '두성종이 화면에는 종이마다의 정확한 색값이 없습니다. 막판의 색은 색 이름으로 어림한 것이니 실제 견본으로 확인해 주세요.',
          '모은 목록은 혼자 쓰고, 다른 사람에게 나누거나 영리 목적으로 쓰려면 두성종이의 이용약관을 먼저 확인해 주세요.'],
        links: [['종이 전체 리스트', 'https://www.doosungpaper.co.kr/goods/goods_list.php', '두성종이'], ['두성종이 이용약관', 'https://www.doosungpaper.co.kr/service/agreement.php', '']] },
      { h: '글꼴', p: ['앱에는 나눔명조와 나눔고딕 같은 기본 글꼴만 있습니다. 글꼴 이름을 눌러 이 컴퓨터에 깔린 글꼴을 고르거나 파일(.ttf, .otf, .ttc)을 넣습니다.', '책으로 인쇄하고 팔아도 되는지는 글꼴마다 다르니 사용 조건을 먼저 확인해 주세요.'],
        links: [['눈누', 'https://noonnu.cc', '무료 한글 글꼴 모음'], ['구글 폰트', 'https://fonts.google.com', '']] },
      { h: '인쇄하기 전에', p: ['화면의 별색은 어림한 색입니다. 실제 컬러칩과 인쇄소의 견본으로 확인해 주세요.', '별색 판의 이름이 인쇄소가 받는 이름과 같은지도 물어보세요.'], links: [] },
    ],
  }];
  const text = (l = LIST) => '막판 공지사항\n\n' + l.map(n => [`${n.title}`, n.date, '', n.lead, '', ...n.parts.flatMap(s => [`■ ${s.h}`, ...s.p.map(t => `- ${t}`), ...s.links.flatMap(([a, u, t]) => [`- ${a}${t ? ` (${t})` : ''}`, `  ${u}`]), ''])].join('\n')).join('\n');

  const api = { FILE, LIST, text };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; if (require.main === module) require('fs').writeFileSync(require('path').join(__dirname, '..', FILE), '\ufeff' + text()); return; }
  root.HKNotice = api;
  function open(A) {
    const { $, esc } = A;
    $('ntlist').innerHTML = LIST.map(n => `<article><h3>${esc(n.title)}</h3><small>${esc(n.date)}</small><p>${esc(n.lead)}</p>${n.parts.map(s => `<h4>${esc(s.h)}</h4>${s.p.map(t => `<p>${esc(t)}</p>`).join('')}${s.links.length ? `<ul>${s.links.map(([a, u, t]) => `<li><button type="button" class="ntl" data-u="${esc(u)}" title="${esc(u)}">${esc(a)}</button>${t ? `<span>${esc(t)}</span>` : ''}</li>`).join('')}</ul>` : ''}`).join('')}</article>`).join('');
    $('p-notice').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'ntsave') { try { if (await A.saveFile(FILE, new TextEncoder().encode('\ufeff' + text()), 'text/plain')) A.hint('안내를 txt 파일로 저장했습니다.'); } catch (x) { console.error(x); A.hint('안내를 저장하지 못했습니다.'); } return; }
      /* 앱 껍데기는 정해 둔 사이트만 연다. 못 여는 주소는 복사해 준다 */
      const u = b.dataset.u; if (!u) return; const app = root.harikomiApp; if (!app?.link) return A.visit(u);
      if (!await app.link(u)) A.hint(await A.copy(u) ? '주소를 복사했습니다. 브라우저에 붙여 넣으면 열립니다.' : u);
    });
  }
  root.HKPlug.add({
    id: 'notice', group: '공지사항', name: '공지사항', icon: '<path d="M5 9v6h3l8 4V5L8 9zM19 10v4"/>', open, draw() { },
    main: '<div class="ph"><div><h2>공지사항</h2></div><button type="button" class="chip" id="ntsave">txt로 저장</button></div><div id="ntlist"></div>',
    css: '#ntlist{max-width:640px;line-height:1.7}#ntlist h3{margin:0;font-size:14px;font-weight:600}#ntlist small{display:block;margin:2px 0 14px;color:var(--mute);font-size:12px}#ntlist h4{margin:34px 0 8px;font-size:14px;font-weight:500}#ntlist p{margin:0 0 8px;font-size:13px;color:var(--mute)}#ntlist article>small+p{color:var(--ink)}#ntlist ul{list-style:none;margin:10px 0 0;padding:0}#ntlist li{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;padding:4px 0;font-size:13px}#ntlist .ntl{padding:0;color:var(--ink);font-size:13px;text-align:left;text-decoration:underline;text-underline-offset:3px}#ntlist li span{color:var(--mute);font-size:12px}#ntlist article+article{margin-top:60px}',
  });
})(typeof window === 'undefined' ? globalThis : window);
