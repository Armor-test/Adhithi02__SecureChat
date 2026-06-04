/**
 * Map session coordinates to pin positions on the equirectangular world map.
 * Uses real lat/lng from GPS or IP when available; otherwise a stable estimate.
 */

const LAND_ANCHORS = [
  { lat: 42, lng: -98, region: 'North America' },
  { lat: 54, lng: -2, region: 'United Kingdom' },
  { lat: 48, lng: 12, region: 'Central Europe' },
  { lat: 28, lng: 77, region: 'South Asia' },
  { lat: 35, lng: 139, region: 'East Asia' },
  { lat: -25, lng: 135, region: 'Australia' },
  { lat: -15, lng: -55, region: 'South America' },
  { lat: 6, lng: 3, region: 'West Africa' },
  { lat: 30, lng: 31, region: 'Middle East' },
  { lat: 64, lng: 26, region: 'Northern Europe' },
];

function hashId(id) {
  const s = String(id || 'x');
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Equirectangular: lng -180..180, lat -90..90 → percent on map image */
export function coordsToPercent(lat, lng) {
  return {
    x: ((lng + 180) / 360) * 100,
    y: ((90 - lat) / 180) * 100,
  };
}

function idToMapPosition(id) {
  const h = hashId(id);
  const anchor = LAND_ANCHORS[h % LAND_ANCHORS.length];
  const jitterLat = ((h >> 4) % 7) - 3;
  const jitterLng = ((h >> 8) % 9) - 4;
  const lat = Math.max(-60, Math.min(72, anchor.lat + jitterLat));
  const lng = anchor.lng + jitterLng;
  const pct = coordsToPercent(lat, lng);

  return {
    lat: lat.toFixed(1),
    lng: lng.toFixed(1),
    region: `${anchor.region} (estimated)`,
    x: pct.x,
    y: pct.y,
    geoSource: 'estimate',
  };
}

function formatCoord(lat, lng) {
  const la = Number(lat);
  const lo = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(lo)) return '';
  const latStr = la >= 0 ? `${Math.abs(la).toFixed(2)}°N` : `${Math.abs(la).toFixed(2)}°S`;
  const lngStr = lo >= 0 ? `${Math.abs(lo).toFixed(2)}°E` : `${Math.abs(lo).toFixed(2)}°W`;
  return `${latStr} · ${lngStr}`;
}

export function enrichSession(user) {
  const lat = user.lat != null ? Number(user.lat) : null;
  const lng = user.lng != null ? Number(user.lng) : null;

  if (lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    const pct = coordsToPercent(lat, lng);
    const region =
      user.region ||
      [user.city, user.country].filter(Boolean).join(', ') ||
      'Live location';

    return {
      ...user,
      map: {
        lat,
        lng,
        region,
        x: pct.x,
        y: pct.y,
        geoSource: user.geoSource || 'gps',
        coordLabel: formatCoord(lat, lng),
      },
    };
  }

  const id = user.userId || user.id || user.sessionId;
  const est = idToMapPosition(id);
  return {
    ...user,
    map: {
      ...est,
      coordLabel: formatCoord(est.lat, est.lng),
    },
  };
}
