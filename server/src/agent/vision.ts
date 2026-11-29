import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import sharp from 'sharp';

export interface VisionFact {
  key: string;
  value: string;
  confidence: number;
  bbox?: [number, number, number, number];
}

export interface VisionResult {
  matched: boolean;
  demoPhotoId?: string;
  filename?: string;
  quality: 'ok' | 'blurry' | 'dark' | 'off_target';
  summary: { en: string; hi?: string; mr?: string };
  facts: VisionFact[];
  kbRefs: string[];
  message?: string;
  distance?: number;
}

export interface AnalyzeImageInput {
  demoPhotoId?: string;
  imageBase64?: string;
  filename?: string;
}

interface DemoPhotoRow {
  id: string;
  filename: string;
  phash: string;
  kind: string;
  result_json: string;
}

interface StoredVisionPayload {
  quality: 'ok' | 'blurry' | 'dark' | 'off_target';
  summary: { en: string; hi?: string; mr?: string };
  facts: VisionFact[];
  kbRefs: string[];
}

const DHASH_WIDTH = 9;
const DHASH_HEIGHT = 8;
const MAX_HAMMING_DISTANCE = 12;

/**
 * Compute a 64-bit difference hash (dHash) from an image buffer.
 * Resizes to 9x8 grayscale and compares adjacent horizontal pixels.
 */
export async function computeDHash(buffer: Buffer): Promise<string> {
  const { data } = await sharp(buffer)
    .grayscale()
    .resize(DHASH_WIDTH, DHASH_HEIGHT, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  let bits = '';
  for (let y = 0; y < DHASH_HEIGHT; y += 1) {
    const rowOffset = y * DHASH_WIDTH;
    for (let x = 0; x < DHASH_WIDTH - 1; x += 1) {
      const left = data[rowOffset + x] ?? 0;
      const right = data[rowOffset + x + 1] ?? 0;
      bits += left > right ? '1' : '0';
    }
  }
  return bits;
}

/**
 * Compute Hamming distance between two equal-length binary hash strings.
 */
export function hammingDistance(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let dist = Math.abs(a.length - b.length);
  for (let i = 0; i < len; i += 1) {
    if (a[i] !== b[i]) {
      dist += 1;
    }
  }
  return dist;
}

function stripBase64Prefix(raw: string): string {
  const commaIdx = raw.indexOf(',');
  if (raw.startsWith('data:') && commaIdx !== -1) {
    return raw.slice(commaIdx + 1);
  }
  return raw;
}

function toMatchedResult(row: DemoPhotoRow, distance?: number): VisionResult {
  const parsed = JSON.parse(row.result_json) as StoredVisionPayload;
  return {
    matched: true,
    demoPhotoId: row.id,
    filename: row.filename,
    quality: parsed.quality,
    summary: parsed.summary,
    facts: parsed.facts,
    kbRefs: parsed.kbRefs,
    ...(distance !== undefined ? { distance } : {}),
  };
}

/**
 * Analyze an image in keyless mode via exact demoPhotoId or 64-bit dHash matching.
 */
export async function analyzeImage(
  db: Database.Database,
  input: AnalyzeImageInput,
): Promise<VisionResult> {
  if (input.demoPhotoId) {
    const row = db
      .prepare('SELECT id, filename, phash, kind, result_json FROM demo_photos WHERE id = ?')
      .get(input.demoPhotoId) as DemoPhotoRow | undefined;
    if (row) {
      return toMatchedResult(row);
    }
  }

  if (input.imageBase64) {
    const cleanBase64 = stripBase64Prefix(input.imageBase64.trim());
    if (cleanBase64.length > 0) {
      const buffer = Buffer.from(cleanBase64, 'base64');
      const targetHash = await computeDHash(buffer);
      const rows = db
        .prepare('SELECT id, filename, phash, kind, result_json FROM demo_photos')
        .all() as DemoPhotoRow[];

      let bestRow: DemoPhotoRow | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;

      for (const row of rows) {
        if (!row.phash || row.phash.length !== 64) continue;
        const dist = hammingDistance(targetHash, row.phash);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestRow = row;
        }
      }

      if (bestRow && bestDistance <= MAX_HAMMING_DISTANCE) {
        return toMatchedResult(bestRow, bestDistance);
      }
    }
  }

  return {
    matched: false,
    message: 'Vision key not set. Pick a demo photo.',
    quality: 'ok',
    summary: { en: 'Vision key not set. Pick a demo photo.' },
    facts: [],
    kbRefs: [],
  };
}

/**
 * Compute real dHashes from SVG/image files in assetsDir and update demo_photos.phash.
 */
export async function syncDemoPhotoHashes(
  db: Database.Database,
  assetsDir: string,
): Promise<number> {
  if (!fs.existsSync(assetsDir)) {
    return 0;
  }

  const rows = db.prepare('SELECT id, filename FROM demo_photos').all() as Array<{
    id: string;
    filename: string;
  }>;
  const updateStmt = db.prepare('UPDATE demo_photos SET phash = ? WHERE id = ?');

  let updated = 0;
  for (const row of rows) {
    const filePath = path.join(assetsDir, row.filename);
    if (!fs.existsSync(filePath)) continue;
    const buffer = fs.readFileSync(filePath);
    const hash = await computeDHash(buffer);
    updateStmt.run(hash, row.id);
    updated += 1;
  }

  return updated;
}
