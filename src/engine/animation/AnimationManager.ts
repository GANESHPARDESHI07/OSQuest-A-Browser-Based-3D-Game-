import * as THREE from 'three';

/**
 * Manages GLTF AnimationMixers and lightweight procedural tick callbacks.
 */
export class AnimationManager {
  private readonly mixers: THREE.AnimationMixer[] = [];
  private readonly updaters = new Set<(dt: number, elapsed: number) => void>();

  registerMixer(root: THREE.Object3D, clips: THREE.AnimationClip[], clipIndex = 0): THREE.AnimationMixer | null {
    if (!clips || clips.length === 0) return null;
    const mixer = new THREE.AnimationMixer(root);
    const clip = clips[Math.min(clipIndex, clips.length - 1)];
    const action = mixer.clipAction(clip);
    action.play();
    this.mixers.push(mixer);
    return mixer;
  }

  addUpdater(fn: (dt: number, elapsed: number) => void): () => void {
    this.updaters.add(fn);
    return () => this.updaters.delete(fn);
  }

  update(dt: number, elapsed: number): void {
    for (const mixer of this.mixers) {
      mixer.update(dt);
    }
    for (const fn of this.updaters) {
      fn(dt, elapsed);
    }
  }

  clear(): void {
    for (const mixer of this.mixers) {
      mixer.stopAllAction();
    }
    this.mixers.length = 0;
    this.updaters.clear();
  }
}
