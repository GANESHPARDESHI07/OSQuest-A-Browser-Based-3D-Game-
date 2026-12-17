import * as THREE from 'three';
import { SubjectWorldContext } from '../../subjects/contracts/SubjectModule';
import { OsHardwareLibrary } from '../../subjects/operating-systems/assets/OsHardwareModels';
import { CpuCapsuleBinding, CpuLabController, CpuLabRig } from './CpuLabController';

/**
 * Builds the Reference 3D CPU Scheduling Laboratory interior and returns a wired CpuLabController.
 */
export async function buildCpuSchedulingLab(
  ctx: SubjectWorldContext,
  hw: OsHardwareLibrary,
  center: { x: number; z: number },
  concreteTex: THREE.Texture | null,
  brickTex: THREE.Texture | null,
  roofTex: THREE.Texture | null,
  onOpenLabBar: (controller: CpuLabController) => void
): Promise<{
  controller: CpuLabController;
  dynamicProps: Array<{ bodyId: string; mesh: THREE.Object3D }>;
  doorAnim: (dt: number) => void;
}> {
  const { scene, physics, interactables, assets } = ctx;
  const cx = center.x;
  const cz = center.z;
  const w = 16;
  const d = 14;
  const dynamicProps: Array<{ bodyId: string; mesh: THREE.Object3D }> = [];

  // 1. Enclosed Architectural Shell (Floor, Brick/Glass Walls, Roof, Swinging Door)
  const floorMat = new THREE.MeshStandardMaterial({
    color: concreteTex ? 0xdbeafe : 0x334155,
    map: concreteTex ?? undefined,
    roughness: 0.8
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: brickTex ? 0xf59e0b : 0x9a3412,
    map: brickTex ?? undefined,
    roughness: 0.72
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofTex ? 0xffffff : 0x475569,
    map: roofTex ?? undefined,
    roughness: 0.68
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.3
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), floorMat);
  floor.position.set(cx, 0.12, cz);
  floor.receiveShadow = true;
  scene.add(floor);

  const addWall = (id: string, x: number, y: number, z: number, bw: number, bh: number, bd: number, mat: THREE.Material = wallMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    physics.addStaticBox({ id, x, y, z, hx: bw / 2, hy: bh / 2, hz: bd / 2 });
  };

  // North, West, South walls + East wall facing courtyard with doorway & windows
  addWall('cpu_w_n', cx, 2.2, cz - d / 2, w, 4.4, 0.45);
  addWall('cpu_w_w', cx - w / 2, 2.2, cz, 0.45, 4.4, d);
  addWall('cpu_w_s', cx, 2.2, cz + d / 2, w, 4.4, 0.45);
  // East wall with center doorway (z = cz - 1.5 .. cz + 1.5)
  addWall('cpu_w_en', cx + w / 2, 2.2, cz - 4.25, 0.45, 4.4, 5.5);
  addWall('cpu_w_es', cx + w / 2, 2.2, cz + 4.25, 0.45, 4.4, 5.5);
  addWall('cpu_w_etop', cx + w / 2, 3.9, cz, 0.45, 1.0, 3.0);

  // Window bays on south wall
  const winPane = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 0.12), glassMat);
  winPane.position.set(cx, 2.3, cz + d / 2);
  scene.add(winPane);

  // Pitched roof with overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.35, d + 1.2), roofMat);
  roof.position.set(cx, 4.55, cz);
  roof.castShadow = true;
  scene.add(roof);

  // Warm interior ceiling light
  const roomLight = new THREE.PointLight(0xe0f2fe, 2.0, 18);
  roomLight.position.set(cx, 4.0, cz);
  scene.add(roomLight);

  // Interactive Swinging Lab Door on East entrance
  const doorPivot = new THREE.Group();
  doorPivot.position.set(cx + w / 2, 0, cz - 1.45);
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 3.3, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.45 })
  );
  doorMesh.position.set(0, 1.65, 1.4);
  doorMesh.castShadow = true;
  doorPivot.add(doorMesh);
  scene.add(doorPivot);
  let doorOpen = false;
  physics.addStaticBox({ id: 'cpu_door_col', x: cx + w / 2, y: 1.65, z: cz, hx: 0.2, hy: 1.65, hz: 1.45 });

  interactables.register({
    id: 'cpu_arena_door',
    label: 'CPU Scheduling Lab Door',
    kind: 'door',
    mesh: doorPivot,
    inspectText: 'Entrance to the CPU Scheduling Laboratory.',
    onInteract: () => {
      doorOpen = !doorOpen;
      if (doorOpen) {
        physics.removeStaticCollider('cpu_door_col');
        ctx.completeObjective('os_mission_cpu', 'cpu_talk_prof');
      } else {
        physics.addStaticBox({ id: 'cpu_door_col', x: cx + w / 2, y: 1.65, z: cz, hx: 0.2, hy: 1.65, hz: 1.45 });
      }
    }
  });

  // 2. Interior Furniture (Poly Haven Desks/Chairs + Hardware Workstation)
  const deskModel = await assets.instantiateModel('assets/models/metal_office_desk/metal_office_desk_1k.gltf');
  if (deskModel) {
    deskModel.root.position.set(cx + 4.5, 0.24, cz - 4.5);
    scene.add(deskModel.root);
    physics.addStaticBox({ id: 'cpu_desk_col', x: cx + 4.5, y: 0.7, z: cz - 4.5, hx: 0.9, hy: 0.5, hz: 0.5 });
  }
  const chairModel = await assets.instantiateModel('assets/models/SchoolChair_01/SchoolChair_01_1k.gltf');
  if (chairModel) {
    chairModel.root.position.set(cx + 4.5, 0.24, cz - 3.4);
    chairModel.root.rotation.y = Math.PI;
    scene.add(chairModel.root);
  }

  // Process Terminal workstation
  const procTerm = hw.buildDeskAndComputer('PROCESS MONITOR', ['Processes: P1, P2, P3, P4', 'Arrival: t = 0 ms']);
  procTerm.position.set(cx - 5.2, 0.24, cz + 4.4);
  procTerm.rotation.y = Math.PI;
  scene.add(procTerm);
  physics.addStaticBox({ id: 'cpu_proc_term_col', x: cx - 5.2, y: 0.8, z: cz + 4.4, hx: 0.85, hy: 0.7, hz: 0.5 });

  // 3. Physical CPU Execution Workstation (Center-West)
  const cpuMachine = hw.buildCpuWorkstation();
  cpuMachine.root.position.set(cx - 1.2, 0.24, cz - 3.2);
  scene.add(cpuMachine.root);
  physics.addStaticBox({ id: 'cpu_machine_col', x: cx - 1.2, y: 0.9, z: cz - 3.2, hx: 1.3, hy: 0.9, hz: 1.3 });

  const ctxFlashMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25
  });
  const ctxRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 24), ctxFlashMat);
  ctxRing.rotation.x = Math.PI / 2;
  ctxRing.position.set(cx - 1.2, 0.35, cz - 3.2);
  scene.add(ctxRing);

  // 4. Live 3D Gantt Wall Monitor on North Wall
  const ganttWallMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ganttScreen = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.7), ganttWallMat);
  ganttScreen.position.set(cx - 1.2, 2.55, cz - d / 2 + 0.32);
  scene.add(ganttScreen);

  // 5. Ready Queue Pedestals (4 slots) & Waiting/I-O Bay
  const slotPositions: THREE.Vector3[] = [];
  const placedManual = new Set<string>();
  for (let i = 0; i < 4; i++) {
    const sx = cx - 4.8 + i * 2.2;
    const sz = cz + 0.8;
    slotPositions.push(new THREE.Vector3(sx, 1.05, sz));
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.68, 0.62, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x0f172a, roughness: 0.45 })
    );
    ped.position.set(sx, 0.55, sz);
    const lbl = hw.makeBadgeSprite(`Ready #${i + 1}`, '#93c5fd', 1.2);
    lbl.position.y = 0.85;
    ped.add(lbl);
    scene.add(ped);
    physics.addStaticCylinder(`cpu_slot_col_${i}`, sx, 0.55, sz, 0.32, 0.65);

    interactables.register({
      id: `cpu_ready_slot_${i}`,
      label: `Ready Queue Slot ${i + 1}`,
      kind: 'slot',
      mesh: ped,
      onPlaceItem: (itemId) => {
        if (!/^P[1-4]$/.test(itemId)) return false;
        placedManual.add(itemId);
        (ped.material as THREE.MeshStandardMaterial).emissive.setHex(0x166534);
        ctx.showNotification('Process Queued', `${itemId} installed into Ready Slot ${i + 1} (${placedManual.size}/4).`, 'success');
        if (placedManual.size >= 2) {
          ctx.completeObjective('os_mission_cpu', 'cpu_collect_procs');
        }
        return true;
      }
    });
  }

  // Waiting / I-O Device Bay
  const ioRack = hw.buildServerRack(0xf59e0b);
  ioRack.position.set(cx - 5.6, 0.24, cz - 3.2);
  const ioLbl = hw.makeBadgeSprite('I/O & Waiting Bay', '#fbbf24', 1.5);
  ioLbl.position.y = 2.65;
  ioRack.add(ioLbl);
  scene.add(ioRack);
  physics.addStaticBox({ id: 'cpu_io_col', x: cx - 5.6, y: 1.2, z: cz - 3.2, hx: 0.55, hy: 1.2, hz: 0.5 });

  // Completed Output Tray
  const doneTray = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.3, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })
  );
  doneTray.position.set(cx + 3.4, 0.38, cz - 2.6);
  const doneLbl = hw.makeBadgeSprite('Completed Bay', '#86efac', 1.4);
  doneLbl.position.y = 0.7;
  doneTray.add(doneLbl);
  scene.add(doneTray);

  // 6. 4 Physical Process Capsules (P1=8ms, P2=2ms, P3=5ms, P4=1ms)
  const procSpecs = [
    { id: 'P1', burst: 8, color: 0xef4444, idx: 0 },
    { id: 'P2', burst: 2, color: 0x22c55e, idx: 1 },
    { id: 'P3', burst: 5, color: 0xeab308, idx: 2 },
    { id: 'P4', burst: 1, color: 0x3b82f6, idx: 3 }
  ];
  const capsules = new Map<string, CpuCapsuleBinding>();
  for (const p of procSpecs) {
    const startPos = new THREE.Vector3(cx - 4.8 + p.idx * 2.2, 1.05, cz + 3.4);
    const capsule = hw.buildProcessCapsule(p.id, p.burst, p.color);
    capsule.position.copy(startPos);
    scene.add(capsule);

    const bodyId = `proc_cube_${p.id}`;
    physics.addDynamicBox(bodyId, startPos.x, startPos.y, startPos.z, 0.32, 0.42, 0.32, 1.4);
    dynamicProps.push({ bodyId, mesh: capsule });

    capsules.set(p.id, {
      id: p.id,
      mesh: capsule,
      targetPos: startPos.clone(),
      readyPos: slotPositions[p.idx].clone(),
      waitingPos: new THREE.Vector3(cx - 5.6, 1.05, cz - 1.5),
      cpuPos: new THREE.Vector3(cx - 1.2, 2.15, cz - 3.2),
      donePos: new THREE.Vector3(cx + 2.0 + p.idx * 0.9, 0.95, cz - 2.6)
    });

    interactables.register({
      id: bodyId,
      label: `Process Capsule ${p.id} (Burst: ${p.burst} ms)`,
      kind: 'pickup',
      pickupItemId: p.id,
      mesh: capsule,
      inspectText: `Process ${p.id}: Arrival=0ms, Burst=${p.burst}ms.`,
      onPickup: () => {
        ctx.showNotification('Process Picked Up', `Carry ${p.id} (${p.burst}ms) to a Ready Queue slot or operate the CPU Console.`, 'info');
        return true;
      }
    });
  }

  // 7. Wire CpuLabController & In-World Console + Physical Policy Levers
  const rig: CpuLabRig = {
    fanRotor: cpuMachine.fanRotor,
    coreGlow: cpuMachine.coreGlow,
    contextFlashMat: ctxFlashMat,
    ganttWallMat,
    capsules
  };

  const controller = new CpuLabController(rig, (algo, avgWait, isOptimalSjf) => {
    if (isOptimalSjf) {
      ctx.completeObjective('os_mission_cpu', 'cpu_verify_sim');
      ctx.showNotification(
        'Optimal CPU Schedule Verified!',
        `${algo} achieved ${avgWait.toFixed(2)} ms average waiting time.`,
        'success'
      );
    }
  });

  // Main CPU Control Console
  const consoleMesh = hw.buildTerminalConsole(0x38bdf8, 'CPU SCHEDULER', 'Operate 3D Machine');
  consoleMesh.position.set(cx + 2.8, 0.24, cz + 3.6);
  consoleMesh.rotation.y = Math.PI;
  scene.add(consoleMesh);
  physics.addStaticBox({ id: 'cpu_panel_col', x: cx + 2.8, y: 0.9, z: cz + 3.6, hx: 0.65, hy: 0.8, hz: 0.45 });

  interactables.register({
    id: 'cpu_control_panel',
    label: 'Operate CPU Scheduling Machine',
    kind: 'terminal',
    mesh: consoleMesh,
    priority: 3,
    inspectText: 'Opens compact 3D playback controls for FCFS, SJF, SRTF, Priority, and Round Robin.',
    onInteract: () => onOpenLabBar(controller)
  });

  // Physical Quick-Switch Policy Buttons right beside the console (FCFS / SJF / RR)
  const quickPolicies: Array<{ algo: 'FCFS' | 'SJF' | 'RR'; color: number; ox: number }> = [
    { algo: 'FCFS', color: 0xef4444, ox: 4.5 },
    { algo: 'SJF', color: 0x22c55e, ox: 5.5 },
    { algo: 'RR', color: 0x38bdf8, ox: 6.5 }
  ];
  for (const qp of quickPolicies) {
    const valve = hw.buildLockValve(qp.color);
    valve.root.position.set(cx + qp.ox, 0.24, cz + 3.6);
    const lbl = hw.makeBadgeSprite(qp.algo, '#ffffff', 0.9);
    lbl.position.y = 1.6;
    valve.root.add(lbl);
    scene.add(valve.root);
    physics.addStaticCylinder(`cpu_pol_${qp.algo}`, cx + qp.ox, 0.8, cz + 3.6, 0.6, 0.42);
    interactables.register({
      id: `cpu_switch_${qp.algo}`,
      label: `Run ${qp.algo} Policy on 3D Machine`,
      kind: 'switch',
      mesh: valve.root,
      onInteract: () => {
        valve.wheel.rotation.y += Math.PI / 2;
        controller.selectOption(qp.algo);
        onOpenLabBar(controller);
      }
    });
  }

  // Entrance sign
  const sign = hw.makeBadgeSprite('CPU SCHEDULING LAB', '#fbbf24', 3.0);
  sign.position.set(cx + w / 2 + 0.35, 3.85, cz);
  scene.add(sign);

  return {
    controller,
    dynamicProps,
    doorAnim: (dt: number) => {
      const target = doorOpen ? Math.PI / 2.1 : 0;
      doorPivot.rotation.y = THREE.MathUtils.lerp(doorPivot.rotation.y, target, 1 - Math.exp(-8 * dt));
    }
  };
}
