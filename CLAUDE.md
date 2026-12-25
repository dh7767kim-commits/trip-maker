# 여행 지도 만들기

빌드가 없는 웹앱(`docs/`, GitHub Pages가 `main`의 `docs/`를 그대로 보여 준다)과 그것을 감싼 윈도우 앱(`desktop/`, Electron)이다.

## docs/
- `core.js` 상태·저장·암호화·도로, `engine.js` 시간 계산, `trav.js` 항공권·렌터카·대중교통과 자동 검수(`audit`), `ai.js` AI 연결·질문·답 검사(`Fit`), `view.js` 지도·일정, `pages.js` 나머지 탭, `sync.js` 함께 고치기, `file.js` HTML 한 파일로 내보내기, `make.js` 첫 화면·질문·GitHub 배포.
- 내보낸 HTML은 `file.js`의 `JS_F` 파일을 그대로 담는다. 파일을 더하면 `JS_F`, `index.html`, `sw.js`의 `F`에 모두 넣는다. `make.js`는 담지 않는다.
- AI 답과 불러온 파일은 믿지 않는다. 화면에 넣을 때 `esc`, 값은 `Fit`을 거친다. CSP에 `unsafe-inline` 스크립트를 넣지 않는다.
- 함께 고치기: 원본은 여행 저장소 `data` 브랜치의 `trip.json`(암호화). 고친 조각은 `trip patch` 이슈로 올리고, 주인 열쇠(Contents)가 있는 앱이 원본에 합치고 이슈를 닫는다. 친구 열쇠는 Issues만 되는 것만 받고 암호화된 원본 안에만 둔다.
- API 키와 주인 토큰은 사용자의 기기에만 둔다. 주소, 기록, 내보낸 파일에 넣지 않는다.
- 기본은 Claude 채팅에 복사·붙여넣기다. 무료 계정으로 모든 기능이 끝까지 되어야 한다. PC 구독과 API 키는 선택이다. 질문 하나의 답이 너무 길지 않게 나누고(`Gen`: 교통 → 항공권 고르기 → 큰 틀 → 4일씩 → 검수), 단계마다 `job`에 저장해 이어서 할 수 있게 한다.
- 추천에는 선택지를 붙인다(항공권, 렌터카, 노선, 숙소, 장소의 `alts`). AI가 준 요금에는 조회 시각과 직접 확인할 링크를 함께 보인다.
- 여행에 새 항목을 더하면 `sync.js`의 `KEYS`, `core.js`의 `changes`, `Fit.load`에도 넣는다.
- AI가 준 결과는 화면을 그리기 전에 저장한다.
- Nominatim은 사용자가 눌렀을 때만 1초에 한 번 이하로 부른다. 사용자 전체의 합이 한도라서, 사용자가 많아지면 다른 서비스로 바꾼다.

## desktop/
- `claude.js`가 PC의 Claude Code를 `-p`로 부른다. 웹 검색 말고는 도구를 주지 않는다. 로그인 정보를 읽거나 옮기지 않는다. API 키 환경 변수는 넘기지 않는다(구독 대신 크레딧이 쓰인다).
- 화면은 `preload.js`의 `window.desktop`만 쓴다. 웹에는 없으므로 `docs/`에서 쓸 때는 있는지 먼저 본다.
- 시험: `cd desktop && npm ci && npm test && xvfb-run -a npm run smoke`

## 배포
- 웹: `main`에 올리면 끝난다.
- 윈도우: `desktop/package.json`의 `version`을 바꿔 `main`에 올리면 GitHub Actions가 윈도우에서 설치·실행 시험만 한다. 배포는 저장소 주인이 GitHub에서 같은 번호의 Release(`v1.0.1`)를 직접 게시할 때만 되고, 그때 설치 파일이 붙는다. 자동으로 게시하게 바꾸지 않는다. 설치된 앱은 스스로 새 버전을 받는다. `docs/`를 고쳤을 때도 새 Release를 내야 설치판에 들어간다.
