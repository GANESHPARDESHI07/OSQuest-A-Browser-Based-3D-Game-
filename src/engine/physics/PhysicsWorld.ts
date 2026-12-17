import RAPIER from '@dimforge/rapier3d-compat';
import { Logger } from '../../core/Logger';

const log = new Logger('PhysicsWorld');

let rapierInitPromise: Promise<void> | null = null;

export interface StaticBoxSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

export interface DynamicBodyEntry {
  id: string;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

/**
 * Dedicated Rapier 3D physics world manager.
 * Handles asynchronous WASM initialization, static world colliders, dynamic rigid bodies,
 * fixed-timestep simulation, and complete resource cleanup.
 */
export class PhysicsWorld {
  public readonly world: RAPIER.World;
  private readonly staticColliders = new Map<string, RAPIER.Collider>();
  private readonly dynamicBodies = new Map<string, DynamicBodyEntry>();
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private disposed = false;

  private constructor() {
    this.world = new RAPIER.World({ x: 0.0, y: -20.0, z: 0.0 });
  }

  static async create(): Promise<PhysicsWorld> {
    if (!rapierInitPromise) {
      rapierInitPromise = RAPIER.init();
    }
    await rapierInitPromise;
    log.info('Rapier 3D WASM physics engine initialized');
    return new PhysicsWorld();
  }

  addGroundPlane(halfExtent = 120): void {
    this.addStaticBox({
      id: '__ground__',
      x: 0,
      y: -0.5,
      z: 0,
      hx: halfExtent,
      hy: 0.5,
      hz: halfExtent
    });
  }

  addStaticBox(spec: StaticBoxSpec): RAPIER.Collider {
    const existing = this.staticColliders.get(spec.id);
    if (existing) {
      this.world.removeCollider(existing, true);
    }
    const desc = RAPIER.ColliderDesc.cuboid(spec.hx, spec.hy, spec.hz)
      .setTranslation(spec.x, spec.y, spec.z);
    const collider = this.world.createCollider(desc);
    this.staticColliders.set(spec.id, collider);
    return collider;
  }

  addStaticCylinder(id: string, x: number, y: number, z: number, halfHeight: number, radius: number): RAPIER.Collider {
    const existing = this.staticColliders.get(id);
    if (existing) {
      this.world.removeCollider(existing, true);
    }
    const desc = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(x, y, z);
    const collider = this.world.createCollider(desc);
    this.staticColliders.set(id, collider);
    return collider;
  }

  removeStaticCollider(id: string): void {
    const c = this.staticColliders.get(id);
    if (c) {
      this.world.removeCollider(c, true);
      this.staticColliders.delete(id);
    }
  }

  addKinematicCylinder(
    id: string,
    x: number,
    y: number,
    z: number,
    halfHeight: number,
    radius: number
  ): RAPIER.RigidBody {
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cylinder(halfHeight, radius);
    const collider = this.world.createCollider(colliderDesc, body);
    this.dynamicBodies.set(id, { id, body, collider });
    return body;
  }

  moveKinematicBody(id: string, x: number, y: number, z: number): void {
    const entry = this.dynamicBodies.get(id);
    if (entry) {
      entry.body.setNextKinematicTranslation({ x, y, z });
    }
  }

  addDynamicBox(
    id: string,
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    mass = 2.0
  ): DynamicBodyEntry {
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(1.2)
      .setAngularDamping(1.5);
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setMass(mass).setRestitution(0.15);
    const collider = this.world.createCollider(colliderDesc, body);
    const entry = { id, body, collider };
    this.dynamicBodies.set(id, entry);
    return entry;
  }

  getDynamicBody(id: string): DynamicBodyEntry | undefined {
    return this.dynamicBodies.get(id);
  }

  removeDynamicBody(id: string): void {
    const entry = this.dynamicBodies.get(id);
    if (entry) {
      this.world.removeRigidBody(entry.body);
      this.dynamicBodies.delete(id);
    }
  }

  step(dt: number): void {
    if (this.disposed) return;
    this.accumulator += Math.min(dt, 0.05);
    let substeps = 0;
    while (this.accumulator >= this.fixedDt && substeps < 4) {
      this.world.step();
      this.accumulator -= this.fixedDt;
      substeps++;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.staticColliders.clear();
    this.dynamicBodies.clear();
    this.world.free();
    log.info('PhysicsWorld freed');
  }
}
