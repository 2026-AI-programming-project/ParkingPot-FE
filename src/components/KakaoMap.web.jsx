import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { colors } from "./ui";
import { mapPoint } from "../lib/mapPoint";
import { myLocationOverlay, nearMeParkingOverlay, nearSearchParkingOverlay, searchLocationOverlay, selectedParkingOverlay } from "../lib/myLocationOverlay";

export { mapPoint } from "../lib/mapPoint";

const kakaoKey = (process.env.EXPO_PUBLIC_KAKAO_MAP_JAVASCRIPT_KEY || process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY || "").trim();
let sdkPromise;

function loadKakaoSdk() {
  if (window.kakao?.maps) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=${encodeURIComponent(kakaoKey)}`;
      script.onload = () => window.kakao?.maps ? window.kakao.maps.load(resolve) : reject(new Error("SDK unavailable"));
      script.onerror = () => reject(new Error("SDK load failed"));
      document.head.appendChild(script);
    }).catch((error) => { sdkPromise = undefined; throw error; });
  }
  return sdkPromise;
}

export default function KakaoMap({ center, markers = [], currentLocation, searchLocation, onMarkerPress, onMapPress, focusRevision, focusVisibleFraction = 1, style }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerObjectsRef = useRef([]);
  const locationObjectsRef = useRef([]);
  const onMarkerPressRef = useRef(onMarkerPress);
  const onMapPressRef = useRef(onMapPress);
  const markerItemsRef = useRef([]);
  const [status, setStatus] = useState("loading");
  const points = markers.map((item) => ({ item, point: mapPoint(item) })).filter(({ point }) => point);
  const position = mapPoint(center) ?? points[0]?.point;
  const [initialCenter] = useState(position);
  const pointKey = JSON.stringify(points.map(({ item, point }) => ({ ...point, title: item.name || item.parking_name || "주차장", highlight: item.highlight, selected: item.selected })));
  const lat = position?.lat;
  const lon = position?.lon;
  const location = mapPoint(currentLocation);
  const locationLat = location?.lat;
  const locationLon = location?.lon;
  const selected = mapPoint(searchLocation);
  const selectedLat = selected?.lat;
  const selectedLon = selected?.lon;
  const hasPosition = !!position;

  useEffect(() => { onMarkerPressRef.current = onMarkerPress; }, [onMarkerPress]);
  useEffect(() => { onMapPressRef.current = onMapPress; }, [onMapPress]);
  useEffect(() => { markerItemsRef.current = points.map(({ item }) => item); }, [points]);

  useEffect(() => {
    if (!hasPosition || !kakaoKey) return;
    let active = true;
    loadKakaoSdk().then(() => {
      if (!active || !containerRef.current) return;
      const map = new window.kakao.maps.Map(containerRef.current, {
        center: new window.kakao.maps.LatLng(initialCenter.lat, initialCenter.lon),
        level: 5,
      });
      mapRef.current = map;
      window.kakao.maps.event.addListener(map, "click", (event) => {
        onMapPressRef.current?.({ lat: event.latLng.getLat(), lon: event.latLng.getLng() });
      });
      setStatus("ready");
    }).catch(() => {
      if (active) setStatus("error");
    });
    return () => {
      active = false;
      markerObjectsRef.current.forEach((object) => object.setMap(null));
      locationObjectsRef.current.forEach((object) => object.setMap(null));
      markerObjectsRef.current = [];
      locationObjectsRef.current = [];
      mapRef.current = null;
    };
  }, [hasPosition, initialCenter]);

  useEffect(() => {
    if (status !== "ready" || !mapRef.current || lat == null || lon == null) return;
    const map = mapRef.current;
    const position = map.getProjection().containerPointFromCoords(new window.kakao.maps.LatLng(lat, lon));
    const container = containerRef.current;
    map.panBy(position.x - container.clientWidth / 2, position.y - container.clientHeight * focusVisibleFraction / 2);
  }, [status, lat, lon, focusRevision, focusVisibleFraction]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    markerObjectsRef.current.forEach((object) => object.setMap(null));
    const objects = [];
    JSON.parse(pointKey).forEach((point, index) => {
        const marker = new window.kakao.maps.Marker({
          map,
          position: new window.kakao.maps.LatLng(point.lat, point.lon),
          clickable: true,
          title: point.title,
          zIndex: point.selected ? 4 : point.highlight ? 2 : 1,
        });
        window.kakao.maps.event.addListener(marker, "click", () => onMarkerPressRef.current?.(markerItemsRef.current[index]));
        objects.push(marker);
        if (point.selected || point.highlight) {
          objects.push(new window.kakao.maps.CustomOverlay({
            map,
            position: new window.kakao.maps.LatLng(point.lat, point.lon),
            content: point.selected ? selectedParkingOverlay : point.highlight === "me" ? nearMeParkingOverlay : nearSearchParkingOverlay,
            xAnchor: 0.5,
            yAnchor: 2.6,
            zIndex: 9,
          }));
        }
    });
    markerObjectsRef.current = objects;
  }, [status, pointKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    locationObjectsRef.current.forEach((object) => object.setMap(null));
    const objects = [];
    if (locationLat != null && locationLon != null) {
        objects.push(new window.kakao.maps.CustomOverlay({
          map,
          position: new window.kakao.maps.LatLng(locationLat, locationLon),
          content: myLocationOverlay,
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: 10,
        }));
    }
    if (selectedLat != null && selectedLon != null) {
        objects.push(new window.kakao.maps.CustomOverlay({
          map,
          position: new window.kakao.maps.LatLng(selectedLat, selectedLon),
          content: searchLocationOverlay,
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: 11,
        }));
    }
    locationObjectsRef.current = objects;
  }, [status, locationLat, locationLon, selectedLat, selectedLon]);

  const message = !position
    ? "표시할 위치 좌표가 없습니다."
    : !kakaoKey
      ? "카카오 JavaScript 키를 설정해 주세요."
      : status === "error"
        ? "지도를 불러오지 못했습니다. 현재 웹 주소가 카카오 JavaScript SDK 도메인에 등록됐는지 확인해 주세요."
        : "";

  return (
    <View style={[styles.container, style]}>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      {!!message && <View style={styles.overlay}><Text style={styles.message}>{message}</Text></View>}
      {!message && status === "loading" && <View style={styles.overlay}><ActivityIndicator color={colors.green} /></View>}
    </View>
  );
}

const styles = {
  container: { height: 220, backgroundColor: "#eaf0ed", overflow: "hidden" },
  overlay: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#eaf0ed", paddingHorizontal: 20 },
  message: { color: colors.dark, textAlign: "center", fontSize: 12, lineHeight: 18 },
};
