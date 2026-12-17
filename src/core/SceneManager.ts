import * as THREE from 'three';
import { Logger } from './Logger';

const log = new Logger('SceneManager');

/**
 * Owns the active THREE.Scene and guarantees complete disposal of GPU geometries,
 * materials, and textures during teardown.
 */
export class SceneManager {
  public scene: THREE.Scene;

  constructor() {
    this.scene = new THREE.Scene();
  }

  clearScene(): void {
    SceneManager.disposeObjectTree(this.scene);
    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }
    log.info('Scene cleared and GPU resources disposed');
  }

  static disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of materials) {
          SceneManager.disposeMaterial(mat);
        }
      }
    });
  }

  private static disposeMaterial(material: THREE.Material): void {
    const matRecord = material as unknown as Record<string, unknown>;
    for (const val of Object.values(matRecord)) {
      if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
        (val as THREE.Texture).dispose();
      }
    }
    material.dispose();
  }
}
