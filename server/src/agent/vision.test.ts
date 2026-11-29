import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import { initDatabase } from '../db/migrate.js';
import {
  analyzeImage,
  computeDHash,
  hammingDistance,
  syncDemoPhotoHashes,
} from './vision.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO_PHOTOS_DIR = path.resolve(__dirname, '..', '..', '..', 'demo-assets', 'photos');

describe('vision perceptual hash & analyzeImage', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = initDatabase(':memory:');
  });

  afterEach(() => {
    db.close();
  });

  it('computes 64-bit dHash and matches exact, resized PNG, and re-encoded JPEG of router_internet_red.svg', async () => {
    const svgPath = path.join(DEMO_PHOTOS_DIR, 'router_internet_red.svg');
    const svgBuffer = fs.readFileSync(svgPath);
    const baseHash = await computeDHash(svgBuffer);

    expect(baseHash).toHaveLength(64);
    expect(baseHash).toMatch(/^[01]{64}$/);
    expect(hammingDistance(baseHash, baseHash)).toBe(0);

    // Resized PNG copy
    const resizedPng = await sharp(svgBuffer).resize(640, 360).png().toBuffer();
    const pngHash = await computeDHash(resizedPng);
    expect(hammingDistance(baseHash, pngHash)).toBeLessThanOrEqual(12);

    // Re-encoded JPEG copy
    const reencodedJpeg = await sharp(svgBuffer)
      .resize(480, 270)
      .jpeg({ quality: 75 })
      .toBuffer();
    const jpegHash = await computeDHash(reencodedJpeg);
    expect(hammingDistance(baseHash, jpegHash)).toBeLessThanOrEqual(12);

    // Different image: router_los_red.svg
    const losSvg = fs.readFileSync(path.join(DEMO_PHOTOS_DIR, 'router_los_red.svg'));
    const losHash = await computeDHash(losSvg);
    expect(hammingDistance(baseHash, losHash)).toBeGreaterThan(12);
  });

  it('syncs all 9 demo photo hashes and matches via analyzeImage', async () => {
    const updated = await syncDemoPhotoHashes(db, DEMO_PHOTOS_DIR);
    expect(updated).toBe(9);

    // Exact demoPhotoId match
    const byId = await analyzeImage(db, { demoPhotoId: 'router_internet_red' });
    expect(byId.matched).toBe(true);
    expect(byId.demoPhotoId).toBe('router_internet_red');
    expect(byId.facts.some((f) => f.key === 'INTERNET' && f.value === 'red_steady')).toBe(true);

    // Re-encoded JPEG upload match via dHash
    const svgBuffer = fs.readFileSync(path.join(DEMO_PHOTOS_DIR, 'router_internet_red.svg'));
    const jpegBuffer = await sharp(svgBuffer).resize(400, 225).jpeg({ quality: 80 }).toBuffer();
    const byHash = await analyzeImage(db, {
      imageBase64: `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`,
    });
    expect(byHash.matched).toBe(true);
    expect(byHash.demoPhotoId).toBe('router_internet_red');
    expect(byHash.distance).toBeLessThanOrEqual(12);
  });

  it('returns fallback message when an unmatched image is provided in keyless mode', async () => {
    await syncDemoPhotoHashes(db, DEMO_PHOTOS_DIR);

    // Generate a solid/striped synthetic image that does not match any demo photo
    const width = 160;
    const height = 90;
    const raw = Buffer.alloc(width * height * 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 3;
        const val = (x * 7 + y * 13) % 256;
        raw[idx] = val;
        raw[idx + 1] = 255 - val;
        raw[idx + 2] = (val * 3) % 256;
      }
    }
    const noisePng = await sharp(raw, { raw: { width, height, channels: 3 } })
      .png()
      .toBuffer();

    const result = await analyzeImage(db, {
      imageBase64: noisePng.toString('base64'),
    });

    expect(result.matched).toBe(false);
    expect(result.message).toBe('Vision key not set. Pick a demo photo.');
    expect(result.facts).toEqual([]);
  });
});
