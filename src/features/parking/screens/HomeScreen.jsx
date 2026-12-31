import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrandHeader, ParkingCard, colors, ui } from "../../../components/ui";
import KakaoMap from "../../../components/KakaoMap";
import ParkingDetailPanel from "../../../components/ParkingDetailPanel";
import { useFavorites } from "../../../context/FavoritesContext";
import { searchParkingLots } from "../parkingApi";
import { distanceMeters, mapPoint } from "../../../lib/mapPoint";

const DEFAULT_LOCATION = { latitude: 37.5665, longitude: 126.978 };

function feeFor(parkingLot) {
  const value = parkingLot.hourly_price ?? parkingLot.fee ?? parkingLot.hourly_fee ?? parkingLot.price;
  if (value == null || value === "") return Number.NaN;
  return Number(value);
}

export default function HomeScreen() {
  const { parkingId } = useLocalSearchParams();
  const requestedParkingId = Array.isArray(parkingId) ? parkingId[0] : parkingId;
  const { favorites, loadFavorites, toggleFavorite } = useFavorites();
  const [lots, setLots] = useState([]);
  const [center, setCenter] = useState(DEFAULT_LOCATION);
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sortBy, setSortBy] = useState("distance");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [accessibleOnly, setAccessibleOnly] = useState(false);

  const searchNearby = useCallback(async (location) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const result = await searchParkingLots({ latitude: location.lat, longitude: location.lon, radius: 20000, pageSize: 50 });
      if (requestId === requestRef.current) {
        setCenter({ latitude: location.lat, longitude: location.lon });
        setLots(result);
      }
    } catch (cause) {
      if (requestId === requestRef.current) {
        setError(cause?.message || "주차장 정보를 불러오지 못했습니다.");
        setLots([]);
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    let location = DEFAULT_LOCATION;
    let usingDefault = true;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status === "granted") {
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        location = { latitude: current.coords.latitude, longitude: current.coords.longitude };
        usingDefault = false;
      }
    } catch {
      // The map remains available when location access fails.
    }
    setUsingDefaultPosition(usingDefault);
    setCurrentPosition(location);
    setNotice(usingDefault ? "위치 권한이 꺼져 있어 서울시청 주변 주차장을 표시합니다." : "");
    if (!selectedLocationRef.current) await searchNearby(mapPoint(location));
  }, [searchNearby]);

  useEffect(() => {
    // Request location and remote data after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    loadFavorites().catch(() => {});
  }, [load, loadFavorites]);

  useEffect(() => {
    if (!requestedParkingId) return;
    focusedParkingIdRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedParkingId(String(requestedParkingId));
    setSelectedParking(null);
  }, [requestedParkingId]);

  const savedIds = useMemo(
    () => new Set(favorites.map((item) => String(item.id ?? item.parking_id))),
    [favorites],
  );
  const visibleLots = useMemo(() => {
    let result = accessibleOnly
      ? lots.filter((item) => item.accessible === true || Number(item.accessible_spaces) > 0)
      : lots;
    result = [...result].sort((left, right) => {
      if (sortBy === "price") {
        const leftFee = feeFor(left);
        const rightFee = feeFor(right);
        const leftHasFee = Number.isFinite(leftFee);
        const rightHasFee = Number.isFinite(rightFee);
        if (!leftHasFee) return rightHasFee ? 1 : 0;
        if (!rightHasFee) return -1;
        return leftFee - rightFee;
      }
      if (sortBy === "rating") {
        const leftRating = Number(left.rating?.average ?? left.rating ?? left.average_rating);
        const rightRating = Number(right.rating?.average ?? right.rating ?? right.average_rating);
        const leftHasRating = Number.isFinite(leftRating);
        const rightHasRating = Number.isFinite(rightRating);
        if (!leftHasRating) return rightHasRating ? 1 : 0;
        if (!rightHasRating) return -1;
        return rightRating - leftRating;
      }
      const leftDistance = distanceMeters(center, left);
      const rightDistance = distanceMeters(center, right);
      if (leftDistance == null) return rightDistance == null ? 0 : 1;
      if (rightDistance == null) return -1;
      return leftDistance - rightDistance;
    });
    return result;
  }, [accessibleOnly, center, lots, sortBy]);

  const highlightedLots = useMemo(() => visibleLots.map((item) => {
    const distanceFromMe = usingDefaultPosition ? null : distanceMeters(currentPosition, item);
    const distanceFromSearch = distanceMeters(selectedLocation, item);
    const highlight = distanceFromMe != null && distanceFromMe <= 500
      ? "me"
      : distanceFromSearch != null && distanceFromSearch <= 1000
        ? "search"
        : null;
    return { ...item, highlight };
  }), [visibleLots, currentPosition, usingDefaultPosition, selectedLocation]);
  const mapLots = useMemo(() => {
    const hasSelected = highlightedLots.some((item) => String(item.id ?? item.parking_id) === selectedParkingId);
    const items = selectedParking && !hasSelected ? [...highlightedLots, selectedParking] : highlightedLots;
    return items.map((item) => ({
      ...item,
      selected: selectedParkingId != null && String(item.id ?? item.parking_id) === selectedParkingId,
    }));
  }, [highlightedLots, selectedParking, selectedParkingId]);
  const mapCenter = mapFocus ?? selectedLocation ?? currentPosition ?? DEFAULT_LOCATION;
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
    setNotice("");
    focusMap(location);
    setLots([]);
    searchNearby(location);
  };
  const resetSearchLocation = () => {
    closeParkingDetail();
    selectedLocationRef.current = null;
    setSelectedLocation(null);
    setNotice(usingDefaultPosition ? "위치 권한이 꺼져 있어 서울시청 주변 주차장을 표시합니다." : "");
    if (currentPosition) focusMap(currentPosition);
    setLots([]);
    if (currentPosition) searchNearby(mapPoint(currentPosition));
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

  const sortLabels = { distance: "거리순", price: "가격순", rating: "별점순" };

  return (
    <SafeAreaView style={ui.page} edges={["top"]}>
      <BrandHeader />
      <View style={styles.filters}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`정렬 기준, ${sortLabels[sortBy]}`}
          accessibilityState={{ expanded: sortMenuOpen }}
          onPress={() => setSortMenuOpen(true)}
          style={styles.sortButton}
        >
          <Text style={styles.sortText}>{sortLabels[sortBy]}⌄</Text>
        </Pressable>
        <FilterChip title="장애인 주차" selected={accessibleOnly} onPress={() => setAccessibleOnly((value) => !value)} />
      </View>
      <Modal transparent visible={sortMenuOpen} animationType="fade" onRequestClose={() => setSortMenuOpen(false)}>
        <View style={styles.menuLayer}>
          <Pressable accessibilityRole="button" accessibilityLabel="정렬 메뉴 닫기" style={styles.menuBackdrop} onPress={() => setSortMenuOpen(false)} />
          <View style={styles.sortMenu}>
            {Object.entries(sortLabels).map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: sortBy === value }}
                onPress={() => { setSortBy(value); setSortMenuOpen(false); }}
                style={[styles.sortOption, sortBy === value && styles.selectedSortOption]}
              >
                <Text style={[styles.sortOptionText, sortBy === value && styles.selectedSortText]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      <View style={styles.mapArea} accessibilityLabel="주차장 지도">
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
          <Text style={styles.title}>내 주변 주차장</Text>
          <Text style={styles.subtitle}>{selectedLocation ? "검색 위치 기준 · " : usingDefaultPosition ? "서울시청 기준 · " : ""}검색 결과 {highlightedLots.length}곳</Text>
        </View>
        <Text style={styles.live}>실시간 정보</Text>
      </View>
      {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      {loading && highlightedLots.length === 0 ? (
        <ActivityIndicator color={colors.green} style={styles.loading} />
      ) : (
        <FlatList
          style={styles.resultsList}
          data={highlightedLots}
          keyExtractor={(item, index) => String(item.id ?? item.parking_id ?? index)}
          contentContainerStyle={ui.list}
          refreshing={loading}
          onRefresh={() => selectedLocation ? searchNearby(selectedLocation) : load()}
          ListEmptyComponent={<Text style={ui.empty}>{error || (accessibleOnly ? "선택한 조건에 맞는 주차장이 없습니다." : "주차장 검색 결과가 없습니다.")}</Text>}
          renderItem={({ item }) => {
            const id = item.id ?? item.parking_id;
            return (
              <ParkingCard
                item={item}
                saved={savedIds.has(String(id))}
                highlight={item.highlight}
                onOpen={() => openParkingDetail(item)}
                onToggle={toggleFavorite}
              />
            );
          }}
        />
      )}
        </>}
        </View>
      </View>
    </SafeAreaView>
  );
}

