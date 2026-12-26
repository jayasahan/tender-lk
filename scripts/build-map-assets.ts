import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { DistrictMapFeature, SriLankaMapDataset } from '../src/types/tender.ts';
import {
  ALL_DISTRICT_NAMES,
  DISTRICT_AGGREGATE_CENTERS,
  DISTRICT_TO_PROVINCE,
  SRI_LANKA_PROVINCES,
} from '../src/lib/sriLankaGeography.ts';

interface TopoGeometry {
  type: 'Polygon' | 'MultiPolygon';
  properties?: { shapeName?: string; shapeISO?: string; shapeID?: string };
  arcs: number[][] | number[][][];
}

interface TopoJson {
  type: 'Topology';
  transform?: { scale: [number, number]; translate: [number, number] };
  arcs: number[][][];
  objects: Record<string, { type: 'GeometryCollection'; geometries: TopoGeometry[] }>;
}

const NAME_NORMALIZATIONS: Record<string, string> = {
  moneragala: 'Monaragala',
  mullaittivu: 'Mullaitivu',
  rathnapura: 'Ratnapura',
  nuwaraeliya: 'Nuwara Eliya',
  nuwara_eliya: 'Nuwara Eliya',
  'nuwara-eliya': 'Nuwara Eliya',
  baticaloa: 'Batticaloa',
  trincomale: 'Trincomalee',
  anuradapura: 'Anuradhapura',
  polonaruwa: 'Polonnaruwa',
  kegal: 'Kegalle',
  matare: 'Matara',
  hambanthota: 'Hambantota',
};

function normalizeDistrictName(raw: string): string {
  const cleaned = raw
    .replace(/\s+District$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (ALL_DISTRICT_NAMES.includes(cleaned)) return cleaned;
  const lower = cleaned.toLowerCase();
  if (NAME_NORMALIZATIONS[lower]) return NAME_NORMALIZATIONS[lower];
  const ci = ALL_DISTRICT_NAMES.find((d) => d.toLowerCase() === lower);
  if (ci) return ci;
  throw new Error(`Unrecognized district shapeName from geoBoundaries: "${raw}" (cleaned: "${cleaned}")`);
}

function decodeArc(arc: number[][], transform?: { scale: [number, number]; translate: [number, number] }): [number, number][] {
  if (!transform) return arc.map(([x, y]) => [x, y]);
  const [sx, sy] = transform.scale;
  const [tx, ty] = transform.translate;
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [x * sx + tx, y * sy + ty];
  });
}

function perpendicularDistance(
  p: [number, number],
  a: [number, number],
  b: [number, number],
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyRdp(points: [number, number][], epsilon: number): [number, number][] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const start = points[0];
  const end = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i], start, end);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyRdp(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyRdp(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [start, end];
}

function ringSignedArea(pts: [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    sum += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  }
  return sum / 2;
}

function ringCentroid(pts: [number, number][]): { x: number; y: number; area: number } {
  const area = ringSignedArea(pts);
  if (Math.abs(area) < 1e-6) {
    const avgX = pts.reduce((s, p) => s + p[0], 0) / Math.max(1, pts.length);
    const avgY = pts.reduce((s, p) => s + p[1], 0) / Math.max(1, pts.length);
    return { x: avgX, y: avgY, area: 0 };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const cross = pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
    cx += (pts[i][0] + pts[i + 1][0]) * cross;
    cy += (pts[i][1] + pts[i + 1][1]) * cross;
  }
  return { x: cx / (6 * area), y: cy / (6 * area), area: Math.abs(area) };
}

function stitchArcRing(arcRefs: number[], decodedSimplifiedArcs: [number, number][][]): [number, number][] {
  const ring: [number, number][] = [];
  for (const ref of arcRefs) {
    const isRev = ref < 0;
    const idx = isRev ? ~ref : ref;
    const raw = decodedSimplifiedArcs[idx];
    if (!raw || raw.length === 0) continue;
    const pts = isRev ? [...raw].reverse() : raw;
    if (ring.length === 0) {
      ring.push(...pts);
    } else {
      ring.push(...pts.slice(1));
    }
  }
  if (ring.length >= 2) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 0.05) {
      ring.push(first);
    }
  }
  return ring;
}

