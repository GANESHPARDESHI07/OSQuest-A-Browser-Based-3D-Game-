# Development & Security Guide

## Local Development Workflow
1. Install dependencies from the committed lockfile (`npm ci` or `npm install`).
2. Run `npm run dev` to launch Vite on `http://localhost:5173`.
3. Run `npm run validate:all` before committing to verify:
   - `versions.toml` matches `package.json` and `package-lock.json`
   - All assets in `public/assets/` match SHA-256 hashes and size limits in `public/data/asset-manifest.json`
   - All missions, guides, NPCs, achievements, and roadmap items pass schema validation
   - `tsc --noEmit` passes with zero errors
   - All Vitest simulation and core architecture tests pass

## Security & Privacy (`SECURITY.md` Summary)
- **Zero Backend / Zero Secrets:** CS Universe runs 100% client-side with zero API keys, zero telemetry tracking, and zero external runtime CDN calls.
- **No `.env` Required:** No confidential credentials or `VITE_*` secrets exist.
- **Safe Persistence:** `Migrations.ts` validates and sanitizes all loaded IndexedDB and imported JSON save payloads to prevent crashes from malformed data.
