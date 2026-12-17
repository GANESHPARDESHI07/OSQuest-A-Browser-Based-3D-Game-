import * as THREE from 'three';
import { SubjectWorldContext, WorldLocationMeta } from '../../subjects/contracts/SubjectModule';
import { OsHardwareLibrary } from '../../subjects/operating-systems/assets/OsHardwareModels';

export const CAMPUS_ZONES: WorldLocationMeta[] = [
  {
    zoneId: 'kernel_hub',
    title: 'Main Campus',
    subtitle: 'Entrance, Reception, Academic Building, Server Room & Courtyard',
    coordinates: { x: 0, z: 20 },
    spawnPoint: { x: 0, y: 1.2, z: 34 },
    lockedByDefault: false
  },
  {
    zoneId: 'cpu_arena',
    title: 'CPU Scheduling Lab',
    subtitle: 'CPU Workstation, Ready/Waiting Queues & Live Gantt Wall',
    coordinates: { x: -22, z: -10 },
    spawnPoint: { x: -11, y: 1.2, z: -10 },
    lockedByDefault: false
  },
  {
    zoneId: 'memory_lab',
    title: 'Memory Management Lab',
    subtitle: 'RAM Racks, Page Frame Slots, TLB & MMU Workstation',
    coordinates: { x: 0, z: -26 },
    spawnPoint: { x: 0, y: 1.2, z: -16 },
    lockedByDefault: false
  },
  {
    zoneId: 'deadlock_dungeon',
    title: 'Deadlock Lab',
    subtitle: "Resource Workstations, Dependency Conduits & Banker's Console",
    coordinates: { x: 22, z: -10 },
    spawnPoint: { x: 11, y: 1.2, z: -10 },
    lockedByDefault: false
  },
  {
    zoneId: 'sync_factory',
    title: 'Process Synchronization Lab',
    subtitle: 'Mutex Gate, Semaphores & Concurrent Process Actors',
    coordinates: { x: 24, z: 12 },
    spawnPoint: { x: 13, y: 1.2, z: 12 },
    lockedByDefault: false
  },
  {
    zoneId: 'filesystem_underground',
    title: 'File System Lab',
    subtitle: 'Inode Cabinet, Directory Tree & 16 Storage Block Bays',
    coordinates: { x: 22, z: 30 },
    spawnPoint: { x: 11, y: 1.2, z: 30 },
    lockedByDefault: false
  },
  {
    zoneId: 'disk_facility',
    title: 'Disk Scheduling Lab',
    subtitle: 'Concentric Disk Platter, Track Requests & Seek Actuator Arm',
    coordinates: { x: -24, z: 12 },
    spawnPoint: { x: -13, y: 1.2, z: 12 },
    lockedByDefault: false
  }
];

/**
 * Constructs the compact 88x88m bounded Computer Science Campus:
 * - Main entrance, reception, academic hall, server room, professor office, research room
 * - Landscaped courtyard with benches, lamps, paved roads, and natural perimeter fence
 */