function formatRingPath(pts: [number, number][]): string {
  if (pts.length < 3) return '';
  const rounded = pts.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`);
  // Collapse consecutive duplicates
  const compact: string[] = [];
  for (const p of rounded) {
    if (compact[compact.length - 1] !== p) compact.push(p);
  }
  if (compact.length < 3) return '';
  return `M${compact.join('L')}Z`;
}

async function main(): Promise<void> {
  const metaUrl = 'https://www.geoboundaries.org/api/current/gbOpen/LKA/ADM2/';
  console.log(`[build-map-assets] Fetching metadata from ${metaUrl}`);
  const metaRes = await fetch(metaUrl, {
    headers: { 'User-Agent': 'TenderLK-MapBuilder/1.5 (+https://github.com/jayasahan/tender-lk)' },
  });
  if (!metaRes.ok) throw new Error(`geoBoundaries metadata HTTP ${metaRes.status}`);
  const meta = (await metaRes.json()) as {
    boundaryID: string;
    boundaryYearRepresented: string;
    boundaryLicense: string;
    boundarySource: string;
    tjDownloadURL: string;
  };

  console.log(`[build-map-assets] Downloading TopoJSON: ${meta.tjDownloadURL}`);
  const topoRes = await fetch(meta.tjDownloadURL, {
    headers: { 'User-Agent': 'TenderLK-MapBuilder/1.5 (+https://github.com/jayasahan/tender-lk)' },
  });
  if (!topoRes.ok) throw new Error(`geoBoundaries TopoJSON HTTP ${topoRes.status}`);
  const topo = (await topoRes.json()) as TopoJson;

  const objName = Object.keys(topo.objects)[0];
  const geometries = topo.objects[objName].geometries;
  console.log(`[build-map-assets] Loaded ${geometries.length} geometries, ${topo.arcs.length} shared arcs.`);

  // Step 1: Decode all shared arcs in WGS84
  const decodedWgs = topo.arcs.map((arc) => decodeArc(arc, topo.transform));

  // Step 2: Determine island bounding box in WGS84
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const arc of decodedWgs) {
    for (const [lon, lat] of arc) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  // Step 3: Project uniformly with cos(7.87°) aspect correction into 600×840 SVG viewBox
  const VIEW_W = 600;
  const VIEW_H = 840;
  const PAD = 24;
  const cosLat = Math.cos((7.87 * Math.PI) / 180);
  const rawW = (maxLon - minLon) * cosLat;
  const rawH = maxLat - minLat;
  const scale = Math.min((VIEW_W - PAD * 2) / rawW, (VIEW_H - PAD * 2) / rawH);
  const offsetX = (VIEW_W - rawW * scale) / 2;
  const offsetY = (VIEW_H - rawH * scale) / 2;

  const project = ([lon, lat]: [number, number]): [number, number] => [
    offsetX + (lon - minLon) * cosLat * scale,
    VIEW_H - (offsetY + (lat - minLat) * scale),
  ];

  // Step 4: Simplify shared arcs in SVG pixel space so shared borders NEVER crack!
  // Tolerance 1.1px keeps silhouettes crisp while shrinking payload well below 35 kB gzip.
  const EPSILON = 1.1;
  const simplifiedProjectedArcs = decodedWgs.map((arc) => {
    const projected = arc.map(project);
    const simp = simplifyRdp(projected, EPSILON);
    // Guarantee endpoints match exactly for watertight shared topology
    if (simp.length >= 2) {
      simp[0] = projected[0];
      simp[simp.length - 1] = projected[projected.length - 1];
    }
    return simp;
  });

  const provinceCodeMap = new Map(SRI_LANKA_PROVINCES.map((p) => [p.name, p.code]));
  const districts: DistrictMapFeature[] = [];
  const seen = new Set<string>();

  for (const geom of geometries) {
    const rawName = geom.properties?.shapeName || '';
    const district = normalizeDistrictName(rawName);
    if (seen.has(district)) continue;
    seen.add(district);

    const polygons: number[][][] =
      geom.type === 'Polygon'
        ? [geom.arcs as number[][]]
        : (geom.arcs as number[][][]);

    const pathParts: string[] = [];
    let bestArea = -1;
    let totalArea = 0;
    let labelX = VIEW_W / 2;
    let labelY = VIEW_H / 2;

    for (const poly of polygons) {
      const outerArcRefs = poly[0];
      const outerRing = stitchArcRing(outerArcRefs, simplifiedProjectedArcs);
      const outerCentroid = ringCentroid(outerRing);
      // Drop tiny offshore specks (< 1.5 px^2) that add noise/bytes without visibility
      if (outerCentroid.area < 1.5 && polygons.length > 1) continue;

      const dOuter = formatRingPath(outerRing);
      if (dOuter) pathParts.push(dOuter);
      totalArea += outerCentroid.area;

      if (outerCentroid.area > bestArea) {
        bestArea = outerCentroid.area;
        labelX = Math.round(outerCentroid.x * 10) / 10;
        labelY = Math.round(outerCentroid.y * 10) / 10;
      }

      // Preserve any enclaves/holes
      for (let h = 1; h < poly.length; h++) {
        const holeRing = stitchArcRing(poly[h], simplifiedProjectedArcs);
        const holeD = formatRingPath(holeRing);
        if (holeD) pathParts.push(holeD);
      }
    }

    const province = DISTRICT_TO_PROVINCE[district];
    const center = DISTRICT_AGGREGATE_CENTERS[district];

    districts.push({
      district,
      province,
      code: provinceCodeMap.get(province) ?? 'LK',
      path: pathParts.join(''),
      labelX,
      labelY,
      area: Math.round(totalArea),
      centroidLat: center.lat,
      centroidLng: center.lng,
    });
  }

  if (districts.length !== 25) {
    throw new Error(`Expected exactly 25 Sri Lanka districts, got ${districts.length}`);
  }

  districts.sort((a, b) => a.province.localeCompare(b.province) || a.district.localeCompare(b.district));

  const dataset: SriLankaMapDataset = {
    schemaVersion: '1.5.0',
    source: meta.boundarySource || 'geoBoundaries gbOpen LKA ADM2 (OpenStreetMap, Wambacher)',
    sourceId: meta.boundaryID || 'LKA-ADM2-46371173',
    license: meta.boundaryLicense || 'Open Data Commons Open Database License (ODbL) 1.0',
    attribution:
      'Administrative boundaries © OpenStreetMap contributors, Wambacher, via geoBoundaries (gbOpen LKA ADM2, ODbL 1.0). Boundaries are simplified for web visualization; not for legal/cadastral demarcation.',
    boundaryYear: meta.boundaryYearRepresented || '2017',
    viewBox: { width: VIEW_W, height: VIEW_H },
    bbox: { minLon, maxLon, minLat, maxLat },
    generatedAt: new Date().toISOString(),
    districts,
  };

  const outPath = path.join(process.cwd(), 'public', 'data', 'sri-lanka-map.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const jsonStr = JSON.stringify(dataset);
  fs.writeFileSync(outPath, jsonStr + '\n');
  const rawBytes = Buffer.byteLength(jsonStr);
  const gzBytes = zlib.gzipSync(jsonStr).length;
  console.log(
    `[build-map-assets] Wrote ${outPath} — ${districts.length} districts, raw=${(rawBytes / 1024).toFixed(1)} kB, gzip=${(gzBytes / 1024).toFixed(1)} kB`,
  );
}

main().catch((err) => {
  console.error('[build-map-assets] Failed:', err);
  process.exit(1);
});
