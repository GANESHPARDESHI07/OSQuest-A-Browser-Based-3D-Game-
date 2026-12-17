# CS Universe — Operating Systems: Complete Game & Architecture Guide

**Project Location:** `/home/ganesh-pardeshi/OS`  
**Engine Stack:** TypeScript 7, Three.js 0.187.0 (WebGL2 High-Performance GPU), Rapier 3D 0.21.0 (WASM Physics), Web Audio API, IndexedDB, Vite 8, Vitest 5, Playwright  
**Original Prototype Audited & Replaced:** `/home/ganesh-pardeshi/OS_Game.html` (preserved untouched for reference)

---

## 1. What Is CS Universe?

**CS Universe** is a modular **first-person 3D educational RPG and simulation platform** where learners walk through a living 3D Operating Systems world (**Kernel Valley**), physically pick up and install OS artifacts (Process Cubes, Virtual Memory Pages), throw switches, open blast doors, speak with Computer Science Professors, and run mathematically validated OS simulations.

Unlike static quiz-card websites or the broken single-file `OS_Game.html` prototype, CS Universe separates:
1. **GPU-Accelerated 3D Engine (`src/engine/`)** — WebGL2 rendering, `PointerLockControls`, Rapier 3D collision & `KinematicCharacterController`, `THREE.Raycaster` targeting, object pickup/rotation/slot-placement, `AnimationMixer`, and GPU `THREE.Points` particles.
2. **Pure OS Simulation Engine (`src/simulations/`)** — Deterministic, Three.js-independent TypeScript simulators for CPU Scheduling, Deadlock/Banker's Algorithm, Virtual Memory/TLB/Paging, Synchronization, File Systems, and Disk Scheduling.
3. **Modular Subject Plugin System (`src/subjects/`)** — `SubjectModule` interface allowing future subjects (DSA, Computer Networks, COA, DBMS, Compilers, Distributed Systems) to register worlds, missions, NPCs, simulations, and guides independently.
4. **Educational Progression & Persistence (`src/learning/`, `src/persistence/`)** — 3-tier progressive hints, multi-metric concept mastery tracking, achievements, checkpoints, and versioned IndexedDB save/restore.

---

## 2. How the Game Works (End-to-End Pipeline)

```mermaid
flowchart TD
    A[index.html + main.ts] --> B[bootstrap.ts -> App.ts]
    B --> C[ModuleRegistry.register OperatingSystemsSubjectModule]
    B --> D[SaveManager.load via IndexedDBAdapter]
    B --> E[Renderer WebGL2 high-performance GPU]
    B --> F[UIManager Main Menu / HUD / Lab / Roadmap]
    F -->|New / Continue Game| G[PhysicsWorld.create Rapier WASM]
    G --> H[PlayerController PointerLock + KinematicCharacterController]
    G --> I[KernelValleyWorld 7 Zones + Colliders + glTF NPCs + PBR Textures]
    H -->|GameLoop dt| J[InputManager -> Movement + Raycaster -> InteractionManager]
    J -->|E / F / R| K[Pick up Cubes, Flip Switches, Open Doors, Talk to NPCs, Open Terminals]
    K --> L[SimulationLabModal -> Pure OS Simulation Engines]
    L -->|Validated Metrics| M[GameState XP + Objectives + Achievements + IndexedDB Save]
```

---

## 3. Controls & Accessibility

| Input | Action | Notes |
|---|---|---|
| `W` `A` `S` `D` | Move | Delta-time smoothed, frame-rate independent, Rapier collision sliding |
| `Mouse Move` | First-person look | Uses Three.js `PointerLockControls` (click viewport to lock) |
| `Shift` | Sprint | 1.55x movement speed |
| `Space` | Jump | Grounded check via Rapier `computedGrounded()` + gravity |
| `E` | Primary Interact | Open doors, flip switches, place held items in slots, talk to NPCs, open terminals |
| `F` | Pick up / Drop / Inspect | Pick up 3D Process/Page cubes or inspect objects |
| `R` | Rotate Held Object | Rotates held 3D prop by 45° |
| `Tab` | Inventory | View collected artifacts |
| `J` | Quest Journal | View missions, objectives, prerequisites & fast-travel |
| `M` | World Map | View all 7 Kernel Valley zones & fast-travel to unlocked districts |
| `I` | Learning Guide | Structured OS textbook guides |
| `ESC` | Pause Menu | Releases pointer lock and pauses gameplay |

**Accessibility Non-Pointer-Lock Mode:** In **Settings**, toggle *Non-Pointer-Lock Accessible Look Mode* to look by dragging the mouse or pressing Arrow keys—no browser Pointer Lock required.

---

## 4. Explore the 7 Zones of Kernel Valley

