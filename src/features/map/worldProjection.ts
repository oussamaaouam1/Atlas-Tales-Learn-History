import { calibratedPoint, type Continent } from './geography';
import atlas from './placeholder-world.json';

// Latitude, longitude and measured x/y pixels on the continuous 1774 × 887 painting.
// Coastal anchors are just inland so a pin tip stays on its island or peninsula.
const anchors: [number, number, number, number][] = [
  [36.1408, -5.3536, 792, 285], // Gibraltar
  [32.0603, 118.7969, 1470, 318], // Nanjing
  [16.7735, -3.0074, 824, 407], // Timbuktu
  [38.1157, 13.3615, 928, 284], // Palermo
  [33.3152, 44.3661, 1117, 310], // Baghdad
  [41.9028, 12.4964, 920, 250], // Rome
  [48.8566, 2.3522, 853, 214], // Paris
  [49.9929, 8.2473, 896, 204], // Mainz
  [37.9838, 23.7275, 993, 279], // Athens
  [30.0444, 31.2357, 1030, 340], // Cairo
  [37.5665, 126.978, 1510, 282], // Seoul
  [34.3416, 108.9398, 1407, 301], // Xi'an
  [26.9124, 75.7873, 1276, 347], // Jaipur
  [28.3922, -80.6077, 452, 329], // Cape Canaveral
  [-13.532, -71.9675, 523, 561], // Cusco
  [-27.1127, -109.3497, 362, 613], // Easter Island
  [35.7595, -5.834, 797, 300], // Tangier
  [41.0082, 28.9784, 1034, 267], // Istanbul
  [51.507, -0.128, 840, 184], // London
  [35.6762, 139.65, 1572, 278], // Tokyo
  [-12.0464, -77.0428, 492, 550], // Lima
  [-33.8688, 151.2093, 1603, 647], // Sydney
  [-33.9249, 18.4241, 933, 670], // Cape Town
  [14.7167, -17.4677, 739, 402], // Dakar
  [40.7128, -74.006, 484, 259], // New York
  [19.4326, -99.1332, 374, 378], // Mexico City
  [39.9042, 116.4074, 1466, 268], // Beijing
  [28.6139, 77.209, 1286, 337], // Delhi
  [55.7558, 37.6173, 1098, 159], // Moscow
  [38.7223, -9.1393, 772, 267], // Lisbon
  [61.218, -149.9, 149, 155], // Anchorage
  [-34.604, -58.38, 590, 647], // Buenos Aires
  [-18.88, 47.51, 1102, 575], // Madagascar
  [-41.2924, 174.7787, 1711, 681], // New Zealand
];

const controls = anchors.map(([lat, lng, u, v]) => ({ lat, lng, u, v }));

/** Equirectangular base plus the same inverse-distance correction used for zoomed art.
 * The denser Mediterranean anchors follow the enlarged Europe without a seam at Suez. */
export function worldPoint(lat: number, lng: number) {
  const { width, height } = atlas;
  const { u, v } = calibratedPoint(controls, {
    u: [width / 360, 0, width / 2],
    v: [0, -height / 180, height / 2],
  }, lat, lng);
  return { x: Math.max(0, Math.min(width - 1, u)), y: Math.max(0, Math.min(height - 1, v)) };
}

/** Mask lookup in painting pixels. The dev-time exporter also records small islands. */
export function worldRegionAt(x: number, y: number): Continent | undefined {
  const index = atlas.hits[Math.floor(y / atlas.cell)]?.[Math.floor(x / atlas.cell)];
  return index && index !== '.' ? atlas.keys[Number(index)] as Continent : undefined;
}
