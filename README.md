# ParkingPot

Expo Router와 React Native로 만든 Android, iOS, 웹 주차장 앱입니다.

## 실행

1. `npm ci`로 패키지를 설치합니다.
2. `.env.example`을 복사해 `.env.local`을 만들고 API 주소와 Kakao JavaScript 키를 설정합니다.
3. API 서버를 실행합니다. 실제 휴대폰에서는 `localhost` 대신 개발 PC의 현재 Wi-Fi IP를 사용합니다.
4. 앱은 `npm start`, PC 웹은 `npm run web`으로 실행합니다.

환경 변수를 바꾸면 Expo를 다시 시작해야 합니다. 웹에서는 브라우저 주소(예: `http://localhost:8081`), 앱에서는 `EXPO_PUBLIC_KAKAO_MAP_BASE_URL`을 Kakao Developers의 JavaScript SDK 도메인에 등록하세요. 앱 지도는 Expo Go에서 제공하는 WebView로 표시됩니다. API 서버는 웹 주소의 CORS 접근도 허용해야 합니다.

지도에서 핀이나 주차장 카드를 누르면 아래쪽에 상세 창이 열립니다. 지도를 누르면 해당 위치 주변 주차장을 다시 검색합니다. 내 위치 500m, 검색 위치 1km 이내 주차장은 강조됩니다. 주변 검색 범위는 최대 20km이며 최대 50곳을 표시합니다.

정적 검사: `npm run lint`, `npm run typecheck`

회원가입에는 이메일, 닉네임, 비밀번호와 비밀번호 확인을 입력합니다. 이메일 인증번호 요청이나
입력은 필요하지 않습니다. 마이페이지에서도 이메일 주소를 바로 변경할 수 있습니다.
비밀번호 변경 시 현재 비밀번호 확인은 유지되며, 이메일 또는 비밀번호를 변경하면 다시 로그인합니다.

## 코드 구조

```text
src/
  app/                 Expo Router route files and layouts
  components/          공통 UI, 지도, 상세 창
  context/             로그인과 즐겨찾기 상태
  features/
    auth/              Sign-in and sign-up screen
    favorites/         Saved parking screens
    parking/           주차장 검색 화면과 API
    profile/           Account screen and profile API
  lib/                 API 클라이언트와 지도 유틸리티
```

앱에 포함되는 `EXPO_PUBLIC_` 변수에는 비밀 키를 넣지 마세요.
