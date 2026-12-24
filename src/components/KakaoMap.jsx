import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { colors } from "./ui";
import { mapPoint } from "../lib/mapPoint";
import { myLocationOverlay, nearMeParkingOverlay, nearSearchParkingOverlay, searchLocationOverlay, selectedParkingOverlay } from "../lib/myLocationOverlay";

export { mapPoint } from "../lib/mapPoint";

const kakaoKey = (process.env.EXPO_PUBLIC_KAKAO_MAP_JAVASCRIPT_KEY || process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY || "").trim();
const kakaoBaseUrl = process.env.EXPO_PUBLIC_KAKAO_MAP_BASE_URL?.trim() || "http://localhost/";

function mapHtml(center) {
  const data = JSON.stringify({ center, myLocationOverlay, searchLocationOverlay, nearMeParkingOverlay, nearSearchParkingOverlay, selectedParkingOverlay }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>html,body,#map{width:100%;height:100%;margin:0;padding:0}</style></head>
<body><div id="map"></div><script>
  const data = ${data};
  const send = (type, value) => window.ReactNativeWebView.postMessage(JSON.stringify({ type, value }));
  const timeout = setTimeout(() => send('error', '카카오 지도 연결 시간이 초과됐습니다.'), 12000);
  function start() {
    try {
      const map = new kakao.maps.Map(document.getElementById('map'), {
        center: new kakao.maps.LatLng(data.center.lat, data.center.lon), level: 5
      });
      kakao.maps.event.addListener(map, 'click', (event) => {
        send('map', { lat: event.latLng.getLat(), lon: event.latLng.getLng() });
      });
      let markerObjects = [];
      let locationObjects = [];
      window.parkingMap = {
        focus(lat, lon, visibleFraction) {
          const point = map.getProjection().containerPointFromCoords(new kakao.maps.LatLng(lat, lon));
          const container = document.getElementById('map');
          map.panBy(point.x - container.clientWidth / 2, point.y - container.clientHeight * visibleFraction / 2);
        },
        setMarkers(points) {
          markerObjects.forEach((object) => object.setMap(null));
          markerObjects = [];
          points.forEach((point) => {
        const marker = new kakao.maps.Marker({
          map, position: new kakao.maps.LatLng(point.lat, point.lon),
          clickable: true, title: point.title, zIndex: point.selected ? 4 : point.highlight ? 2 : 1
        });
        kakao.maps.event.addListener(marker, 'click', () => send('marker', point.id));
        markerObjects.push(marker);
        if (point.selected || point.highlight) {
          markerObjects.push(new kakao.maps.CustomOverlay({
            map,
            position: new kakao.maps.LatLng(point.lat, point.lon),
            content: point.selected ? data.selectedParkingOverlay : point.highlight === 'me' ? data.nearMeParkingOverlay : data.nearSearchParkingOverlay,
            xAnchor: 0.5, yAnchor: 2.6, zIndex: 9
          }));
        }
          });
        },
        setLocations(currentLocation, searchLocation) {
          locationObjects.forEach((object) => object.setMap(null));
          locationObjects = [];
          if (currentLocation) {
        locationObjects.push(new kakao.maps.CustomOverlay({
          map,
          position: new kakao.maps.LatLng(currentLocation.lat, currentLocation.lon),
          content: data.myLocationOverlay,
          xAnchor: 0.5, yAnchor: 0.5, zIndex: 10
        }));
          }
          if (searchLocation) {
        locationObjects.push(new kakao.maps.CustomOverlay({
          map,
          position: new kakao.maps.LatLng(searchLocation.lat, searchLocation.lon),
          content: data.searchLocationOverlay,
          xAnchor: 0.5, yAnchor: 0.5, zIndex: 11
        }));
          }
        }
      };
      clearTimeout(timeout);
      send('ready');
    } catch (error) {
      clearTimeout(timeout);
      send('error', '카카오 지도를 표시하지 못했습니다. 키와 허용 도메인을 확인해 주세요.');
    }
  }
  const script = document.createElement('script');
  script.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=${encodeURIComponent(kakaoKey)}';
  script.onload = () => kakao.maps.load(start);
  script.onerror = () => { clearTimeout(timeout); send('error', '카카오 지도 SDK를 불러오지 못했습니다. 키와 허용 도메인을 확인해 주세요.'); };
  document.head.appendChild(script);
</script></body></html>`;
}

export default function KakaoMap({ center, markers = [], currentLocation, searchLocation, onMarkerPress, onMapPress, focusRevision, focusVisibleFraction = 1, style }) {
  const webViewRef = useRef(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const points = markers.map((item) => ({ item, point: mapPoint(item) })).filter(({ point }) => point);
  const position = mapPoint(center) ?? points[0]?.point;
  const [source, setSource] = useState(() => position && kakaoBaseUrl ? { html: mapHtml(position), baseUrl: kakaoBaseUrl } : null);
  useEffect(() => {
    if (!source && position && kakaoBaseUrl) {
      // The first valid position is the WebView's permanent initial center.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSource({ html: mapHtml(position), baseUrl: kakaoBaseUrl });
    }
  }, [source, position]);
  const markerData = JSON.stringify(points.map(({ item, point }) => ({
    ...point,
    id: String(item.id ?? item.parking_id),
    title: item.name || item.parking_name || "주차장",
    highlight: item.highlight,
    selected: item.selected,
  }))).replace(/</g, "\\u003c");
  const locationData = JSON.stringify([mapPoint(currentLocation), mapPoint(searchLocation)]);
  const lat = position?.lat;
  const lon = position?.lon;

  useEffect(() => {
    if (status !== "ready") return;
    webViewRef.current?.injectJavaScript(`window.parkingMap?.setMarkers(${markerData}); true;`);
  }, [status, markerData]);

  useEffect(() => {
    if (status !== "ready") return;
    const [current, search] = JSON.parse(locationData);
    webViewRef.current?.injectJavaScript(`window.parkingMap?.setLocations(${JSON.stringify(current)}, ${JSON.stringify(search)}); true;`);
  }, [status, locationData]);

  useEffect(() => {
    if (status !== "ready" || lat == null || lon == null) return;
    webViewRef.current?.injectJavaScript(`window.parkingMap?.focus(${lat}, ${lon}, ${focusVisibleFraction}); true;`);
  }, [status, lat, lon, focusRevision, focusVisibleFraction]);

  const message = !position
    ? "표시할 위치 좌표가 없습니다."
    : !kakaoKey || !kakaoBaseUrl
      ? "카카오 지도 키와 허용 도메인을 설정해 주세요."
      : error;

  return (
    <View style={[styles.container, style]}>
      {source && kakaoKey && kakaoBaseUrl && (
        <WebView
          ref={webViewRef}
          source={source}
          originWhitelist={["*"]}
          javaScriptEnabled
          onMessage={({ nativeEvent }) => {
            try {
              const event = JSON.parse(nativeEvent.data);
              if (event.type === "ready") { setStatus("ready"); setError(""); }
              if (event.type === "error") { setStatus("error"); setError(event.value); }
              if (event.type === "marker") onMarkerPress?.(markers.find((item) => String(item.id ?? item.parking_id) === event.value));
              if (event.type === "map") onMapPress?.(event.value);
            } catch { setStatus("error"); setError("지도 응답을 처리하지 못했습니다."); }
          }}
          onError={() => { setStatus("error"); setError("지도 화면을 열지 못했습니다."); }}
          style={styles.webview}
        />
      )}
      {!!message && <View style={styles.overlay}><Text style={styles.message}>{message}</Text></View>}
      {!message && status === "loading" && <View style={styles.overlay}><ActivityIndicator color={colors.green} /></View>}
    </View>
  );
}

const styles = {
  container: { height: 220, backgroundColor: "#eaf0ed", overflow: "hidden" },
  webview: { flex: 1, backgroundColor: "transparent" },
  overlay: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#eaf0ed", paddingHorizontal: 20 },
  message: { color: colors.dark, textAlign: "center", fontSize: 12, lineHeight: 18 },
};
