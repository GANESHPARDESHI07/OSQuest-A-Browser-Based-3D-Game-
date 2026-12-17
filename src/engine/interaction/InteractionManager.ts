import * as THREE from 'three';
import { EventBus } from '../../core/EventBus';
import { AudioManager } from '../../core/AudioManager';
import { ParticleManager } from '../animation/ParticleManager';
import { InteractableConfig, InteractableRegistry } from './Interactable';
import { RaycastSystem } from './RaycastSystem';
import { ObjectManipulator } from './ObjectManipulator';

/**
 * Coordinates raycast targeting, mesh emissive highlighting, context-sensitive HUD prompts,
 * object manipulation, and audiovisual interaction feedback.
 */
export class InteractionManager {
  private readonly registry: InteractableRegistry;
  private readonly raycaster: RaycastSystem;
  private readonly manipulator: ObjectManipulator;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly eventBus: EventBus;
  private readonly audio: AudioManager;
  private readonly particles: ParticleManager;

  private currentTarget: InteractableConfig | null = null;
  private highlightedMeshes: Array<{ mesh: THREE.Mesh; prevEmissive: THREE.Color }> = [];

  constructor(
    registry: InteractableRegistry,
    manipulator: ObjectManipulator,
    camera: THREE.PerspectiveCamera,
    eventBus: EventBus,
    audio: AudioManager,
    particles: ParticleManager
  ) {
    this.registry = registry;
    this.raycaster = new RaycastSystem();
    this.manipulator = manipulator;
    this.camera = camera;
    this.eventBus = eventBus;
    this.audio = audio;
    this.particles = particles;
  }

  update(dt: number, activePlay: boolean): void {
    this.manipulator.update(dt);

    if (!activePlay) {
      if (this.currentTarget) {
        this.clearHighlight();
        this.currentTarget = null;
        this.eventBus.emit('interaction:target_changed', {
          targetId: null,
          label: null,
          actionKey: null,
          secondaryAction: null
        });
      }
      return;
    }

    const hit = this.raycaster.cast(this.camera, this.registry);
    const nextTarget = hit?.interactable ?? null;

    if (nextTarget?.id !== this.currentTarget?.id) {
      this.clearHighlight();
      this.currentTarget = nextTarget;
      if (nextTarget) {
        this.applyHighlight(nextTarget.mesh);
        const held = this.manipulator.getHeld();
        let actionKey: 'E' | 'F' = nextTarget.kind === 'pickup' ? 'F' : 'E';
        let label = nextTarget.label;
        let secondaryAction: string | null = nextTarget.inspectText ? '[F] Inspect' : null;

        if (held && nextTarget.kind === 'slot') {
          label = `Place ${held.itemId} into ${nextTarget.label}`;
          actionKey = 'E';
        } else if (held) {
          secondaryAction = '[F] Drop held object  [R] Rotate';
        }

        this.eventBus.emit('interaction:target_changed', {
          targetId: nextTarget.id,
          label,
          actionKey,
          secondaryAction
        });
      } else {
        const held = this.manipulator.getHeld();
        this.eventBus.emit('interaction:target_changed', {
          targetId: null,
          label: held ? `Holding ${held.itemId}` : null,
          actionKey: null,
          secondaryAction: held ? '[F] Drop  [R] Rotate' : null
        });
      }
    }
  }

  triggerPrimaryInteract(): void {
    if (!this.currentTarget) return;
    const target = this.currentTarget;
    const held = this.manipulator.getHeld();

    // If holding an item and looking at a matching slot, place it!
    if (held && target.kind === 'slot' && target.onPlaceItem) {
      const accepted = target.onPlaceItem(held.itemId);
      if (accepted) {
        const pos = new THREE.Vector3();
        target.mesh.getWorldPosition(pos);
        pos.y += 0.65;
        this.manipulator.consumeToSlot(pos);
        this.audio.play('confirmation');
        this.particles.emitBurst(pos, 0x3fb950, 22);
        this.eventBus.emit('object:dropped', { objectId: held.objectId, targetSlot: target.id });
        this.eventBus.emit('interaction:triggered', { objectId: target.id, type: target.kind });
      } else {
        this.audio.play('error');
      }
      return;
    }

    if (target.kind === 'pickup') {
      this.triggerPickupOrInspect();
      return;
    }

    if (target.onInteract) {
      const pos = new THREE.Vector3();
      target.mesh.getWorldPosition(pos);
      this.audio.play(target.kind === 'switch' ? 'switch' : target.kind === 'door' ? 'open' : 'select');
      this.particles.emitBurst(pos.add(new THREE.Vector3(0, 0.8, 0)), 0x58a6ff, 14);
      target.onInteract();
      this.eventBus.emit('interaction:triggered', { objectId: target.id, type: target.kind });
    }
  }

  triggerPickupOrInspect(): void {
    if (this.currentTarget && this.currentTarget.kind === 'pickup') {
      const target = this.currentTarget;
      const canPick = target.onPickup ? target.onPickup() : true;
      if (!canPick) return;
      const pos = new THREE.Vector3();
      target.mesh.getWorldPosition(pos);
      this.manipulator.pickup({
        objectId: target.id,
        itemId: target.pickupItemId ?? target.id,
        mesh: target.mesh,
        originalPosition: target.mesh.position.clone(),
        originalRotation: target.mesh.rotation.clone(),
        physicsBodyId: target.id
      });
      this.audio.play('drop');
      this.particles.emitBurst(pos, 0xfbbf24, 14);
      this.eventBus.emit('object:picked', {
        objectId: target.id,
        itemId: target.pickupItemId ?? target.id
      });
      return;
    }

    if (this.currentTarget?.inspectText) {
      this.audio.play('select');
      this.eventBus.emit('notification:show', {
        title: `Inspect: ${this.currentTarget.label}`,
        message: this.currentTarget.inspectText,
        tone: 'info'
      });
      return;
    }

    if (this.manipulator.isHolding()) {
      const dropped = this.manipulator.drop();
      if (dropped) {
        this.audio.play('drop');
        this.eventBus.emit('object:dropped', { objectId: dropped.objectId });
      }
    }
  }

  rotateHeldObject(): void {
    if (this.manipulator.isHolding()) {
      this.manipulator.rotateHeld(Math.PI / 4);
      this.audio.play('toggle');
    }
  }

  private applyHighlight(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat && 'emissive' in mat && mat.emissive instanceof THREE.Color) {
        this.highlightedMeshes.push({ mesh, prevEmissive: mat.emissive.clone() });
        mat.emissive.offsetHSL(0, 0, 0.14);
        if (mat.emissive.getHex() === 0) {
          mat.emissive.setHex(0x1e40af);
        }
      }
    });
  }

  private clearHighlight(): void {
    for (const entry of this.highlightedMeshes) {
      const mat = entry.mesh.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive) {
        mat.emissive.copy(entry.prevEmissive);
      }
    }
    this.highlightedMeshes = [];
  }

  dispose(): void {
    this.clearHighlight();
    this.currentTarget = null;
  }
}
