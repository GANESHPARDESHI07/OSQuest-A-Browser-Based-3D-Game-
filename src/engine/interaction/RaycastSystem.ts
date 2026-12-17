import * as THREE from 'three';
import { InteractableConfig, InteractableRegistry } from './Interactable';

export interface RaycastHit {
  interactable: InteractableConfig;
  distance: number;
  point: THREE.Vector3;
}

/**
 * Performs center-screen raycasting using THREE.Raycaster with distance and priority selection.
 */
export class RaycastSystem {
  private readonly raycaster = new THREE.Raycaster();
  private readonly center = new THREE.Vector2(0, 0);

  cast(
    camera: THREE.Camera,
    registry: InteractableRegistry,
    defaultMaxDistance = 5.5
  ): RaycastHit | null {
    const roots = registry.getAllRoots();
    if (roots.length === 0) return null;

    this.raycaster.setFromCamera(this.center, camera);
    this.raycaster.far = 12;

    const hits = this.raycaster.intersectObjects(roots, true);
    let best: RaycastHit | null = null;
    let bestScore = -Infinity;

    for (const hit of hits) {
      const config = registry.resolveFromObject(hit.object);
      if (!config) continue;
      const limit = config.maxDistance ?? defaultMaxDistance;
      if (hit.distance > limit) continue;

      const priority = config.priority ?? 0;
      const score = priority * 100 - hit.distance;
      if (score > bestScore) {
        bestScore = score;
        best = {
          interactable: config,
          distance: hit.distance,
          point: hit.point.clone()
        };
      }
    }

    return best;
  }
}
