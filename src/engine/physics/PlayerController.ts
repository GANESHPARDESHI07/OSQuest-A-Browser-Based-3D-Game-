import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { EventBus } from '../../core/EventBus';
import { InputManager } from '../../core/InputManager';
import { SettingsManager } from '../../core/SettingsManager';
import { PhysicsWorld } from './PhysicsWorld';
import { Logger } from '../../core/Logger';

const log = new Logger('PlayerController');

/**
 * First-Person Character Controller combining Three.js PointerLockControls
 * with Rapier's KinematicCharacterController for collision sliding, gravity,
 * jumping, ground detection, delta-time smoothing, and accessible non-pointer-lock fallback.
 */
export class PlayerController {
  public readonly controls: PointerLockControls;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsWorld;
  private readonly input: InputManager;
  private readonly settingsManager: SettingsManager;
  private readonly eventBus: EventBus;

  private readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;

  private readonly eyeHeight = 1.68;
  private readonly capsuleHalfHeight = 0.52;
  private readonly capsuleRadius = 0.38;

  private verticalVelocity = 0;
  private grounded = false;
  private smoothHorizontalVel = new THREE.Vector2(0, 0);
  private accessibleDragging = false;
  private lastMousePos = { x: 0, y: 0 };
  private euler = new THREE.Euler(0, 0, 0, 'YXZ');

