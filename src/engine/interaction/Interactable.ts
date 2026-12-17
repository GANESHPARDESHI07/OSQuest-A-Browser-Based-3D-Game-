import * as THREE from 'three';

export type InteractableKind =
  | 'terminal'
  | 'switch'
  | 'door'
  | 'pickup'
  | 'slot'
  | 'cable_node'
  | 'npc'
  | 'portal'
  | 'inspect';

export interface InteractableConfig {
  id: string;
  label: string;
  kind: InteractableKind;
  mesh: THREE.Object3D;
  maxDistance?: number;
  priority?: number;
  inspectText?: string;
  pickupItemId?: string;
  acceptsItemIds?: string[];
  onInteract?: () => void;
  onPickup?: () => boolean;
  onPlaceItem?: (itemId: string) => boolean;
}

/**
 * Registry entry linking a Three.js Object3D subtree with first-person interaction semantics.
 */
export class InteractableRegistry {
  private readonly items = new Map<string, InteractableConfig>();
  private readonly meshToId = new WeakMap<THREE.Object3D, string>();

  register(config: InteractableConfig): void {
    this.items.set(config.id, config);
    config.mesh.traverse((child) => {
      this.meshToId.set(child, config.id);
    });
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  get(id: string): InteractableConfig | undefined {
    return this.items.get(id);
  }

  resolveFromObject(obj: THREE.Object3D | null): InteractableConfig | undefined {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const id = this.meshToId.get(cur);
      if (id) return this.items.get(id);
      cur = cur.parent;
    }
    return undefined;
  }

  getAllRoots(): THREE.Object3D[] {
    return Array.from(this.items.values()).map((c) => c.mesh);
  }

  clear(): void {
    this.items.clear();
  }
}
