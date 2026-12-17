import fs from 'node:fs';
import path from 'node:path';

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as PackageJson;
const toml = fs.readFileSync(path.join(root, 'versions.toml'), 'utf8');

function extractTomlValue(key: string): string | null {
  const match = toml.match(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm'));
  return match ? match[1] : null;
}

const checks: Array<{ tomlKey: string; pkgName: string; section: 'dependencies' | 'devDependencies' }> = [
  { tomlKey: 'three', pkgName: 'three', section: 'dependencies' },
  { tomlKey: 'rapier3d', pkgName: '@dimforge/rapier3d-compat', section: 'dependencies' },
  { tomlKey: 'typescript', pkgName: 'typescript', section: 'devDependencies' },
  { tomlKey: 'vite', pkgName: 'vite', section: 'devDependencies' },
  { tomlKey: 'types_three', pkgName: '@types/three', section: 'devDependencies' },
  { tomlKey: 'font_rajdhani', pkgName: '@fontsource/rajdhani', section: 'dependencies' },
  { tomlKey: 'font_inter', pkgName: '@fontsource/inter', section: 'dependencies' },
  { tomlKey: 'font_jetbrains_mono', pkgName: '@fontsource/jetbrains-mono', section: 'dependencies' },
  { tomlKey: 'vitest', pkgName: 'vitest', section: 'devDependencies' },
  { tomlKey: 'playwright', pkgName: '@playwright/test', section: 'devDependencies' },
  { tomlKey: 'jsdom', pkgName: 'jsdom', section: 'devDependencies' },
  { tomlKey: 'tsx', pkgName: 'tsx', section: 'devDependencies' },
  { tomlKey: 'types_node', pkgName: '@types/node', section: 'devDependencies' }
];

let failed = false;
for (const c of checks) {
  const tomlVer = extractTomlValue(c.tomlKey);
  const pkgVer = pkg[c.section]?.[c.pkgName];
  if (!tomlVer || !pkgVer) {
    console.error(`MISSING: ${c.tomlKey} (${tomlVer}) vs ${c.pkgName} (${pkgVer})`);
    failed = true;
    continue;
  }
  const normalizedPkg = pkgVer.replace(/^[\^~]/, '');
  if (tomlVer !== normalizedPkg) {
    console.error(`MISMATCH: ${c.tomlKey} in versions.toml="${tomlVer}" vs package.json="${pkgVer}"`);
    failed = true;
  } else {
    console.log(`OK: ${c.pkgName} == ${tomlVer}`);
  }
}

if (!fs.existsSync(path.join(root, 'package-lock.json'))) {
  console.error('MISSING: package-lock.json');
  failed = true;
}

if (failed) {
  process.exit(1);
}
console.log('All versions.toml entries match package.json and lockfile exists.');
