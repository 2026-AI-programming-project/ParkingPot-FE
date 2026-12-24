import React from "react";
import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "../context/AppContext";

export default function RootLayout() {
  return (
    <SafeAreaProvider style={{ flex: 1 }}>
      <View style={[{ flex: 1 }, Platform.OS === "web" && { width: "100%", maxWidth: 560, alignSelf: "center" }]}>
        <AppProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: "#f2f5f3" },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="parking/[id]"
              options={{ presentation: "card" }}
            />
          </Stack>
        </AppProvider>
      </View>
    </SafeAreaProvider>
  );
}