1. **Kernel Valley Plaza (`kernel_hub`)** — Cobblestone hub, OS Academy Pavilion (`SchoolDesk_01`), `Lantern_01` lamps, Mission Board, Simulation Lab Portal, Learning Guide Kiosk, and **Prof. Ada Kernel**.
2. **CPU Scheduling Arena (`cpu_arena`)** — Blast door, animated CPU rotor core, 4 physical Process Cubes (`P1=8ms, P2=2ms, P3=5ms, P4=1ms`) with Rapier rigid bodies, 4 Ready Queue slots, and CPU Control Panel.
   - **Bug Fixed from `OS_Game.html`:** Optimal SJF order `P4 -> P2 -> P3 -> P1` gives waiting times `0, 1, 3, 8 ms` -> average `(0+1+3+8)/4 = 3.00 ms` (not `3.25 ms`).
3. **Deadlock Dungeon (`deadlock_dungeon`)** — `T1 -> T2 -> T3 -> T1` dependency pillars linked by glowing energy beams, physical **Lock-Breaker Switch**, **Dr. Edsger Lock**, and **Banker's Algorithm Terminal**.
4. **Virtual Memory Laboratory (`memory_lab`)** — Pickupable Virtual Page Cubes (`Page2`, `Page7`, `Page0`, `Page1`), 3 physical RAM Frame Slots, **Eng. Grace Pager**, and **MMU & Paging Terminal**.
5. **Synchronization Factory (`sync_factory`, unlocks after CPU Mission)** — Animated `BoxAnimated.glb` crate, Mutex Critical-Section Lever, Dining Philosophers circular table, and Sync Console.
6. **File System Underground (`filesystem_underground`, unlocks after Deadlock Mission)** — Inode Metadata Rack, 16 physical Disk Block pillars, **SysAdmin Ken Inode**, and Storage Terminal.
7. **Disk Scheduling Facility (`disk_facility`, unlocks after Memory Mission)** — Giant rotating 3D Disk Platter, sweeping Read/Write Actuator Arm, Calibration Switch, and Disk Console.

---

## 5. Integrated GPU Acceleration & Zero-Idle CPU Engineering

- `Renderer.ts` defaults to `gpuPreference: 'integrated'` (`powerPreference: 'low-power'`) so hybrid/laptop systems execute 3D rendering on the **integrated GPU** without waking heavy discrete GPU paths or spiking multi-core CPU software rasterizers (and explicitly detects/warns if the browser falls back to `SwiftShader`/`llvmpipe`).
- **Zero-Idle CPU/GPU Loop (`GameLoop.ts` + `Game.ts`):** The `requestAnimationFrame` loop completely stops scheduling frames whenever the game is on the Main Menu, paused, inside a modal/Simulation Lab, or when the browser tab is hidden (`visibilitychange`), consuming **0% CPU** while idle.
- **Throttled Shadows & Frame Cap:** Shadow maps use `autoUpdate = false` (updating ~10 Hz on a 4m snapped grid), pixel ratio is capped (`1.25x` on Medium/iGPU), MSAA is off by default on Medium/Low, and FPS is capped at `60 FPS` (or `30 FPS` in Low/Battery mode) in `SettingsManager`.
- **Live Telemetry:** `renderer.info` (`FPS`, `drawCalls`, `triangles`, `geometries`, `textures`, active `iGPU`/`dGPU` device name) is shown on the HUD and Stats screen.
- `SceneManager.disposeObjectTree()` explicitly disposes every GPU geometry, material, and texture on teardown.

---

## 6. File Traceability Map

| File / Folder | Responsibility |
|---|---|
| `src/app/` | `main.ts`, `bootstrap.ts`, `App.ts`, `lifecycle.ts` |
| `src/core/` | `Game.ts`, `GameLoop.ts`, `GameState.ts`, `EventBus.ts`, `ModuleRegistry.ts`, `InputManager.ts`, `AudioManager.ts`, `AssetManager.ts`, `SceneManager.ts`, `SaveManager.ts`, `SettingsManager.ts`, `Logger.ts` |
| `src/engine/renderer/` | `Renderer.ts` (WebGL2 GPU), `Camera.ts`, `Lighting.ts` |
| `src/engine/physics/` | `PhysicsWorld.ts` (Rapier WASM), `PlayerController.ts` |
| `src/engine/interaction/` | `Interactable.ts`, `RaycastSystem.ts`, `ObjectManipulator.ts`, `InteractionManager.ts` |
| `src/engine/animation/` | `AnimationManager.ts`, `ParticleManager.ts` |
| `src/simulations/` | Pure OS simulation engines (`scheduling/`, `deadlock/`, `memory/`, `synchronization/`, `filesystem/`, `disk/`) |
| `src/subjects/` | `contracts/` plugin interfaces + `operating-systems/` full world, missions & guides |
| `src/learning/` | `ProfessorSystem.ts`, `HintSystem.ts`, `AssessmentEngine.ts` |
| `src/persistence/` | `IndexedDBAdapter.ts`, `SaveSchema.ts`, `Migrations.ts` |
| `src/ui/` | `UIManager.ts`, `HudOverlay.ts`, `SimulationLabModal.ts`, `DialogueModal.ts`, `main.css` |
| `src/data/roadmap/` | `improvements.ts` (all 25 NEED AN IMPROVEMENT roadmap items) |
| `scripts/` | `check-versions.ts`, `validate-assets.ts`, `validate-content.ts` |
| `tests/` | Vitest simulation/unit tests + Playwright browser E2E tests |
