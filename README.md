# 여행 지도 만들기

몇 가지 질문에 답하면 AI가 경로, 숙소, 맛집, 쇼핑까지 짜고, 움직이는 지도로 보여 주는 앱입니다.

- 무료 Claude 계정이면 됩니다. 앱이 만든 질문을 Claude 채팅에 붙여 넣고, 받은 답을 앱에 붙여 넣는 방식이 기본입니다. 중간에 무료 한도에 걸려도 이어서 할 수 있습니다.
- 항공권(하루 앞뒤 비교), 렌터카 업체, 버스·기차 노선과 교통카드를 비교합니다.
- 식당과 관광지마다 바꿔 넣을 다른 선택지가 있습니다.
- 영업시간, 휴무, 식사 시각, 이동 시간을 앱이 검수하고 문제가 있으면 AI에게 고치게 합니다.

- **웹에서 쓰기 (휴대폰, PC)**: https://dh7767kim-commits.github.io/trip-maker/
- **윈도우 설치판**: [trip-maker-setup.exe 받기](https://github.com/dh7767kim-commits/trip-maker/releases/latest/download/trip-maker-setup.exe)

## 윈도우 설치판
유료 구독이 있으면 PC에 설치된 [Claude Code](https://code.claude.com/docs)를 불러 자기 Claude 구독 한도로 일정을 만듭니다. API 키가 필요 없습니다.

1. 설치 파일을 실행합니다. "Windows의 PC 보호" 화면이 나오면 **추가 정보 → 실행**을 누릅니다. 유료 서명 인증서가 없어서 나오는 화면입니다.
2. 앱에서 **새 여행 만들기 → 내 PC의 Claude Code로 자동 연결**을 고릅니다.
3. 안내에 따라 Claude Code 설치와 로그인을 한 번 합니다.

Claude, ChatGPT, Gemini의 API 키나 채팅 복사·붙여넣기로도 쓸 수 있습니다.

## 자료가 가는 곳
여행, 답변, API 키는 쓰는 사람의 기기에만 저장됩니다. 질문은 고른 AI에게만, 장소 위치와 이름은 지도 서비스(OpenFreeMap, FOSSGIS, Nominatim)에만 보냅니다. 이 저장소로는 아무것도 오지 않습니다.
