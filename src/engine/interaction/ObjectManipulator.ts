import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld';

export interface HeldObject {
  objectId: string;
  itemId: string;
  mesh: THREE.Object3D;
  originalPosition: THREE.Vector3;
  originalRotation: THREE.Euler;
  physicsBodyId?: string;
}

/**
 * Handles first-person object pickup, carry-in-front-of-camera, rotation, dropping,
 * and placement onto designated 3D slots.
 */
export class ObjectManipulator {
  private held: HeldObject | null = null;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsWorld;
  private readonly carryDistance = 1.95;
  private carryRotationY = 0;

  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, physics: PhysicsWorld) {
    this.camera = camera;
    this.physics = physics;
  }

  isHolding(): boolean {
    return this.held !== null;
  }

  getHeld(): HeldObject | null {
    return this.held;
  }

  pickup(entry: HeldObject): void {
    if (this.held) {
      this.drop();
    }
    this.held = entry;
    this.carryRotationY = 0;
    if (entry.physicsBodyId) {
      const dyn = this.physics.getDynamicBody(entry.physicsBodyId);
      if (dyn) {
        dyn.body.setGravityScale(0, true);
        dyn.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }
  }

  rotateHeld(angleRad = Math.PI / 4): void {
    if (!this.held) return;
    this.carryRotationY += angleRad;
  }

  drop(): HeldObject | null {
    if (!this.held) return null;
    const dropped = this.held;
    this.held = null;
    if (dropped.physicsBodyId) {
      const dyn = this.physics.getDynamicBody(dropped.physicsBodyId);
      if (dyn) {
        dyn.body.setGravityScale(1, true);
        dyn.body.setTranslation(
          { x: dropped.mesh.position.x, y: dropped.mesh.position.y, z: dropped.mesh.position.z },
          true
        );
      }
    }
    return dropped;
  }

  consumeToSlot(slotPos: THREE.Vector3): HeldObject | null {
    if (!this.held) return null;
    const placed = this.held;
    this.held = null;
    placed.mesh.position.copy(slotPos);
    placed.mesh.rotation.set(0, 0, 0);
    if (placed.physicsBodyId) {
      this.physics.removeDynamicBody(placed.physicsBodyId);
    }
    return placed;
  }

  update(dt: number): void {
    if (!this.held) return;
    this.camera.getWorldDirection(this.tmpDir);
    this.tmpTarget
      .copy(this.camera.position)
      .addScaledVector(this.tmpDir, this.carryDistance);
    this.tmpTarget.y = Math.max(0.65, this.tmpTarget.y - 0.15);

    const alpha = 1 - Math.exp(-16 * dt);
    this.held.mesh.position.lerp(this.tmpTarget, alpha);
    this.held.mesh.rotation.y = this.camera.rotation.y + this.carryRotationY;

    if (this.held.physicsBodyId) {
      const dyn = this.physics.getDynamicBody(this.held.physicsBodyId);
      if (dyn) {
        dyn.body.setTranslation(
          { x: this.held.mesh.position.x, y: this.held.mesh.position.y, z: this.held.mesh.position.z },
          true
        );
      }
    }
  }
}
