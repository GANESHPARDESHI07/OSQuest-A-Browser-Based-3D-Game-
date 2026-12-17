import * as THREE from 'three';

export interface MonsterSpec {
  id: string;
  name: string;
  homeX: number;
  homeZ: number;
  bodyColor?: number;
  emissiveColor?: number;
  eyeColor?: number;
}

export interface MonsterRuntime {
  id: string;
  name: string;
  homeX: number;
  homeZ: number;
  bodyColor: number;
  emissiveColor: number;
  eyeColor: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  chasing: boolean;
  attackCooldown: number;
  respawnTimer: number;
  hitFlashTimer: number;
  attackAnimTimer: number;
  roamAngle: number;
  walkPhase: number;
  mesh?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  head?: THREE.Group;
  jaw?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  bodyMat?: THREE.MeshStandardMaterial;
}

export interface MonsterUpdateResult {
  damageDealt: number;
  attackerName: string | null;
  attackerPos: THREE.Vector3 | null;
  respawned: Array<{ id: string; name: string; position: THREE.Vector3 }>;
  nearestAliveDist: number;
  nearestAlivePos: THREE.Vector3 | null;
  anyChasing: boolean;
}

export const DEFAULT_MONSTERS: MonsterSpec[] = [
  { id: 'glitch_1', name: 'Deadlock Fiend', homeX: 14, homeZ: -2, bodyColor: 0x6b141a, emissiveColor: 0xdc2626, eyeColor: 0xfef08a },
  { id: 'glitch_2', name: 'Thrash Stalker', homeX: -14, homeZ: -2, bodyColor: 0x4c1d95, emissiveColor: 0xa855f7, eyeColor: 0x67e8f9 },
  { id: 'glitch_3', name: 'Page Fault Beast', homeX: 0, homeZ: -18, bodyColor: 0x14532d, emissiveColor: 0x22c55e, eyeColor: 0xfde047 },
  { id: 'glitch_4', name: 'Race Corruptor', homeX: 14, homeZ: 20, bodyColor: 0x7c2d12, emissiveColor: 0xf97316, eyeColor: 0xfef9c3 }
];

/**
 * Generates procedural monster-hide scales & glowing cyber-vein textures when running in a browser.
 */