export async function buildCampusGroundAndAcademicHall(
  ctx: SubjectWorldContext,
  hw: OsHardwareLibrary
): Promise<{
  grassTex: THREE.Texture | null;
  concreteTex: THREE.Texture | null;
  brickTex: THREE.Texture | null;
  roofTex: THREE.Texture | null;
  metalTex: THREE.Texture | null;
}> {
  const { scene, physics, interactables, assets } = ctx;
  physics.addGroundPlane(50);

  const [grassTex, concreteTex, brickTex, roofTex, metalTex, cobbleTex, asphaltTex] = await Promise.all([
    assets.loadTexture('assets/textures/terrain_grass_diff_1k.jpg', 18, 18),
    assets.loadTexture('assets/textures/lab_concrete_diff_1k.jpg', 4, 4),
    assets.loadTexture('assets/textures/campus_brick_diff_1k.jpg', 3, 2),
    assets.loadTexture('assets/textures/roof_tiles_diff_1k.jpg', 4, 4),
    assets.loadTexture('assets/textures/tech_metal_diff_1k.jpg', 3, 3),
    assets.loadTexture('assets/textures/plaza_cobble_diff_1k.jpg', 6, 6),
    assets.loadTexture('assets/textures/campus_asphalt_diff_1k.jpg', 10, 10)
  ]);

  // 1. Compact 88x88 Campus Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(88, 88),
    new THREE.MeshStandardMaterial({
      color: grassTex ? 0xffffff : 0x1e5631,
      map: grassTex ?? undefined,
      roughness: 0.92
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Natural Perimeter Fence (Brick Pillars + Dark Metal Rails) at ±43m
  const fenceBrickMat = new THREE.MeshStandardMaterial({
    color: brickTex ? 0xffffff : 0x7c2d12,
    map: brickTex ?? undefined,
    roughness: 0.8
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  const fenceCoords: Array<[number, number, number, number]> = [
    [0, -43, 86, 0.5],
    [-43, 0, 0.5, 86],
    [43, 0, 0.5, 86],
    [-23, 43, 40, 0.5],
    [23, 43, 40, 0.5]
  ];
  fenceCoords.forEach(([fx, fz, fw, fd], idx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(fw, 2.2, fd), fenceBrickMat);
    wall.position.set(fx, 1.1, fz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    physics.addStaticBox({ id: `fence_${idx}`, x: fx, y: 1.1, z: fz, hx: fw / 2, hy: 1.1, hz: fd / 2 });
  });
  // Main Entrance Gate Arch at (0, 0, 42.5)
  for (const gx of [-3.2, 3.2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 1.1), fenceBrickMat);
    p.position.set(gx, 2.1, 42.5);
    p.castShadow = true;
    scene.add(p);
    physics.addStaticBox({ id: `gate_pil_${gx}`, x: gx, y: 2.1, z: 42.5, hx: 0.55, hy: 2.1, hz: 0.55 });
  }
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, 0.9), railMat);
  gateArch.position.set(0, 4.3, 42.5);
  const gateSign = hw.makeBadgeSprite('OSQUEST CS CAMPUS\nMain Entrance', '#38bdf8', 3.4);
  gateSign.position.set(0, 4.9, 42.5);
  scene.add(gateArch, gateSign);

  // 3. Paved Campus Roads & Central Cobblestone Courtyard
  const roadMat = new THREE.MeshStandardMaterial({
    color: asphaltTex ? 0xe2e8f0 : 0x334155,
    map: asphaltTex ?? undefined,
    roughness: 0.85
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    color: cobbleTex ? 0xf1f5f9 : 0x64748b,
    map: cobbleTex ?? undefined,
    roughness: 0.82
  });

  // North-South Entry Boulevard (z = -18 .. +42)
  const mainAve = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.05, 60), roadMat);
  mainAve.position.set(0, 0.025, 12);
  mainAve.receiveShadow = true;
  scene.add(mainAve);

  // East-West Cross Roads to Labs
  for (const rz of [-10, 12, 30]) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(36, 0.05, 4.0), roadMat);
    cross.position.set(0, 0.028, rz);
    cross.receiveShadow = true;
    scene.add(cross);
  }

  // Central Courtyard Plaza (0, 0, 2)
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.08, 32), cobbleMat);
  plaza.position.set(0, 0.04, 2);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // 4. Main Academic Building (Reception, Professor Office, Server & Research Room) at (0, 0, 20)
  const acadFloorMat = new THREE.MeshStandardMaterial({
    color: concreteTex ? 0xf8fafc : 0x475569,
    map: concreteTex ?? undefined,
    roughness: 0.78
  });
  const acadFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.22, 12), acadFloorMat);
  acadFloor.position.set(0, 0.11, 20);
  acadFloor.receiveShadow = true;
  scene.add(acadFloor);

  const acadRoof = new THREE.Mesh(
    new THREE.ConeGeometry(14.5, 2.8, 4),
    new THREE.MeshStandardMaterial({ color: roofTex ? 0xffffff : 0x9a3412, map: roofTex ?? undefined, roughness: 0.7 })
  );
  acadRoof.position.set(0, 5.6, 20);
  acadRoof.rotation.y = Math.PI / 4;
  acadRoof.castShadow = true;
  scene.add(acadRoof);

  // Academic Building Walls (South Entrance + North Exit to Courtyard + Side Windows)
  const addWall = (id: string, x: number, y: number, z: number, bw: number, bh: number, bd: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), fenceBrickMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    physics.addStaticBox({ id, x, y, z, hx: bw / 2, hy: bh / 2, hz: bd / 2 });
  };
  addWall('acad_w', -10, 2.1, 20, 0.45, 4.2, 12);
  addWall('acad_e', 10, 2.1, 20, 0.45, 4.2, 12);
  addWall('acad_sl', -6.2, 2.1, 26, 7.6, 4.2, 0.45);
  addWall('acad_sr', 6.2, 2.1, 26, 7.6, 4.2, 0.45);
  addWall('acad_nl', -6.2, 2.1, 14, 7.6, 4.2, 0.45);
  addWall('acad_nr', 6.2, 2.1, 14, 7.6, 4.2, 0.45);

  // Reception Desk & Chairs (Center-South)
  const [recepDesk, chair1, bench1, rack1] = await Promise.all([
    assets.instantiateModel('assets/models/metal_office_desk/metal_office_desk_1k.gltf'),
    assets.instantiateModel('assets/models/SchoolChair_01/SchoolChair_01_1k.gltf'),
    assets.instantiateModel('assets/models/painted_wooden_bench/painted_wooden_bench_1k.gltf'),
    assets.instantiateModel('assets/models/worn_metal_rack/worn_metal_rack_1k.gltf')
  ]);

  if (recepDesk) {
    recepDesk.root.position.set(-2.5, 0.22, 23);
    scene.add(recepDesk.root);
    physics.addStaticBox({ id: 'recep_desk_col', x: -2.5, y: 0.7, z: 23, hx: 0.9, hy: 0.5, hz: 0.5 });
  }
  if (chair1) {
    chair1.root.position.set(-2.5, 0.22, 22);
    scene.add(chair1.root);
  }

  // Professor Office (West interior)
  const profDesk = hw.buildDeskAndComputer('PROFESSOR OFFICE', ['OSQuest Lab Guide', 'Office Hours: Open']);
  profDesk.position.set(-7.5, 0.22, 18);
  profDesk.rotation.y = Math.PI / 2;
  scene.add(profDesk);
  physics.addStaticBox({ id: 'prof_desk_col', x: -7.5, y: 0.8, z: 18, hx: 0.6, hy: 0.7, hz: 0.9 });

  // Server & Networking Research Room (East interior)
  for (let i = 0; i < 3; i++) {
    const srv = hw.buildServerRack(i === 1 ? 0x22c55e : 0x38bdf8);
    srv.position.set(8.2, 0.22, 16.8 + i * 2.2);
    srv.rotation.y = -Math.PI / 2;
    scene.add(srv);
    physics.addStaticBox({ id: `acad_srv_${i}`, x: 8.2, y: 1.2, z: 16.8 + i * 2.2, hx: 0.55, hy: 1.2, hz: 0.55 });
  }
  if (rack1) {
    rack1.root.position.set(5.5, 0.22, 16);
    scene.add(rack1.root);
  }
  const router = hw.buildNetworkRouter();
  router.position.set(5.6, 0.22, 22);
  scene.add(router);
  physics.addStaticBox({ id: 'acad_router_col', x: 5.6, y: 0.7, z: 22, hx: 0.6, hy: 0.6, hz: 0.4 });

  // Mission Center & Learning Guide Terminals inside Academic Building
  const missionTerm = hw.buildTerminalConsole(0x2563eb, 'MISSION CENTER', 'View Active Quests');
  missionTerm.position.set(2.8, 0.22, 23.4);
  missionTerm.rotation.y = Math.PI;
  scene.add(missionTerm);
  physics.addStaticBox({ id: 'mission_board_col', x: 2.8, y: 0.9, z: 23.4, hx: 0.6, hy: 0.8, hz: 0.45 });
  interactables.register({
    id: 'hub_mission_board',
    label: 'Mission Center',
    kind: 'terminal',
    mesh: missionTerm,
    priority: 2,
    onInteract: () => ctx.openTerminal('journal')
  });

  const guideTerm = hw.buildTerminalConsole(0x10b981, 'CAMPUS MAP', 'View All 6 OS Labs');
  guideTerm.position.set(-6.5, 0.22, 23.4);
  guideTerm.rotation.y = Math.PI;
  scene.add(guideTerm);
  physics.addStaticBox({ id: 'guide_kiosk_col', x: -6.5, y: 0.9, z: 23.4, hx: 0.6, hy: 0.8, hz: 0.45 });
  interactables.register({
    id: 'hub_learning_guide',
    label: 'Learning Guide Terminal',
    kind: 'terminal',
    mesh: guideTerm,
    priority: 2,
    onInteract: () => ctx.openTerminal('guide')
  });

  const acadSign = hw.makeBadgeSprite('ACADEMIC CENTER & RECEPTION', '#93c5fd', 3.4);
  acadSign.position.set(0, 4.1, 26.3);
  scene.add(acadSign);

  // 5. Courtyard Benches & Low-Poly Lamp Posts (replacing high-poly Lantern_01!)
  if (bench1) {
    for (const [bx, bz, rot] of [
      [-5.5, 5, 0.6],
      [5.5, 5, -0.6],
      [-5.5, -1, -0.6],
      [5.5, -1, 0.6]
    ] as Array<[number, number, number]>) {
      const b = bench1.root.clone();
      b.position.set(bx, 0.05, bz);
      b.rotation.y = rot;
      scene.add(b);
      physics.addStaticBox({ id: `bench_${bx}_${bz}`, x: bx, y: 0.5, z: bz, hx: 0.9, hy: 0.45, hz: 0.45 });
    }
  } else {
    for (const [bx, bz] of [[-5.5, 5], [5.5, 5]]) {
      const b = hw.buildBench();
      b.position.set(bx, 0.05, bz);
      scene.add(b);
      physics.addStaticBox({ id: `bench_${bx}_${bz}`, x: bx, y: 0.5, z: bz, hx: 1.0, hy: 0.45, hz: 0.4 });
    }
  }

  for (const [lx, lz] of [[-6, 32], [6, 32], [-7, 9], [7, 9], [-7, -5], [7, -5]] as Array<[number, number]>) {
    const lamp = hw.buildLampPost();
    lamp.position.set(lx, 0, lz);
    scene.add(lamp);
    physics.addStaticCylinder(`lamp_col_${lx}_${lz}`, lx, 1.5, lz, 1.5, 0.22);
  }

  // 6. Instanced Perimeter Pine Tree Belt (low draw calls, framing the 88x88 campus naturally)
  const treeCoords: Array<[number, number]> = [
    [-38, -38], [-22, -38], [22, -38], [38, -38],
    [-38, -22], [38, -22], [-38, 0], [38, 0],
    [-38, 24], [38, 24], [-38, 38], [-14, 38], [14, 38], [38, 38]
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 2.4, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const leafGeo = new THREE.ConeGeometry(1.9, 4.0, 7);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeCoords.length);
  trunks.castShadow = true;
  leaves.castShadow = true;
  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz], i) => {
    dummy.position.set(tx, 1.2, tz);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 3.6, tz);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    physics.addStaticCylinder(`campus_tree_${i}`, tx, 1.5, tz, 1.5, 0.5);
  });
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  scene.add(trunks, leaves);

  return { grassTex, concreteTex, brickTex, roofTex, metalTex };
}
