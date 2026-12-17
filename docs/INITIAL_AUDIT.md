# OSQUEST — Technical Repository Audit (`docs/INITIAL_AUDIT.md`)

**Audit Date:** 2026-12-17  
**Repository:** `/home/ganesh-pardeshi/OS`  
**Verified Baseline:** `npm run validate:all` (8 Vitest files / 33 tests pass), `npm run build`, `npm run test:e2e` (Playwright WebGL2 Chromium on integrated GPU).

---

## 1. Existing Architecture Strengths (Preserve Intact)

- **Three.js-Independent Simulation Engines (`src/simulations/`):** Deterministic TypeScript engines for CPU Scheduling (`FCFS`, `SJF`, `SRTF`, `Priority`, `Round Robin`), Deadlock & Banker's Algorithm, Virtual Memory (`FIFO`, `LRU`, `Optimal`, `TLB`), Synchronization (`race_condition`, `mutex_protected`, `producer_consumer`, `readers_writers`, `dining_philosophers`), File Systems (`contiguous`, `linked`, `indexed`), and Disk Scheduling (`FCFS`, `SSTF`, `SCAN`, `C-SCAN`, `LOOK`, `C-LOOK`).
- **3D Engine, Campus & In-World Labs (`src/engine/`, `src/world/campus/`, `src/labs/`):** WebGL2 integrated-GPU renderer (`low-power` default, throttled shadows, `F3` telemetry, `MenuScene.ts`), Rapier 3D `KinematicCharacterController`, `88×88m` bounded campus (`CampusBuilder.ts`), `InteractableRegistry` + `RaycastSystem` + `ObjectManipulator`, `AnimationManager`, and 6 enclosed 3D lab controllers (`InWorldLabControlBar.ts`, `OsHardwareModels.ts`).
- **Persistence & Security (`src/persistence/`, `versions.toml`, `scripts/`):** Versioned IndexedDB persistence (`SaveSchema.ts`, `Migrations.ts`), strict `versions.toml` check, and 25 SHA-256-verified local assets (`public/data/asset-manifest.json`).

---

## 2. Gaps Identified Against OSQUEST Production Development Goals (Goals 01–18)

### 2.1 Learning Guide Architecture (`src/ui/components/SteppedLearningView.ts`, `src/ui/UIManager.ts`)
- **Single-Column Static Card Deck:** `SteppedLearningView.ts` currently renders a narrow card stack (`Section 1 / 7`..`7 / 7`) instead of the unified **70% Main Workspace / 30% Concept Panel** Learning Guide layout.
- **Missing Header, Progress & Footer Controls:** Lacks module numbering (`Module 01`–`06`), short module description, `ESC` key handling inside the guide, completed-sections tracking with progress bar, and unified footer actions (`Professor guidance`, `Back`, `Continue`, `Request Hint`, `Start Experiment`, `Reset`, `Attempt Challenge`).
- **Static Stage 2 & Stage 4 Placeholders:** Stage 2 (`Core Visual`) splits text strings with `-->`, and Stage 4 (`Try It Yourself`) only provides a 4-button CPU clicker while launching a separate modal for the other 5 modules instead of running live interactive visualizations inside the Learning Guide workspace.
- **No Persistent Learning Progress or Duplicate-Safe Guide XP:** `SaveDataV1` and `GameState` track mission XP and mastery, but do not persist completed Learning Guide stages or prevent duplicate XP awards on repeated quiz/challenge submissions inside the Learning Guide.

### 2.2 Module-Specific Simulation & Interactivity Gaps
- **Deadlocks (`src/simulations/deadlock/DeadlockSimulation.ts`):** Currently evaluates Banker's Algorithm and a `waitForEdges` DFS cycle check, but lacks an explicit **Resource Allocation Graph (RAG)** analyzer that distinguishes **single-instance cycles (deadlock)** from **multi-instance cycles that can still reduce safely (no deadlock)**, and lacks draggable process/resource nodes in the Learning Guide.
- **CPU Scheduling (`src/simulations/scheduling/CpuSchedulerSimulation.ts`):** Tracks Ready Queue, Running, Completed, and Gantt timeline, but lacks optional I/O waiting/blocked queue visualization events in the Learning Guide stage.
- **Virtual Memory, Process Synchronization, File Systems, Disk Scheduling:** Simulations exist in `src/simulations/` and `SimulationLabModal.ts`, but are not embedded directly into the unified 7-stage Learning Guide workspace (e.g., interactive RAG/page-table/semaphore/directory-tree-with-create-delete-rename-move/circular-disk-platter UIs).

### 2.3 Documentation & Asset Manifest Alignment
- `assets/ASSET_MANIFEST.md` exists, while Goal 15 also specifies `docs/ASSET_MANIFEST.md`.
- `docs/GOAL_PROGRESS.md` and `docs/ARCHITECTURE.md` must track **Goals 01–18** and the unified Learning Guide architecture.
