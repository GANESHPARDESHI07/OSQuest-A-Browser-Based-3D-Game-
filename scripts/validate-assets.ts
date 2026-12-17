import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

interface AssetEntry {
  id: string;
  category: string;
  filename: string;
  path: string;
  sourceUrl: string;
  creator: string;
  license: string;
  attributionRequired: boolean;
  downloadDate: string;
  bytes: number;
  sha256: string;
  usage: string;
}

interface Manifest {
  version: string;
  assets: AssetEntry[];
}

const ALLOWED_EXTENSIONS = new Set(['.glb', '.gltf', '.bin', '.jpg', '.jpeg', '.png', '.webp', '.ogg', '.wav', '.mp3', '.hdr']);
const MAX_SINGLE_ASSET_BYTES = 5 * 1024 * 1024; // 5 MB browser budget per asset

const root = process.cwd();
const manifestPath = path.join(root, 'public/data/asset-manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Missing public/data/asset-manifest.json');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Manifest;
const seenIds = new Set<string>();
const seenHashes = new Set<string>();
let errors = 0;

for (const asset of manifest.assets) {
  if (seenIds.has(asset.id)) {
    console.error(`Duplicate asset ID: ${asset.id}`);
    errors++;
  }
  seenIds.add(asset.id);

  if (!asset.license || !asset.sourceUrl || !asset.creator) {
    console.error(`Missing license/source/creator metadata for ${asset.id}`);
    errors++;
  }

  const fullPath = path.join(root, 'public', asset.path);
  if (!fs.existsSync(fullPath)) {
    console.error(`Missing file on disk: ${fullPath}`);
    errors++;
    continue;
  }

  const ext = path.extname(fullPath).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    console.error(`Unsupported extension ${ext} for ${asset.id}`);
    errors++;
  }

  const buf = fs.readFileSync(fullPath);
  if (buf.length > MAX_SINGLE_ASSET_BYTES) {
    console.error(`Oversized asset (${buf.length} bytes): ${asset.id}`);
    errors++;
  }

  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  if (hash !== asset.sha256) {
    console.error(`SHA-256 mismatch for ${asset.id}: expected ${asset.sha256}, got ${hash}`);
    errors++;
  }
  if (seenHashes.has(hash)) {
    console.error(`Duplicate asset content detected for ${asset.id}`);
    errors++;
  }
  seenHashes.add(hash);

  // Verify GLB magic header or valid GLTF JSON
  if (ext === '.glb' && buf.subarray(0, 4).toString('ascii') !== 'glTF') {
    console.error(`Invalid GLB header for ${asset.id}`);
    errors++;
  }
  if (ext === '.gltf') {
    try {
      const json = JSON.parse(buf.toString('utf8'));
      if (!json.asset || !json.asset.version) {
        console.error(`Invalid glTF structure for ${asset.id}`);
        errors++;
      }
    } catch {
      console.error(`Malformed glTF JSON for ${asset.id}`);
      errors++;
    }
  }
}

if (errors > 0) {
  console.error(`Asset validation failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(`Validated ${manifest.assets.length} local assets successfully (integrity, formats, sizes, licenses).`);
