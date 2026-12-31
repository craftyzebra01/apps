const RAD = Math.PI / 180;
const WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export const norm = (d) => ((d % 360) + 360) % 360;
/** Shortest signed turn from a to b, in degrees. */
export const turn = (a, b) => norm(b - a + 180) - 180;
export const wind = (d) => WINDS[Math.round(norm(d) / 45) % 8];

export function meters([lng1, lat1], [lng2, lat2]) {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lng2 - lng1) * RAD) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(a));
}

export function distanceText(m) {
  const feet = m * 3.28084;
  if (feet < 1000) return `${Math.max(10, Math.round(feet / 10) * 10)} ft`;
  const miles = m / 1609.344;
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

/** A circle on the ground, used to show how accurate the GPS is. */
export function circle([lng, lat], radius) {
  const ring = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    ring.push([
      lng + ((radius * Math.sin(a)) / (111320 * Math.cos(lat * RAD))),
      lat + (radius * Math.cos(a)) / 110574,
    ]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** Every map tile covering [west, south, east, north] between two zoom levels. */
export function tilesFor([w, s, e, n], from, to) {
  const list = [];
  for (let z = from; z <= to; z++) {
    const size = 2 ** z;
    const x = (lng) => Math.floor(((lng + 180) / 360) * size);
    const y = (lat) => Math.floor(((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * size);
    for (let i = x(w); i <= x(e); i++) for (let j = y(n); j <= y(s); j++) list.push([z, i, j]);
  }
  return list;
}
