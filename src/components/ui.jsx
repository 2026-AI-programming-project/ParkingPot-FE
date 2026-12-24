import React, { forwardRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import LogoAsset from "../../assets/logo.svg";

export const colors = {
  green: "#078a56",
  dark: "#10251f",
  muted: "#82928a",
  pale: "#e8f8f0",
  bg: "#f2f5f3",
  white: "#ffffff",
  border: "#e4ebe7",
  orange: "#f2a01b",
  red: "#e25353",
};

const iconArt = {
  home: <><Path d="m3 10 9-7 9 7" /><Path d="M5 9v12h14V9M9 21v-7h6v7" /></>,
  search: <><Circle cx="10.8" cy="10.8" r="6.8" /><Path d="m16 16 5 5" /></>,
  heart: <Path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.8 4.8 0 0 1 8.8-2.7 4.8 4.8 0 0 1 8.8 2.7Z" />,
  user: <><Circle cx="12" cy="7.5" r="4" /><Path d="M4 21v-1.5a8 8 0 0 1 16 0V21" /></>,
  pin: <><Path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><Circle cx="12" cy="10" r="2.5" /></>,
  car: <><Path d="m5 11 1.5-5h11l1.5 5 2 2v5h-2v-2H5v2H3v-5l2-2Z" /><Path d="M6.5 11h11" /></>,
  back: <Path d="m15 18-6-6 6-6" />,
  arrow: <Path d="m9 18 6-6-6-6" />,
};

export function Glyph({ name, size = 21, color = colors.green, filled = false }) {
  const art = iconArt[name];
  if (!art) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {name === "heart" ? React.cloneElement(art, { fill: filled ? color : "none" }) : art}
    </Svg>
  );
}

export function BrandHeader({ back = false, onBack, right = null }) {
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" style={styles.sideButton} onPress={onBack} hitSlop={6}>
          <Glyph name="back" color={colors.dark} />
        </Pressable>
      ) : <View style={styles.sideButton} />}
      <LogoAsset width={112} height={56} style={styles.logo} />
      {right || <View style={[styles.sideButton, styles.right]} />}
    </View>
  );
}

