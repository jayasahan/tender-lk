import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { InfrastructureDataset, SriLankaMapDataset } from '../src/types/tender';
import {
  ALL_DISTRICT_NAMES,
  extractRichGeography,
  haversineKm,
} from '../src/lib/sriLankaGeography';
import { findNearestFacilities, projectWgsToMapSvg } from '../src/lib/logisticsInfrastructure';

describe('Tender LK v1.5 — Map Geometry, Infrastructure & Rich Geography', () => {
  it('ships valid 25-district geoBoundaries vector geometry with ODbL attribution and bbox', () => {
    const raw = fs.readFileSync(path.join(process.cwd(), 'public/data/sri-lanka-map.json'), 'utf8');
    const ds = JSON.parse(raw) as SriLankaMapDataset;
    expect(ds.districts).toHaveLength(25);
    expect(ds.license).toMatch(/ODbL|Open Database License/i);
    expect(ds.attribution).toMatch(/OpenStreetMap/i);
    expect(ds.bbox?.minLon).toBeLessThan(80);
    expect(ds.bbox?.maxLon).toBeGreaterThan(81);
    const names = new Set(ds.districts.map((d) => d.district));
    for (const d of ALL_DISTRICT_NAMES) {
      expect(names.has(d)).toBe(true);
    }
    for (const f of ds.districts) {
      expect(f.path.startsWith('M')).toBe(true);
      expect(f.path.length).toBeGreaterThan(20);
      expect(Number.isFinite(f.labelX)).toBe(true);
      expect(Number.isFinite(f.labelY)).toBe(true);
    }
  });

  it('validates static Sri Lanka infrastructure bounds and strict fishery cargoCapable=false', () => {
    const raw = fs.readFileSync(path.join(process.cwd(), 'public/data/sri-lanka-infrastructure.json'), 'utf8');
    const infra = JSON.parse(raw) as InfrastructureDataset;
    expect(infra.facilities.length).toBeGreaterThanOrEqual(25);
    const ports = infra.facilities.filter((f) => f.category === 'commercial-port');
    const fishery = infra.facilities.filter((f) => f.category === 'fishery-harbour');
    const airports = infra.facilities.filter((f) => f.category === 'airport');
    expect(ports.length).toBeGreaterThanOrEqual(5);
    expect(fishery.length).toBeGreaterThanOrEqual(10);
    expect(airports.length).toBe(10);

    for (const f of infra.facilities) {
      expect(f.lat).toBeGreaterThan(5.5);
      expect(f.lat).toBeLessThan(10.2);
      expect(f.lng).toBeGreaterThan(79.2);
      expect(f.lng).toBeLessThan(82.3);
      expect(f.officialUrl.startsWith('https://')).toBe(true);
      expect(f.coordinateSource.length).toBeGreaterThan(3);
    }
    for (const fh of fishery) {
      expect(fh.cargoCapable).toBe(false);
    }
    // Only CMB and HRI verified cargo-capable international airports
    const cargoAirports = airports.filter((a) => a.cargoCapable).map((a) => a.id).sort();
    expect(cargoAirports).toEqual(['air-vcbi', 'air-vcri']);

    const pt = projectWgsToMapSvg(6.95278, 79.84472);
    expect(pt.x).toBeGreaterThan(0);
    expect(pt.x).toBeLessThan(600);
    expect(pt.y).toBeGreaterThan(0);
    expect(pt.y).toBeLessThan(840);

    const nearest = findNearestFacilities(infra.facilities, 6.0535, 80.221, {
      category: 'commercial-port',
      cargoOnly: true,
      limit: 1,
    });
    expect(nearest[0].facility.id).toBe('port-galle');
  });

  it('computes accurate straight-line Haversine distance (Colombo to Galle ~105 km)', () => {
    const d = haversineKm(6.9271, 79.8612, 6.0535, 80.221);
    expect(d).toBeGreaterThan(95);
    expect(d).toBeLessThan(115);
  });

  it('does NOT assign national ministry tenders to Colombo when project district is unstated', () => {
    const res = extractRichGeography({
      title: 'Supply of Laboratory Reagents for Annual Screening',
      description: 'Bids must be submitted to Chairman, Ministry of Health, Colombo 10 before 2:00 PM.',
      procuringEntity: 'Ministry of Health',
      sourceProvince: 'National / All Island',
      sourceDistrict: 'Colombo',
    });
    expect(res.district).toBeNull();
    expect(res.districts).toEqual([]);
    expect(res.geoConfidence).toBe('unknown');
    expect(res.officeLocation).toContain('Colombo');
  });

  it('captures multi-district project scope and distinguishes delivery vs submission locations', () => {
    const res = extractRichGeography({
      title: 'Road Rehabilitation Works in Galle and Matara Districts',
      description: 'Delivery to Regional Office Karapitiya. Bids must be deposited at RDA Head Office, Battaramulla, Colombo.',
      procuringEntity: 'Road Development Authority',
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    expect(res.locationScope).toBe('multi-district');
    expect(res.districts).toEqual(expect.arrayContaining(['Galle', 'Matara']));
    expect(res.submissionLocation).toMatch(/Battaramulla|RDA/i);
    expect(res.deliveryLocation).toMatch(/Karapitiya/i);
  });
});
