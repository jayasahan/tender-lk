import type { InfrastructureDataset, InfrastructureFacility } from '../types/tender';
import { haversineKm } from './sriLankaGeography';

let cachedDataset: InfrastructureDataset | null = null;

export async function loadInfrastructureDataset(): Promise<InfrastructureDataset> {
  if (cachedDataset) return cachedDataset;
  const base = import.meta.env.BASE_URL || '/';
  const res = await fetch(`${base}data/sri-lanka-infrastructure.json`);
  if (!res.ok) {
    throw new Error(`Failed to load Sri Lanka infrastructure dataset (HTTP ${res.status})`);
  }
  const data = (await res.json()) as InfrastructureDataset;
  cachedDataset = data;
  return data;
}

export function getFacilitiesByCategory(
  facilities: InfrastructureFacility[],
  category: InfrastructureFacility['category'],
): InfrastructureFacility[] {
  return facilities.filter((f) => f.category === category);
}

export interface NearbyFacilityResult {
  facility: InfrastructureFacility;
  straightLineKm: number;
}

/**
 * Finds nearest verified facilities using straight-line (Haversine) distance.
 * Callers MUST display cargoCapable warning rather than assuming nearest airport/harbour handles freight.
 */
export function findNearestFacilities(
  facilities: InfrastructureFacility[],
  lat: number,
  lng: number,
  options: { category?: InfrastructureFacility['category']; cargoOnly?: boolean; limit?: number } = {},
): NearbyFacilityResult[] {
  return facilities
    .filter((f) => (!options.category || f.category === options.category))
    .filter((f) => (!options.cargoOnly || f.cargoCapable))
    .map((facility) => ({
      facility,
      straightLineKm: haversineKm(lat, lng, facility.lat, facility.lng),
    }))
    .sort((a, b) => a.straightLineKm - b.straightLineKm)
    .slice(0, options.limit ?? 5);
}

/**
 * Projects a WGS84 (lat, lng) coordinate into the 600×840 SVG map viewBox
 * using matching bounds stored in sri-lanka-map.json or calibrated Sri Lanka bounds.
 */
export function projectWgsToMapSvg(
  lat: number,
  lng: number,
  viewBox: { width: number; height: number } = { width: 600, height: 840 },
  bbox?: { minLon: number; maxLon: number; minLat: number; maxLat: number },
): { x: number; y: number } {
  // Uses exact bbox from sri-lanka-map.json when available (falls back to geoBoundaries LKA ADM2 defaults)
  const minLon = bbox?.minLon ?? 79.5213;
  const maxLon = bbox?.maxLon ?? 81.879;
  const minLat = bbox?.minLat ?? 5.9182;
  const maxLat = bbox?.maxLat ?? 9.836;
  const pad = 24;
  const cosLat = Math.cos((7.87 * Math.PI) / 180);
  const rawW = (maxLon - minLon) * cosLat;
  const rawH = maxLat - minLat;
  const scale = Math.min((viewBox.width - pad * 2) / rawW, (viewBox.height - pad * 2) / rawH);
  const offsetX = (viewBox.width - rawW * scale) / 2;
  const offsetY = (viewBox.height - rawH * scale) / 2;
  return {
    x: Math.round((offsetX + (lng - minLon) * cosLat * scale) * 10) / 10,
    y: Math.round((viewBox.height - (offsetY + (lat - minLat) * scale)) * 10) / 10,
  };
}
