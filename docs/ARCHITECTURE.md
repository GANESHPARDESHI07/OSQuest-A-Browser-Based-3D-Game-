# Architecture Documentation

## 1. System Architecture Overview

CS Universe / OSQuest uses a layered, dependency-inverted architecture so rendering, physics, gameplay progression, educational simulations, in-world 3D lab controllers, and UI remain cleanly decoupled.

```mermaid
flowchart LR
    UI[UI Layer src/ui] --> Core[Core Engine src/core]
    UI --> Labs[3D Lab Controllers src/labs]
    Subject[Subject Plugins src/subjects] --> Core
    Subject --> World[Campus World src/world]
    Subject --> Engine[3D & Physics Engine src/engine]
    Subject --> Labs
    Labs --> Sims[OS Simulation Engine src/simulations]
    UI --> Sims
    Core --> Persist[IndexedDB Persistence src/persistence]
    Core --> Learn[Learning & Assessment src/learning]
```

## 2. Pipelines

1. **Application Bootstrap (`src/app/bootstrap.ts`, `src/app/App.ts`):** Wires `EventBus`, `SettingsManager`, `InputManager`, `AudioManager`, `SaveManager`, `ModuleRegistry`, `GameState`, and registers `OperatingSystemsSubjectModule`.
2. **Game Lifecycle (`src/app/lifecycle.ts`, `src/core/GameLoop.ts`):** Single `requestAnimationFrame` loop with clamped delta-time (`dt <= 0.05s`), FPS limiting (`SettingsManager.maxFps`), automatic pausing when inactive/hidden to minimize CPU load, and clean `dispose()` teardown.
3. **Integrated-GPU Rendering Pipeline (`src/engine/renderer/Renderer.ts`, `Camera.ts`, `Lighting.ts`):** Persistent `THREE.WebGLRenderer` (default `powerPreference: 'low-power'` for integrated GPU acceleration, `SRGBColorSpace`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`), dynamic shadow frustum tracking, exponential fog, InstancedMesh landscaping, and `renderer.info` telemetry exposed via `[F3]` Diagnostics.
4. **Physics Pipeline (`src/engine/physics/PhysicsWorld.ts`, `PlayerController.ts`):** Asynchronous `@dimforge/rapier3d-compat` WASM initialization, fixed `1/60s` sub-stepping accumulator, static world/room colliders, dynamic rigid bodies for pickupable capsules/RAM DIMMs, and `KinematicCharacterController` bounded cleanly within the `88x88m` campus perimeter (`[-41.8, 41.8]`).
5. **Input & Notification Pipelines (`src/core/InputManager.ts`, `NotificationManager.ts`):** Maps configurable key codes (`SettingsManager.keyBindings`), suppresses gameplay hotkeys inside text fields, and deduplicates HUD toast notifications (`5.5s` per-key cooldown, max 3 visible toasts).
6. **Interaction & 3D Hardware Pipeline (`src/engine/interaction/`, `src/subjects/operating-systems/assets/OsHardwareModels.ts`):** Center-screen `THREE.Raycaster` (`RaycastSystem`) resolves `InteractableRegistry` targets by priority & distance, highlights hovered meshes, drives `ObjectManipulator`, and renders procedural 3D OS hardware (CPU cooling rigs, process capsules, RAM sticks, lock valves, server racks, file cartridges, disk platters) alongside lightweight CC0 Poly Haven glTF furniture.
7. **In-World 3D Lab Controller Pipeline (`src/labs/`, `src/ui/laboratory/InWorldLabControlBar.ts`):** All six OS laboratories implement `ILabController` (`CpuLabController`, `MemoryLabController`, `DeadlockLabController`, `SyncLabController`, `FileSystemLabController`, `DiskLabController`). Controllers never re-implement scheduling/memory/disk math: they consume validated `SimulationEngineResult` events from `src/simulations/`, animate the physical 3D rigs, paint real-time `CanvasTexture` wall monitors, and report playback state to the compact translucent `InWorldLabControlBar`.
8. **Unified Progressive Learning Guide, Step Execution Engine & Walking Campus Professor (`src/simulations/common/StepExecutionEngine.ts`, `src/ui/learning-guide/`, `src/world/campus/ProfessorPatrol.ts`, `src/learning/`, `src/persistence/`):** One reusable dark-navy/cyan Learning Guide (`LearningGuideView.ts`, large game-readable typography) integrates `ProgressiveStepWidget.ts` and `StepExecutionEngine.ts` (non-blocking `requestAnimationFrame` time-based animations, Pause/Resume/Reset/Previous/Continue/Speed, inline Player Action checks) across all six OS modules (`CpuSteps`, `DeadlockSteps`, `MemorySteps`, `SyncSteps`, `FileSystemSteps`, `DiskSteps`). Inside the 3D campus, `ProfessorPatrolController` drives `OS Professor` (`CesiumMan.glb`) along road waypoints across all 7 zones with walk/idle animations, player collision avoidance, and district-aware `DialogueModal` guidance (`Start Learning`, `Watch 3D Demo`, Quick Check questions, and 3-tier hints). `GameState.ts` + `IndexedDBAdapter` persist `learningProgress` & per-task statuses (`NOT_STARTED | IN_PROGRESS | COMPLETED | FAILED`) without duplicate XP.
9. **Subject Plugin Architecture (`src/subjects/contracts/`):** `SubjectModule` interface decouples future subjects (DSA, CN, COA, DBMS, Compilers) from `src/core` and `src/engine`.
