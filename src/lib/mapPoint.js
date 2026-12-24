export function mapPoint(item) {
  if (!item || (item.lat == null && item.latitude == null) || (item.lon == null && item.longitude == null)) return null;
  const lat = Number(item.lat ?? item.latitude);
  const lon = Number(item.lon ?? item.longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? { lat, lon }
    : null;
}

export function distanceMeters(from, to) {
  const start = mapPoint(from);
  const end = mapPoint(to);
  if (!start || !end) return null;
  const radians = Math.PI / 180;
  const latitudeDelta = (end.lat - start.lat) * radians;
  const longitudeDelta = (end.lon - start.lon) * radians;
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(start.lat * radians) * Math.cos(end.lat * radians)
    * Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}
