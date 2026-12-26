import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SourceLifecycleState, SourceRegistryEntry } from '../src/types/tender';
import { ALL_DISTRICT_NAMES, ALL_PROVINCE_NAMES } from '../src/lib/sriLankaGeography';

const VALID_STATES = new Set<SourceLifecycleState>([
  'discovered',
  'under-verification',
  'active',
  'temporarily-unavailable',
  'stale',
  'restricted',
  'manual-import-only',
  'deprecated',
]);

describe('Tender LK v1.4 — Centralized Source Registry Compliance', () => {
  const raw = fs.readFileSync(path.join(process.cwd(), 'config/sources.json'), 'utf8');
  const registry = JSON.parse(raw) as SourceRegistryEntry[];
  const byId = new Map(registry.map((s) => [s.id, s]));

  it('contains >= 100 distinct real Sri Lankan procurement sources covering all 9 provinces and 25 districts', () => {
    expect(registry.length).toBeGreaterThanOrEqual(100);
    expect(byId.size).toBe(registry.length);

    for (const prov of ALL_PROVINCE_NAMES) {
      expect(registry.some((s) => s.province === prov)).toBe(true);
    }
    for (const dist of ALL_DISTRICT_NAMES) {
      expect(registry.some((s) => s.district === dist)).toBe(true);
    }
  });

  it('enforces valid lifecycle states, HTTPS-only active endpoints, and strict enabled === active invariant', () => {
    for (const entry of registry) {
      expect(VALID_STATES.has(entry.state)).toBe(true);
      if (entry.enabled) {
        expect(entry.state).toBe('active');
        expect(entry.listingUrl.startsWith('https://')).toBe(true);
        expect(entry.officialWebsite.startsWith('https://')).toBe(true);
      } else {
        expect(entry.state).not.toBe('active');
      }
      if (entry.province !== 'National / All Island') {
        expect(ALL_PROVINCE_NAMES).toContain(entry.province);
      }
      if (entry.district) {
        expect(ALL_DISTRICT_NAMES).toContain(entry.district);
      }
    }
  });

  it('honestly classifies restricted, unavailable, manual-import-only, and under-verification sources', () => {
    expect(byId.get('slpa-lk')?.state).toBe('restricted');
    expect(byId.get('slpa-lk')?.enabled).toBe(false);

    expect(byId.get('ungm-lk')?.state).toBe('restricted');
    expect(byId.get('boc-lk')?.state).toBe('restricted');

    expect(byId.get('promise-lk')?.state).toBe('temporarily-unavailable');
    expect(byId.get('promise-lk')?.enabled).toBe(false);

    expect(byId.get('gazette-lk')?.state).toBe('manual-import-only');
    expect(byId.get('airport-lk')?.state).toBe('temporarily-unavailable');
    expect(byId.get('nw-gov-lk')?.state).toBe('temporarily-unavailable');

    expect(byId.get('ceb-lk')?.state).toBe('active'); // v1.5 bounded-stream connector
    expect(byId.get('doa-gov-lk')?.state).toBe('active'); // v1.5 Drive OCR connector
    expect(byId.get('doa-gov-lk')?.enabled).toBe(true);
    expect(byId.get('uda-gov-lk')?.state).toBe('under-verification');

    const newspapers = [
      'dailynews-lk',
      'sundayobserver-lk',
      'dinamina-lk',
      'silumina-lk',
      'lankadeepa-lk',
      'sundaytimes-lk',
      'dailymirror-lk',
      'divaina-lk',
      'thinakaran-lk',
      'virakesari-lk',
    ];
    for (const id of newspapers) {
      const entry = byId.get(id);
      expect(entry).toBeDefined();
      expect(['manual-import-only', 'restricted']).toContain(entry?.state);
      expect(entry?.enabled).toBe(false);
    }
  });
});
