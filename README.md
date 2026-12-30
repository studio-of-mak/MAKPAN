# 막판 (MAKPAN)

기획, 조판, 인쇄판까지 책 한 권을 끝내는 Mac 앱입니다. 1.x까지의 이름은 ‘하리꼬미’였고, 지금은 인쇄판(판면 배열) 기능의 이름으로 남아 있습니다.

원고, 마스터 페이지, 쪽 배열, 일정, 하리꼬미(판면 배열)를 한 화면에서 다루는 책 만들기 프로그램입니다. 책과 원고는 쓰는 사람의 컴퓨터에만 저장됩니다.

## 내려받기

### Mac 앱

1. [설치 파일 받기](https://github.com/studio-of-mak/MAKPAN/releases/latest)에서 Assets의 `Makpan`으로 시작하는 파일을 받습니다. zip이면 압축을 풉니다.
2. dmg를 열고 Makpan을 Applications(응용 프로그램) 폴더로 끌어다 놓은 다음 실행합니다.
3. Apple이 확인할 수 없다는 창이 뜨면 닫고, 시스템 설정 > 개인정보 보호 및 보안에서 ‘그래도 열기’(또는 ‘확인 없이 열기’)를 누릅니다. Apple 공증을 받지 않은 앱이라 처음 한 번 필요합니다.

Apple Silicon(M1 이후), macOS 13 이상에서 씁니다. 새 버전은 앱이 스스로 받습니다.

### 설치하지 않고 브라우저로 열기

Intel Mac이나 Windows에서는 [저장소 ZIP](https://github.com/studio-of-mak/MAKPAN/archive/refs/heads/main.zip)의 압축을 모두 풀고 `dist` 폴더의 `index.html`을 크롬으로 엽니다. 같은 폴더의 `fonts.js`와 함께 있어야 열립니다. 만든 책은 그 브라우저에만 저장되니, 옮기거나 보관할 때는 내보내기의 ‘막판 책 파일’로 저장합니다.

## 할 수 있는 일

- 기획: 구성안, 원고, 페이지네이션(그림판), 일정
- 조판: 마스터와 단락 스타일, 글자 스타일, 자동 차례, 각주, 이미지와 쪽 글상자, 펼쳐 보기, 단색 표지 템플릿, 교정 메모
- 인쇄: 하리꼬미(판면 배열), 가공과 삽지, 종이(장마다 다르게), 별색, 리소, 인쇄 전 점검, 3D로 보기, 인쇄소 사양과 견적 메일 초안
- 샘플 책: 이상의 「날개」로 만든 72쪽 아트북. 원고, 각주, 그림, 일정, 가공, 삽지까지 채웠습니다. 처음 열면 책장에 놓여 있습니다
- 작업 색: 책마다 RGB나 CMYK(코팅지, 비코팅지, 불러온 색 프로파일). CMYK 책은 화면이 인쇄에 가까운 색으로 보이고, 저장할 때 RGB를 바꿉니다
- 내보내기: 인쇄소에 보낼 낱쪽 PDF, 직접 찍을 인쇄판 PDF, PDF/X-4와 PDF/X-1a, 펼침면 PDF, 인디자인(IDML), 이미지, 워드, 전자책

## 직접 넣어야 하는 것

아래 자료는 저작권과 이용 조건 때문에 앱과 저장소에 담지 않았습니다. 가지고 있는 파일을 앱에서 직접 불러와 주세요. 불러온 파일은 그 기기에만 저장됩니다. 받을 수 있는 곳의 링크는 [별색 견본과 글꼴 안내.txt](<별색 견본과 글꼴 안내.txt>)와 앱의 ‘공지사항’에 있습니다(두 곳의 글은 `app/notice.js` 하나에서 나옵니다. 고친 뒤 `node app/notice.js`).

- 팬톤 견본: `.acb`, `.ase` 파일을 별색의 ‘견본 파일 불러오기’로 넣습니다
- 바인엑스트라컬러 형광 견본: [바인엑스트라컬러](https://vineextracolor.com/graphicstyles)의 일러스트 파일(`.ai`)을 같은 곳에 넣습니다. 넣기 전에는 어림한 형광색으로 보입니다
- 글꼴: 앱에는 기본 글꼴만 있습니다. 다른 글꼴은 글꼴 고르기 창에서 컴퓨터에 깔린 것을 고르거나 파일(`.ttf`, `.otf`, `.ttc`)을 넣습니다

## 폴더

- `app/` 화면과 계산. `impose.js` 하리꼬미, `book.js` 원고·쪽 배열·일정, `type.js` 조판, `rich.js`·`toc.js`·`note.js` 글자 스타일·차례·각주, `photo.js` 이미지, `covers.js` 표지 템플릿, `nalgae.js` 샘플 책(글과 그림의 출처는 파일 머리와 책 끝에. 그림과 글꼴은 `vendor/art.js`), `stock.js` 종이와 색 계산, `spot.js` 별색 화면과 별색 판(PDF의 색 명령을 Separation, DeviceN으로 바꿈), `press.js` RGB를 CMYK로 바꾸기와 PDF/X(색 프로파일은 `vendor/icc.js`), `riso.js` 리소, `check.js`·`spec.js`·`proof.js` 점검·사양·교정, `view3d.js` 3D, `idml.js`·`output.js` 내보내기, `app.js` 화면
- `test/` 시험. `node test/testbook.js`처럼 하나씩 돌립니다
- `mac/` Mac 앱 껍데기(Electron)와 dmg 만들기. `app/update.js`가 새 버전을 받습니다
- `dist/`, `latest.json` 설치된 Mac 앱이 내려받는 꾸러미와 그 버전

## 새 버전 내기

1. `app/`을 고칩니다.
2. `python3 release.py . 1.2.0 "바뀐 점"`을 실행합니다.
3. `main`에 올리면 설치된 앱이 스스로 받아 갑니다.

`mac/` 안의 껍데기를 바꿨을 때는 `mac/app/package.json`의 버전을 올리고 `--shell` 뒤에 그 버전을 적습니다. 이때만 앱을 새로 설치해야 합니다.

## 함께 쓴 것

pdf-lib(MIT), @pdf-lib/fontkit(MIT), pdf.js(Apache 2.0), Liberation Sans에서 고른 라틴 글자(SIL OFL 1.1, `app/vendor/Liberation-OFL.txt`), three.js(MIT, `app/vendor/three-LICENSE.txt`), 색 프로파일 FOGRA39L·FOGRA47L(CC0)과 sRGB(zlib)(`app/vendor/ICC-LICENSE.txt`), 나눔명조·나눔고딕(SIL OFL 1.1, `app/vendor/Nanum-OFL.txt`), IBM Plex Sans KR(SIL OFL 1.1, `app/vendor/IBMPlex-OFL.txt`), 샘플 책의 본명조 Noto Serif KR(SIL OFL 1.1, `app/vendor/NotoSerifKR-OFL.txt`)