function FilterChip({ title, selected, onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.filterChip, selected && styles.selectedFilterChip]}
    >
      <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{title}</Text>
    </Pressable>
  );
}

const styles = {
  filters: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 13, backgroundColor: colors.white },
  sortButton: { borderWidth: 1, borderColor: colors.green, backgroundColor: colors.pale, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 7 },
  sortText: { color: colors.green, fontSize: 11, fontWeight: "700" },
  menuLayer: { flex: 1 },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(16,37,31,0.16)" },
  sortMenu: { position: "absolute", top: 116, left: 13, minWidth: 150, padding: 5, borderRadius: 13, backgroundColor: colors.white, elevation: 8, shadowColor: "#10251f", shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  sortOption: { paddingHorizontal: 13, paddingVertical: 11, borderRadius: 9 },
  selectedSortOption: { backgroundColor: colors.pale },
  sortOptionText: { color: colors.dark, fontSize: 13, fontWeight: "600" },
  selectedSortText: { color: colors.green, fontWeight: "700" },
  filterChip: { borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 7 },
  selectedFilterChip: { borderColor: colors.green, backgroundColor: colors.pale },
  filterText: { color: "#475a51", fontSize: 11, fontWeight: "600" },
  selectedFilterText: { color: colors.green },
  mapArea: { flex: 1, minHeight: 350, position: "relative", backgroundColor: "#eaf0ed" },
  map: { flex: 1, height: "100%" },
  mapControls: { position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  mapHint: { color: colors.muted, backgroundColor: colors.white, fontSize: 11, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, flexShrink: 1 },
  locationButton: { backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  reset: { color: colors.green, fontSize: 11, fontWeight: "700" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden", elevation: 6, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: -3 } },
  resultsSheet: { height: "45%", minHeight: 190 },
  detailSheet: { height: "62%", minHeight: 250 },
  detailScroll: { flex: 1, backgroundColor: colors.white },
  resultsList: { flex: 1, minHeight: 0 },
  detailContent: { paddingBottom: 16 },
  heading: { paddingHorizontal: 18, paddingTop: 15, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: colors.dark, fontWeight: "800", fontSize: 17 },
  subtitle: { color: colors.muted, fontSize: 11, marginTop: 4 },
  live: { color: colors.green, fontSize: 10, fontWeight: "700" },
  loading: { marginTop: 22 },
  notice: { color: colors.muted, fontSize: 11, marginHorizontal: 18, marginVertical: 5 },
};
