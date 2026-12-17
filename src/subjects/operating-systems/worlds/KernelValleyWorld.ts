import * as THREE from 'three';
import { SubjectWorldContext } from '../../contracts/SubjectModule';
import { OS_NPCS } from '../learning/osLearningContent';
import { ZoneId } from '../../../types/common';
import { OsHardwareLibrary } from '../assets/OsHardwareModels';
import { buildCampusGroundAndAcademicHall, CAMPUS_ZONES } from '../../../world/campus/CampusBuilder';
import { ProfessorPatrolController } from '../../../world/campus/ProfessorPatrol';
import { InteractableConfig } from '../../../engine/interaction/Interactable';
import { buildCpuSchedulingLab } from '../../../labs/cpu-scheduling/CpuLabScene';
import { ILabController } from '../../../labs/common/LabController';
import { DeadlockLabController } from '../../../labs/deadlock/DeadlockLabController';
import { MemoryLabController, MemoryStickBinding } from '../../../labs/memory-management/MemoryLabController';
import { SyncLabController } from '../../../labs/synchronization/SyncLabController';
import { FileSystemLabController } from '../../../labs/filesystem/FileSystemLabController';
import { DiskLabController } from '../../../labs/disk-scheduling/DiskLabController';

/**
 * Orchestrates the compact 88x88m OSQuest Computer Science Campus and all 6 OS Laboratories.
 * Uses shared OsHardwareLibrary and ILabController modules with clean resource disposal.
 */
export class KernelValleyWorld {
  private ctx: SubjectWorldContext | null = null;
  private hw = new OsHardwareLibrary();
  private animUpdaters: Array<(dt: number, elapsed: number) => void> = [];
  private labControllers: ILabController[] = [];
  private syncDynamicProps: Array<{ bodyId: string; mesh: THREE.Object3D }> = [];
  private npcNameplates: Array<{ anchor: THREE.Object3D; sprite: THREE.Sprite }> = [];
  private professorPatrol = new ProfessorPatrolController();
  private professorGroup: THREE.Group | null = null;
  private professorMixer: THREE.AnimationMixer | null = null;
  private professorInteractable: InteractableConfig | null = null;
  private lastReportedZoneId: ZoneId | null = null;

  async build(ctx: SubjectWorldContext): Promise<void> {
    this.ctx = ctx;
    this.animUpdaters = [];
    this.labControllers = [];
    this.syncDynamicProps = [];
    this.npcNameplates = [];
    this.professorPatrol = new ProfessorPatrolController();
    this.professorGroup = null;
    this.professorMixer = null;
    this.professorInteractable = null;
    this.lastReportedZoneId = null;

    // 1. Compact Bounded Campus (Entrance, Reception, Academic Building, Server Room, Benches, Trees, Fence)
    const { concreteTex, brickTex, roofTex, metalTex } = await buildCampusGroundAndAcademicHall(ctx, this.hw);

    // 2. Reference Lab: CPU Scheduling Lab (-22, 0, -10)
    const cpuLab = await buildCpuSchedulingLab(
      ctx,
      this.hw,
      { x: -22, z: -10 },
      concreteTex,
      brickTex,
      roofTex,
      (controller) => ctx.openInWorldLab(controller)
    );
    this.labControllers.push(cpuLab.controller);
    this.syncDynamicProps.push(...cpuLab.dynamicProps);
    this.animUpdaters.push((dt) => cpuLab.doorAnim(dt));

    // 3. Enclosed Interactive 3D Laboratories for Memory, Deadlock, Sync, FileSystem, Disk
    await this.buildMemoryManagementLab(ctx, { x: 0, z: -26 }, concreteTex, brickTex, roofTex);
    await this.buildDeadlockLab(ctx, { x: 22, z: -10 }, concreteTex, brickTex, roofTex);
    await this.buildSynchronizationLab(ctx, { x: 24, z: 12 }, concreteTex, brickTex, roofTex, metalTex);
    await this.buildFileSystemLab(ctx, { x: 22, z: 30 }, concreteTex, brickTex, roofTex);
    await this.buildDiskSchedulingLab(ctx, { x: -24, z: 12 }, concreteTex, brickTex, roofTex, metalTex);

    // 4. Rigged Animated NPC Instructors with distance-gated nameplates
    await this.spawnNpcs(ctx);
  }

