import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";

export default function ParkingDetailRedirect() {
  const { id } = useLocalSearchParams();
  const parkingId = Array.isArray(id) ? id[0] : id;
  if (!parkingId) return <Redirect href="/(tabs)/home" />;
  return <Redirect href={{ pathname: "/(tabs)/home", params: { parkingId } }} />;
}
