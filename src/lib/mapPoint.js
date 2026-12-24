export function mapPoint(item) {
  if (!item) return null;
  const point = item.location && !Array.isArray(item.location) ? item.location : item;
  let latitude = point.lat ?? point.latitude;
  let longitude = point.lon ?? point.longitude ?? point.lng;
  const coordinates = item.coordinates ?? point.coordinates;
  if ((latitude == null || longitude == null) && Array.isArray(coordinates) && coordinates.length >= 2) {
    longitude = coordinates[0];
    latitude = coordinates[1];
  }
  if (latitude == null || longitude == null || latitude === "" || longitude === "") return null;
  const lat = Number(latitude);
  const lon = Number(longitude);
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
