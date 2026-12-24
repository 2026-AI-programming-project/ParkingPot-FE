import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { api, listFrom, unwrapData } from "../lib/api";
import { mapPoint } from "../lib/mapPoint";
import { useAuth } from "../context/AuthContext";
import { useFavorites } from "../context/FavoritesContext";
import { Glyph, colors, ui } from "./ui";

export default function ParkingDetailPanel({ id, initialItem, onClose, onDetailLoaded }) {
  const { token } = useAuth();
  const { favorites, toggleFavorite, getAnonymousToken } = useFavorites();
  const [detail, setDetail] = useState(initialItem ?? null);
  const [congestion, setCongestion] = useState(initialItem?.congestion ?? null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [score, setScore] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const isRealtime = String(id).startsWith("realtime:");
  const encodedId = encodeURIComponent(id);
  const favorite = favorites.some((item) => String(item.id ?? item.parking_id) === String(id));

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api(`/parking-lots/${encodedId}`),
      api(`/parking-lots/${encodedId}/congestion`),
      isRealtime ? Promise.resolve({ items: [] }) : api(`/parking-lots/${encodedId}/reviews`),
    ]).then(([detailResult, congestionResult, reviewsResult]) => {
      if (!active) return;
      if (detailResult.status === "fulfilled") {
        const responseItem = unwrapData(detailResult.value, ["parking_lot"]);
        const item = { ...responseItem, id: responseItem?.id ?? responseItem?.parking_id ?? id };
        setDetail(item);
        onDetailLoaded?.(item);
      } else {
        setMessage(detailResult.reason.message);
      }
      if (congestionResult.status === "fulfilled") {
        setCongestion(congestionResult.value?.data || congestionResult.value);
      }
      if (reviewsResult.status === "fulfilled") {
        setReviews(listFrom(reviewsResult.value, ["reviews", "items", "results"]));
      } else {
        setMessage(reviewsResult.reason.message);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [id, encodedId, isRealtime, onDetailLoaded]);

  const rate = async (value) => {
    if (ratingBusy) return;
    setRatingBusy(true);
    setMessage("");
    setFeedback("");
    try {
      const rating = await api(`/parking-lots/${encodedId}/rating`, {
        method: "PUT", token: await getAnonymousToken(), body: { score: value },
      });
      setScore(value);
      setDetail((current) => current ? { ...current, rating } : current);
      setFeedback(`${value}점 별점이 저장되었습니다.`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setRatingBusy(false);
    }
  };

  const submitReview = async () => {
    const content = reviewText.trim();
    if (!content || reviewBusy) return;
    setReviewBusy(true);
    setMessage("");
    setFeedback("");
    try {
      const result = await api(`/parking-lots/${encodedId}/reviews`, {
        method: "POST", token, body: { content },
      });
      setReviewText("");
      if (result?.review) setReviews((current) => [result.review, ...current]);
      setFeedback("리뷰가 등록되었습니다.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setReviewBusy(false);
    }
  };

  const item = detail || {};
  const supportsFeedback = !isRealtime && item.data_source !== "realtime_facility";
  const level = congestion?.level || congestion?.status || item.congestion?.level || item.congestion_status;
  const status = { available: "여유", moderate: "보통", busy: "혼잡", unknown: "정보 없음" }[level] || level || "정보 없음";
  const available = congestion?.available_spaces ?? congestion?.remaining_spaces ?? item.available_spaces;
  const total = congestion?.total_spaces ?? item.total_spaces;
  const title = item.name || item.parking_name || "주차장";
  const position = mapPoint(item);
  const toggleSaved = async () => {
    try {
      await toggleFavorite(id);
      setMessage("");
    } catch (error) {
      setMessage(error.message || "즐겨찾기를 변경하지 못했습니다.");
    }
  };

  return (
    <View style={styles.panel}>
      <View style={styles.actions}>
        <Text style={styles.panelLabel}>주차장 상세</Text>
        <View style={styles.actionButtons}>
          <Pressable style={styles.iconButton} onPress={toggleSaved} accessibilityLabel="즐겨찾기">
            <Glyph name="heart" color={favorite ? colors.green : colors.dark} filled={favorite} />
          </Pressable>
          <Pressable style={styles.iconButton} onPress={onClose} accessibilityLabel="상세 닫기">
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>
      </View>
      {loading && !detail ? <ActivityIndicator color={colors.green} style={styles.loading} /> : <>
        <Text style={styles.badge}>{status}</Text>
        <Text style={styles.title}>{title}</Text>
        {!!item.address && <Text style={styles.address}>{item.address}</Text>}
        <View style={styles.capacity}>
          <View style={styles.car}><Glyph name="car" color={colors.white} /></View>
          <View>
            <Text style={styles.muted}>현재 주차 가능</Text>
            <Text style={styles.available}>
              {available == null ? "정보 없음" : `${available}대`}
              {total != null && <Text style={styles.muted}> / 총 {total}대</Text>}
            </Text>
          </View>
        </View>
        <View style={styles.grid}>
          <Fact label="이용 요금" value={item.hourly_price != null ? `${Number(item.hourly_price).toLocaleString("ko-KR")}원/시간` : item.fee ?? item.hourly_fee ?? item.fee_description ?? "정보 없음"} />
          <Fact label="이용 시간" value={item.operating_hours || item.hours || item.operating_days || "정보 없음"} />
          <Fact label="이용자 평점" value={item.rating?.average != null ? `★ ${item.rating.average} (${item.rating.count ?? 0})` : typeof item.rating === "number" ? `★ ${item.rating}` : "정보 없음"} />
          <Fact label="장애인 주차" value={item.accessible == null ? "정보 없음" : item.accessible ? "가능" : "불가"} />
        </View>
        <Pressable style={styles.route} onPress={() => position ? Linking.openURL(`https://map.kakao.com/link/to/${encodeURIComponent(title)},${position.lat},${position.lon}`) : setMessage("주차장 좌표 정보가 없습니다.")}>
          <Glyph name="pin" color={colors.white} />
          <Text style={styles.routeText}>길찾기</Text>
        </Pressable>
        <Text style={styles.section}>주차장 리뷰</Text>
        {loading ? <ActivityIndicator color={colors.green} style={styles.loading} /> : reviews.length ? reviews.map((review, index) => (
          <View key={review.id || `${review.user_id}-${index}`} style={styles.review}>
            <View style={styles.avatar}><Glyph name="user" size={17} /></View>
            <View style={styles.reviewContent}>
              <View style={styles.reviewHead}>
                <Text style={styles.reviewName}>{review.user_nickname || review.user_id || "회원"}</Text>
                <Text style={styles.muted}>{review.created_at ? new Date(review.created_at).toLocaleDateString("ko-KR") : ""}</Text>
              </View>
              <Text style={styles.reviewBody}>{review.content}</Text>
            </View>
          </View>
        )) : <Text style={styles.muted}>등록된 리뷰가 없습니다.</Text>}
        {supportsFeedback ? <>
          <Text style={styles.fieldLabel}>별점 남기기</Text>
          <View style={styles.stars}>{[1, 2, 3, 4, 5].map((value) => (
            <Pressable key={value} disabled={ratingBusy} onPress={() => rate(value)} accessibilityRole="button" accessibilityLabel={`${value}점 별점 남기기`}>
              <Text style={[styles.star, score >= value && styles.starOn]}>★</Text>
            </Pressable>
          ))}</View>
          {token ? <>
            <TextInput style={[ui.input, styles.reviewInput]} value={reviewText} onChangeText={(value) => setReviewText(value.slice(0, 300))} placeholder="이 주차장을 이용한 경험을 남겨주세요." multiline maxLength={300} />
            <Pressable style={ui.outline} disabled={!reviewText.trim() || reviewBusy} onPress={submitReview}>
              <Text style={ui.outlineText}>{reviewBusy ? "등록 중..." : "리뷰 등록"}</Text>
            </Pressable>
          </> : <Pressable style={ui.outline} onPress={() => router.push("/login")}>
            <Text style={ui.outlineText}>로그인하고 리뷰 남기기</Text>
          </Pressable>}
        </> : <Text style={styles.muted}>이 실시간 시설은 별점과 리뷰를 지원하지 않습니다.</Text>}
        {!!feedback && <Text style={styles.feedback}>{feedback}</Text>}
      </>}
      {!!message && <Text style={ui.error}>{message}</Text>}
    </View>
  );
}

function Fact({ label, value }) {
  return <View style={styles.fact}><Text style={styles.muted}>{label}</Text><Text style={styles.factValue}>{value}</Text></View>;
}

const styles = {
  panel: { backgroundColor: colors.white, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  panelLabel: { color: colors.green, fontSize: 12, fontWeight: "700" },
  actionButtons: { flexDirection: "row", gap: 8 },
  iconButton: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  closeText: { color: colors.dark, fontSize: 24, lineHeight: 27 },
  loading: { marginVertical: 22 },
  badge: { alignSelf: "flex-start", color: colors.green, backgroundColor: colors.pale, overflow: "hidden", borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: "700" },
  title: { color: colors.dark, fontSize: 22, fontWeight: "800", marginTop: 12 },
  address: { color: colors.muted, fontSize: 12, marginTop: 5, marginBottom: 16 },
  capacity: { minHeight: 80, flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderRadius: 17, backgroundColor: colors.pale, marginTop: 14, marginBottom: 13 },
  car: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: "#12a56a" },
  muted: { color: colors.muted, fontSize: 11 },
  available: { color: colors.green, fontSize: 20, fontWeight: "800", marginTop: 3 },
  grid: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: "hidden", marginBottom: 14 },
  fact: { width: "50%", minHeight: 70, justifyContent: "center", gap: 7, paddingHorizontal: 13, borderBottomWidth: 1, borderColor: colors.border },
  factValue: { color: colors.dark, fontWeight: "700", fontSize: 12 },
  route: { minHeight: 46, borderRadius: 13, backgroundColor: colors.green, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginBottom: 24 },
  routeText: { color: colors.white, fontWeight: "700", fontSize: 14 },
  section: { color: colors.dark, fontWeight: "800", fontSize: 18, marginBottom: 10 },
  review: { flexDirection: "row", gap: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 15, padding: 11, marginBottom: 9 },
  avatar: { width: 35, height: 35, borderRadius: 12, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  reviewContent: { flex: 1 },
  reviewHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  reviewName: { color: colors.dark, fontSize: 11, fontWeight: "700" },
  reviewBody: { color: "#77877f", fontSize: 11, lineHeight: 17, marginTop: 5 },
  fieldLabel: { color: colors.muted, fontSize: 12, fontWeight: "600", marginTop: 13 },
  stars: { flexDirection: "row", gap: 6, marginVertical: 5 },
  star: { fontSize: 26, color: "#d8dfdb" },
  starOn: { color: colors.orange },
  reviewInput: { minHeight: 68, textAlignVertical: "top", paddingTop: 10, marginTop: 6 },
  feedback: { color: colors.green, fontSize: 12, marginTop: 10 },
};