  private readonly forwardVec = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  private readonly onLockHandler: () => void;
  private readonly onUnlockHandler: () => void;
  private readonly onErrorHandler: () => void;
  private readonly onMouseDownHandler: (e: Event) => void;
  private readonly onMouseMoveHandler: (e: MouseEvent) => void;
  private readonly onMouseUpHandler: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    physics: PhysicsWorld,
    input: InputManager,
    settingsManager: SettingsManager,
    eventBus: EventBus,
    spawnPos = new THREE.Vector3(0, 1.2, 18)
  ) {
    this.camera = camera;
    this.physics = physics;
    this.input = input;
    this.settingsManager = settingsManager;
    this.eventBus = eventBus;

    this.controls = new PointerLockControls(camera, domElement);
    this.controls.pointerSpeed = settingsManager.get().mouseSensitivity;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI - 0.12;

    // Rapier kinematic position-based player capsule
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawnPos.x,
      spawnPos.y,
      spawnPos.z
    );
    this.body = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(this.capsuleHalfHeight, this.capsuleRadius);
    this.collider = physics.world.createCollider(colliderDesc, this.body);

    this.controller = physics.world.createCharacterController(0.04);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.enableAutostep(0.45, 0.25, false);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((48 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((55 * Math.PI) / 180);

    this.syncCameraToBody();

    this.onLockHandler = () => {
      this.eventBus.emit('pointer:locked', {});
    };
    this.onUnlockHandler = () => {
      this.eventBus.emit('pointer:unlocked', {});
    };
    this.onErrorHandler = () => {
      log.warn('PointerLock error or browser restriction encountered');
      this.eventBus.emit('pointer:error', {
        message: 'Pointer lock blocked by browser. You can enable Accessible Look Mode in Settings or click the canvas again.'
      });
    };

    this.controls.addEventListener('lock', this.onLockHandler);
    this.controls.addEventListener('unlock', this.onUnlockHandler);
    document.addEventListener('pointerlockerror', this.onErrorHandler);

    // Non-pointer-lock accessibility look fallback (drag mouse + arrow keys)
    this.onMouseDownHandler = (ev: Event) => {
      const e = ev as MouseEvent;
      if (!this.settingsManager.get().accessibleLookMode || this.controls.isLocked) return;
      if (e.button === 0 || e.button === 2) {
        this.accessibleDragging = true;
        this.lastMousePos = { x: e.clientX, y: e.clientY };
      }
    };
    this.onMouseMoveHandler = (e: MouseEvent) => {
      if (!this.accessibleDragging || !this.settingsManager.get().accessibleLookMode) return;
      const dx = e.clientX - this.lastMousePos.x;
      const dy = e.clientY - this.lastMousePos.y;
      this.lastMousePos = { x: e.clientX, y: e.clientY };
      const sens = 0.0028 * this.settingsManager.get().mouseSensitivity;
      this.euler.setFromQuaternion(this.camera.quaternion);
      this.euler.y -= dx * sens;
      this.euler.x = THREE.MathUtils.clamp(this.euler.x - dy * sens, -1.42, 1.42);
      this.camera.quaternion.setFromEuler(this.euler);
    };
    this.onMouseUpHandler = () => {
      this.accessibleDragging = false;
    };

    domElement.addEventListener('mousedown', this.onMouseDownHandler);
    window.addEventListener('mousemove', this.onMouseMoveHandler);
    window.addEventListener('mouseup', this.onMouseUpHandler);
  }

  lockPointer(): void {
    const settings = this.settingsManager.get();
    if (settings.accessibleLookMode) return;
    try {
      this.controls.lock();
    } catch (err) {
      log.warn('Failed to request pointer lock', err);
      this.eventBus.emit('pointer:error', {
        message: 'Pointer lock unavailable. Switch to Accessible Look Mode in Settings.'
      });
    }
  }

  unlockPointer(): void {
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
  }

  isLocked(): boolean {
    return this.controls.isLocked;
  }

  setPosition(pos: THREE.Vector3): void {
    this.body.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.verticalVelocity = 0;
    this.smoothHorizontalVel.set(0, 0);
    this.syncCameraToBody();
  }

  getPosition(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  update(dt: number, activePlay: boolean): void {
    const settings = this.settingsManager.get();
    this.controls.pointerSpeed = settings.mouseSensitivity;

    if (!activePlay) {
      this.smoothHorizontalVel.multiplyScalar(0.8);
      return;
    }

    // Optional arrow-key look in Accessible Look Mode
    if (settings.accessibleLookMode) {
      const lookSpeed = 1.8 * settings.mouseSensitivity * dt;
      let yawDelta = 0;
      let pitchDelta = 0;
      if (this.input.isCodeDown('ArrowLeft')) yawDelta += lookSpeed;
      if (this.input.isCodeDown('ArrowRight')) yawDelta -= lookSpeed;
      if (this.input.isCodeDown('ArrowUp')) pitchDelta += lookSpeed * 0.7;
      if (this.input.isCodeDown('ArrowDown')) pitchDelta -= lookSpeed * 0.7;
      if (yawDelta !== 0 || pitchDelta !== 0) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y += yawDelta;
        this.euler.x = THREE.MathUtils.clamp(this.euler.x + pitchDelta, -1.42, 1.42);
        this.camera.quaternion.setFromEuler(this.euler);
      }
    }

    const bindings = settings.keyBindings;
    let moveZ = 0;
    let moveX = 0;
    if (this.input.isCodeDown(bindings.forward)) moveZ += 1;
    if (this.input.isCodeDown(bindings.backward)) moveZ -= 1;
    if (this.input.isCodeDown(bindings.right)) moveX += 1;
    if (this.input.isCodeDown(bindings.left)) moveX -= 1;

    // Derive horizontal movement vectors from camera orientation
    this.camera.getWorldDirection(this.forwardVec);
    this.forwardVec.y = 0;
    if (this.forwardVec.lengthSq() > 1e-6) this.forwardVec.normalize();
    this.rightVec.crossVectors(this.forwardVec, this.upVec).normalize();

    const wishDir = new THREE.Vector3()
      .addScaledVector(this.forwardVec, moveZ)
      .addScaledVector(this.rightVec, moveX);
    if (wishDir.lengthSq() > 1e-6) wishDir.normalize();

    const sprinting = this.input.isCodeDown(bindings.sprint) || this.input.isCodeDown('ShiftRight');
    const targetSpeed = settings.moveSpeed * (sprinting ? 1.55 : 1.0);
    const targetVelX = wishDir.x * targetSpeed;
    const targetVelZ = wishDir.z * targetSpeed;

    // Frame-rate independent exponential smoothing
    const accel = 1 - Math.exp(-14 * dt);
    this.smoothHorizontalVel.x = THREE.MathUtils.lerp(this.smoothHorizontalVel.x, targetVelX, accel);
    this.smoothHorizontalVel.y = THREE.MathUtils.lerp(this.smoothHorizontalVel.y, targetVelZ, accel);

    // Jump & Gravity
    if (this.grounded) {
      if (this.input.isCodeDown(bindings.jump)) {
        this.verticalVelocity = 7.4;
        this.grounded = false;
      } else {
        this.verticalVelocity = -1.2; // Keeps snap-to-ground firm
      }
    } else {
      this.verticalVelocity = Math.max(this.verticalVelocity - 20.0 * dt, -30.0);
    }

    const desiredDelta = {
      x: this.smoothHorizontalVel.x * dt,
      y: this.verticalVelocity * dt,
      z: this.smoothHorizontalVel.y * dt
    };

    this.controller.computeColliderMovement(this.collider, desiredDelta);
    const corrected = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();

    if (this.grounded && this.verticalVelocity < 0) {
      this.verticalVelocity = -0.5;
    }

    const pos = this.body.translation();
    const nextPos = {
      x: THREE.MathUtils.clamp(pos.x + corrected.x, -41.8, 41.8),
      y: Math.max(0.6, pos.y + corrected.y),
      z: THREE.MathUtils.clamp(pos.z + corrected.z, -41.8, 41.8)
    };
    this.body.setNextKinematicTranslation(nextPos);
    this.syncCameraToBody(nextPos);
  }

  private syncCameraToBody(pos?: { x: number; y: number; z: number }): void {
    const p = pos ?? this.body.translation();
    // Eye level relative to capsule center
    this.camera.position.set(p.x, p.y + (this.eyeHeight - 0.9), p.z);
  }

  dispose(): void {
    this.controls.removeEventListener('lock', this.onLockHandler);
    this.controls.removeEventListener('unlock', this.onUnlockHandler);
    document.removeEventListener('pointerlockerror', this.onErrorHandler);
    const dom = this.controls.domElement;
    dom?.removeEventListener('mousedown', this.onMouseDownHandler);
    window.removeEventListener('mousemove', this.onMouseMoveHandler);
    window.removeEventListener('mouseup', this.onMouseUpHandler);
    this.controls.dispose();
    this.physics.world.removeCharacterController(this.controller);
    this.physics.world.removeRigidBody(this.body);
  }
}
