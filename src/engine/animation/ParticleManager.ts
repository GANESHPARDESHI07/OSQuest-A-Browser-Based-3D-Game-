import * as THREE from 'three';
import { SettingsManager } from '../../core/SettingsManager';

interface ParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  lifetime: number;
}

/**
 * GPU-rendered THREE.Points particle burst manager for tactile 3D interaction feedback.
 */
export class ParticleManager {
  private readonly scene: THREE.Scene;
  private readonly settingsManager: SettingsManager;
  private readonly bursts: ParticleBurst[] = [];

  constructor(scene: THREE.Scene, settingsManager: SettingsManager) {
    this.scene = scene;
    this.settingsManager = settingsManager;
  }

  emitBurst(origin: THREE.Vector3, colorHex = 0x58a6ff, count = 18): void {
    const settings = this.settingsManager.get();
    if (!settings.particlesEnabled || settings.reducedMotion || settings.particleDensity === 0) return;
    const scaledCount = Math.max(4, Math.round(count * settings.particleDensity));

    const positions = new Float32Array(scaledCount * 3);
    const velocities = new Float32Array(scaledCount * 3);
    for (let i = 0; i < scaledCount; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.5;
      velocities[i * 3] = Math.cos(angle) * speed;
      velocities[i * 3 + 1] = 1.5 + Math.random() * 2.8;
      velocities[i * 3 + 2] = Math.sin(angle) * speed;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: colorHex,
      size: 0.14,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });

    const points = new THREE.Points(geometry, material);
    this.scene.add(points);
    this.bursts.push({ points, velocities, age: 0, lifetime: 0.75 });
  }

  update(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.lifetime) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let j = 0; j < arr.length; j += 3) {
        b.velocities[j + 1] -= 7.5 * dt;
        arr[j] += b.velocities[j] * dt;
        arr[j + 1] += b.velocities[j + 1] * dt;
        arr[j + 2] += b.velocities[j + 2] * dt;
      }
      posAttr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = 1 - b.age / b.lifetime;
    }
  }

  clear(): void {
    for (const b of this.bursts) {
      this.scene.remove(b.points);
      b.points.geometry.dispose();
      (b.points.material as THREE.Material).dispose();
    }
    this.bursts.length = 0;
  }
}
