# ParkingPot

ParkingPot is an Expo and React Native app for Android, iOS, and the web.

## Run in Expo Go

1. Install Node.js and dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and replace `YOUR_LAN_IP` with the address of the computer running the ParkingPot API. The API is a separate service and must be running for login, search, and favorites to work. A physical phone needs an address reachable on the same network; Android Emulator can use `10.0.2.2` for a backend running on the host computer.
3. Run `npm start` and scan the QR code with Expo Go. To launch on a connected Android emulator, run `npm run android`.

Changing `.env.local` requires restarting Expo so the new `EXPO_PUBLIC_API_BASE_URL` is included in the app bundle.

## Kakao Map

The home screen renders Kakao Map in a WebView, which is included in Expo Go for this SDK. Set `EXPO_PUBLIC_KAKAO_MAP_JAVASCRIPT_KEY` and `EXPO_PUBLIC_KAKAO_MAP_BASE_URL` in `.env.local`. Use the JavaScript key, not the REST API or native app key. The base URL is the WebView page origin (for example `https://maps.example.com`); register this exact origin under that key's **JavaScript SDK domains** in Kakao Developers. The map HTML is bundled in the app, so this URL does not need to serve a page. Enable Kakao Map API in the Kakao Developers app settings as well.

Restart Expo after changing `.env.local`. Without the key or registered origin, the app shows a configuration message instead of a fake map. Nearby parking search also needs location permission and the configured ParkingPot API.

## Run in a PC browser

Run `npm run web` and open the URL printed by Expo (usually `http://localhost:8081`; it may use `8082` if that port is busy). Register that exact URL in the Kakao JavaScript key's **JavaScript SDK domains**. The browser map uses its actual page URL, not `EXPO_PUBLIC_KAKAO_MAP_BASE_URL`, which is for the native WebView.

The ParkingPot API must allow the web page's origin in its `CORS_ORIGINS` setting and be restarted after changing that setting. When browser location is unavailable or denied, the home screen searches around Seoul City Hall and labels the results accordingly.

The web app opens on the home tab. The bottom navigation reaches search, favorites, and profile; parking pins and cards open details below the home map. The profile tab opens `/login` when signed out. Login and anonymous favorites sessions are kept in the browser tab until it is closed.
