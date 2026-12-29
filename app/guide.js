/* 프로그램 가이드: 지금 보는 화면의 요소마다 하는 일을 옆 창에 짧게 띄운다.
   켜 두면 탭을 옮겨도 따라가고, 껐다 켠 상태와 창의 자리는 이 기기에 남는다(makpan-guide).
   줄에 마우스를 올리면 화면의 그 요소에 테두리가 생기고, 누르면 그 자리로 옮겨 보여 준다.
   글을 고칠 때는 아래 G만 고친다. 줄은 [이름, 설명, 화면에서 찾을 자리(없어도 됨)] */
(function (root) {
  const KEY = 'makpan-guide';
  const G = {
    all: { name: '모든 화면', role: '어느 화면에서나 같은 자리에 있는 것들입니다.', items: [
      ['왼쪽 메뉴', '책을 만드는 순서대로 화면이 놓여 있습니다. 묶음 이름을 누르면 펼쳐집니다. 항목이나 묶음 제목을 끌면 차례가 바뀝니다.', '#mode'],
      ['책장', '새 책을 만들거나 다른 책을 엽니다.', '#shelfbtn'],
      ['책 제목', '눌러서 바로 고칩니다. 표지 템플릿과 사양서에 쓰입니다.', '#title'],
      ['원고 차례', '왼쪽에 원고 목록을 폈다 접습니다. 마스터, 표지, 인쇄판 화면에서 보입니다.', '#listbtn'],
      ['되돌리기', '방금 고친 것을 되돌립니다. ⌘Z와 같습니다.', '#undo'],
      ['쓰는 법', '화면마다 자세한 설명을 모은 창입니다.', '#help'],
      ['가이드', '이 창입니다. 켜 두면 화면을 옮길 때마다 그 화면의 안내로 바뀝니다.', '#gdbtn'],
      ['작업표', '판형, 제본, 쪽수, 대수, 책등, 납품일을 한 줄로 보여 줍니다. 누르면 그 값을 정하는 화면으로 갑니다.', '#chips'],
      ['내보내기', '인쇄소에 보낼 PDF, 인쇄판, 이미지, 인디자인(IDML), 워드, 전자책 가운데 골라 저장합니다. 내지와 표지를 따로 고르고, 쪽 범위도 정합니다.', '#export'],
      ['저장', '막판에서 하던 작업을 저장합니다. ⌘S로도 됩니다. 종이, 별색, 리소, 가공에서 저장하면 ‘3D로 보기’에서 바로 볼 수 있습니다. PDF로 만들 때는 ‘내보내기’를 씁니다.', '#save']] },
    shelf: { name: '책장', role: '책을 만들고, 만든 책을 모아 두는 곳입니다.', part: '시작하기', items: [
      ['새 책', '누르면 새 책의 틀을 고르는 칸이 펼쳐집니다.', '#newbtn'],
      ['시작 템플릿', '단행본, 진(zine), 사진집·도록 가운데 고릅니다. 판형, 제본, 마스터의 처음 값이 채워지고, 나중에 모두 바꿀 수 있습니다.', '#ntpl'],
      ['판형, 제본, 납품일', '판형은 목록에서 고르거나 가로·세로를 mm로 넣습니다. 납품일을 적으면 일정의 날짜가 거꾸로 잡힙니다.', '#newform'],
      ['마스터 미리 짜기', '레이아웃마다 A·B·C 이름과 쓰임(본문용, 제목용 등)을 고릅니다. ‘직접 짜기’를 누르면 팝업에서 글 상자를 끌어 그리고 옮기고 크기를 바꿔 쪽의 뼈대를 짤 수 있고, 그대로 마스터가 만들어집니다.', '#nplan'],
      ['책 목록', '누르면 그 책을 엽니다. 책은 이 기기에만 저장됩니다.', '#books'],
      ['책 파일 불러오기', '‘파일로 저장’한 책을 다시 엽니다. 다른 기기에서 이어 작업할 때 씁니다.', '#shelf .sh label.chip'],
      ['샘플 책 꺼내기', '이상의 「날개」로 채운 샘플 책을 다시 꺼냅니다.', '#getsample'],
      ['백업', 'Mac 앱은 고친 책을 문서 폴더에 자동으로 백업합니다.', '#vault']] },
    text: { name: '구성안', role: '책의 차례를 짜고 글마다 쪽수, 담당, 마감, 진행을 정합니다.', items: [
      ['장과 원고', '한 줄이 원고 하나입니다. 종류, 이름, 글자 수, 쪽수, 담당, 마감을 적고 ⠿를 끌어 순서를 바꿉니다.', '#text'],
      ['진행', '대기, 작업 중, 교정, 완료 가운데 고릅니다. 인쇄판의 책에도 진행이 보입니다.', '#text select.step'],
      ['글', '그 원고의 글을 쓰는 화면으로 갑니다.', '#text button.wr'],
      ['원고 추가, 장 추가', '장 안에 원고를, 책 끝에 장을 더합니다.', '#text button.add'],
      ['한 쪽에 ○자', '글이 아직 없을 때 글자 수로 쪽수를 어림하는 기준입니다.', '#perPage'],
      ['자동 차례 넣기', '원고 제목과 소제목으로 차례를 만듭니다. 쪽이 밀리면 차례의 쪽번호도 따라 바뀝니다.', '#rttoc'],
      ['인디자인으로 내보내기', '글, 마스터, 단락 스타일, 쪽 배열을 IDML 파일로 저장합니다.', '#textpane .idml'],
      ['일정과 쪽 구성', '오른쪽 아래 ‘요약’을 누르면 남은 날과 다음 마감, 전체 쪽수와 책등이 보입니다.', '#sumbtn']] },
    writer: { name: '원고 쓰기', role: '원고 하나의 글을 쓰고, 마스터대로 앉은 쪽을 옆에서 봅니다.', part: '기획', items: [
      ['마스터', '이 글이 앉을 마스터를 고릅니다. 글의 모양은 늘 마스터를 따릅니다.', '#wmaster'],
      ['파일에서 가져오기', 'txt, docx, hwpx 파일의 글을 넣습니다. 글자만 들어오고 모양은 마스터를 따릅니다.', '#writer .wh label.chip'],
      ['글', '줄을 바꾸면 새 문단, ‘# ’로 시작하면 소제목, ‘---’만 적으면 쪽 나누기입니다.', '#wtext'],
      ['앉힌 쪽', '마스터의 글 영역에 실제로 앉은 모습입니다. 쪽수도 여기서 셉니다. 글을 누르면 원고의 그 낱말로 갑니다.', '#wpages'],
      ['단락 스타일', '오른쪽에서 문단마다 스타일을 고르고, 스타일 전체나 고른 문단만 고칩니다.', '#pside'],
      ['속성 옮기기', '‘속성 복사’와 ‘붙이기’로 글자 속성을 다른 문단이나 글상자에 옮깁니다(⌥⌘C, ⌥⌘V). ‘스포이트’를 누르고 앉힌 쪽의 글을 누르면 그 속성을 바로 가져옵니다. 숫자 칸에는 128/2나 1cm처럼 적어도 됩니다.', '#pside .lookrow'],
      ['원고로 돌아가기', '구성안 목록으로 돌아갑니다.', '#wback']] },
    draft: { name: '원고', role: '책에 들어갈 글을 처음부터 끝까지 이어 읽고 고칩니다.', items: [
      ['원고 차례', '장과 원고가 책의 순서대로 있습니다. 누르면 그 글로 갑니다.', '#left'],
      ['파일에서 가져오기', 'txt, md, docx, hwpx를 여러 개 한꺼번에 넣습니다. 끌어다 놓아도 됩니다.', '#drhead label.chip'],
      ['새 원고', '빈 원고를 하나 더합니다.', '#drhead [data-dr=new]'],
      ['접기, 모두 접기·펴기', '▼를 누르면 그 원고가 한 줄로 접힙니다. 위 단추로 한꺼번에 접거나 폅니다.', '#drhead [data-dr=foldall]'],
      ['글 가리기', '글을 흐리게 가립니다. 마우스를 올리거나 고칠 때만 보입니다. 화면을 남에게 보일 때 씁니다.', '#drhead [data-dr=veil]'],
      ['글 넣기', '그 원고에 글을 쓰거나 붙여 넣습니다. 글을 고치면 쪽수가 다시 계산됩니다.', '#drlist [data-dr=open]'],
      ['글자와 단락 꾸미기', '낱말의 굵기와 색, 단락 스타일, 각주를 넣는 화면으로 갑니다.', '#drlist [data-dr=write]'],
      ['글자 수, 쪽수, 시작 쪽', '원고마다 이름 아래에 있습니다. 쪽이 밀리면 시작 쪽도 바뀝니다.', '#drlist .drh']] },
    pages: { name: '페이지네이션', role: '쪽의 흐름을 한 판에 펼쳐 놓고, 그리고 적으며 구성을 정합니다.', items: [
      ['구획 지도', '앞붙이, 본문처럼 큰 구획마다 몇 쪽인지 한 줄로 보여 줍니다.', '#pgmap'],
      ['구획 추가', '새 구획 카드를 만듭니다.', '#pgpane .chip'],
      ['구획 카드', '끌어서 옮기고 내용, 쪽수, 기획, 메모를 고칩니다. 목표 쪽을 적으면 모자라거나 넘치는 쪽이 보입니다.', '#pgpane label.aim'],
      ['도구 막대', '선택(V), 밀기(Space), 프레임(F), 도형(R·O·L·A), 곡선(P), 펜(B), 형광펜(H), 지우개(E), 글 상자(T), 메모(N)입니다.', '#bdtools'],
      ['낙서', '펜과 형광펜으로 카드 위든 빈 자리든 바로 그립니다. 카드를 옮기면 낙서도 따라갑니다. 타블렛 펜은 누르는 힘에 따라 굵기가 바뀝니다.', '#bdtools [data-t=pen]'],
      ['보기 막대', '되돌리기, 낙서 지우기, 확대와 축소, 전체 보기, 줄 맞추기가 있습니다.', '#bdview'],
      ['레이어', '그린 것들의 순서를 끌어 바꾸고, 숨기고, 잠급니다.', '#bdlay'],
      ['그림 저장', '판 전체를 이미지로 저장합니다.', '#bdsave']] },
    plan: { name: '일정', role: '납품일에서 거꾸로 세어 마감부터 제본까지의 날짜를 잡습니다.', items: [
      ['납품일', '여기서 거꾸로 세어 단계마다 날짜를 잡습니다. 주말과 공휴일은 뺍니다.', '#due'],
      ['막대', '끌면 날짜가 옮겨지고, 양 끝을 끌면 기간이 바뀝니다. 누르면 이름과 색을 고칩니다.', '#tl'],
      ['진행 원', '누를 때마다 1/4씩 채워집니다.', '#tl .rb'],
      ['앞 단계도 함께 옮기기', '켜면 막대 하나를 옮길 때 앞 단계들도 같이 밀립니다.', '#gantt label.tgl'],
      ['주, 월, 분기', '타임라인의 폭을 바꿉니다. ‘오늘’은 오늘 날짜로 돌아갑니다.', '#span'],
      ['새 일정', '단계를 하나 더합니다.', '#plan .tadd'],
      ['표로 고치기', '단계마다 작업일과 마감을 숫자로 고칩니다.', '#bystages'],
      ['더 쉬는 날', '공휴일 말고 쉬는 날을 적으면 날짜 계산에서 뺍니다.', '#plan label.offs']] },
    master: { name: '마스터', role: '글이 앉을 자리와 단락의 모양을 정합니다. 한 번 정하면 이 마스터를 쓰는 모든 쪽에 적용됩니다.', items: [
      ['마스터 목록', '본문, 장 표제처럼 쪽의 뼈대를 여러 벌 둡니다. ‘+ 새 마스터’로 더합니다.', '#mlist'],
      ['펼침면', '빈 곳을 끌면 글상자가 생기고, 글이 번호 순서대로 흐릅니다. ⇧를 누르고 누르면 여러 개를 고르고, 두 번 누르면 글을 고칩니다. ⌘D 복제, ⌘C와 ⌘V 같은 자리에 붙이기.', '#mspread'],
      ['안내선과 격자', '위와 왼쪽 눈금자에서 끌어내면 안내선이 놓입니다. 격자는 줄 격자나 모눈으로 켭니다. 둘 다 인쇄되지 않습니다.', '#mbar .mgr'],
      ['확대', '⌘를 누르고 휠을 굴리거나 − +를 누릅니다. 스페이스를 누르고 끌면 밀리고, 숫자를 누르면 펼침면이 다 보입니다.', '#mbar .mzoom'],
      ['글 넣기', '이 마스터로 실제 글을 앉혀 봅니다. 어디서 붙여 넣어도 모양은 마스터를 따릅니다.', '#mput'],
      ['앉혀 볼 글', '임의의 글, 줄만, 이 마스터를 쓰는 원고 가운데 골라 미리 봅니다.', '#msrc'],
      ['쓰임', '본문용, 제목용, 도판용처럼 고르면 그 종류의 원고에 이 마스터가 저절로 쓰입니다.', '#m-use'],
      ['여백과 단', '위, 아래, 안쪽, 바깥쪽 여백과 글 단 수입니다. 바꾼 뒤 ‘이 여백으로 영역 다시 만들기’를 누르면 글 영역이 맞춰집니다.', '#m-mt'],
      ['줄 격자', '줄 간격과 줄 수로 글줄이 놓일 자리를 정합니다. 줄 수를 바꾸면 아래 여백이 맞춰지고, 격자 단은 글 상자와 스타일이 붙는 안내용 단입니다.', '#m-rows'],
      ['고른 글상자', '상자를 누르면 그 상자의 속성만 보입니다. 자리와 크기, 맞춤, 단으로 나누기, 글의 세로 자리를 고칩니다. ‘곁 상자’로 정하면 본문 대신 그 쪽의 각주가 앉습니다.', '#m-sb'],
      ['단락 스타일', '본문, 소제목, 인용문, 캡션, 각주를 따로 정합니다. 글꼴 이름을 누르면 모양을 보며 고릅니다. 정렬은 아홉 가지이고, 영어 낱말은 하이픈으로 나눌 수 있습니다. ‘외톨이 줄 막기’를 넣으면 문단의 첫 줄이나 끝 줄만 다른 쪽에 떨어지지 않습니다.', '#mside .fontbtn'],
      ['쪽번호와 면주', '쪽번호 자리와 글꼴, 면주에 넣을 글을 정합니다.', '#m-folio'],
      ['기본 조판으로 바꾸기', '이 마스터를 막판의 기본 조판으로 되돌립니다. 복제와 지우기도 여기 있습니다.', '#mside button.link'],
      ['이 쪽만 고치기', '펼쳐 보기에서 쪽 하나를 고르고 누르면, 마스터는 두고 그 쪽의 글 영역만 따로 고칩니다.']] },
    photo: { name: '이미지와 글상자', role: '사진과 글상자를 쪽 위에 놓습니다. 본문은 이것들을 피해 흐릅니다.', items: [
      ['이미지 넣기', '파일을 고릅니다. 쪽 위에 끌어다 놓거나 ⌘V로 붙여도 됩니다. 여러 장이면 한 쪽에 하나씩 이어서 들어갑니다.', '#phbar .phadd'],
      ['글상자 넣기', '이 쪽에만 놓는 상자입니다. 누르고(T) 쪽 위에서 끌어 그린 뒤 바로 글을 씁니다. 본문은 흘러들지 않습니다. ⌘C와 ⌘V로 다른 쪽의 같은 자리에 붙입니다.', '#phbar .phbox'],
      ['쪽 넘기기', '사진을 놓을 쪽으로 옮깁니다.', '#phnav'],
      ['쪽', '모서리를 끌면 크기가, 변을 끌면 잘리는 자리가 바뀝니다. 두 번 누르면 상자 안의 그림을 옮깁니다. ⌥를 누르고 끌면 안내선에 붙지 않습니다.', '#phstage'],
      ['책에 넣은 이미지와 글상자', '사진마다 놓인 쪽과 해상도가 보입니다. 누르면 그 쪽으로 갑니다.', '#phside'],
      ['해상도', '사진을 고르면 인쇄하기에 넉넉한지 ppi로 알려 줍니다. 자리와 크기는 mm로 맞춥니다.', '#phside']] },
    spread: { name: '펼쳐 보기', role: '조판한 책의 모든 쪽을 펼침면으로 줄지어 봅니다.', items: [
      ['쪽', '쪽번호와 마스터, 원고 이름이 보입니다. 두 번 누르면 누른 낱말, 글상자, 이미지로 가서 바로 고칩니다.', '#sb .spp'],
      ['쪽 고르기', '빈 곳을 끌면 여러 쪽을 고릅니다. 고른 쪽을 끌면 순서가 바뀝니다.', '#sb'],
      ['보기', '확대와 축소, 전체 보기, 한 줄에 놓을 펼침면 수를 정합니다.', '#sbview'],
      ['도구', '선택, 밀기, 안내선 보기, 고른 쪽 인쇄가 있습니다.', '#sbtools'],
      ['이 쪽만 고치기', '쪽 하나를 고르면 나옵니다. 마스터 탭에서 그 쪽의 글 영역만 따로 고치고, 고친 쪽은 마스터 글자 옆에 *가 붙습니다.']] },
    cover: { name: '표지', role: '앞표지, 책등, 뒤표지, 날개를 한 판에 맞춥니다.', items: [
      ['표지 판', '왼쪽부터 뒤표지, 책등, 앞표지입니다. 책등 두께는 쪽수와 종이 두께로 계산합니다.', '#plates'],
      ['확인할 것', '책등 어림값처럼 인쇄 전에 확인할 점을 알려 줍니다.', '#side #msgs'],
      ['표지 만들기', '표지를 따로 만들지 정합니다. 진(zine)은 처음에 ‘표지 없음’이고, 1쪽과 마지막 쪽이 겉면이 됩니다.', '#cvuse'],
      ['표지 PDF', '완성한 표지 PDF를 넣으면 템플릿 대신 그 파일이 들어갑니다.', '#side #drop'],
      ['표지 템플릿', 'PDF가 없을 때 쓰는 단색 표지입니다. 바탕색, 제목 자리, 크기, 글자 색을 고릅니다.', '#cvbox'],
      ['인쇄 용지', '표지를 찍을 종이 크기입니다.', '#side #paper'],
      ['표지와 책등', '본문 쪽수, 종이 두께, 책등, 날개, 묶는 방향을 정합니다.', '#coverbox'],
      ['쪽 맡기기', 'PDF의 몇째 쪽을 앞표지, 뒤표지, 책등, 안쪽 면에 쓸지 정합니다.', '#f-slot-front'],
      ['모두 자동으로 되돌리기', '직접 바꾼 값을 자동 값으로 되돌립니다.', '#side #reset']] },
    proof: { name: '교정', role: '쪽 위의 고칠 곳에 메모를 달고 1교, 2교, 3교로 나누어 봅니다.', items: [
      ['쪽', '고칠 곳을 누르면 메모가 달립니다. 번호를 끌면 자리를 옮깁니다.', '#prspread'],
      ['쪽 넘기기', '앞뒤 쪽으로 옮깁니다.', '#prat'],
      ['1교, 2교, 3교', '차수를 고릅니다. 차수마다 남은 메모 수가 보입니다.', '#p-proof label'],
      ['앞 교에서 가져오기', '앞 차수에서 처리하지 않은 메모를 이번 차수로 옮깁니다.', '#prpull'],
      ['메모 목록', '고친 메모에 ‘처리함’을 표시합니다.', '#s-proof'],
      ['목록 저장, 복사', '함께 일하는 사람에게 전할 목록을 파일이나 글로 만듭니다.', '#prsave']] },
    body: { name: '인쇄판', role: '접었을 때 쪽 순서가 맞도록 쪽을 인쇄 용지 위에 배열합니다(하리꼬미).', items: [
      ['보기', '판과 책을 함께, 책만, 판만 볼 수 있습니다.', '#viewbox'],
      ['인쇄판', '용지 한 면입니다. 화살표나 ← → 키로 넘기고, 판의 쪽을 누르면 아래 책에서 그 쪽을 찾아갑니다.', '#plates'],
      ['책', '쪽을 누르면 그 쪽이 앉은 판이 위에 나옵니다. 끌면 순서가 바뀌고, 고른 뒤 빈 쪽을 넣거나 빼고 마스터를 입힙니다.', '#bookbox'],
      ['대 띠', '책 아래 줄은 같은 종이(대)에 앉는 쪽을 묶어 보여 줍니다.', '#book'],
      ['판에 쪽번호, 판에 가공, 종이와 잉크', '판 위에 쪽번호와 가공 태그를 보이게 합니다. ‘종이와 잉크’를 켜면 종이, 별색, 리소에서 정한 대로 찍은 모습이 보입니다. 모두 화면에서만 보이고 PDF에는 찍히지 않습니다.', '#stagebox .tools > .tog:last-child'],
      ['요약', '종이 몇 장, 판 몇 개로 몇 권이 나오는지 알려 줍니다.', '#side #sum'],
      ['원본 PDF', '완성한 본문 PDF를 넣으면 빈 책이 실제 쪽으로 바뀝니다.', '#side #drop'],
      ['판형', '책 한 쪽의 크기입니다. 목록에서 고르거나 직접 적습니다.', '#trim'],
      ['쪽번호를 시작할 쪽', '몇째 쪽부터 쪽번호를 셀지, 시작 번호를 정합니다.', '#flowbox'],
      ['제본 방식', '중철, 무선, 사철, 낱장 가운데 고르면 접지와 배열이 따라 바뀝니다.', '#binding'],
      ['인쇄 용지', '판을 앉힐 종이 크기입니다.', '#side #paper'],
      ['접지와 도련', '한 장에 앉힐 쪽수, 돈땡, 도련, 물림 같은 값입니다. 처음에는 모두 자동입니다.', '#side #autos']] },
    fx: { name: '가공', role: '별색, 박, 형압, 도무송 같은 후가공과 끼워 넣을 삽지를 쪽에 붙입니다.', items: [
      ['가공 지도', '어느 쪽에 무엇이 붙는지 책 전체에서 봅니다. 쪽 순서를 바꾸면 가공도 따라갑니다.', '#fmap'],
      ['붙이기', '자리와 쪽번호, 종류를 고르고 메모를 적은 뒤 붙입니다. 표지와 책등, 날개에도 붙일 수 있습니다.', '#fadd'],
      ['붙인 가공', '왼쪽 칸에 표시하면 파일에 넣은 것으로 셉니다. 메모는 인쇄판 태그로 보이고 PDF에는 찍히지 않습니다.', '#flist'],
      ['목록 저장', '붙인 가공을 목록 파일로 저장합니다.', '#fsave'],
      ['삽지', '몇 쪽 뒤에, 어떤 크기와 종이로, 어떻게 넣을지 정합니다. 하늘색 종이를 끌면 자리와 크기가 바뀌고, 앞면과 뒷면 그림을 넣으면 3D로 보기에서 그 그림으로 보입니다.', '#fslip'],
      ['가공 종류', '종류의 이름과 색을 고치거나 더합니다. 색은 인쇄판 태그에 쓰입니다.', '#fside']] },
    stock: { name: '종이', role: '본문과 표지의 종이를 고르고, 장마다 다른 종이도 정합니다.', items: [
      ['본문, 표지', '어느 쪽 종이를 볼지 고르고 쪽을 넘깁니다. ‘원본과 나란히’를 켜면 종이에 찍기 전 모습이 옆에 놓입니다.', '#stktools'],
      ['종이에 찍은 모습', '고른 종이에 찍은 모습입니다. 별색으로 정한 색도 함께 보입니다. 쪽을 누르면 그 장이 골라집니다.', '#stkview'],
      ['장마다 종이', '한 칸이 한 장(앞뒤 두 쪽)입니다. 장을 고르고 오른쪽에서 종이를 바꾸면 그 장만 바뀝니다. 끌거나 ⇧를 누르면 이어서 고릅니다.', '#stkmap'],
      ['종이 고르기', '기본 용지, 내 종이, 불러온 두성종이 목록을 한 번에 봅니다. 두성종이는 그 종이에 있는 색에서 고릅니다. 이름으로 찾거나 색상, 종류, 질감, 평량으로 거르고, 누르면 고른 장이나 본문, 표지에 씁니다.', '#stklib'],
      ['이 책의 종이', '지금 쓰는 종이가 모두 나옵니다. 무게와 두께도 장마다 정한 종이로 계산합니다.', '#stkside']] },
    spot: { name: '별색', role: '책에 쓰인 색을 팬톤이나 바인 형광으로 정하고, 저장하는 PDF에 그 이름의 판을 넣습니다.', items: [
      ['책에 쓰인 색', '바꿀 색을 고릅니다. 사진 속 색은 미리보기에서만 바뀌고 PDF에는 원래 색이 들어갑니다.', '#spside'],
      ['볼 판', '4도와 별색 판을 하나씩 켜고 끄며 봅니다.', '#spplates'],
      ['별색 고르기', '목록에서 견본을 고르고 번호를 누르면 고른 색이 그 별색이 됩니다. 가진 견본 파일(.ase, .acb, .aco, .ai)도 여기서 불러옵니다. +를 누르면 견본끼리 나란히 대조합니다.', '#splib']] },
    check: { name: '점검', role: '인쇄소에 넘기기 전에 걸리기 쉬운 것을 먼저 찾아냅니다.', items: [
      ['확인할 것', '해상도, 도련, 글꼴, 넘친 글, 빈 쪽, 대수, 책등, 인쇄 색을 살펴 개수를 알려 줍니다.', '#cksum'],
      ['항목', '무엇이 왜 문제인지, 어떻게 고치는지 적혀 있습니다.', '#cklist'],
      ['쪽번호', '누르면 고칠 쪽으로 바로 갑니다. 고치고 돌아오면 다시 점검합니다.', '#cklist .ckp']] },
    view3d: { name: '3D로 보기', role: '인쇄하기 전에 책을 돌려 보고 책장을 넘겨 봅니다.', items: [
      ['돌리기, 옮기기', '책을 끌면 끈 만큼만 돌거나 옮겨집니다.', '#w-view3d label'],
      ['정면, 비스듬히, 책등, 뒤', '정해 둔 각도로 바로 돌립니다.', '#w-view3d button.chip'],
      ['책장 넘기기', '쪽의 바깥 끝을 잡아 넘깁니다. 아래 화살표로 원하는 쪽을 펼칩니다.', '#w-view3d button.round'],
      ['삽지', '가공 탭에 적은 삽지가 그 자리에 끼워져 책장처럼 따로 넘어갑니다.'],
      ['조명', '빛이 오는 쪽, 세기, 그림자를 바꿉니다.', '#w-view3d label.v3r'],
      ['종이와 가공', '본문 종이, 표지, 박, 형압, 부분 UV가 보이는 모습을 고릅니다.', '#w-view3d label.v3f'],
      ['배경', '검정, 색, 이미지, 없음 가운데 고릅니다.', '#w-view3d label.v3c'],
      ['PNG 저장', '지금 모습을 그림으로 저장합니다. 배경 없이도 저장됩니다.', '#w-view3d .v3go']] },
    riso: { name: '리소', role: '쪽마다 잉크를 고르고, 잉크별 판으로 나눕니다.', items: [
      ['리소 알아보기', '리소 인쇄의 원리와 주의할 점을 짧게 읽습니다.', '#rabout'],
      ['보기', '본문과 표지, 대를 고르고 겹친 모습, 어긋난 모습, 망점을 켭니다.', '#rtools'],
      ['미리보기', '판마다 잉크가 겹친 모습입니다. 화면의 잉크 색은 어림값입니다.', '#rview'],
      ['쪽마다 다른 잉크', '쪽이나 대를 누르고 오른쪽에서 잉크를 고릅니다. 한 쪽에 4가지까지 씁니다.', '#rpages'],
      ['잉크별 PDF 저장', '판을 잉크마다, 앞뒷면마다 흑백 PDF로 나눠 zip 하나에 담습니다.', '#rsave'],
      ['잉크 더 고르기', '잉크를 더 고르거나 직접 더합니다.', '#rmore']] },
    spec: { name: '사양', role: '인쇄소에 넘길 사양을 한 장으로 정리하고 견적 문의 메일 초안을 씁니다.', items: [
      ['사양 칸', '제목, 판형, 쪽수, 납기처럼 책에 있는 값은 저절로 채워집니다. 부수처럼 앱이 모르는 값은 직접 적습니다.', '#sprows'],
      ['빈칸', '아직 비어 있는 칸의 수입니다. 비워 둔 채 넘겨도 됩니다.', '#spleft'],
      ['사양서 PDF 저장', '사양을 한 장짜리 PDF로 저장합니다.', '#sppdf'],
      ['글로 복사', '사양을 글로 복사해 메일이나 메신저에 붙입니다.', '#spcopy'],
      ['견적 메일', '사양으로 엮은 메일 초안입니다. 사양을 바꾸면 메일도 바뀌고, 바로 고쳐 써도 됩니다.', '#sm-body'],
      ['메일 앱에서 열기', '메일 앱에 초안을 엽니다. 보내기는 직접 누릅니다.', '#smopen']] },
    graphic: { name: '오늘의 그래픽', role: '날마다 바뀌는 조합으로 힉스필드에서 그래픽을 뽑습니다.', part: '시작하기', items: [
      ['오늘의 조합', '스타일, 색, 소재, 구도 네 가지입니다. ↻로 하나씩 바꿉니다.', '#gmix'],
      ['모두 섞기, 오늘 조합으로', '네 가지를 한꺼번에 섞거나 오늘의 조합으로 되돌립니다.', '#gshuffle'],
      ['느낌과 비율', '그래픽이나 사진 느낌, 그림의 비율을 고릅니다.', '#gmodel'],
      ['뽑기', '누를 때만 뽑고 요금이 듭니다. 금액은 단추에 보입니다.', '#ggo'],
      ['뽑은 그래픽', '뽑은 그림은 이 Mac에 저장됩니다.', '#gpast'],
      ['힉스필드 키 넣기', '처음 한 번 키 ID와 Secret을 넣습니다. 키는 이 Mac에만 잠가서 저장합니다.', '#gkey']] },
    maker: { name: '만든 사람', role: '막판을 만든 사람의 계정입니다.', part: '시작하기', items: [
      ['계정', '누르면 인스타그램이 열립니다.', '#w-maker']] },
    notice: { name: '공지사항', role: '막판을 쓰기 전에 알아 둘 것을 모아 둡니다.', part: '시작하기', items: [
      ['안내', '앱에 들어 있지 않아 직접 넣어야 하는 견본과 글꼴, 넣는 자리를 적었습니다.', '#ntlist'],
      ['받을 수 있는 곳', '누르면 그 사이트가 브라우저에서 열립니다. 열리지 않으면 주소를 복사해 드립니다.', '#ntlist .ntl'],
      ['txt로 저장', '안내와 링크를 글 파일로 저장합니다.', '#ntsave']] }
  };
  const ORDER = ['all', 'shelf', 'text', 'writer', 'draft', 'pages', 'plan', 'master', 'photo', 'spread', 'cover', 'proof', 'body', 'fx', 'stock', 'spot', 'riso', 'check', 'view3d', 'spec', 'graphic', 'maker', 'notice'];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let st = { open: false, side: 'L' }; try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ open: st.open, side: st.side })); } catch {} };
  let pin = null, box, btn, ring, shown = '', pinned = false;

  /* 지금 화면: 책장이 열려 있으면 책장, 구성안에서 글을 쓰는 중이면 원고 쓰기, 아니면 탭 */
  function now() {
    const b = document.body, sh = document.getElementById('shelf');
    if (sh && !sh.hidden) return 'shelf';
    const t = b.dataset.tab; if (t === 'text' && b.hasAttribute('data-writing')) return 'writer';
    return G[t] ? t : 'all';
  }
  const group = k => { const l = document.querySelector(`#mode input[value="${k === 'writer' ? 'text' : k}"]`)?.closest('.grpm'); return l?.dataset.menu || l?.querySelector('h2')?.textContent || ''; };
  const find = q => { try { return q ? [...document.querySelectorAll(q)].find(e => e.checkVisibility?.() ?? e.offsetParent) || null : null; } catch { return null; } };

  function css() {
    const s = document.createElement('style');
    s.textContent = `#gdbtn{flex:none}
#gdpanel{position:fixed;z-index:25;top:calc(var(--head) + 10px);bottom:74px;width:308px;display:flex;flex-direction:column;background:#1c1c1ed9;-webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);box-shadow:var(--rim),0 18px 60px #000c;border-radius:16px;overflow:hidden;padding:0}
#gdpanel[data-side=L]{left:156px}#gdpanel[data-side=R]{right:12px}
#gdpanel .gdh{display:flex;align-items:center;gap:6px;padding:12px 10px 10px 16px;border-bottom:1px solid var(--line)}
#gdpanel .gdh b{flex:1;font-size:13px;font-weight:600;color:var(--mute);letter-spacing:-.01em}
#gdpanel .gdh .round{width:28px;height:28px;font-size:14px}
#gdsel{display:block;margin:12px 16px 4px;padding:6px 10px;height:34px;border:0;border-radius:var(--r);background:var(--card);font-size:13px}
#gdbody{flex:1;overflow:auto;padding:14px 16px 16px}
#gdbody .gdg{font-size:12px;color:var(--mute)}#gdbody h2{margin:2px 0 6px;font-size:22px;font-weight:700;letter-spacing:-.03em}
#gdbody .gdr{color:#d6d6da;line-height:1.55;padding-bottom:14px;border-bottom:1px solid var(--line)}
#gdbody ol{list-style:none;margin:0;padding:0;counter-reset:gd}
#gdbody li{counter-increment:gd;position:relative;padding:11px 8px 11px 34px;margin:0 -8px;border-radius:10px;line-height:1.5}
#gdbody li::before{content:counter(gd);position:absolute;left:8px;top:12px;width:18px;height:18px;border-radius:50%;background:var(--card);color:var(--mute);font-size:11px;font-weight:600;line-height:18px;text-align:center}
#gdbody li b{display:block;font-weight:600;margin-bottom:1px}#gdbody li span{color:var(--mute);font-size:13px}
#gdbody li.on{cursor:pointer}#gdbody li.on:hover,#gdbody li.on:focus-visible{background:var(--card)}#gdbody li.on:hover::before,#gdbody li.on:focus-visible::before{background:var(--pt);color:#000}
#gdbody .gdf{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line);font-size:12px;color:var(--mute)}
#gdbody .gdf button{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
#gdring{position:fixed;z-index:24;pointer-events:none;border-radius:10px;box-shadow:0 0 0 2px var(--pt),0 0 18px 2px #39ff1488;transition:opacity .15s;opacity:0}#gdring.on{opacity:1}
@media(max-width:1000px){#gdpanel,#gdpanel[data-side]{position:fixed;left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:52vh}#gdpanel [data-gd=side]{display:none}}
@media(prefers-reduced-motion:reduce){#gdring{transition:none}}`;
    document.head.append(s);
  }

  function build() {
    css();
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip'; btn.id = 'gdbtn'; btn.textContent = '가이드';
    btn.title = '화면마다 요소가 하는 일을 옆에 띄웁니다'; btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-controls', 'gdpanel');
    const help = document.getElementById('help'); (document.getElementById('undo') || help)?.before(btn);
    box = document.createElement('div'); box.id = 'gdpanel'; box.setAttribute('role', 'complementary'); box.setAttribute('aria-label', '프로그램 가이드'); box.hidden = true;
    box.innerHTML = `<div class="gdh"><b>프로그램 가이드</b><button type="button" class="round" data-gd="side" aria-label="창을 반대쪽으로 옮기기" title="창을 반대쪽으로 옮기기">⇆</button><button type="button" class="round" data-gd="x" aria-label="가이드 닫기" title="닫기">×</button></div>
<select id="gdsel" aria-label="안내를 볼 화면"></select><div id="gdbody" aria-live="polite"></div>`;
    document.body.append(box);
    ring = document.createElement('i'); ring.id = 'gdring'; ring.setAttribute('aria-hidden', 'true'); document.body.append(ring);
    btn.onclick = () => set(!st.open);
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-gd]')?.dataset.gd;
      if (a === 'x') return set(false);
      if (a === 'side') { st.side = st.side === 'L' ? 'R' : 'L'; box.dataset.side = st.side; keep(); return; }
      if (a === 'help') return more();
      if (a === 'follow') { pinned = false; draw(); return; }
      const li = e.target.closest('li.on'); if (li) point(li, true);
    });
    box.addEventListener('keydown', e => { const li = e.target.closest('li.on'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); point(li, true); } if (e.key === 'Escape') { e.stopPropagation(); set(false); btn.focus(); } });
    box.addEventListener('mouseover', e => { const li = e.target.closest('li.on'); if (li) point(li, false); });
    box.addEventListener('focusin', e => { const li = e.target.closest('li.on'); if (li) point(li, false); });
    box.addEventListener('mouseleave', unpoint); box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) unpoint(); });
    box.querySelector('#gdsel').onchange = e => { pinned = e.target.value !== now(); draw(e.target.value); };
    addEventListener('resize', unpoint); document.addEventListener('scroll', unpoint, true);
    /* 화면이 바뀌면 따라간다 */
    const watch = () => { if (st.open && !pinned) draw(); };
    new MutationObserver(watch).observe(document.body, { attributes: true, attributeFilter: ['data-tab', 'data-writing'] });
    const sh = document.getElementById('shelf'); if (sh) new MutationObserver(watch).observe(sh, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('change', e => { if (e.target.name === 'tab') { pinned = false; watch(); } });
    box.dataset.side = st.side; if (st.open) set(true, true);
  }

  function set(on, quiet) {
    st.open = on; box.hidden = !on; btn.setAttribute('aria-pressed', on); if (!quiet) keep();
    if (on) { pinned = false; draw(); } else unpoint();
  }

  function draw(k) {
    k = k || now(); shown = k; const g = G[k]; if (!g) return;
    const sel = box.querySelector('#gdsel');
    sel.innerHTML = ORDER.map(n => `<option value="${n}"${n === k ? ' selected' : ''}>${esc(G[n].name)}${n === now() ? ' · 지금 화면' : ''}</option>`).join('');
    const grp = k === 'all' || k === 'shelf' ? '' : group(k), here = k === now(), cur = here || k === 'all';
    const items = g.items.map(([n, t, q], i) => { const ok = cur && find(q); return `<li${ok ? ` class="on" tabindex="0" data-i="${i}" title="눌러서 화면에서 찾기"` : ''}><b>${esc(n)}</b><span>${esc(t)}</span></li>`; }).join('');
    const part = g.part || grp, has = part && document.querySelector(`#guide .helpsec[data-part="${part}"]`);
    box.querySelector('#gdbody').innerHTML = `${grp ? `<p class="gdg">${esc(grp)}</p>` : ''}<h2>${esc(g.name)}</h2><p class="gdr">${esc(g.role)}</p><ol>${items}</ol>
<p class="gdf">${cur && g.items.some(x => find(x[2])) ? '<span>줄을 누르면 화면에서 그 자리를 보여 줍니다.</span>' : ''}${!here && k !== 'all' ? '<button type="button" data-gd="follow">지금 화면 안내로 돌아가기</button>' : ''}${has ? `<button type="button" data-gd="help">쓰는 법에서 자세히</button>` : ''}</p>`;
    unpoint();
  }

  /* 화면의 그 요소에 테두리를 두른다. 눌렀을 때는 보이는 곳으로 옮긴 뒤 두른다 */
  function point(li, go) {
    const it = G[shown]?.items[+li.dataset.i], el = it && find(it[2]); if (!el) return;
    pin = el;
    if (go) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const put = () => { if (pin !== el) return; const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight; if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) { ring.classList.remove('on'); return; } const x = Math.max(2, r.left - 4), y = Math.max(2, r.top - 4); Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: Math.min(vw - 2, r.right + 4) - x + 'px', height: Math.min(vh - 2, r.bottom + 4) - y + 'px' }); ring.classList.add('on'); };
    put(); if (go) setTimeout(put, 380);
  }
  function unpoint() { pin = null; ring?.classList.remove('on'); }
  function more() {
    const g = G[shown], part = g.part || group(shown), d = document.getElementById('guide'); if (!d) return;
    d.querySelectorAll('.helpsec').forEach(s => { s.open = s.dataset.part === part; });
    if (!d.open) d.showModal();
  }

  root.HKGuide = { G, open: () => set(true), close: () => set(false), show: k => { set(true); pinned = k !== now(); draw(k); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})(window);
