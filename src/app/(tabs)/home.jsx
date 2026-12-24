import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, Text, View } from "react-native";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { BrandHeader, ParkingCard, colors, ui } from "../../components/ui";
import KakaoMap from "../../components/KakaoMap";
import ParkingDetailPanel from "../../components/ParkingDetailPanel";
import { useApp } from "../../context/AppContext";
import { api, listFrom } from "../../lib/api";
import { distanceMeters, mapPoint } from "../../lib/mapPoint";

export default function HomeScreen() {
  const { parkingId } = useLocalSearchParams();
  const requestedParkingId = Array.isArray(parkingId) ? parkingId[0] : parkingId;
  const { favorites, toggleFavorite } = useApp();
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPosition, setCurrentPosition] = useState(null);
  const [usingDefaultPosition, setUsingDefaultPosition] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedParkingId, setSelectedParkingId] = useState(() => requestedParkingId ? String(requestedParkingId) : null);
  const [selectedParking, setSelectedParking] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const [focusRevision, setFocusRevision] = useState(0);
  const [focusVisibleFraction, setFocusVisibleFraction] = useState(0.55);
  const selectedLocationRef = useRef(null);
  const focusedParkingIdRef = useRef(null);
  const requestRef = useRef(0);

  const searchNearby = useCallback(async (position) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        lat: String(position.lat),
        lon: String(position.lon),
        radius_m: "20000",
        sort: "distance",
        page: "1",
        page_size: "50",
      });
      const result = await api(`/parking-lots?${params}`);
      if (requestId === requestRef.current) {
        setLots(listFrom(result, ["parking_lots", "items", "results"]));
      }
    } catch (e) {
      if (requestId === requestRef.current) {
        setError(e.message || "주차장 정보를 불러오지 못했습니다.");
        setLots([]);
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let position;
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status === "granted") {
          const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          position = { lat: current.coords.latitude, lon: current.coords.longitude };
        }
      } catch {
        // The map remains usable with a manually selected location.
      }
      const searchPosition = position ?? { lat: 37.5665, lon: 126.9780 };
      setUsingDefaultPosition(!position);
      setCurrentPosition(searchPosition);
      if (!selectedLocationRef.current) await searchNearby(searchPosition);
    } catch (e) {
      setError(e.message || "주차장 정보를 불러오지 못했습니다.");
      setLots([]);
      setLoading(false);
    }
  }, [searchNearby]);

  useEffect(() => {
    // The location request is asynchronous; state updates occur after it resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    if (!requestedParkingId) return;
    focusedParkingIdRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedParkingId(String(requestedParkingId));
    setSelectedParking(null);
  }, [requestedParkingId]);

  const saved = new Set(
    favorites.map((item) => String(item.id ?? item.parking_id)),
  );
  const highlightedLots = useMemo(() => lots.map((item) => {
    const distanceFromMe = usingDefaultPosition ? null : distanceMeters(currentPosition, item);
    const distanceFromSearch = distanceMeters(selectedLocation, item);
    const highlight = distanceFromMe != null && distanceFromMe <= 500
      ? "me"
      : distanceFromSearch != null && distanceFromSearch <= 1000
        ? "search"
        : null;
    return { ...item, highlight };
  }), [lots, currentPosition, usingDefaultPosition, selectedLocation]);
  const mapLots = useMemo(() => {
    const hasSelected = highlightedLots.some((item) => String(item.id ?? item.parking_id) === selectedParkingId);
    const items = selectedParking && !hasSelected ? [...highlightedLots, selectedParking] : highlightedLots;
    return items.map((item) => ({
      ...item,
      selected: selectedParkingId != null && String(item.id ?? item.parking_id) === selectedParkingId,
    }));
  }, [highlightedLots, selectedParking, selectedParkingId]);
  const mapCenter = mapFocus ?? selectedLocation ?? currentPosition ?? (Platform.OS === "web" ? { lat: 37.5665, lon: 126.9780 } : null);
  const focusMap = (point, visibleFraction = 0.55) => {
    const location = mapPoint(point);
    if (!location) return;
    setMapFocus(location);
    setFocusVisibleFraction(visibleFraction);
    setFocusRevision((value) => value + 1);
  };
  const handleDetailLoaded = useCallback((item) => {
    setSelectedParking(item);
    const point = mapPoint(item);
    const id = String(item.id ?? item.parking_id);
    if (point && focusedParkingIdRef.current !== id) {
      focusedParkingIdRef.current = id;
      setMapFocus(point);
      setFocusVisibleFraction(0.38);
      setFocusRevision((value) => value + 1);
    }
  }, []);
  const closeParkingDetail = () => {
    setSelectedParkingId(null);
    setSelectedParking(null);
    focusedParkingIdRef.current = null;
    if (requestedParkingId) router.setParams({ parkingId: undefined });
  };
  const selectSearchLocation = (point) => {
    const location = mapPoint(point);
    if (!location) return;
    closeParkingDetail();
    selectedLocationRef.current = location;
    setSelectedLocation(location);
    focusMap(location);
    setLots([]);
    searchNearby(location);
  };
  const resetSearchLocation = () => {
    closeParkingDetail();
    selectedLocationRef.current = null;
    setSelectedLocation(null);
    if (currentPosition) focusMap(currentPosition);
    setLots([]);
    if (currentPosition) searchNearby(currentPosition);
    else load();
  };
  const openParkingDetail = (item) => {
    const id = item?.id ?? item?.parking_id;
    if (id == null) return;
    if (requestedParkingId) router.setParams({ parkingId: undefined });
    setSelectedParkingId(String(id));
    setSelectedParking(item);
    focusedParkingIdRef.current = mapPoint(item) ? String(id) : null;
    focusMap(item, 0.38);
  };

  return (
    <SafeAreaView style={ui.page} edges={["top"]}>
      <BrandHeader />
      <View style={styles.filters}>
        <Text style={styles.filterActive}>거리순</Text>
        <Text style={styles.filter}>요금</Text>
        <Text style={styles.filter}>장애인 주차</Text>
      </View>
      <View style={styles.mapArea}>
        {loading && !currentPosition && Platform.OS !== "web" ? (
          <View style={styles.mapLoading}><ActivityIndicator color={colors.green} /></View>
        ) : (
        <KakaoMap
          center={mapCenter}
          focusRevision={focusRevision}
          focusVisibleFraction={focusVisibleFraction}
          markers={mapLots}
          currentLocation={usingDefaultPosition ? null : currentPosition}
          searchLocation={selectedLocation}
          onMarkerPress={openParkingDetail}
          onMapPress={selectSearchLocation}
          style={styles.map}
        />
        )}
        <View style={styles.mapControls} pointerEvents="box-none">
          <Text style={styles.mapHint}>{selectedParkingId ? "지도를 움직이거나 다른 핀을 눌러보세요." : "지도를 누르면 선택한 위치 주변 주차장을 찾습니다."}</Text>
          {!!selectedLocation && <Pressable style={styles.locationButton} onPress={resetSearchLocation}><Text style={styles.reset}>{usingDefaultPosition ? "서울시청으로" : "내 주변으로"}</Text></Pressable>}
        </View>
        <View style={[styles.sheet, selectedParkingId ? styles.detailSheet : styles.resultsSheet]}>
      {selectedParkingId ? (
        <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent} keyboardShouldPersistTaps="handled">
          <ParkingDetailPanel
            key={selectedParkingId}
            id={selectedParkingId}
            initialItem={selectedParking}
            onClose={closeParkingDetail}
            onDetailLoaded={handleDetailLoaded}
          />
        </ScrollView>
      ) : <>
      <View style={styles.heading}>
        <View>
          <Text style={styles.title}>주변 주차장</Text>
          <Text style={styles.subtitle}>{selectedLocation ? "검색 위치 기준 · " : usingDefaultPosition ? "서울시청 기준 · " : ""}검색 결과 {lots.length}곳</Text>
        </View>
        <View style={styles.headingActions}>
          <Text style={styles.live}>실시간 정보</Text>
        </View>
      </View>
      {!!error && <Text style={ui.error}>{error}</Text>}
      {loading && lots.length === 0 ? (
        <ActivityIndicator color={colors.green} style={{ marginTop: 22 }} />
      ) : (
        <FlatList
          data={highlightedLots}
          keyExtractor={(item, index) => String(item.id ?? index)}
          contentContainerStyle={ui.list}
          refreshing={loading}
          onRefresh={() => selectedLocation ? searchNearby(selectedLocation) : load()}
          ListEmptyComponent={
            <Text style={ui.empty}>
              {error || "주차장 검색 결과가 없습니다."}
            </Text>
          }
          renderItem={({ item }) => (
            <ParkingCard
              item={item}
              saved={saved.has(String(item.id ?? item.parking_id))}
              highlight={item.highlight}
              onOpen={() => openParkingDetail(item)}
              onToggle={toggleFavorite}
            />
          )}
        />
      )}
      </>}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = {
  filters: { height: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 13, backgroundColor: colors.white },
  filterActive: { color: colors.white, backgroundColor: colors.green, borderRadius: 11, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 8, fontSize: 11, fontWeight: "700" },
  filter: { color: "#475a51", backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 11, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 7, fontSize: 11 },
  mapArea: { flex: 1, minHeight: 350, position: "relative", backgroundColor: "#eaf0ed" },
  map: { flex: 1, height: "100%" },
  mapLoading: { flex: 1, backgroundColor: "#eaf0ed", alignItems: "center", justifyContent: "center" },
  mapControls: { position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  locationButton: { backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden", elevation: 6, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: -3 } },
  resultsSheet: { height: "45%", minHeight: 190 },
  detailSheet: { height: "62%", minHeight: 250 },
  detailScroll: { flex: 1, backgroundColor: colors.white },
  detailContent: { paddingBottom: 16 },
  mapHint: { color: colors.muted, backgroundColor: colors.white, fontSize: 11, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, flexShrink: 1 },
  heading: { paddingHorizontal: 18, paddingTop: 15, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headingActions: { alignItems: "flex-end", gap: 5 },
  reset: { color: colors.green, fontSize: 11, fontWeight: "700" },
  title: { color: colors.dark, fontWeight: "800", fontSize: 17 },
  subtitle: { color: colors.muted, fontSize: 11, marginTop: 4 },
  live: { color: colors.green, fontSize: 10, fontWeight: "700" },
};
