# Testing & Quality Assurance Report

## Test Suites

1. **Version & Lockfile Integrity (`npm run validate:versions`):**
   - Verifies `versions.toml` matches `package.json` and `package-lock.json` is present.
2. **Asset Integrity & Licensing (`npm run validate:assets`):**
   - Verifies all 25 local assets in `public/assets/` match SHA-256 hashes, allowed formats, 5 MB per-asset size budget, valid glTF/GLB headers, and license metadata in `public/data/asset-manifest.json`.
3. **Educational Content Integrity (`npm run validate:content`):**
   - Validates uniqueness and cross-references for all 6 missions, 6 guides (each with 3 progressive hints), 4 NPCs, 7 achievements, and 25 `Improvement Roadmap` items.
4. **TypeScript Strict Check (`npm run typecheck`):**
   - Runs `tsc --noEmit` with `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
5. **Vitest Unit, Simulation & Integration Tests (`npm test`):**
   - `tests/simulations/cpu-scheduling.test.ts` (7 tests): empty queue, exact `3.00 ms` SJF verification on `{P1:8, P2:2, P3:5, P4:1}` (fixing the `3.25 ms` prototype bug), equal bursts, staggered arrivals with CPU idle gaps, preemptive SRTF, Priority, Round Robin edge cases (`quantum = 1`, `quantum >= maxBurst`).
   - `tests/simulations/memory-management.test.ts` (5 tests): textbook FIFO (15 faults), LRU (12 faults, evicts Page 7 on `[7,0,1] -> 2`), Optimal (9 faults), TLB hits & virtual-to-physical translation, segmentation bounds checking.
   - `tests/simulations/deadlock.test.ts` (3 tests): Banker's Algorithm safe sequence `P1 -> P3 -> P4 -> P0 -> P2`, unsafe state detection, Wait-For Graph cycle detection & multi-factor victim rationale.
   - `tests/simulations/os-subsystems.test.ts` (3 tests): race conditions vs mutexes, Dining Philosophers deadlock, File System contiguous fragmentation vs indexed allocation, Disk Scheduling exact cylinder totals (`FCFS=640, SSTF=236, SCAN=236, C-SCAN=382, LOOK=299, C-LOOK=322`).
   - `tests/unit/core-systems.test.ts` (8 tests): `SubjectModule` registration, objective-gated mission completion & zone unlocks, corrupted/legacy save migration & recovery, `NotificationManager` duplicate suppression & max-3 stack, 3-tier `HintSystem`, `InputManager` typing field guard, and `SceneManager.clearScene` geometry/material disposal.
   - `tests/unit/cpu-lab-controller.test.ts` (1 test): `CpuLabController` step playback, Ready/CPU/Done capsule positions, speed cycling, cooling fan spin, and FCFS/SJF switching.
   - `tests/unit/all-lab-controllers.test.ts` (5 tests): `DeadlockLabController`, `MemoryLabController`, `SyncLabController`, `FileSystemLabController`, and `DiskLabController` algorithm switching, stepping, callback validation, and disposal.
   - `tests/integration/game-bootstrap.test.ts` (1 test): Full `App.mount` bootstrap in `jsdom`, opening `Improvement Roadmap`, running CPU SJF in `SimulationLabModal`, and clean `app.dispose()`.
6. **Playwright End-to-End Browser Verification (`npm run test:e2e`):**
   - `tests/e2e/game-flow.spec.ts` (1 test): Launches Vite production preview in Chromium (`--use-gl=angle --enable-webgl`), verifies Cinematic Main Menu (`OSQUEST`), Credits, Stepped Learning Guide, Improvement Roadmap filter, Full Simulation Laboratory (`3.00 ms` SJF, Deadlock `SAFE`, Memory, File System, Disk `236`), enters 3D Campus, verifies `F3` WebGL2 integrated GPU telemetry & spatial Campus Map, visits and controls all six live 3D Laboratories (`InWorldLabControlBar`), verifies `Low` and `High` graphics presets, tests Save & Continue persistence across page reload, and asserts zero `pageerror` and zero `console.error` events.

## Latest Observed Verification Results
- `npm run validate:all`: Passed (8 Vitest files / 33 tests passed)
- `npm run build`: Passed (`vite build` succeeded in `706ms`)
- `npm run test:e2e`: Passed (1 Playwright browser test passed in `12.3s`)
