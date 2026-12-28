# 막판 (MAKPAN)

기획, 조판, 인쇄판까지 책 한 권을 끝내는 Mac 앱입니다. 1.x까지의 이름은 ‘하리꼬미’였고, 지금은 인쇄판(판면 배열) 기능의 이름으로 남아 있습니다.

원고, 마스터 페이지, 쪽 배열, 일정, 하리꼬미(판면 배열)를 한 화면에서 다루는 책 만들기 프로그램입니다. 책과 원고는 쓰는 사람의 컴퓨터에만 저장됩니다.

- `app/` 화면과 계산. `impose.js` 하리꼬미, `book.js` 원고·쪽 배열·일정, `type.js` 조판, `app.js` 화면
- `mac/` Mac 앱 껍데기(Electron)와 dmg 만들기. `app/update.js`가 새 버전을 받습니다
- `dist/`, `latest.json` 설치된 Mac 앱이 내려받는 꾸러미와 그 버전

## 새 버전 내기

1. `app/`을 고칩니다.
2. `python3 release.py . 1.2.0 "바뀐 점"`을 실행합니다.
3. `main`에 올리면 설치된 앱이 스스로 받아 갑니다.

`mac/` 안의 껍데기를 바꿨을 때는 `mac/app/package.json`의 버전을 올리고 `--shell` 뒤에 그 버전을 적습니다. 이때만 앱을 새로 설치해야 합니다.

## 함께 쓴 것

pdf-lib(MIT), @pdf-lib/fontkit(MIT), pdf.js(Apache 2.0), 나눔명조·나눔고딕(SIL OFL 1.1, `app/vendor/Nanum-OFL.txt`), IBM Plex Sans KR(SIL OFL 1.1, `app/vendor/IBMPlex-OFL.txt`)