  private buildEnclosedRoom(
    ctx: SubjectWorldContext,
    prefix: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    doorSide: 'south' | 'west' | 'east',
    accentHex: number,
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null
  ): void {
    const { scene, physics } = ctx;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.24, d),
      new THREE.MeshStandardMaterial({ color: concreteTex ? 0xe2e8f0 : 0x334155, map: concreteTex ?? undefined, roughness: 0.82 })
    );
    floor.position.set(cx, 0.12, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({
      color: brickTex ? 0xffffff : 0x475569,
      map: brickTex ?? undefined,
      roughness: 0.74
    });
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.0, 0.35, d + 1.0),
      new THREE.MeshStandardMaterial({ color: roofTex ? 0xffffff : 0x334155, map: roofTex ?? undefined, roughness: 0.68 })
    );
    roof.position.set(cx, 4.38, cz);
    roof.castShadow = true;
    scene.add(roof);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.12, 0.16, d + 1.12),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.25 })
    );
    trim.position.set(cx, 4.62, cz);
    scene.add(trim);

    const addW = (id: string, x: number, y: number, z: number, bw: number, bh: number, bd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      physics.addStaticBox({ id, x, y, z, hx: bw / 2, hy: bh / 2, hz: bd / 2 });
    };

    // North wall
    addW(`${prefix}_wn`, cx, 2.2, cz - d / 2, w, 4.4, 0.45);
    // South wall (open center doorway if doorSide === 'south')
    if (doorSide === 'south') {
      addW(`${prefix}_wsl`, cx - w / 4 - 0.8, 2.2, cz + d / 2, w / 2 - 1.6, 4.4, 0.45);
      addW(`${prefix}_wsr`, cx + w / 4 + 0.8, 2.2, cz + d / 2, w / 2 - 1.6, 4.4, 0.45);
    } else {
      addW(`${prefix}_ws`, cx, 2.2, cz + d / 2, w, 4.4, 0.45);
    }
    // West wall
    if (doorSide === 'west') {
      addW(`${prefix}_wwn`, cx - w / 2, 2.2, cz - d / 4 - 0.8, 0.45, 4.4, d / 2 - 1.6);
      addW(`${prefix}_wws`, cx - w / 2, 2.2, cz + d / 4 + 0.8, 0.45, 4.4, d / 2 - 1.6);
    } else {
      addW(`${prefix}_ww`, cx - w / 2, 2.2, cz, 0.45, 4.4, d);
    }
    // East wall
    if (doorSide === 'east') {
      addW(`${prefix}_wen`, cx + w / 2, 2.2, cz - d / 4 - 0.8, 0.45, 4.4, d / 2 - 1.6);
      addW(`${prefix}_wes`, cx + w / 2, 2.2, cz + d / 4 + 0.8, 0.45, 4.4, d / 2 - 1.6);
    } else {
      addW(`${prefix}_we`, cx + w / 2, 2.2, cz, 0.45, 4.4, d);
    }

    const light = new THREE.PointLight(0xf1f5f9, 1.7, 16);
    light.position.set(cx, 3.9, cz);
    scene.add(light);
  }

  private addNorthWallScreen(scene: THREE.Scene, cx: number, cz: number, d: number, bezelHex: number): THREE.MeshBasicMaterial {
    const wallMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.2), wallMat);
    screen.position.set(cx, 2.55, cz - d / 2 + 0.28);
    scene.add(screen);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(6.05, 2.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: bezelHex, emissiveIntensity: 0.25, roughness: 0.4 })
    );
    frame.position.set(cx, 2.55, cz - d / 2 + 0.23);
    scene.add(frame);
    return wallMat;
  }

  private async buildMemoryManagementLab(
    ctx: SubjectWorldContext,
    c: { x: number; z: number },
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null
  ): Promise<void> {
    this.buildEnclosedRoom(ctx, 'mem', c.x, c.z, 16, 12, 'south', 0x10b981, concreteTex, brickTex, roofTex);
    const { scene, physics, interactables, assets } = ctx;

    const rack = await assets.instantiateModel('assets/models/worn_metal_rack/worn_metal_rack_1k.gltf');
    if (rack) {
      rack.root.position.set(c.x - 5.5, 0.24, c.z - 3.5);
      scene.add(rack.root);
    }

    // Pickupable RAM DIMM Modules for manual mission slot puzzle
    const pages = [
      { id: 'Page2', color: 0x38bdf8, ox: -3.6 },
      { id: 'Page7', color: 0xf43f5e, ox: -1.2 },
      { id: 'Page0', color: 0x22c55e, ox: 1.2 },
      { id: 'Page1', color: 0xfbbf24, ox: 3.6 }
    ];
    for (const pg of pages) {
      const stick = this.hw.buildRamStick(pg.id, pg.color);
      stick.position.set(c.x + pg.ox, 0.9, c.z + 3.0);
      scene.add(stick);
      const bodyId = `mem_cube_${pg.id}`;
      physics.addDynamicBox(bodyId, c.x + pg.ox, 0.9, c.z + 3.0, 0.45, 0.25, 0.1, 1.2);
      this.syncDynamicProps.push({ bodyId, mesh: stick });
      interactables.register({
        id: bodyId,
        label: `RAM Module (${pg.id})`,
        kind: 'pickup',
        pickupItemId: pg.id,
        mesh: stick,
        inspectText: `4 KB Virtual ${pg.id} DIMM stick.`
      });
    }

    // 3 Physical RAM Frame Slots + Live Animated MMU DIMM Sticks
    const slotPositions: THREE.Vector3[] = [];
    for (let f = 0; f < 3; f++) {
      const fx = c.x - 2.8 + f * 2.8;
      const fz = c.z - 1.5;
      slotPositions.push(new THREE.Vector3(fx, 1.05, fz));
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.55, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x064e3b })
      );
      slot.position.set(fx, 0.5, fz);
      const lbl = this.hw.makeBadgeSprite(`RAM Frame ${f}`, '#6ee7b7', 1.2);
      lbl.position.y = 0.85;
      slot.add(lbl);
      scene.add(slot);
      physics.addStaticBox({ id: `ram_slot_col_${f}`, x: fx, y: 0.5, z: fz, hx: 0.7, hy: 0.3, hz: 0.35 });
      interactables.register({
        id: `ram_frame_slot_${f}`,
        label: `Physical RAM Frame ${f}`,
        kind: 'slot',
        mesh: slot,
        onPlaceItem: (itemId) => {
          if (!itemId.startsWith('Page')) return false;
          (slot.material as THREE.MeshStandardMaterial).emissive.setHex(0x10b981);
          ctx.completeObjective('os_mission_memory', 'mem_load_frame');
          ctx.showNotification('Page Mapped', `Loaded ${itemId} into RAM Frame ${f}.`, 'success');
          return true;
        }
      });
    }

    const sticks = new Map<number, MemoryStickBinding>();
    const animPages = [
      { page: 0, color: 0x22c55e, px: c.x - 4.0 },
      { page: 1, color: 0xfbbf24, px: c.x - 2.4 },
      { page: 2, color: 0x38bdf8, px: c.x - 0.8 },
      { page: 3, color: 0xa855f7, px: c.x + 0.8 },
      { page: 4, color: 0x14b8a6, px: c.x + 2.4 },
      { page: 7, color: 0xf43f5e, px: c.x + 4.0 }
    ];
    for (const ap of animPages) {
      const stickMesh = this.hw.buildRamStick(`PG ${ap.page}`, ap.color);
      stickMesh.scale.setScalar(0.85);
      const parkPos = new THREE.Vector3(ap.px, 0.72, c.z + 0.75);
      stickMesh.position.copy(parkPos);
      scene.add(stickMesh);
      sticks.set(ap.page, {
        page: ap.page,
        mesh: stickMesh,
        targetPos: parkPos.clone(),
        parkPos
      });
    }

    const faultBeacon = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.7
    });
    const beaconSphere = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), faultBeacon);
    beaconSphere.position.set(c.x + 4.6, 2.2, c.z - 4.4);
    scene.add(beaconSphere);

    const memWallMat = this.addNorthWallScreen(scene, c.x, c.z, 12, 0x10b981);
    const memController = new MemoryLabController(
      { slotPositions, sticks, faultBeacon, wallMat: memWallMat },
      () => {
        ctx.completeObjective('os_mission_memory', 'mem_load_frame');
        ctx.completeObjective('os_mission_memory', 'mem_run_lru');
      }
    );
    this.labControllers.push(memController);

    const consoleMesh = this.hw.buildTerminalConsole(0x10b981, 'MMU & TLB CONSOLE', 'Paging & Replacement');
    consoleMesh.position.set(c.x, 0.24, c.z - 4.4);
    scene.add(consoleMesh);
    physics.addStaticBox({ id: 'mem_term_col', x: c.x, y: 0.9, z: c.z - 4.4, hx: 0.65, hy: 0.8, hz: 0.45 });
    interactables.register({
      id: 'memory_terminal',
      label: 'Operate MMU & Paging Console',
      kind: 'terminal',
      mesh: consoleMesh,
      priority: 3,
      onInteract: () => ctx.openInWorldLab(memController)
    });

    const sign = this.hw.makeBadgeSprite('MEMORY MANAGEMENT LAB', '#6ee7b7', 3.0);
    sign.position.set(c.x, 3.85, c.z + 6.35);
    scene.add(sign);
  }

  private async buildDeadlockLab(
    ctx: SubjectWorldContext,
    c: { x: number; z: number },
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null
  ): Promise<void> {
    this.buildEnclosedRoom(ctx, 'dl', c.x, c.z, 16, 14, 'west', 0x8b5cf6, concreteTex, brickTex, roofTex);
    const { scene, physics, interactables } = ctx;

    const nodes = [
      { id: 'T1', label: 'T1 (Holds R_A, Waits R_B)', x: c.x - 3.2, z: c.z + 1.8 },
      { id: 'T2', label: 'T2 (Holds R_B, Waits R_C)', x: c.x + 3.2, z: c.z + 1.8 },
      { id: 'T3', label: 'T3 (Holds R_C, Waits R_A)', x: c.x, z: c.z - 2.6 }
    ];
    const beams: THREE.Mesh[] = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const next = nodes[(i + 1) % nodes.length];
      const station = this.hw.buildDeskAndComputer(n.id, [n.label.slice(0, 22)]);
      station.position.set(n.x, 0.24, n.z);
      scene.add(station);
      physics.addStaticBox({ id: `dl_ws_${n.id}`, x: n.x, y: 0.8, z: n.z, hx: 0.85, hy: 0.7, hz: 0.5 });

      interactables.register({
        id: `dl_pillar_${n.id}`,
        label: `Inspect Workstation ${n.id}`,
        kind: 'inspect',
        mesh: station,
        inspectText: `${n.label} — Circular Wait Node.`,
        onInteract: () => {
          ctx.completeObjective('os_mission_deadlock', 'dl_inspect_pillars');
          ctx.showNotification('Dependency Inspected', n.label, 'info');
        }
      });

      const p1 = new THREE.Vector3(n.x, 1.8, n.z);
      const p2 = new THREE.Vector3(next.x, 1.8, next.z);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, p1.distanceTo(p2), 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.85 })
      );
      beam.position.copy(p1).lerp(p2, 0.5);
      beam.lookAt(p2);
      beam.rotateX(Math.PI / 2);
      scene.add(beam);
      beams.push(beam);
    }

    let broken = false;
    const valve = this.hw.buildLockValve(0xef4444);
    valve.root.position.set(c.x - 4.2, 0.24, c.z + 4.4);
    const vLbl = this.hw.makeBadgeSprite('Break Circular Wait', '#fca5a5', 1.4);
    vLbl.position.y = 1.65;
    valve.root.add(vLbl);
    scene.add(valve.root);
    physics.addStaticCylinder('dl_breaker_col', c.x - 4.2, 0.8, c.z + 4.4, 0.6, 0.45);
    interactables.register({
      id: 'dl_lock_breaker',
      label: 'Turn Lock-Breaker Valve',
      kind: 'switch',
      mesh: valve.root,
      priority: 2,
      onInteract: () => {
        broken = !broken;
        valve.wheel.rotation.y += Math.PI / 2;
        const col = broken ? 0x22c55e : 0xef4444;
        valve.indicator.color.setHex(col);
        valve.indicator.emissive.setHex(col);
        for (const b of beams) {
          (b.material as THREE.MeshStandardMaterial).color.setHex(col);
          (b.material as THREE.MeshStandardMaterial).emissive.setHex(col);
        }
        if (broken) {
          ctx.completeObjective('os_mission_deadlock', 'dl_inspect_pillars');
          ctx.completeObjective('os_mission_deadlock', 'dl_flip_breaker');
          ctx.showNotification('Circular Wait Broken', 'Conduits cleared. Verify safe sequence on Banker Console.', 'success');
        }
      }
    });

    const dlWallMat = this.addNorthWallScreen(scene, c.x, c.z, 14, 0x8b5cf6);
    const dlController = new DeadlockLabController(
      {
        beams,
        valveWheel: valve.wheel,
        valveIndicator: valve.indicator,
        wallMat: dlWallMat
      },
      () => {
        ctx.completeObjective('os_mission_deadlock', 'dl_inspect_pillars');
        ctx.completeObjective('os_mission_deadlock', 'dl_flip_breaker');
        ctx.completeObjective('os_mission_deadlock', 'dl_verify_banker');
      }
    );
    this.labControllers.push(dlController);

    const term = this.hw.buildTerminalConsole(0x8b5cf6, 'DEADLOCK CONSOLE', "Banker's Algorithm");
    term.position.set(c.x + 4.8, 0.24, c.z - 4.4);
    scene.add(term);
    physics.addStaticBox({ id: 'dl_term_col', x: c.x + 4.8, y: 0.9, z: c.z - 4.4, hx: 0.65, hy: 0.8, hz: 0.45 });
    interactables.register({
      id: 'deadlock_terminal',
      label: "Operate Deadlock & Banker's Console",
      kind: 'terminal',
      mesh: term,
      priority: 3,
      onInteract: () => ctx.openInWorldLab(dlController)
    });

    const sign = this.hw.makeBadgeSprite('DEADLOCK LAB', '#c4b5fd', 3.0);
    sign.position.set(c.x - 8.35, 3.85, c.z);
    scene.add(sign);
  }

  private async buildSynchronizationLab(
    ctx: SubjectWorldContext,
    c: { x: number; z: number },
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null,
    _metalTex: THREE.Texture | null
  ): Promise<void> {
    this.buildEnclosedRoom(ctx, 'sync', c.x, c.z, 14, 12, 'west', 0x0ea5e9, concreteTex, brickTex, roofTex);
    const { scene, physics, interactables, assets, animations } = ctx;

    const crate = await assets.instantiateModel('assets/models/BoxAnimated.glb');
    if (crate) {
      crate.root.position.set(c.x + 2, 0.9, c.z - 2.5);
      crate.root.scale.setScalar(0.7);
      scene.add(crate.root);
      animations.registerMixer(crate.root, crate.animations, 0);
    }

    const valve = this.hw.buildLockValve(0xef4444);
    valve.root.position.set(c.x - 2.5, 0.24, c.z - 2.5);
    const lbl = this.hw.makeBadgeSprite('Mutex Gate', '#7dd3fc', 1.2);
    lbl.position.y = 1.65;
    valve.root.add(lbl);
    scene.add(valve.root);
    physics.addStaticCylinder('sync_switch_col', c.x - 2.5, 0.8, c.z - 2.5, 0.6, 0.45);
    interactables.register({
      id: 'sync_mutex_switch',
      label: 'Engage Mutex Gate Valve',
      kind: 'switch',
      mesh: valve.root,
      onInteract: () => {
        valve.wheel.rotation.y += Math.PI / 2;
        valve.indicator.color.setHex(0x22c55e);
        valve.indicator.emissive.setHex(0x22c55e);
        ctx.completeObjective('os_mission_sync', 'sync_engage_mutex');
        ctx.showNotification('Mutex Engaged', 'Critical section locked. Verify zero race errors at Sync Console.', 'success');
      }
    });

    const threadA = this.hw.buildProcessCapsule('Thread-A', 12, 0x38bdf8);
    threadA.position.set(c.x - 3.6, 0.7, c.z);
    scene.add(threadA);

    const threadB = this.hw.buildProcessCapsule('Thread-B', 12, 0xa855f7);
    threadB.position.set(c.x + 3.6, 0.7, c.z);
    scene.add(threadB);

    const mutexGate = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.16, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.45 })
    );
    mutexGate.position.set(c.x, 1.45, c.z);
    scene.add(mutexGate);

    const syncWallMat = this.addNorthWallScreen(scene, c.x, c.z, 12, 0x0ea5e9);
    const syncController = new SyncLabController(
      {
        threadA,
        threadB,
        mutexGate,
        gateIndicator: valve.indicator,
        wallMat: syncWallMat,
        centerPos: new THREE.Vector3(c.x, 0.7, c.z)
      },
      () => {
        ctx.completeObjective('os_mission_sync', 'sync_engage_mutex');
        ctx.completeObjective('os_mission_sync', 'sync_zero_races');
      }
    );
    this.labControllers.push(syncController);

    const term = this.hw.buildTerminalConsole(0x0ea5e9, 'SYNC CONSOLE', 'Mutex & Semaphores');
    term.position.set(c.x + 3.5, 0.24, c.z + 2.5);
    term.rotation.y = Math.PI;
    scene.add(term);
    physics.addStaticBox({ id: 'sync_term_col', x: c.x + 3.5, y: 0.9, z: c.z + 2.5, hx: 0.65, hy: 0.8, hz: 0.45 });
    interactables.register({
      id: 'sync_terminal',
      label: 'Operate Synchronization Console',
      kind: 'terminal',
      mesh: term,
      priority: 3,
      onInteract: () => ctx.openInWorldLab(syncController)
    });

    const sign = this.hw.makeBadgeSprite('PROCESS SYNCHRONIZATION LAB', '#38bdf8', 3.2);
    sign.position.set(c.x - 7.35, 3.85, c.z);
    scene.add(sign);
  }

  private async buildFileSystemLab(
    ctx: SubjectWorldContext,
    c: { x: number; z: number },
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null
  ): Promise<void> {
    this.buildEnclosedRoom(ctx, 'fs', c.x, c.z, 14, 12, 'west', 0xf59e0b, concreteTex, brickTex, roofTex);
    const { scene, physics, interactables } = ctx;

    // 16 Storage Block Bays (4x4 rack array) wired to FileSystemLabController
    const blockMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const bx = c.x - 2.4 + (i % 4) * 1.4;
      const bz = c.z - 2.4 + Math.floor(i / 4) * 1.4;
      const cartridge = this.hw.buildFileCartridge(`B${i}`, i < 6 ? 0xf59e0b : 0x334155);
      cartridge.position.set(bx, 0.72, bz);
      scene.add(cartridge);
      blockMeshes.push(cartridge.children[0] as THREE.Mesh);
    }

    const fsWallMat = this.addNorthWallScreen(scene, c.x, c.z, 12, 0xf59e0b);
    const fsController = new FileSystemLabController(
      { blockMeshes, wallMat: fsWallMat },
      () => {
        ctx.completeObjective('os_mission_filesystem', 'fs_inspect_inode');
        ctx.completeObjective('os_mission_filesystem', 'fs_compare_alloc');
      }
    );
    this.labControllers.push(fsController);

    const inodeRack = this.hw.buildServerRack(0xf59e0b);
    inodeRack.position.set(c.x - 4.8, 0.24, c.z - 3.2);
    scene.add(inodeRack);
    physics.addStaticBox({ id: 'fs_inode_col', x: c.x - 4.8, y: 1.2, z: c.z - 3.2, hx: 0.55, hy: 1.2, hz: 0.5 });
    interactables.register({
      id: 'fs_inode_rack',
      label: 'Inspect Inode Metadata Rack',
      kind: 'inspect',
      mesh: inodeRack,
      inspectText: 'Inodes store permissions, size, and block pointers separate from file names.',
      onInteract: () => {
        ctx.completeObjective('os_mission_filesystem', 'fs_inspect_inode');
        ctx.showNotification('Inode Rack Inspected', 'Inode metadata links directory paths to disk blocks.', 'info');
      }
    });

    const term = this.hw.buildTerminalConsole(0xf59e0b, 'STORAGE CONSOLE', 'Inodes & Allocation');
    term.position.set(c.x + 4.4, 0.24, c.z);
    term.rotation.y = -Math.PI / 2;
    scene.add(term);
    physics.addStaticBox({ id: 'fs_term_col', x: c.x + 4.4, y: 0.9, z: c.z, hx: 0.55, hy: 0.8, hz: 0.65 });
    interactables.register({
      id: 'filesystem_terminal',
      label: 'Operate File System Storage Console',
      kind: 'terminal',
      mesh: term,
      priority: 3,
      onInteract: () => ctx.openInWorldLab(fsController)
    });

    const sign = this.hw.makeBadgeSprite('FILE SYSTEM LAB', '#fcd34d', 3.0);
    sign.position.set(c.x - 7.35, 3.85, c.z);
    scene.add(sign);
  }

  private async buildDiskSchedulingLab(
    ctx: SubjectWorldContext,
    c: { x: number; z: number },
    concreteTex: THREE.Texture | null,
    brickTex: THREE.Texture | null,
    roofTex: THREE.Texture | null,
    metalTex: THREE.Texture | null
  ): Promise<void> {
    this.buildEnclosedRoom(ctx, 'disk', c.x, c.z, 14, 12, 'east', 0xf43f5e, concreteTex, brickTex, roofTex);
    const { scene, physics, interactables } = ctx;

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.4, 0.24, 32),
      new THREE.MeshStandardMaterial({
        color: metalTex ? 0x94a3b8 : 0x64748b,
        map: metalTex ?? undefined,
        metalness: 0.8,
        roughness: 0.25
      })
    );
    platter.position.set(c.x - 1.0, 0.45, c.z);
    scene.add(platter);

    const armPivot = new THREE.Group();
    armPivot.position.set(c.x - 4.8, 0.8, c.z);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.14, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x9d174d })
    );
    arm.position.set(1.9, 0, 0);
    armPivot.add(arm);
    scene.add(armPivot);

    // Glowing Track Request Pins on platter [14, 37, 65, 67, 98, 122, 124, 183]
    const requestPins: Array<{ cylinder: number; mat: THREE.MeshStandardMaterial }> = [];
    const reqCylinders = [14, 37, 65, 67, 98, 122, 124, 183];
    for (let idx = 0; idx < reqCylinders.length; idx++) {
      const cyl = reqCylinders[idx];
      const radius = 0.75 + (cyl / 199) * 2.35;
      const ang = -0.35 + (idx - 3.5) * 0.14;
      const pinMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.75
      });
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10), pinMat);
      pin.position.set(c.x - 1.0 + Math.cos(ang) * radius, 0.68, c.z + Math.sin(ang) * radius);
      scene.add(pin);
      requestPins.push({ cylinder: cyl, mat: pinMat });
    }

    const diskWallMat = this.addNorthWallScreen(scene, c.x, c.z, 12, 0xf43f5e);
    const diskController = new DiskLabController(
      { platter, armPivot, requestPins, wallMat: diskWallMat },
      () => {
        ctx.completeObjective('os_mission_disk', 'disk_calibrate');
        ctx.completeObjective('os_mission_disk', 'disk_run_sstf');
      }
    );
    this.labControllers.push(diskController);

    const valve = this.hw.buildLockValve(0xec4899);
    valve.root.position.set(c.x + 3.2, 0.24, c.z - 3.2);
    scene.add(valve.root);
    physics.addStaticCylinder('disk_cal_col', c.x + 3.2, 0.8, c.z - 3.2, 0.6, 0.45);
    interactables.register({
      id: 'disk_calib_switch',
      label: 'Calibrate Disk Actuator',
      kind: 'switch',
      mesh: valve.root,
      onInteract: () => {
        valve.wheel.rotation.y += Math.PI / 2;
        ctx.completeObjective('os_mission_disk', 'disk_calibrate');
        ctx.showNotification('Actuator Calibrated', 'Disk head ready at cylinder 53. Open Disk Console.', 'success');
      }
    });

    const term = this.hw.buildTerminalConsole(0xf43f5e, 'DISK CONSOLE', 'FCFS, SSTF, SCAN & LOOK');
    term.position.set(c.x + 3.2, 0.24, c.z + 3.2);
    term.rotation.y = Math.PI;
    scene.add(term);
    physics.addStaticBox({ id: 'disk_term_col', x: c.x + 3.2, y: 0.9, z: c.z + 3.2, hx: 0.65, hy: 0.8, hz: 0.45 });
    interactables.register({
      id: 'disk_terminal',
      label: 'Operate Disk Scheduling Console',
      kind: 'terminal',
      mesh: term,
      priority: 3,
      onInteract: () => ctx.openInWorldLab(diskController)
    });

    const sign = this.hw.makeBadgeSprite('DISK SCHEDULING LAB', '#f9a8d4', 3.0);
    sign.position.set(c.x + 7.35, 3.85, c.z);
    scene.add(sign);
  }

  private async spawnNpcs(ctx: SubjectWorldContext): Promise<void> {
    for (const npc of OS_NPCS) {
      const isWalkingProf = npc.id === 'npc_prof_turing';
      const startState = isWalkingProf ? this.professorPatrol.getState() : null;
      const startX = startState ? startState.x : npc.position.x;
      const startZ = startState ? startState.z : npc.position.z;

      const group = new THREE.Group();
      group.position.set(startX, npc.position.y, startZ);

      const loaded = await ctx.assets.instantiateModel('assets/models/CesiumMan.glb');
      let mixer: THREE.AnimationMixer | null = null;
      if (loaded) {
        loaded.root.scale.setScalar(1.05);
        group.add(loaded.root);
        mixer = ctx.animations.registerMixer(loaded.root, loaded.animations, 0);
        if (mixer) {
          mixer.timeScale = isWalkingProf ? 1.0 : 0.25;
        }
      } else {
        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.4, 1.0, 6, 12),
          new THREE.MeshStandardMaterial({ color: npc.tintHex })
        );
        body.position.y = 1.0;
        group.add(body);
      }

      const tag = this.hw.makeBadgeSprite(`${npc.name}\n${npc.role}`, '#fef08a', 2.1);
      tag.position.set(0, 2.2, 0);
      tag.visible = false;
      group.add(tag);
      this.npcNameplates.push({
        anchor: group,
        sprite: tag
      });

      ctx.scene.add(group);
      if (isWalkingProf) {
        ctx.physics.addKinematicCylinder(`npc_col_${npc.id}`, startX, 1.0, startZ, 1.0, 0.55);
        this.professorGroup = group;
        this.professorMixer = mixer;
      } else {
        ctx.physics.addStaticCylinder(`npc_col_${npc.id}`, startX, 1.0, startZ, 1.0, 0.55);
      }

      const config: InteractableConfig = {
        id: npc.id,
        label: isWalkingProf
          ? `Talk to ${npc.name} (${startState!.currentWaypoint.districtTitle})`
          : `Talk to ${npc.name}`,
        kind: 'npc',
        mesh: group,
        priority: 3,
        inspectText: `${npc.name} — ${npc.role}`,
        onInteract: () => {
          if (isWalkingProf) {
            ctx.completeObjective('os_mission_cpu', 'cpu_talk_prof');
            this.professorPatrol.setDialogueOpen(true);
            const wp = this.professorPatrol.getState().currentWaypoint;
            ctx.openNpcDialogue(npc.id, {
              districtTitle: wp.districtTitle,
              moduleId: wp.moduleId,
              labTeachings: wp.labTeachings
            });
          } else {
            ctx.openNpcDialogue(npc.id);
          }
        }
      };
      if (isWalkingProf) {
        this.professorInteractable = config;
      }
      ctx.interactables.register(config);
    }
  }

  setProfessorDialogueActive(active: boolean): void {
    this.professorPatrol.setDialogueOpen(active);
  }

  getProfessorPatrolState() {
    return this.professorPatrol.getState();
  }

  getLabControllers(): ILabController[] {
    return this.labControllers;
  }

  getLabController(labId: string): ILabController | undefined {
    return this.labControllers.find((c) => c.labId === labId);
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    for (const fn of this.animUpdaters) {
      fn(dt, elapsed);
    }

    if (!this.ctx) return;

    // Sync dynamic pickup hardware when resting on pedestals/floors
    for (const prop of this.syncDynamicProps) {
      const dyn = this.ctx.physics.getDynamicBody(prop.bodyId);
      if (dyn && dyn.body.gravityScale() > 0.1) {
        const t = dyn.body.translation();
        prop.mesh.position.set(t.x, t.y, t.z);
        const r = dyn.body.rotation();
        prop.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      }
    }

    // Update Walking Campus Guide Professor patrol, animation, collider & district awareness
    if (this.professorGroup) {
      this.professorPatrol.update(dt, playerPos.x, playerPos.z);
      const pState = this.professorPatrol.getState();
      this.professorGroup.position.set(pState.x, 0, pState.z);
      this.professorGroup.rotation.y = pState.yaw;
      this.ctx.physics.moveKinematicBody('npc_col_npc_prof_turing', pState.x, 1.0, pState.z);
      if (this.professorMixer) {
        this.professorMixer.timeScale = pState.animState === 'WALKING' ? 1.05 : 0.15;
      }
      if (this.professorInteractable) {
        this.professorInteractable.label = `Talk to OS Professor (Near ${pState.currentWaypoint.districtTitle})`;
      }
    }

    // Distance-gated NPC nameplates (< 9m)
    for (const np of this.npcNameplates) {
      const dist = playerPos.distanceTo(np.anchor.position);
      if (dist < 9) {
        np.sprite.visible = true;
        (np.sprite.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.clamp((9 - dist) / 3.0, 0.2, 1);
      } else {
        np.sprite.visible = false;
      }
    }

    // Zone proximity detection (emit only on actual transition)
    let closestZone = CAMPUS_ZONES[0];
    let bestDist = Infinity;
    for (const z of CAMPUS_ZONES) {
      const d = Math.hypot(playerPos.x - z.coordinates.x, playerPos.z - z.coordinates.z);
      if (d < bestDist) {
        bestDist = d;
        closestZone = z;
      }
    }
    if (bestDist < 12 && closestZone.zoneId !== this.lastReportedZoneId) {
      this.lastReportedZoneId = closestZone.zoneId;
      this.ctx.eventBus.emit('zone:entered', { zoneId: closestZone.zoneId, title: closestZone.title });
    }
  }

  dispose(): void {
    for (const c of this.labControllers) c.dispose();
    this.labControllers = [];
    this.animUpdaters = [];
    this.syncDynamicProps = [];
    this.npcNameplates = [];
    this.professorGroup = null;
    this.professorMixer = null;
    this.professorInteractable = null;
    this.ctx = null;
  }
}
