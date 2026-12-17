# Security & Dependency Hygiene

- **Pure Client-Side Execution:** All 3D models, textures, HDR maps, audio effects, and WASM physics binaries (`@dimforge/rapier3d-compat`) are bundled or stored locally—zero runtime reliance on external CDNs.
- **Secrets Management:** No API keys, tokens, or `.env` files are used or committed. `.gitignore` explicitly excludes `.env` and `.env.*` while preserving `!.env.example` if ever introduced.
- **Input & Save Validation:** Imported JSON saves and IndexedDB reads pass through `migrateAndValidateSave()` (`src/persistence/Migrations.ts`) which bounds coordinates, checks types, and recovers gracefully from malformed payloads.
- **Dependency Pinning:** Exact versions are tracked in `package.json`, `package-lock.json`, and `versions.toml` (`scripts/check-versions.ts`).
