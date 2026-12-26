import type { LogisticsScenario } from '../types/tender';
import { DISTRICT_AGGREGATE_CENTERS, haversineKm } from './sriLankaGeography';

export interface LogisticsCalculationResult {
  requiredTrips: number;
  billableDistanceKm: number | null;
  transportSubtotal: number | null;
  ancillarySubtotal: number;
  totalEstimatedCost: number | null;
  costPerTon: number | null;
  missingInputs: string[];
  notes: string[];
}

export function estimateDistrictStraightLineKm(
  originDistrict: string,
  destinationDistrict: string,
): number | null {
  const a = DISTRICT_AGGREGATE_CENTERS[originDistrict];
  const b = DISTRICT_AGGREGATE_CENTERS[destinationDistrict];
  if (!a || !b) return null;
  return haversineKm(a.lat, a.lng, b.lat, b.lng);
}

/**
 * Generates an official Google Maps Directions URL using zero-cost documented URL parameters.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export function buildGoogleMapsDirectionsUrl(params: {
  origin: string | { lat: number; lng: number };
  destination: string | { lat: number; lng: number };
  travelMode?: 'driving' | 'transit';
}): string {
  const formatPoint = (p: string | { lat: number; lng: number }): string =>
    typeof p === 'string' ? `${p}, Sri Lanka` : `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('origin', formatPoint(params.origin));
  url.searchParams.set('destination', formatPoint(params.destination));
  url.searchParams.set('travelmode', params.travelMode ?? 'driving');
  return url.toString();
}

/**
 * Pure local multi-scenario logistics expense calculator.
 * Never fabricates rates or road distances; missing inputs are surfaced explicitly.
 */
export function calculateLogisticsScenario(scenario: LogisticsScenario): LogisticsCalculationResult {
  const missingInputs: string[] = [];
  const notes: string[] = [];

  if (scenario.oneWayRoadKm === null || scenario.oneWayRoadKm < 0) {
    missingInputs.push('Confirmed one-way road distance (km)');
  }
  if (scenario.ratePerKm === null || scenario.ratePerKm < 0) {
    missingInputs.push('Transport rate per km');
  }

  let requiredTrips = 1;
  if (
    scenario.cargoWeightTons !== null &&
    scenario.cargoWeightTons > 0 &&
    scenario.vehicleCapacityTons !== null &&
    scenario.vehicleCapacityTons > 0
  ) {
    requiredTrips = Math.max(1, Math.ceil(scenario.cargoWeightTons / scenario.vehicleCapacityTons));
    if (requiredTrips > 1) {
      notes.push(
        `Cargo (${scenario.cargoWeightTons} t) requires ${requiredTrips} trips at ${scenario.vehicleCapacityTons} t/vehicle capacity.`,
      );
    }
  } else if (scenario.cargoWeightTons !== null && scenario.vehicleCapacityTons === null) {
    notes.push('Vehicle capacity not entered — assuming 1 trip.');
  }

  const tripMultiplier = scenario.returnTrip ? 2 : 1;
  const billableDistanceKm =
    scenario.oneWayRoadKm !== null && scenario.oneWayRoadKm >= 0
      ? Math.round(scenario.oneWayRoadKm * tripMultiplier * requiredTrips * 10) / 10
      : null;

  const transportSubtotal =
    billableDistanceKm !== null && scenario.ratePerKm !== null && scenario.ratePerKm >= 0
      ? Math.round(billableDistanceKm * scenario.ratePerKm)
      : null;

  const loading = Math.max(0, scenario.loadingCost ?? 0);
  const unloading = Math.max(0, scenario.unloadingCost ?? 0);
  const tolls = Math.max(0, scenario.tolls ?? 0);
  const handling = Math.max(0, scenario.handlingFees ?? 0);
  const ancillarySubtotal = Math.round(loading + unloading + tolls + handling);

  const totalEstimatedCost =
    transportSubtotal !== null ? Math.round(transportSubtotal + ancillarySubtotal) : null;

  const costPerTon =
    totalEstimatedCost !== null && scenario.cargoWeightTons && scenario.cargoWeightTons > 0
      ? Math.round(totalEstimatedCost / scenario.cargoWeightTons)
      : null;

  notes.push('All figures are user-supplied local estimates; verify highway tolls & fuel surcharges before quoting.');

  return {
    requiredTrips,
    billableDistanceKm,
    transportSubtotal,
    ancillarySubtotal,
    totalEstimatedCost,
    costPerTon,
    missingInputs,
    notes,
  };
}
