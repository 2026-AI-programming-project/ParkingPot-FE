import React from "react";
import { Redirect } from "expo-router";

export default function WebIndex() {
  return <Redirect href="/(tabs)/home" />;
}
