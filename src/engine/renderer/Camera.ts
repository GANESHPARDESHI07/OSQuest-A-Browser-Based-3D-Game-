import * as THREE from 'three';

/**
 * First-person PerspectiveCamera wrapper.
 */
export class GameCamera {
  public readonly instance: THREE.PerspectiveCamera;

  constructor(fov = 72, aspect = 16 / 9) {
    this.instance = new THREE.PerspectiveCamera(fov, aspect, 0.1, 450);
    this.instance.position.set(0, 1.7, 16);
  }

  updateAspect(width: number, height: number): void {
    if (height <= 0) return;
    this.instance.aspect = width / height;
    this.instance.updateProjectionMatrix();
  }

  setViewDistance(mode: 'near' | 'balanced' | 'far'): void {
    this.instance.far = mode === 'near' ? 140 : mode === 'balanced' ? 280 : 450;
    this.instance.updateProjectionMatrix();
  }
}