export function PageHeading({ eyebrow, title, subtitle }) {
  return (
    <View style={styles.headingBlock}>
      {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function ParkingCard({ item, saved, highlight, onOpen, onToggle }) {
  const [message, setMessage] = useState("");
  const title = item.name || item.parking_name || "주차장";
  const congestion = item.congestion?.level || item.congestion?.status || item.congestion_status;
  const state = { available: "여유", moderate: "보통", busy: "혼잡", unknown: "정보 없음" }[congestion] || congestion || "정보 없음";
  const stateColor = /여유|원활/.test(state) ? colors.green : /혼잡/.test(state) ? colors.red : state === "보통" ? colors.orange : colors.muted;
  const rating = item.rating?.average ?? (typeof item.rating === "number" ? item.rating : item.average_rating);
  const fee = item.hourly_price != null
    ? `${Number(item.hourly_price).toLocaleString("ko-KR")}원/시간`
    : item.fee ?? item.hourly_fee ?? item.price ?? item.fee_description;
  const id = item.id ?? item.parking_id;
  const toggleSaved = async () => {
    try {
      await onToggle(id);
      setMessage("");
    } catch (cause) {
      setMessage(cause?.message || "즐겨찾기를 변경하지 못했습니다.");
    }
  };

  return (
    <View style={styles.cardGroup}>
    <View style={[styles.card, highlight === "me" && styles.cardNearMe, highlight === "search" && styles.cardNearSearch]}>
      <Pressable style={styles.cardMain} onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${title}, 상세 정보`}>
        <View style={[styles.parkingIcon, highlight === "me" && styles.iconNearMe, highlight === "search" && styles.iconNearSearch]}><Text style={styles.parkingP}>P</Text></View>
        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>{title}</Text>
            <Text style={[styles.status, { color: stateColor }]}>{state}</Text>
          </View>
          <Text style={styles.address} numberOfLines={1}>{item.address || "주소 정보 없음"}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {rating != null ? `★ ${rating}` : ""}
            {rating != null && fee != null ? "  ·  " : ""}
            {fee != null ? `${fee}` : ""}
          </Text>
          {!!highlight && <Text style={[styles.nearbyLabel, highlight === "me" ? styles.nearMeLabel : styles.nearSearchLabel]}>{highlight === "me" ? "내 위치 500m 이내" : "검색 위치 1km 이내"}</Text>}
        </View>
        <Glyph name="arrow" size={18} color="#9aa8a1" />
      </Pressable>
      <Pressable
        style={styles.heartButton}
        accessibilityRole="button"
        accessibilityLabel={saved ? "즐겨찾기에서 삭제" : "즐겨찾기에 추가"}
        disabled={id == null}
        onPress={toggleSaved}
        hitSlop={8}
      >
        <Glyph name="heart" size={19} color={saved ? colors.green : colors.muted} filled={saved} />
      </Pressable>
    </View>
    {!!message && <Text accessibilityRole="alert" style={styles.cardMessage}>{message}</Text>}
    </View>
  );
}

export const FormField = forwardRef(function FormField({ label, style, ...props }, ref) {
  return (
    <View style={styles.field}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <TextInput ref={ref} style={[styles.input, style]} placeholderTextColor="#a0ada7" {...props} />
    </View>
  );
});

export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 18, paddingTop: 23, paddingBottom: 26, gap: 7 },
  eyebrow: { color: colors.green, fontWeight: "700", fontSize: 12, marginBottom: 3 },
  title: { color: colors.dark, fontSize: 25, fontWeight: "800", letterSpacing: -0.7 },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 5, lineHeight: 18 },
  list: { paddingHorizontal: 14, paddingBottom: 24, gap: 9, flexGrow: 1 },
  empty: { color: colors.muted, textAlign: "center", padding: 22, fontSize: 13, lineHeight: 20 },
  error: { color: colors.red, fontSize: 12, marginHorizontal: 18, marginVertical: 8, lineHeight: 18 },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 12, color: colors.dark, backgroundColor: colors.white, fontSize: 14 },
  field: { gap: 5 },
  label: { color: "#73837b", fontSize: 12, fontWeight: "600", marginTop: 3 },
  form: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 19, padding: 17, gap: 11 },
  primary: { minHeight: 48, backgroundColor: colors.green, borderRadius: 13, alignItems: "center", justifyContent: "center", paddingHorizontal: 15 },
  primaryText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  outline: { minHeight: 44, borderWidth: 1, borderColor: "#cfe6d9", backgroundColor: "#f2faf6", borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  outlineText: { color: colors.green, fontSize: 13, fontWeight: "700" },
  card: { minHeight: 98, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  cardMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9, minHeight: 72 },
  parkingIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" },
  parkingP: { color: colors.white, fontSize: 27, fontWeight: "700" },
  cardBody: { flex: 1, minWidth: 0 },
  cardTitle: { flexShrink: 1, color: colors.dark, fontSize: 13, fontWeight: "700" },
  address: { color: colors.muted, fontSize: 11, marginTop: 5 },
  meta: { color: colors.dark, fontSize: 10, marginTop: 5 },
});

const styles = StyleSheet.create({
  cardGroup: { gap: 3 },
  cardNearMe: { borderColor: "#2d82ef", borderWidth: 2 },
  cardNearSearch: { borderColor: "#e38b32", borderWidth: 2 },
  iconNearMe: { backgroundColor: "#2d82ef" },
  iconNearSearch: { backgroundColor: "#e38b32" },
  nearbyLabel: { alignSelf: "flex-start", marginTop: 5, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 7, overflow: "hidden", fontSize: 10, fontWeight: "700" },
  nearMeLabel: { color: "#1765c1", backgroundColor: "#e7f1ff" },
  nearSearchLabel: { color: "#9a4f09", backgroundColor: "#fff0df" },
  cardMessage: { color: colors.red, fontSize: 11, paddingHorizontal: 12 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  status: { overflow: "hidden", backgroundColor: colors.pale, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, fontSize: 9, fontWeight: "700" },
  header: { height: 62, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: "#edf1ef", alignItems: "center", justifyContent: "center", position: "relative" },
  logo: { position: "absolute", left: "50%", top: 3, marginLeft: -56 },
  sideButton: { position: "absolute", zIndex: 1, left: 10, top: 9, width: 42, height: 42, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  right: { left: undefined, right: 10 },
  headingBlock: { paddingHorizontal: 18, paddingTop: 26, paddingBottom: 16 },
  field: ui.field,
  label: ui.label,
  input: ui.input,
  heartButton: { padding: 7 },
});
