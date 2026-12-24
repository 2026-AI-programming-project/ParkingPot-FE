import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { api, listFrom } from "../lib/api";
import * as tokenStore from "../lib/tokenStore";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [anonymousToken, setAnonymousToken] = useState(null);
  const [notice, setNotice] = useState(null);
  const [ready, setReady] = useState(false);

  const showNotice = useCallback((message) => setNotice({ message }), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    let active = true;
    Promise.all([
      tokenStore.getItemAsync("parkingpot-token"),
      tokenStore.getItemAsync("parkingpot-user"),
    ]).then(([storedToken, storedUser]) => {
      if (!active) return;
      if (storedToken) setToken(storedToken);
      if (storedUser) {
        try { setUser(JSON.parse(storedUser)); } catch { /* Ignore stale local profile data. */ }
      }
    }).catch(() => { /* Keep the app usable if stored data is unavailable. */
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    const pending = nextUser
      ? tokenStore.setItemAsync("parkingpot-user", JSON.stringify(nextUser))
      : tokenStore.deleteItemAsync("parkingpot-user");
    pending.catch(() => {});
  }, []);

  const login = useCallback(async (email, password) => {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    const data = result?.data || result;
    if (!data?.access_token) throw new Error("로그인 토큰을 받지 못했습니다.");
    await tokenStore.setItemAsync("parkingpot-token", data.access_token);
    setToken(data.access_token);
    updateUser(data.user || null);
    return data.user;
  }, [updateUser]);

  const requestSignupCode = useCallback(
    (email) =>
      api("/api/auth/email-verifications", {
        method: "POST",
        body: { email, purpose: "signup" },
      }),
    [],
  );

  const signup = useCallback(
    async ({
      email,
      nickname,
      verification_code,
      password,
      password_confirm,
    }) => {
      return api("/api/auth/signup", {
        method: "POST",
        body: {
          email,
          nickname,
          verification_code,
          password,
          password_confirm,
        },
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      if (token) await api("/api/auth/logout", { method: "POST", token });
    } catch {
      // Clear the local session even if the server session has already expired.
    } finally {
      await tokenStore.deleteItemAsync("parkingpot-token");
      await tokenStore.deleteItemAsync("parkingpot-user");
      setToken(null);
      updateUser(null);
    }
  }, [token, updateUser]);

  const getAnonymousToken = useCallback(async () => {
    if (anonymousToken) return anonymousToken;
    const stored = await tokenStore.getItemAsync("parkingpot-anonymous-token");
    if (stored) {
      setAnonymousToken(stored);
      return stored;
    }
    const result = await api("/sessions/anonymous", { method: "POST" });
    if (!result?.access_token)
      throw new Error("익명 세션 토큰을 받지 못했습니다.");
    await tokenStore.setItemAsync(
      "parkingpot-anonymous-token",
      result.access_token,
    );
    setAnonymousToken(result.access_token);
    return result.access_token;
  }, [anonymousToken]);

  const loadFavorites = useCallback(async () => {
    const result = await api("/favorites", {
      token: await getAnonymousToken(),
    });
    const data = listFrom(result, ["favorites"]);
    setFavorites(data);
    return data;
  }, [getAnonymousToken]);

  const toggleFavorite = useCallback(
    async (parkingId) => {
      if (String(parkingId).startsWith("realtime:")) {
        showNotice("실시간 시설은 즐겨찾기를 지원하지 않습니다.");
        return;
      }
      try {
        const exists = favorites.some(
          (item) => String(item.id ?? item.parking_id) === String(parkingId),
        );
        await api(`/favorites/${parkingId}`, {
          method: exists ? "DELETE" : "PUT",
          token: await getAnonymousToken(),
        });
        await loadFavorites();
      } catch {
        showNotice("즐겨찾기를 변경하지 못했습니다. 다시 시도해 주세요.");
      }
    },
    [favorites, getAnonymousToken, loadFavorites, showNotice],
  );

  const value = useMemo(
    () => ({
      token,
      user,
      setUser: updateUser,
      favorites,
      setFavorites,
      login,
      signup,
      requestSignupCode,
      signOut,
      loadFavorites,
      toggleFavorite,
      getAnonymousToken,
    }),
    [
      token,
      user,
      updateUser,
      favorites,
      login,
      signup,
      requestSignupCode,
      signOut,
      loadFavorites,
      toggleFavorite,
      getAnonymousToken,
    ],
  );
  return <AppContext.Provider value={value}>
    <View style={{ flex: 1 }}>
      {ready ? children : <View style={{ flex: 1, justifyContent: "center" }}><ActivityIndicator /></View>}
      {!!notice && <View style={noticeStyle} pointerEvents="none"><Text style={noticeTextStyle}>{notice.message}</Text></View>}
    </View>
  </AppContext.Provider>;
}

const noticeStyle = {
  position: "absolute",
  left: 16,
  right: 16,
  bottom: 80,
  zIndex: 20,
  alignItems: "center",
  backgroundColor: "#263c32",
  borderRadius: 12,
  paddingHorizontal: 16,
  paddingVertical: 12,
};
const noticeTextStyle = { color: "#fff", fontSize: 13, fontWeight: "600", textAlign: "center" };

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
