import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";

export default function ParkingDetailRoute() {
  const { id } = useLocalSearchParams();
  const parkingId = Array.isArray(id) ? id[0] : id;
  return <Redirect href={{ pathname: "/(tabs)/home", params: { parkingId } }} />;
}