function createMonsterSkinTextures(baseHex: number, veinHex: number): {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null };
  }
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (!cCtx || !bCtx) {
    return { map: null, bumpMap: null };
  }

  const baseColor = new THREE.Color(baseHex);
  const veinColor = new THREE.Color(veinHex);
  cCtx.fillStyle = `#${baseColor.getHexString()}`;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  // Overlapping reptilian/cyber-monster scales
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = col * 20 + (row % 2 === 0 ? 0 : 10);
      const cy = row * 20;
      const shade = 0.72 + ((row * 7 + col * 13) % 5) * 0.08;
      const r = Math.min(255, Math.floor(baseColor.r * 255 * shade));
      const g = Math.min(255, Math.floor(baseColor.g * 255 * shade));
      const b = Math.min(255, Math.floor(baseColor.b * 255 * shade));
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.beginPath();
      cCtx.arc(cx, cy, 11, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.strokeStyle = 'rgba(0,0,0,0.45)';
      cCtx.lineWidth = 1.5;
      cCtx.stroke();

      bCtx.fillStyle = '#b8b8b8';
      bCtx.beginPath();
      bCtx.arc(cx, cy, 9, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Glowing glitch veins
  cCtx.strokeStyle = `#${veinColor.getHexString()}`;
  cCtx.globalAlpha = 0.45;
  cCtx.lineWidth = 2.2;
  for (let i = 0; i < 10; i++) {
    cCtx.beginPath();
    let vx = (i * 37) % size;
    let vy = 0;
    cCtx.moveTo(vx, vy);
    for (let step = 0; step < 5; step++) {
      vx += ((step + i) % 2 === 0 ? 18 : -16);
      vy += size / 5;
      cCtx.lineTo(vx, vy);
    }
    cCtx.stroke();
  }
  cCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Manages roaming articulated 3D Glitch Monsters: idle roaming, player pursuit within
 * detection range, melee attacks, visible legs & face animations, and continuous respawning
 * once the player has unlocked the OS Blaster.
 */
export class MonsterSystem {
  public readonly monsters: MonsterRuntime[] = [];
  public readonly detectRange = 14.0;
  public readonly attackRange = 2.35;
  public readonly attackDamage = 20;
  public readonly attackIntervalSec = 1.25;
  public readonly roamSpeed = 2.0;
  public readonly chaseSpeed = 3.35;
  public readonly respawnDelaySec = 5.0;

  constructor(specs: MonsterSpec[] = DEFAULT_MONSTERS) {
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      this.monsters.push({
        id: s.id,
        name: s.name,
        homeX: s.homeX,
        homeZ: s.homeZ,
        bodyColor: s.bodyColor ?? 0x6b141a,
        emissiveColor: s.emissiveColor ?? 0xdc2626,
        eyeColor: s.eyeColor ?? 0xfef08a,
        x: s.homeX,
        z: s.homeZ,
        yaw: 0,
        hp: 100,
        maxHp: 100,
        alive: true,
        chasing: false,
        attackCooldown: 0.4,
        respawnTimer: 0,
        hitFlashTimer: 0,
        attackAnimTimer: 0,
        roamAngle: i * 1.4,
        walkPhase: i * 1.1
      });
    }
  }

  attachToScene(scene: THREE.Scene): void {
    const darkArmorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.5,
      metalness: 0.55
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.35,
      metalness: 0.4
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.15,
      roughness: 0.25
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

    for (const m of this.monsters) {
      const { map, bumpMap } = createMonsterSkinTextures(m.bodyColor, m.emissiveColor);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: map ? 0xffffff : m.bodyColor,
        map: map ?? undefined,
        bumpMap: bumpMap ?? undefined,
        bumpScale: 0.04,
        emissive: m.emissiveColor,
        emissiveIntensity: 0.28,
        roughness: 0.52,
        metalness: 0.28
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: m.eyeColor });
      const clawMat = new THREE.MeshStandardMaterial({
        color: m.emissiveColor,
        emissive: m.emissiveColor,
        emissiveIntensity: 0.55,
        roughness: 0.3
      });

      const g = new THREE.Group();
      g.name = m.id;

      // Pelvis / Hips
      const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.48), darkArmorMat);
      pelvis.position.set(0, 0.88, 0);
      pelvis.castShadow = true;
      g.add(pelvis);

      // Articulated Legs with thighs, knees, shins, and 3-clawed feet
      const buildLeg = (side: -1 | 1): THREE.Group => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.28, 0.86, 0);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.44, 10), bodyMat);
        thigh.position.set(0, -0.22, 0.03);
        thigh.rotation.x = -0.18;
        thigh.castShadow = true;
        legPivot.add(thigh);

        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), darkArmorMat);
        knee.position.set(0, -0.43, 0.07);
        legPivot.add(knee);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.44, 10), bodyMat);
        shin.position.set(0, -0.64, -0.02);
        shin.rotation.x = 0.15;
        shin.castShadow = true;
        legPivot.add(shin);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.36), darkArmorMat);
        foot.position.set(0, -0.82, 0.07);
        foot.castShadow = true;
        legPivot.add(foot);

        // 3 front talons on each foot
        for (const tx of [-0.08, 0, 0.08]) {
          const talon = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), clawMat);
          talon.rotation.x = Math.PI / 2;
          talon.position.set(tx, -0.83, 0.3);
          legPivot.add(talon);
        }
        return legPivot;
      };

      const leftLeg = buildLeg(-1);
      const rightLeg = buildLeg(1);
      g.add(leftLeg, rightLeg);

      // Muscular Hunched Torso
      const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), bodyMat);
      torso.scale.set(1.05, 1.15, 0.92);
      torso.position.set(0, 1.38, 0.04);
      torso.castShadow = true;
      g.add(torso);

      // Glowing Corrupted Chest Core
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), clawMat);
      chestCore.position.set(0, 1.42, 0.48);
      g.add(chestCore);

      // Dorsal Back Spikes & Tail
      for (let s = 0; s < 4; s++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28 - s * 0.03, 6), hornMat);
        spike.position.set(0, 1.72 - s * 0.2, -0.45 - s * 0.02);
        spike.rotation.x = -Math.PI / 3;
        g.add(spike);
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 8), bodyMat);
      tail.position.set(0, 0.84, -0.52);
      tail.rotation.x = -Math.PI / 2.4;
      g.add(tail);

      // Articulated Arms with Shoulders & 3 Claws
      const buildArm = (side: -1 | 1): THREE.Group => {
        const armPivot = new THREE.Group();
        armPivot.position.set(side * 0.62, 1.66, 0.06);

        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), darkArmorMat);
        armPivot.add(shoulder);

        const shoulderSpike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 6), hornMat);
        shoulderSpike.position.set(side * 0.1, 0.2, 0);
        shoulderSpike.rotation.z = -side * 0.45;
        armPivot.add(shoulderSpike);

        const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.42, 8), bodyMat);
        upperArm.position.set(side * 0.06, -0.22, 0.06);
        upperArm.rotation.x = -0.35;
        upperArm.castShadow = true;
        armPivot.add(upperArm);

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 8), bodyMat);
        forearm.position.set(side * 0.08, -0.5, 0.26);
        forearm.rotation.x = -0.95;
        forearm.castShadow = true;
        armPivot.add(forearm);

        for (const cx of [-0.06, 0, 0.06]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.22, 6), clawMat);
          claw.position.set(side * 0.08 + cx, -0.62, 0.52);
          claw.rotation.x = Math.PI / 2.2;
          armPivot.add(claw);
        }
        return armPivot;
      };

      const leftArm = buildArm(-1);
      const rightArm = buildArm(1);
      g.add(leftArm, rightArm);

      // Monster Head & Expressive Face (Horns, Brow, Glowing Eyes, Snout, Hinged Jaw with Fangs)
      const head = new THREE.Group();
      head.position.set(0, 2.02, 0.24);

      const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), bodyMat);
      cranium.scale.set(1.05, 0.98, 1.15);
      cranium.castShadow = true;
      head.add(cranium);

      // Curved Horns
      for (const side of [-1, 1] as const) {
        const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 8), hornMat);
        hornBase.position.set(side * 0.24, 0.34, -0.04);
        hornBase.rotation.z = -side * 0.42;
        hornBase.rotation.x = 0.22;
        head.add(hornBase);

        // Angry furrowed brow ridge
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.14), darkArmorMat);
        brow.position.set(side * 0.14, 0.13, 0.34);
        brow.rotation.z = side * 0.28;
        head.add(brow);

        // Glowing Monster Eyes with Slit Pupils
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), eyeMat);
        eye.position.set(side * 0.14, 0.05, 0.34);
        eye.scale.set(1.15, 0.78, 0.7);
        head.add(eye);

        const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.04), pupilMat);
        pupil.position.set(side * 0.14, 0.05, 0.395);
        head.add(pupil);
      }

      // Upper Snout & Nostrils
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.28), bodyMat);
      snout.position.set(0, -0.07, 0.33);
      head.add(snout);

      for (const nx of [-0.07, 0.07]) {
        const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), pupilMat);
        nostril.position.set(nx, -0.03, 0.47);
        head.add(nostril);
      }

      // Upper Fangs
      for (const fx of [-0.11, -0.04, 0.04, 0.11]) {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 5), fangMat);
        fang.rotation.x = Math.PI;
        fang.position.set(fx, -0.17, 0.43);
        head.add(fang);
      }

      // Hinged Lower Jaw with Lower Fangs
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.16, 0.12);
      const lowerJawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.32), darkArmorMat);
      lowerJawMesh.position.set(0, -0.04, 0.18);
      jaw.add(lowerJawMesh);

      for (const fx of [-0.09, 0, 0.09]) {
        const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 5), fangMat);
        lowerFang.position.set(fx, 0.04, 0.31);
        jaw.add(lowerFang);
      }
      head.add(jaw);
      g.add(head);

      // Floating Overhead Health Bar
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 0.13),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      hpBg.position.set(0, 2.75, 0);
      g.add(hpBg);

      const hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      hpFill.position.set(0, 2.75, 0.01);
      g.add(hpFill);

      // Tag every child mesh for raycasting hit detection
      g.traverse((obj) => {
        obj.userData.monsterId = m.id;
      });

      g.position.set(m.x, 0, m.z);
      m.mesh = g;
      m.leftLeg = leftLeg;
      m.rightLeg = rightLeg;
      m.leftArm = leftArm;
      m.rightArm = rightArm;
      m.head = head;
      m.jaw = jaw;
      m.hpBarFill = hpFill;
      m.bodyMat = bodyMat;
      scene.add(g);
    }
  }

  getInteractableMeshes(): THREE.Object3D[] {
    return this.monsters.filter((m) => m.alive && m.mesh).map((m) => m.mesh!);
  }

  private pickSafeRespawnPoint(m: MonsterRuntime, playerX: number, playerZ: number): { x: number; z: number } {
    const distHome = Math.hypot(playerX - m.homeX, playerZ - m.homeZ);
    if (distHome >= 9.0) {
      return { x: m.homeX, z: m.homeZ };
    }
    // Spawn on the opposite side of the courtyard at least ~14m away from the player
    const awayX = m.homeX - playerX;
    const awayZ = m.homeZ - playerZ;
    const len = Math.hypot(awayX, awayZ) || 1;
    const rx = THREE.MathUtils.clamp(playerX + (awayX / len) * 16, -34, 34);
    const rz = THREE.MathUtils.clamp(playerZ + (awayZ / len) * 16, -34, 34);
    return { x: rx, z: rz };
  }

  /**
   * Advances monster roaming, attraction, leg/face animations, attacks, and continuous
   * respawning after defeat when `allowRespawn` is true (player has unlocked the OS Blaster).
   */
  update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    allowRespawn = false
  ): MonsterUpdateResult {
    const clampedDt = Math.max(0, Math.min(0.05, dt));
    let damageDealt = 0;
    let attackerName: string | null = null;
    let attackerPos: THREE.Vector3 | null = null;
    const respawned: Array<{ id: string; name: string; position: THREE.Vector3 }> = [];
    let nearestAliveDist = Infinity;
    let nearestAlivePos: THREE.Vector3 | null = null;
    let anyChasing = false;

    for (const m of this.monsters) {
      if (!m.alive) {
        if (allowRespawn) {
          m.respawnTimer -= clampedDt;
          if (m.respawnTimer <= 0) {
            const pt = this.pickSafeRespawnPoint(m, playerX, playerZ);
            m.x = pt.x;
            m.z = pt.z;
            m.hp = m.maxHp;
            m.alive = true;
            m.chasing = false;
            m.attackCooldown = 0.8;
            m.hitFlashTimer = 0;
            m.attackAnimTimer = 0;
            if (m.mesh) {
              m.mesh.visible = true;
              m.mesh.position.set(m.x, 0, m.z);
              this.syncHealthBar(m);
            }
            respawned.push({
              id: m.id,
              name: m.name,
              position: new THREE.Vector3(m.x, 1.3, m.z)
            });
          }
        }
        continue;
      }

      if (m.attackCooldown > 0) {
        m.attackCooldown = Math.max(0, m.attackCooldown - clampedDt);
      }
      if (m.hitFlashTimer > 0) {
        m.hitFlashTimer = Math.max(0, m.hitFlashTimer - clampedDt);
      }
      if (m.attackAnimTimer > 0) {
        m.attackAnimTimer = Math.max(0, m.attackAnimTimer - clampedDt);
      }

      const dx = playerX - m.x;
      const dz = playerZ - m.z;
      const dist = Math.hypot(dx, dz);

      if (dist < nearestAliveDist) {
        nearestAliveDist = dist;
        nearestAlivePos = new THREE.Vector3(m.x, 1.4, m.z);
      }

      let moved = false;
      if (dist <= this.detectRange) {
        m.chasing = true;
        anyChasing = true;
        if (dist > 0.1) {
          m.yaw = Math.atan2(dx, dz);
        }
        if (dist > this.attackRange - 0.35) {
          const step = Math.min(dist - 1.5, this.chaseSpeed * clampedDt);
          if (step > 0) {
            m.x = THREE.MathUtils.clamp(m.x + (dx / dist) * step, -40, 40);
            m.z = THREE.MathUtils.clamp(m.z + (dz / dist) * step, -40, 40);
            moved = true;
          }
        }
        if (dist <= this.attackRange && m.attackCooldown <= 0) {
          m.attackCooldown = this.attackIntervalSec;
          m.attackAnimTimer = 0.35;
          damageDealt += this.attackDamage;
          attackerName = m.name;
          attackerPos = new THREE.Vector3(m.x, 1.4, m.z);
        }
      } else {
        m.chasing = false;
        m.roamAngle += clampedDt * 0.55;
        const tx = m.homeX + Math.cos(m.roamAngle) * 5.0;
        const tz = m.homeZ + Math.sin(m.roamAngle) * 5.0;
        const rdx = tx - m.x;
        const rdz = tz - m.z;
        const rdist = Math.hypot(rdx, rdz);
        if (rdist > 0.15) {
          m.yaw = Math.atan2(rdx, rdz);
          const step = Math.min(rdist, this.roamSpeed * clampedDt);
          m.x = THREE.MathUtils.clamp(m.x + (rdx / rdist) * step, -40, 40);
          m.z = THREE.MathUtils.clamp(m.z + (rdz / rdist) * step, -40, 40);
          moved = true;
        }
      }

      if (moved) {
        m.walkPhase += clampedDt * (m.chasing ? 10.5 : 5.8);
      }

      if (m.mesh) {
        const stride = moved ? Math.sin(m.walkPhase) : 0;
        const bounce = moved ? Math.abs(Math.sin(m.walkPhase)) * 0.08 : Math.sin(elapsed * 2.5 + m.roamAngle) * 0.03;
        m.mesh.position.set(m.x, bounce, m.z);
        m.mesh.rotation.y = m.yaw;

        if (m.leftLeg && m.rightLeg) {
          const legAmp = m.chasing ? 0.58 : 0.35;
          m.leftLeg.rotation.x = stride * legAmp;
          m.rightLeg.rotation.x = -stride * legAmp;
        }

        if (m.leftArm && m.rightArm) {
          if (m.attackAnimTimer > 0) {
            const slash = Math.sin((m.attackAnimTimer / 0.35) * Math.PI) * 1.15;
            m.leftArm.rotation.x = -0.8 - slash;
            m.rightArm.rotation.x = -0.8 - slash;
          } else {
            const armAmp = m.chasing ? 0.45 : 0.25;
            m.leftArm.rotation.x = (m.chasing ? -0.45 : 0) - stride * armAmp;
            m.rightArm.rotation.x = (m.chasing ? -0.45 : 0) + stride * armAmp;
          }
        }

        if (m.jaw) {
          const jawOpen =
            m.attackAnimTimer > 0
              ? 0.55
              : m.chasing
              ? 0.22 + Math.abs(Math.sin(elapsed * 5.0)) * 0.2
              : 0.08 + Math.abs(Math.sin(elapsed * 2.0)) * 0.08;
          m.jaw.rotation.x = jawOpen;
        }

        if (m.head) {
          m.head.rotation.z = moved ? Math.sin(m.walkPhase * 0.5) * 0.06 : 0;
        }

        if (m.bodyMat) {
          m.bodyMat.emissiveIntensity = m.hitFlashTimer > 0 ? 1.15 : m.chasing ? 0.45 : 0.25;
        }
      }
    }

    return {
      damageDealt,
      attackerName,
      attackerPos,
      respawned,
      nearestAliveDist,
      nearestAlivePos,
      anyChasing
    };
  }

  private syncHealthBar(m: MonsterRuntime): void {
    if (!m.hpBarFill) return;
    const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
    m.hpBarFill.scale.x = Math.max(0.001, ratio);
    m.hpBarFill.position.x = -0.49 * (1 - ratio);
    const mat = m.hpBarFill.material as THREE.MeshBasicMaterial;
    mat.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);
  }

  damageMonster(monsterId: string, amount = 50): { hit: boolean; killed: boolean; monsterName: string; position?: THREE.Vector3 } {
    const m = this.monsters.find((item) => item.id === monsterId);
    if (!m || !m.alive) {
      return { hit: false, killed: false, monsterName: '' };
    }
    m.hp = Math.max(0, m.hp - amount);
    m.hitFlashTimer = 0.2;
    this.syncHealthBar(m);
    const pos = new THREE.Vector3(m.x, 1.35, m.z);
    if (m.hp <= 0) {
      m.alive = false;
      m.chasing = false;
      m.respawnTimer = this.respawnDelaySec;
      if (m.mesh) m.mesh.visible = false;
      return { hit: true, killed: true, monsterName: m.name, position: pos };
    }
    return { hit: true, killed: false, monsterName: m.name, position: pos };
  }

  getAliveCount(): number {
    return this.monsters.filter((m) => m.alive).length;
  }

  resetAll(): void {
    for (let i = 0; i < this.monsters.length; i++) {
      const m = this.monsters[i];
      m.x = m.homeX;
      m.z = m.homeZ;
      m.hp = m.maxHp;
      m.alive = true;
      m.chasing = false;
      m.attackCooldown = 0.6;
      m.respawnTimer = 0;
      m.hitFlashTimer = 0;
      m.attackAnimTimer = 0;
      m.roamAngle = i * 1.4;
      if (m.mesh) {
        m.mesh.visible = true;
        m.mesh.position.set(m.x, 0, m.z);
        this.syncHealthBar(m);
      }
    }
  }
}
