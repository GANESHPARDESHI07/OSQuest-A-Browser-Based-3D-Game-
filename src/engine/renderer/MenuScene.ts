import * as THREE from 'three';
import { SceneManager } from '../../core/SceneManager';

/**
 * Fullscreen 3D futuristic Computer Science laboratory scene rendered behind the Main Menu.
 * Features an illuminated Kernel/CPU core, orbiting memory modules, circuit pathways,
 * computational server towers, and subtle floating data particles.
 */
export class MenuBackgroundScene {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;

  private readonly coreCrystal: THREE.Mesh;
  private readonly outerRing: THREE.Mesh;
  private readonly innerRing: THREE.Mesh;
  private readonly memoryGroup = new THREE.Group();
  private readonly particles: THREE.Points;
  private readonly particleBaseY: Float32Array;
  private disposed = false;

  constructor(aspect: number) {
    this.scene.background = new THREE.Color(0x060b16);
    this.scene.fog = new THREE.FogExp2(0x060b16, 0.032);

    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 140);
    this.camera.position.set(-2.5, 4.4, 12.2);
    this.camera.lookAt(-1.8, 2.2, 0);

    // Atmospheric lighting
    const ambient = new THREE.AmbientLight(0x93c5fd, 0.5);
    const keyLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    keyLight.position.set(10, 16, 10);
    const rimLight = new THREE.PointLight(0x6366f1, 3.2, 28);
    rimLight.position.set(-7, 5, -5);
    const coreLight = new THREE.PointLight(0x38bdf8, 3.6, 18);
    coreLight.position.set(0, 2.6, 0);
    this.scene.add(ambient, keyLight, rimLight, coreLight);

    // Reflective cyber-lab floor + subtle grid
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1324, roughness: 0.35, metalness: 0.6 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(44, 44, 0x1e3a5f, 0x111c33);
    grid.position.y = 0.02;
    this.scene.add(grid);

    // Illuminated CPU / Kernel Core Pedestal
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.9, 0.65, 24),
      new THREE.MeshStandardMaterial({ color: 0x132038, metalness: 0.75, roughness: 0.25 })
    );
    base.position.y = 0.32;
    this.scene.add(base);

    this.coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 1),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
        metalness: 0.4,
        roughness: 0.15,
        wireframe: false
      })
    );
    this.coreCrystal.position.y = 2.6;
    this.scene.add(this.coreCrystal);

    this.innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.05, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.65 })
    );
    this.innerRing.position.y = 2.6;
    this.scene.add(this.innerRing);

    this.outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.045, 12, 56),
      new THREE.MeshStandardMaterial({ color: 0x818cf8, emissive: 0x6366f1, emissiveIntensity: 0.55 })
    );
    this.outerRing.position.y = 2.6;
    this.scene.add(this.outerRing);

    // Orbiting Memory Blocks
    const memGeo = new THREE.BoxGeometry(0.62, 0.92, 0.28);
    const memMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
      metalness: 0.6,
      roughness: 0.25
    });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const block = new THREE.Mesh(memGeo, memMat);
      block.position.set(Math.cos(angle) * 4.2, 2.2 + Math.sin(i * 1.4) * 0.4, Math.sin(angle) * 4.2);
      block.lookAt(0, 2.2, 0);
      this.memoryGroup.add(block);
    }
    this.scene.add(this.memoryGroup);

    // Animated circuit trace lines radiating from the core
    const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 2.4, 0.05, Math.sin(a) * 2.4),
        new THREE.Vector3(Math.cos(a) * 7.5, 0.05, Math.sin(a) * 7.5),
        new THREE.Vector3(Math.cos(a) * 7.5, 4.5, Math.sin(a) * 7.5)
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      this.scene.add(new THREE.Line(geo, lineMat));
    }

    // Background computational server columns arranged in a rear semi-circular arc (never blocking the core!)
    const towerGeo = new THREE.BoxGeometry(1.1, 6.2, 1.1);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 });
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, 9);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 1.05 + (i / 8) * Math.PI * 0.9;
      dummy.position.set(Math.cos(a) * 9.5, 3.1, Math.sin(a) * 9.5);
      dummy.lookAt(0, 3.1, 0);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    this.scene.add(towers);

    // Subtle floating data particles
    const pCount = 140;
    const pPos = new Float32Array(pCount * 3);
    this.particleBaseY = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const r = 3.2 + Math.random() * 11;
      const a = Math.random() * Math.PI * 2;
      const y = 0.5 + Math.random() * 6.5;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = Math.sin(a) * r;
      this.particleBaseY[i] = y;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.11, transparent: true, opacity: 0.75 })
    );
    this.scene.add(this.particles);
  }

  updateAspect(width: number, height: number): void {
    if (height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, elapsed: number, reducedMotion: boolean): void {
    if (this.disposed) return;
    if (reducedMotion) return;

    this.coreCrystal.rotation.y += dt * 0.55;
    this.coreCrystal.position.y = 2.6 + Math.sin(elapsed * 1.4) * 0.16;

    this.innerRing.rotation.x = Math.PI / 3 + Math.sin(elapsed * 0.6) * 0.25;
    this.innerRing.rotation.y += dt * 0.7;

    this.outerRing.rotation.z = Math.cos(elapsed * 0.5) * 0.35;
    this.outerRing.rotation.y -= dt * 0.45;

    this.memoryGroup.rotation.y += dt * 0.22;

    // Gentle camera orbital drift showcasing the CPU/Kernel Core on the right of the menu
    const camAngle = Math.sin(elapsed * 0.14) * 0.35;
    this.camera.position.x = -2.6 + Math.sin(camAngle) * 2.2;
    this.camera.position.z = 12.0 + Math.cos(camAngle) * 1.2;
    this.camera.position.y = 4.2 + Math.sin(elapsed * 0.22) * 0.25;
    this.camera.lookAt(-1.8, 2.2, 0);

    const posAttr = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < this.particleBaseY.length; i++) {
      arr[i * 3 + 1] = this.particleBaseY[i] + Math.sin(elapsed * 0.9 + i) * 0.28;
    }
    posAttr.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    SceneManager.disposeObjectTree(this.scene);
    this.scene.clear();
  }
}
