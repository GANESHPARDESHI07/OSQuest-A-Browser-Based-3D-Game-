<p align="center">
  <img src="docs/images/osquest-logo.jpg" alt="OSQUEST — CS Universe Operating Systems Logo" width="760" />
</p>

<h1 align="center">OSQUEST — CS Universe: Operating Systems 3D Game</h1>

<p align="center">
  <strong>An interactive, integrated-GPU-friendly first-person 3D educational Operating Systems game, simulation laboratory, and combat-gamified learning platform.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-7.0.2-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-0.187.0-000000?logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Rapier_3D-0.21.0-EF4444" alt="Rapier 3D" />
  <img src="https://img.shields.io/badge/Vite-8.4.4-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tests-46_Passing_(12_Suites)-22C55E" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/License-MIT-38BDF8" alt="MIT License" />
</p>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Installation & Quick Start](#installation--quick-start)
- [Controls & Monster Combat Guide](#controls--monster-combat-guide)
- [OS Modules & Simulation Coverage](#os-modules--simulation-coverage)
- [Repository & Module Structure](#repository--module-structure)
- [Development, Testing & Validation](#development-testing--validation)
- [Assets, Third-Party Licenses & Resources](#assets-third-party-licenses--resources)
- [Documentation Index](#documentation-index)

---

## Overview

**OSQUEST** turns core Operating Systems concepts into a playable 3D Computer Science campus (`88×88m` bounded world) powered by **Three.js (WebGL2)**, **Rapier 3D WASM physics**, and a **pure deterministic TypeScript OS simulation engine**.

Players explore six interconnected 3D OS laboratories, operate live in-world simulations, progress through a 7-stage **Unified Learning Guide**, unlock the **OS Blaster** by passing module challenges or randomized foundational quizzes, and defend the campus against roaming, respawning **Glitch Monsters**.

---

## Key Features

- **Cinematic 3D Main Menu & Campus Exploration:**
  - Interactive 3D menu scene ([`MenuScene.ts`](src/engine/renderer/MenuScene.ts)) with `PLAY`, `CONTINUE`, `LEARNING GUIDE`, `SIMULATION LABORATORY`, `SETTINGS`, `CREDITS`, `Tutorial`, and `Improvement Roadmap`.
  - First-person `PointerLockControls` + Rapier 3D character movement (walk, sprint, jump, pick up/rotate/place 3D hardware props), plus **Accessible Non-Pointer-Lock Mode** in Settings.
  - Real-time sky & weather cycling (`Day`, `Night` with stars, `Rain`, `Snow`) via `[V]`.
- **Six Embodied 3D OS Laboratories ([`src/labs/`](src/labs)):**
  - Live `CanvasTexture` wall displays, procedural 3D hardware ([`OsHardwareModels.ts`](src/subjects/operating-systems/assets/OsHardwareModels.ts)), and an in-world control bar ([`InWorldLabControlBar.ts`](src/ui/laboratory/InWorldLabControlBar.ts)) supporting `Play/Pause`, `Step Back/Fwd`, `Reset`, `0.5x/1x/2x` playback speed, and algorithm switching.
- **Unified 70/30 Learning Guide & 96-Question Randomized Bank:**
  - 7 structured stages per module (`Introduction → Visual Explanation → Worked Example → Experiment → Comparison → Practical Challenge → Knowledge Check`) in [`LearningGuideView.ts`](src/ui/learning-guide/LearningGuideView.ts).
  - **96 foundational OS questions** (16 per module in [`osQuestionBank.ts`](src/subjects/operating-systems/learning/osQuestionBank.ts)) that serve randomized, non-repeating question sets with shuffled options on every restart.
- **Articulated 3D Glitch Monsters & Projectile Combat:**
  - Roaming articulated 3D monsters ([`MonsterSystem.ts`](src/world/entities/MonsterSystem.ts)) with procedural scaled textures, animated legs & clawed feet, horned skulls, glowing eyes, snapping fang jaws, overhead HP bars, and **continuous respawning** once the player unlocks the OS Blaster.
  - Visible 3D plasma projectile bullets ([`Game.ts`](src/core/Game.ts)) with muzzle flashes, gun recoil, hit sparks, and **Web Audio API** synthesized sound effects ([`AudioManager.ts`](src/core/AudioManager.ts)) for firing, bullet impacts, monster growls, attacks, and defeats.
  - Restarting (after death, `Reset Progress`, or `PLAY`) cleanly resets the equipped gun so players re-earn it by completing a module.
- **Integrated-GPU-First Performance & Zero-Idle Loop:**
  - Defaults to `gpuPreference: 'integrated'` (`powerPreference: 'low-power'`), software-rasterizer detection, throttled shadows, `InstancedMesh` landscaping, and live `[F3]` GPU telemetry.
- **Offline-Ready Local Assets & Persistence:**
  - All 25 local assets in [`public/assets/`](public/assets) are SHA-256 verified via [`public/data/asset-manifest.json`](public/data/asset-manifest.json) with zero runtime CDN calls.
  - IndexedDB save persistence (`cs_universe_db`) with checkpoints, schema migrations, recovery, and JSON export.

---

## Installation & Quick Start

### Prerequisites

- **Node.js** `>= 22.0` (pinned `22.23.5` in [`versions.toml`](versions.toml))
- **npm** `>= 10.0` (pinned `10.9.9` in [`versions.toml`](versions.toml))
- Modern browser with WebGL2 enabled (Chrome, Edge, Firefox, or Brave)

### 1. Clone the Repository

```bash
git clone https://github.com/GANESHPARDESHI07/cs-universe-os-game.git
cd cs-universe-os-game
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Game (Development Server)

```bash
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`) in your browser and click **PLAY**.

### 4. Production Build & Preview (Optional)

```bash
npm run build
npm run preview
```

---

## Controls & Monster Combat Guide

### Gameplay Controls

| Input | Action |
| :--- | :--- |
| `W A S D` | Move |
| `Shift` | Sprint |
| `Space` | Jump |
| `Mouse` | Look around (or drag / Arrow keys in Accessible Look Mode) |
| `E` | Interact (doors, switches, terminals, NPCs, place items) |
| `F` | Pick up / Drop / Inspect 3D objects (`R` to rotate `45°`) |
| `Left-Click` or `G` | Fire **OS Blaster** bullets (when unlocked) |
| `V` | Cycle Sky & Weather (`Day` → `Night` → `Rain` → `Snow`) |
| `I` | Open Unified Learning Guide |
| `J` | Open Mission Center / Quest Journal |
| `M` | Open Interactive Spatial Campus Map |
| `Tab` | Open Inventory |
| `F3` | Toggle GPU & Renderer Diagnostics |
| `ESC` | Pause Menu / Close active modal |

> All key bindings can be customized under **Settings → Key Bindings (Click to Rebind)**.

### How to Unlock the OS Blaster & Kill Glitch Monsters

1. Press **`I`** to open the **Learning Guide** (or enter any lab and talk to the OS Professor).
2. Complete any OS module's **Practical Challenge** (Stage 6) or **Knowledge Check** (Stage 7) to equip the **OS Blaster**.
3. Aim the center crosshair at roaming **Glitch Monsters** and **`Left-Click`** or press **`G`** to fire visible 3D plasma bullets (**2 hits eliminate a monster for +25 XP**).
4. Once armed, defeated monsters **keep respawning** so you can continue practicing combat. If your HP hits `0` or you restart the game, the blaster is unequipped and you must complete a module (with freshly randomized questions) to equip it again.

---

## OS Modules & Simulation Coverage

| # | Module | 3D Campus Zone | Algorithms & Concepts Covered |
| :-: | :--- | :--- | :--- |
| **01** | **CPU Scheduling** | CPU Arena (`cpu_arena`) | `FCFS`, `SJF`, `SRTF`, `Priority`, `Round Robin`, Convoy Effect, Ready/Waiting queues, Gantt charts |
| **02** | **Deadlocks & Banker's Algorithm** | Deadlock Dungeon (`deadlock_dungeon`) | Resource Allocation Graphs (RAG), Wait-For Graphs, 4 Coffman Conditions, Safe Sequences (`Need <= Work`) |
| **03** | **Virtual Memory & Paging** | Memory Lab (`memory_lab`) | `FIFO`, `LRU`, `Optimal`, `TLB` Effective Access Time, Page-to-Frame address translation, Belady's Anomaly |
| **04** | **Process Synchronization** | Sync Factory (`sync_factory`) | Race Conditions, Mutexes, Counting Semaphores, Producer-Consumer, Dining Philosophers, Priority Inversion |
| **05** | **File Systems & Inodes** | File System Underground (`filesystem_underground`) | Contiguous, Linked, and Indexed allocation, Inodes, Hard vs Soft links, Journaling, Directory permissions |
| **06** | **Disk Scheduling** | Disk Facility (`disk_facility`) | `FCFS`, `SSTF`, `SCAN`, `C-SCAN`, `LOOK`, `C-LOOK`, Cylinder seek math, Rotational latency, RAID basics |

---

## Repository & Module Structure

```text
cs-universe-os-game/
├── index.html                        # Vite entry HTML
├── package.json                      # Scripts & locked dependency versions
├── tsconfig.json                     # Strict TypeScript configuration
├── vite.config.ts                    # Vite bundler config
├── vitest.config.ts                  # Vitest unit/simulation test config
├── playwright.config.ts              # Playwright E2E browser test config
├── versions.toml                     # Pinned runtime & dependency versions
├── CS_UNIVERSE_GAME_GUIDE.md         # Deep game & architecture walkthrough
├── LICENSE                           # MIT License
├── THIRD_PARTY_LICENSES.md           # Third-party attributions & licenses
├── assets/
│   └── ASSET_MANIFEST.md             # Asset provenance summary
├── docs/
│   ├── images/osquest-logo.jpg       # Project hero logo
│   └── *.md                          # Architecture, Design, Testing, Security & Roadmap docs
├── public/
│   ├── assets/                       # Local GLTF/GLB models, PBR textures, HDRI, OGG audio, emblem
│   └── data/asset-manifest.json      # SHA-256 verified local asset registry (25 assets)
├── scripts/
│   ├── check-versions.ts             # Verifies versions.toml vs package.json & lockfile
│   ├── validate-assets.ts            # Verifies SHA-256 hashes, formats & size budgets
│   └── validate-content.ts           # Verifies missions, guides, NPCs, achievements & roadmap
├── src/
│   ├── app/                          # App mount, bootstrap, and lifecycle
│   ├── core/                         # Game coordinator, GameLoop, GameState, AudioManager, SaveManager, SettingsManager
│   ├── data/roadmap/                 # 25-item Improvement Roadmap data
│   ├── engine/                       # Three.js Renderer/Camera/Lighting/MenuScene, Rapier PhysicsWorld, Interaction & Particles
│   ├── gameplay/achievements/        # Achievement definitions
│   ├── labs/                         # 6 in-world 3D Lab Controllers + common LabController interface
│   ├── learning/                     # AssessmentEngine, HintSystem, ProfessorSystem
│   ├── persistence/                  # IndexedDBAdapter, SaveSchema, Migrations
│   ├── simulations/                  # Pure Three.js-independent deterministic OS simulators
│   ├── subjects/
│   │   ├── contracts/                # Extensible SubjectModule registration interfaces
│   │   └── operating-systems/        # KernelValleyWorld, OsHardwareModels, osMissions, osLearningContent, osQuestionBank
│   ├── types/                        # Shared TypeScript interfaces
│   ├── ui/                           # UIManager, HUD, DialogueModal, CampusMapView, Unified LearningGuideView, CSS
│   └── world/                        # CampusBuilder, ProfessorPatrol, articulated MonsterSystem
└── tests/
    ├── e2e/                          # Playwright full campus & 6-lab E2E suite
    ├── integration/                  # App bootstrap integration test
    ├── simulations/                  # Deterministic OS simulator unit tests
    └── unit/                         # Core systems, lab controllers, learning guide, monsters & weather tests
```

---

## Development, Testing & Validation

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm run build` | Run `tsc --noEmit` and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run strict TypeScript typechecking |
| `npm test` | Run Vitest unit, simulation & integration tests (**12 files / 46 tests**) |
| `npm run test:e2e` | Run Playwright headless browser E2E verification |
| `npm run validate:versions` | Verify `versions.toml` matches `package.json` & `package-lock.json` |
| `npm run validate:assets` | Verify SHA-256 hashes, formats & sizes of all 25 local assets |
| `npm run validate:content` | Verify missions, guides, NPCs, achievements & roadmap integrity |
| `npm run validate:all` | Run version, asset, content, typecheck, and Vitest suites together |

---

## Assets, Third-Party Licenses & Resources

All external assets are stored locally under [`public/assets/`](public/assets) and verified via [`public/data/asset-manifest.json`](public/data/asset-manifest.json). Full license text and attribution details are in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) and [`docs/ASSET_CREDITS.md`](docs/ASSET_CREDITS.md).

- **Engine & Tooling:** Three.js (`MIT`), Rapier 3D (`Apache-2.0`), TypeScript (`Apache-2.0`), Vite (`MIT`), Vitest (`MIT`), Playwright (`Apache-2.0`), Fontsource (`SIL OFL 1.1`)
- **3D Models & Characters:** Poly Haven (`CC0 1.0`), Khronos / Cesium (`CesiumMan.glb`, `BoxAnimated.glb` — `CC BY 4.0`), procedural hardware & articulated monsters (`MIT`, project original)
- **PBR Textures & Sky HDRI:** Poly Haven (`CC0 1.0`)
- **Audio:** Kenney Interface Sounds (`CC0 1.0`) + procedural Web Audio API combat & monster synthesizer

---

## Documentation Index

- [`CS_UNIVERSE_GAME_GUIDE.md`](CS_UNIVERSE_GAME_GUIDE.md) — End-to-end game & architecture walkthrough
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Pipeline & engine architecture
- [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md) — World, missions & progression design
- [`docs/SIMULATION_DESIGN.md`](docs/SIMULATION_DESIGN.md) — Mathematical models & algorithms
- [`docs/SUBJECT_MODULES.md`](docs/SUBJECT_MODULES.md) — Guide to adding new CS subjects (DSA, CN, DBMS, etc.)
- [`docs/GOAL_PROGRESS.md`](docs/GOAL_PROGRESS.md) — Milestone tracker (`M0–M7`) & verification evidence
- [`docs/TESTING.md`](docs/TESTING.md) — Test strategy & verified test results
- [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) — Contributor & workflow guide
- [`docs/SECURITY.md`](docs/SECURITY.md) — Static security & privacy design
- [`docs/NEED_AN_IMPROVEMENT.md`](docs/NEED_AN_IMPROVEMENT.md) — 25-item improvement roadmap
- [`docs/ASSET_CREDITS.md`](docs/ASSET_CREDITS.md) & [`assets/ASSET_MANIFEST.md`](assets/ASSET_MANIFEST.md) — Asset licensing & inventory
