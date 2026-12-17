import * as THREE from 'three';
import { EventBus } from './EventBus';
import { GameLoop } from './GameLoop';
import { GameState } from './GameState';
import { InputManager } from './InputManager';
import { ModuleRegistry } from './ModuleRegistry';
import { SaveManager } from './SaveManager';
import { SceneManager } from './SceneManager';
import { SettingsManager } from './SettingsManager';
import { AssetManager } from './AssetManager';
import { AudioManager } from './AudioManager';
import { Logger } from './Logger';
import { Renderer } from '../engine/renderer/Renderer';
import { GameCamera } from '../engine/renderer/Camera';
import { LightingSystem } from '../engine/renderer/Lighting';
import { MenuBackgroundScene } from '../engine/renderer/MenuScene';
import { PhysicsWorld } from '../engine/physics/PhysicsWorld';
import { PlayerController } from '../engine/physics/PlayerController';
import { InteractableRegistry } from '../engine/interaction/Interactable';
import { ObjectManipulator } from '../engine/interaction/ObjectManipulator';
import { InteractionManager } from '../engine/interaction/InteractionManager';
import { AnimationManager } from '../engine/animation/AnimationManager';
import { ParticleManager } from '../engine/animation/ParticleManager';
import { UIManager } from '../ui/UIManager';
import { LabTopicTab } from '../ui/laboratory/SimulationLabModal';
import { EnvironmentMode, GpuTelemetry, ZoneId } from '../types/common';
import { MonsterSystem } from '../world/entities/MonsterSystem';
import { LearningModuleId } from '../ui/learning-guide/LearningGuideTypes';

const log = new Logger('Game');

interface ActiveBullet {
  mesh: THREE.Group;
  velocity: THREE.Vector3;
  distanceTraveled: number;
  maxDistance: number;
  lifeRemaining: number;
}

/**
 * Core Game Engine coordinator: connects rendering, physics, input, interactions,
 * subject worlds, progression, persistence, and UI.
 */
export class Game {
  private readonly sceneManager = new SceneManager();
  private readonly assetManager = new AssetManager();
  private readonly interactables = new InteractableRegistry();
  private readonly animations = new AnimationManager();

  private renderer: Renderer | null = null;
  private menuScene: MenuBackgroundScene | null = null;
  private camera: GameCamera;
  private lighting: LightingSystem | null = null;
  private physics: PhysicsWorld | null = null;
  private player: PlayerController | null = null;
  private manipulator: ObjectManipulator | null = null;
  private interactionManager: InteractionManager | null = null;
  private particles: ParticleManager | null = null;
  private monsterSystem: MonsterSystem | null = null;
  private weaponViewmodel: THREE.Group | null = null;
  private activeBullets: ActiveBullet[] = [];
  private weaponRecoilTimer = 0;
  private monsterGrowlTimer = 1.5;
  private readonly shootRaycaster = new THREE.Raycaster();
  private loop: GameLoop | null = null;
  private ui: UIManager | null = null;
  private readonly onMouseDownBound: (e: MouseEvent) => void;

  private inWorld = false;
  private activePlay = false;
  private telemetryTimer = 0;
  private readonly onResizeBound: () => void;
  private unsubscribers: Array<() => void> = [];

  constructor(
    private readonly viewportEl: HTMLElement,
    private readonly uiRootEl: HTMLElement,
    private readonly eventBus: EventBus,
    private readonly gameState: GameState,
    private readonly settingsManager: SettingsManager,
    private readonly input: InputManager,
    private readonly audio: AudioManager,
    private readonly saveManager: SaveManager,
    private readonly registry: ModuleRegistry
  ) {
    this.camera = new GameCamera(
      72,
      (viewportEl.clientWidth || window.innerWidth) / Math.max(1, viewportEl.clientHeight || window.innerHeight)
    );
    this.onResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onResizeBound);
    this.onMouseDownBound = (e: MouseEvent) => {
      if (e.button === 0 && this.inWorld && this.activePlay && !this.ui?.isAnyMenuOpen()) {
        this.fireBlaster();
      }
    };
    window.addEventListener('mousedown', this.onMouseDownBound);
  }

  async init(): Promise<void> {
    this.settingsManager.applyDomAccessibility();

    // Load persisted save data safely
    const loaded = await this.saveManager.load();
    this.gameState.replaceAll(loaded.data);
    this.gameState.setMissionCatalog(this.registry.getAllMissions());

    // Initialize WebGL2 GPU Renderer (graceful fallback if unavailable)
    try {
      this.renderer = new Renderer(this.viewportEl, this.settingsManager.get());
      this.menuScene = new MenuBackgroundScene(
        (this.viewportEl.clientWidth || window.innerWidth) / Math.max(1, this.viewportEl.clientHeight || window.innerHeight)
      );
    } catch (err) {
      log.error('WebGL initialization failed; rendering fallback UI notice', err);
      this.viewportEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;height:100%;padding:32px;text-align:center;">
          <div class="card" style="max-width:520px;">
            <h3>WebGL GPU Context Unavailable</h3>
            <p style="color:var(--muted);margin-top:8px;">3D rendering could not start in this browser environment, but you can still use the Simulation Laboratory, Learning Guide, and Engineering Roadmap.</p>
          </div>
        </div>
      `;
    }

    // Initialize UI
    this.ui = new UIManager(
      this.uiRootEl,
      this.eventBus,
      this.gameState,
      this.settingsManager,
      this.registry,
      this.audio,
      this.saveManager,
      {
        onStartNewGame: () => void this.startGame('new'),
        onContinueGame: () => void this.startGame('continue'),
        onResumePlay: () => this.resumeExploration(),
        onSaveNow: async () => {
          this.syncPlayerPositionToState();
          this.gameState.createCheckpoint('Manual Save');
          await this.saveManager.save(this.gameState.getSnapshot());
          this.ui?.hud.pushNotification('Saved', 'Progress & checkpoint saved to IndexedDB.', 'success');
        },
        onResetSave: async () => {
          const fresh = await this.saveManager.reset();
          this.gameState.replaceAll(fresh);
          this.gameState.advanceQuestionRound();
          this.clearActiveBullets();
          if (this.weaponViewmodel) {
            this.weaponViewmodel.visible = false;
          }
          this.monsterSystem?.resetAll();
          this.ui?.hud.refreshQuestAndXp();
          this.teleportToZone('kernel_hub');
          void this.saveManager.save(this.gameState.getSnapshot());
          this.ui?.hud.pushNotification(
            'Progress Reset',
            'Game restarted cleanly. Blaster unequipped and fresh questions loaded.',
            'warning'
          );
        },
        onTeleportZone: (zoneId) => this.teleportToZone(zoneId),
        onDemonstrateLab: (labId, zoneId) => this.demonstrateLabIn3D(labId, zoneId),
        onModuleCompleted: (moduleId) => this.handleConceptCompleted(moduleId),
        onDialogueClosed: () => {
          this.registry.get('operating-systems')?.setProfessorDialogueActive?.(false);
        },
        onReturnToMainMenu: () => this.returnToMainMenu(),
        onRequestPointerLock: () => {
          void this.audio.unlockAndPreload();
          this.player?.lockPointer();
          if (this.settingsManager.get().accessibleLookMode) {
            this.resumeExploration();
          }
        },
        getTelemetry: () => this.getTelemetry()
      }
    );

    this.ui.setHasExistingSave(loaded.hasExisting);
    if (loaded.recovered) {
      this.ui.hud.pushNotification('Save Recovered', 'Corrupted or legacy save data was safely migrated.', 'warning');
    }

    this.bindInputAndEvents();

    // Start single render loop: gentle 30 FPS on Main Menu if 3D menu scene active, paused when menus/modals obscure it
    this.loop = new GameLoop((dt, elapsed) => this.tick(dt, elapsed), 30);
    this.loop.setPaused(!this.menuScene);
    this.loop.start();
  }

  private setActivePlay(active: boolean): void {
    this.activePlay = active;
    if (this.inWorld) {
      const labOpen = Boolean(this.ui?.inWorldLabBar.isOpen());
      this.loop?.setMaxFps(this.settingsManager.get().maxFps);
      this.loop?.setPaused(!(this.activePlay || labOpen));
      if (!this.activePlay && !labOpen) {
        this.renderSingleFrame();
      }
    } else {
      const showingMainMenu = this.ui?.getActiveModal() === 'main_menu';
      this.loop?.setMaxFps(30);
      this.loop?.setPaused(!(showingMainMenu && this.menuScene));
    }
  }

  private renderSingleFrame(): void {
    if (!this.renderer || !this.inWorld) return;
    if (this.player && this.lighting) {
      this.lighting.update(0, this.player.getPosition(), this.sceneManager.scene);
    }
    this.renderer.requestShadowUpdate();
    this.renderer.render(this.sceneManager.scene, this.camera.instance, 0);
    this.ui?.hud.updateGpuTelemetry(this.renderer.getTelemetry());
  }

  private bindInputAndEvents(): void {
    this.unsubscribers.push(
      this.input.onRawKeyDown((e) => {
        if (e.code === 'F3' && this.inWorld) {
          e.preventDefault();
          const open = this.ui?.hud.toggleDiagnostics();
          if (open && this.renderer) {
            this.ui?.hud.updateGpuTelemetry(this.renderer.getTelemetry());
          }
        } else if (e.code === 'KeyV' && this.inWorld && !this.ui?.isAnyMenuOpen()) {
          const order: EnvironmentMode[] = ['day', 'night', 'rain', 'snow'];
          const cur = this.settingsManager.get().environmentMode;
          const next = order[(order.indexOf(cur) + 1) % order.length];
          this.settingsManager.update({ environmentMode: next });
          this.ui?.hud.refreshQuestAndXp();
          this.ui?.hud.pushNotification('Environment Changed', `Sky & weather set to ${next.toUpperCase()}.`, 'info');
        } else if (e.code === 'KeyG' && this.inWorld && this.activePlay && !this.ui?.isAnyMenuOpen()) {
          this.fireBlaster();
        }
      }),
      this.eventBus.on('settings:changed', () => {
        const s = this.settingsManager.get();
        this.loop?.setMaxFps(this.inWorld ? s.maxFps : 30);
        this.camera.setViewDistance(s.viewDistance);
        if (this.renderer && this.renderer.getTelemetry().powerPreference !== s.gpuPreference && !this.inWorld) {
          this.renderer.dispose();
          try {
            this.renderer = new Renderer(this.viewportEl, s);
          } catch (err) {
            log.error('Failed to recreate WebGL renderer with updated GPU preference', err);
          }
        } else {
          this.renderer?.applySettings(s);
        }
        this.lighting?.applySettings(s, this.sceneManager.scene);
        this.assetManager.applyTextureQuality(s.textureQuality);
        this.audio.applyVolumes();
        this.renderSingleFrame();
      }),
      this.eventBus.on('pointer:locked', () => {
        if (!this.inWorld) return;
        this.setActivePlay(true);
        this.ui?.hud.setClickToLockVisible(false);
        this.ui?.closeAllModals();
      }),
      this.eventBus.on('pointer:unlocked', () => {
        if (!this.inWorld) return;
        this.setActivePlay(false);
        if (!this.ui?.isAnyMenuOpen()) {
          this.ui?.openScreen('pause_menu');
        }
      }),
      this.eventBus.on('pointer:error', ({ message }) => {
        this.ui?.hud.pushNotification('Pointer Lock Notice', message, 'warning');
      }),
      this.eventBus.on('mission:completed', () => {
        this.syncPlayerPositionToState();
        void this.saveManager.save(this.gameState.getSnapshot());
      }),
      this.eventBus.on('object:picked', ({ itemId }) => {
        if (itemId) {
          this.gameState.addInventoryItem({
            id: itemId,
            name: itemId,
            description: `Collected 3D Kernel Valley artifact (${itemId}).`,
            category: itemId.startsWith('Page') ? 'memory_page' : 'process_record'
          });
        }
      }),
      this.input.onAction('interact', () => {
        if (this.activePlay && !this.ui?.isAnyMenuOpen()) {
          this.interactionManager?.triggerPrimaryInteract();
        }
      }),
      this.input.onAction('pickup', () => {
        if (this.activePlay && !this.ui?.isAnyMenuOpen()) {
          this.interactionManager?.triggerPickupOrInspect();
        }
      }),
      this.input.onAction('rotateHeld', () => {
        if (this.activePlay && !this.ui?.isAnyMenuOpen()) {
          this.interactionManager?.rotateHeldObject();
        }
      }),
      this.input.onAction('inventory', () => this.toggleMenu('inventory')),
      this.input.onAction('journal', () => this.toggleMenu('journal')),
      this.input.onAction('map', () => this.toggleMenu('map')),
      this.input.onAction('guide', () => this.toggleMenu('guide')),
      this.input.onAction('pause', () => this.handleEscape())
    );
  }

  private toggleMenu(screen: 'inventory' | 'journal' | 'map' | 'guide'): void {
    if (!this.inWorld || !this.ui) return;
    if (this.ui.getActiveModal() === screen) {
      this.ui.closeAllModals();
      this.resumeExploration();
      return;
    }
    this.setActivePlay(false);
    this.player?.unlockPointer();
    this.ui.openScreen(screen);
  }

  private handleEscape(): void {
    if (!this.ui) return;
    if (!this.inWorld) {
      if (this.ui.labModal.isOpen()) {
        this.ui.labModal.close();
        return;
      }
      if (this.ui.getActiveModal() && this.ui.getActiveModal() !== 'main_menu') {
        this.ui.openScreen('main_menu');
        this.setActivePlay(false);
      }
      return;
    }
    if (this.ui.inWorldLabBar.isOpen()) {
      this.ui.inWorldLabBar.close();
      this.resumeExploration();
      return;
    }
    if (this.ui.labModal.isOpen()) {
      this.ui.labModal.close();
      return;
    }
    if (this.ui.dialogueModal.isOpen()) {
      this.ui.dialogueModal.close();
      return;
    }
    const activeModal = this.ui.getActiveModal();
    if (activeModal === 'pause_menu' || activeModal === 'guide' || activeModal === 'map' || activeModal === 'journal' || activeModal === 'inventory') {
      this.ui.closeAllModals();
      this.resumeExploration();
    } else if (this.ui.isAnyMenuOpen()) {
      this.ui.openScreen('pause_menu');
    } else {
      this.setActivePlay(false);
      this.player?.unlockPointer();
      this.ui.openScreen('pause_menu');
    }
  }

  async startGame(mode: 'new' | 'continue'): Promise<void> {
    try {
      void this.audio.unlockAndPreload();
      this.ui?.setLoading(true, 'Initializing Rapier 3D Physics...', 25);

      if (mode === 'new') {
        const fresh = await this.saveManager.reset();
        this.gameState.replaceAll(fresh);
        this.gameState.advanceQuestionRound();
        void this.saveManager.save(this.gameState.getSnapshot());
      }

      this.menuScene?.dispose();
      this.menuScene = null;

      this.ui?.setLoading(true, 'Building Operating Systems Campus & Laboratories...', 65);
      await this.buildActiveWorld();
      this.ui?.setLoading(true, 'Preparing First-Person Controls...', 95);

      this.inWorld = true;
      this.camera.setViewDistance(this.settingsManager.get().viewDistance);
      this.ui?.closeAllModals();
      this.ui?.setLoading(false);
      this.ui?.hud.setVisible(true);
      this.ui?.hud.refreshQuestAndXp();

      const accessible = this.settingsManager.get().accessibleLookMode;
      if (accessible) {
        this.setActivePlay(true);
        this.ui?.hud.setClickToLockVisible(false);
      } else {
        this.setActivePlay(false);
        this.ui?.hud.setClickToLockVisible(true);
      }
      this.renderSingleFrame();
      this.eventBus.emit('game:started', { mode });
    } catch (err) {
      log.error('Failed to start game', err);
      this.ui?.setLoading(false);
      this.ui?.hud.pushNotification('Startup Error', String(err), 'error');
    }
  }

  private async buildActiveWorld(): Promise<void> {
    this.teardownActiveWorld();

    // Initialize Rapier 3D asynchronously
    this.physics = await PhysicsWorld.create();
    this.lighting = new LightingSystem(this.sceneManager.scene, this.settingsManager.get());
    this.particles = new ParticleManager(this.sceneManager.scene, this.settingsManager);

    const dom = this.renderer?.getDomElement() ?? this.viewportEl;
    const spawn = this.gameState.getPlayerPosition();
    this.player = new PlayerController(
      this.camera.instance,
      dom,
      this.physics,
      this.input,
      this.settingsManager,
      this.eventBus,
      new THREE.Vector3(spawn.x, spawn.y, spawn.z)
    );

    this.manipulator = new ObjectManipulator(this.camera.instance, this.physics);
    this.interactionManager = new InteractionManager(
      this.interactables,
      this.manipulator,
      this.camera.instance,
      this.eventBus,
      this.audio,
      this.particles
    );

    const osModule = this.registry.get('operating-systems');
    if (osModule) {
      await osModule.buildWorld({
        scene: this.sceneManager.scene,
        physics: this.physics,
        assets: this.assetManager,
        interactables: this.interactables,
        animations: this.animations,
        eventBus: this.eventBus,
        openTerminal: (terminalType) => {
          this.setActivePlay(false);
          this.player?.unlockPointer();
          if (terminalType === 'journal') {
            this.ui?.openScreen('journal');
          } else if (terminalType === 'guide') {
            this.ui?.openScreen('guide');
          } else {
            this.ui?.openLab(terminalType as LabTopicTab, true);
          }
        },
        openInWorldLab: (controller) => {
          this.player?.unlockPointer();
          this.ui?.openInWorldLab(controller);
          this.setActivePlay(false);
        },
        openNpcDialogue: (npcId, districtContext) => {
          this.setActivePlay(false);
          this.player?.unlockPointer();
          this.ui?.openNpcDialogue(npcId, districtContext);
        },
        openLaboratory: (tab) => {
          this.setActivePlay(false);
          this.player?.unlockPointer();
          this.ui?.openLab((tab as LabTopicTab) ?? 'cpu', false);
        },
        completeObjective: (missionId, objectiveId) => {
          this.gameState.completeObjective(missionId, objectiveId);
          this.gameState.completeMissionIfReady(missionId);
        },
        isZoneUnlocked: (zoneId) => this.gameState.isZoneUnlocked(zoneId),
        isMissionCompleted: (missionId) => this.gameState.isMissionCompleted(missionId),
        teleportPlayer: (pos) => {
          this.player?.setPosition(new THREE.Vector3(pos.x, pos.y, pos.z));
        },
        showNotification: (title, message, tone) => {
          this.ui?.hud.pushNotification(title, message, tone);
        }
      });
    }

    // Spawn roaming Glitch Monsters & attach player blaster viewmodel
    this.monsterSystem = new MonsterSystem();
    this.monsterSystem.attachToScene(this.sceneManager.scene);
    this.attachWeaponViewmodel();
  }

  private resumeExploration(): void {
    if (!this.inWorld) {
      this.setActivePlay(false);
      this.ui?.openScreen('main_menu');
      return;
    }
    this.ui?.closeAllModals();
    if (this.settingsManager.get().accessibleLookMode) {
      this.setActivePlay(true);
      this.ui?.hud.setClickToLockVisible(false);
    } else {
      this.setActivePlay(false);
      this.ui?.hud.setClickToLockVisible(true);
    }
  }

  private teleportToZone(zoneId: ZoneId): void {
    const meta = this.registry.getAllWorlds().find((w) => w.zoneId === zoneId);
    if (!meta || !this.player) return;
    this.player.setPosition(new THREE.Vector3(meta.spawnPoint.x, meta.spawnPoint.y, meta.spawnPoint.z));
    this.camera.instance.lookAt(meta.coordinates.x, 1.8, meta.coordinates.z);
    this.gameState.setActiveZone(zoneId, meta.title);
    this.renderSingleFrame();
    this.ui?.hud.pushNotification('Fast Travel', `Arrived at ${meta.title}.`, 'info');
  }

  private handleConceptCompleted(moduleId: LearningModuleId): void {
    const missionMap: Record<LearningModuleId, { missionId: string; objId: string }> = {
      cpu: { missionId: 'os_mission_cpu', objId: 'cpu_verify_sim' },
      deadlock: { missionId: 'os_mission_deadlock', objId: 'dl_verify_banker' },
      memory: { missionId: 'os_mission_memory', objId: 'mem_verify_lru' },
      sync: { missionId: 'os_mission_sync', objId: 'sync_verify_sim' },
      filesystem: { missionId: 'os_mission_filesystem', objId: 'fs_verify_alloc' },
      disk: { missionId: 'os_mission_disk', objId: 'disk_verify_sim' }
    };
    const m = missionMap[moduleId];
    if (m) {
      this.gameState.completeObjective(m.missionId, m.objId);
      this.gameState.completeMissionIfReady(m.missionId);
    }
    this.gameState.unlockWeapon();
    if (this.weaponViewmodel) {
      this.weaponViewmodel.visible = true;
    }
    this.ui?.hud.refreshQuestAndXp();
    this.ui?.hud.pushNotification(
      'OS Blaster Equipped!',
      'Left-Click or press [G] in 3D view to fire at roaming Glitch Monsters!',
      'success',
      'high'
    );
  }

  private attachWeaponViewmodel(): void {
    if (this.weaponViewmodel) {
      this.camera.instance.remove(this.weaponViewmodel);
    }
    const gun = new THREE.Group();
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.0 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.38), darkMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.24, 10), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.26);

    const muzzleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), glowMat);
    muzzleTip.rotation.x = Math.PI / 2;
    muzzleTip.position.set(0, 0.018, -0.37);

    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.24), glowMat);
    coil.position.set(0, 0.055, -0.04);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.09), trimMat);
    grip.position.set(0, -0.09, 0.10);
    grip.rotation.x = 0.25;

    gun.add(body, barrel, muzzleTip, coil, grip);
    gun.position.set(0.32, -0.26, -0.52);
    gun.visible = this.gameState.hasWeapon();
    this.weaponViewmodel = gun;
    this.camera.instance.add(gun);
    this.sceneManager.scene.add(this.camera.instance);
  }

  private createBulletMesh(): THREE.Group {
    const bullet = new THREE.Group();

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.32, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    core.rotation.x = Math.PI / 2;

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.16, 10),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.22;

    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.07, 0.44, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 })
    );
    aura.rotation.x = Math.PI / 2;

    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.22, 8),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 })
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.25;

    bullet.add(core, tip, aura, tail);
    return bullet;
  }

  private disposeBulletMesh(mesh: THREE.Group): void {
    this.sceneManager.scene.remove(mesh);
    mesh.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }

  private clearActiveBullets(): void {
    for (const b of this.activeBullets) {
      this.disposeBulletMesh(b.mesh);
    }
    this.activeBullets = [];
  }

  private computeStereoPan(worldPos: THREE.Vector3): number {
    const camPos = this.camera.instance.position;
    const toTarget = worldPos.clone().sub(camPos);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.instance.quaternion);
    const len = toTarget.length();
    if (len < 0.001) return 0;
    return THREE.MathUtils.clamp(toTarget.divideScalar(len).dot(right), -1, 1);
  }

  private fireBlaster(): void {
    if (!this.gameState.hasWeapon()) {
      this.ui?.hud.pushNotification(
        'Blaster Locked',
        'Complete any OS concept module (Challenge or Knowledge Check) to unlock the OS Blaster!',
        'warning'
      );
      return;
    }
    if (!this.monsterSystem) return;
    void this.audio.unlockAndPreload();
    this.audio.playBlasterShot();
    this.weaponRecoilTimer = 0.12;

    this.camera.instance.updateMatrixWorld();
    this.shootRaycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera.instance);
    this.shootRaycaster.far = 45;
    const targets = this.monsterSystem.getInteractableMeshes();
    const hits = this.shootRaycaster.intersectObjects(targets, true);

    const muzzleWorld = new THREE.Vector3(0.32, -0.22, -0.92).applyMatrix4(this.camera.instance.matrixWorld);
    const aimPoint =
      hits.length > 0
        ? hits[0].point.clone()
        : this.shootRaycaster.ray.origin.clone().add(this.shootRaycaster.ray.direction.clone().multiplyScalar(40));

    this.particles?.emitBurst(muzzleWorld, 0x38bdf8, 8);

    const dir = aimPoint.clone().sub(muzzleWorld);
    if (dir.lengthSq() < 0.001) {
      dir.copy(this.shootRaycaster.ray.direction);
    }
    dir.normalize();

    const bulletMesh = this.createBulletMesh();
    bulletMesh.position.copy(muzzleWorld);
    bulletMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    this.sceneManager.scene.add(bulletMesh);

    this.activeBullets.push({
      mesh: bulletMesh,
      velocity: dir.multiplyScalar(54),
      distanceTraveled: 0,
      maxDistance: 44,
      lifeRemaining: 1.0
    });
  }

  private resolveMonsterId(obj: THREE.Object3D | null): string | undefined {
    let cur = obj;
    while (cur) {
      if (typeof cur.userData.monsterId === 'string') {
        return cur.userData.monsterId;
      }
      cur = cur.parent;
    }
    return undefined;
  }

  private applyBulletImpact(monsterId: string, impactPos: THREE.Vector3): void {
    if (!this.monsterSystem) return;
    const res = this.monsterSystem.damageMonster(monsterId, 50);
    if (!res.hit) return;

    const hitPos = res.position ?? impactPos;
    const pan = this.computeStereoPan(hitPos);
    this.audio.playBulletHit(res.killed, pan);
    this.particles?.emitBurst(hitPos, res.killed ? 0x22c55e : 0xf59e0b, res.killed ? 32 : 16);

    if (res.killed) {
      this.gameState.recordMonsterDefeat();
      this.ui?.hud.refreshQuestAndXp();
      this.ui?.hud.pushNotification('Glitch Eliminated!', `Defeated ${res.monsterName} (+25 XP)!`, 'success');
    }
  }

  private updateBullets(dt: number): void {
    if (this.activeBullets.length === 0) return;
    const stepRay = new THREE.Raycaster();
    const seg = new THREE.Vector3();
    const targets = this.monsterSystem ? this.monsterSystem.getInteractableMeshes() : [];

    for (let i = this.activeBullets.length - 1; i >= 0; i--) {
      const b = this.activeBullets[i];
      const prevPos = b.mesh.position.clone();
      const stepVec = b.velocity.clone().multiplyScalar(dt);
      const stepLen = stepVec.length();
      const nextPos = prevPos.clone().add(stepVec);

      let hitMonsterId: string | undefined;
      let hitPoint = nextPos;

      if (this.monsterSystem && stepLen > 0.0001) {
        stepRay.set(prevPos, seg.copy(stepVec).divideScalar(stepLen));
        stepRay.near = 0;
        stepRay.far = stepLen + 0.35;
        const hits = stepRay.intersectObjects(targets, true);
        if (hits.length > 0) {
          hitMonsterId = this.resolveMonsterId(hits[0].object);
          hitPoint = hits[0].point.clone();
        } else {
          // Generous swept sphere proximity check against alive monster centers
          const line = new THREE.Line3(prevPos, nextPos);
          const closest = new THREE.Vector3();
          for (const m of this.monsterSystem.monsters) {
            if (!m.alive) continue;
            const center = new THREE.Vector3(m.x, 1.35, m.z);
            line.closestPointToPoint(center, true, closest);
            if (closest.distanceTo(center) <= 0.85) {
              hitMonsterId = m.id;
              hitPoint = closest.clone();
              break;
            }
          }
        }
      }

      if (hitMonsterId) {
        this.applyBulletImpact(hitMonsterId, hitPoint);
        this.disposeBulletMesh(b.mesh);
        this.activeBullets.splice(i, 1);
        continue;
      }

      b.mesh.position.copy(nextPos);
      b.mesh.rotateZ(dt * 18);
      b.distanceTraveled += stepLen;
      b.lifeRemaining -= dt;

      if (b.distanceTraveled >= b.maxDistance || b.lifeRemaining <= 0) {
        this.disposeBulletMesh(b.mesh);
        this.activeBullets.splice(i, 1);
      }
    }
  }

  private restartAfterDeath(): void {
    this.gameState.resetHealth();
    this.gameState.lockWeapon();
    this.gameState.advanceQuestionRound();
    this.clearActiveBullets();
    if (this.weaponViewmodel) {
      this.weaponViewmodel.visible = false;
    }
    this.monsterSystem?.resetAll();
    this.player?.setPosition(new THREE.Vector3(0, 1.2, 34));
    this.camera.instance.lookAt(0, 1.6, 20);
    void this.saveManager.save(this.gameState.getSnapshot());
    this.ui?.hud.refreshQuestAndXp();
    this.ui?.hud.pushNotification(
      'System Restarted!',
      'A Kernel Glitch drained your health! Respawned without OS Blaster — complete any module to re-equip it.',
      'error',
      'high'
    );
    this.renderSingleFrame();
  }

  private demonstrateLabIn3D(labId: string, zoneId: ZoneId): void {
    const meta = this.registry.getAllWorlds().find((w) => w.zoneId === zoneId);
    if (meta && this.player) {
      // Position inside the south foreground of the lab looking north at hardware & live wall display
      this.player.setPosition(new THREE.Vector3(meta.coordinates.x, 1.45, meta.coordinates.z + 4.1));
      this.camera.instance.lookAt(meta.coordinates.x, 1.55, meta.coordinates.z - 4.0);
      this.gameState.setActiveZone(zoneId, meta.title);
    }
    for (const mod of this.registry.getAll()) {
      const controller = mod.getLabController?.(labId);
      if (controller) {
        this.player?.unlockPointer();
        controller.play();
        this.ui?.openInWorldLab(controller);
        this.setActivePlay(false);
        this.ui?.hud.pushNotification('3D Demonstration Active', `Observing ${meta?.title ?? labId} live execution.`, 'info');
        return;
      }
    }
    this.ui?.openLab(labId as LabTopicTab, false);
  }

  private returnToMainMenu(): void {
    this.syncPlayerPositionToState();
    void this.saveManager.save(this.gameState.getSnapshot());
    this.inWorld = false;
    this.player?.unlockPointer();
    this.teardownActiveWorld();
    if (this.renderer && !this.menuScene) {
      this.menuScene = new MenuBackgroundScene(
        (this.viewportEl.clientWidth || window.innerWidth) / Math.max(1, this.viewportEl.clientHeight || window.innerHeight)
      );
    }
    this.ui?.hud.setVisible(false);
    this.ui?.setHasExistingSave(true);
    this.ui?.openScreen('main_menu');
    this.setActivePlay(false);
  }

  private syncPlayerPositionToState(): void {
    if (!this.player) return;
    const p = this.player.getPosition();
    this.gameState.setPlayerPosition({ x: p.x, y: p.y, z: p.z });
  }

  private tick(dt: number, elapsed: number): void {
    if (!this.inWorld && this.menuScene && this.renderer) {
      this.menuScene.update(dt, elapsed, this.settingsManager.get().reducedMotion);
      this.renderer.render(this.menuScene.scene, this.menuScene.camera, dt);
      return;
    }

    if (this.inWorld && this.physics && this.player) {
      this.player.update(dt, this.activePlay);
      this.physics.step(dt);
      const pPos = this.player.getPosition();
      this.interactionManager?.update(dt, this.activePlay);
      this.animations.update(dt, elapsed);
      this.particles?.update(dt);
      this.lighting?.update(dt, pPos, this.sceneManager.scene);

      if (this.weaponViewmodel && this.weaponRecoilTimer > 0) {
        this.weaponRecoilTimer = Math.max(0, this.weaponRecoilTimer - dt);
        const recoilProgress = this.weaponRecoilTimer / 0.12;
        this.weaponViewmodel.position.z = -0.52 + recoilProgress * 0.08;
        this.weaponViewmodel.rotation.x = recoilProgress * 0.14;
      } else if (this.weaponViewmodel) {
        this.weaponViewmodel.position.z = -0.52;
        this.weaponViewmodel.rotation.x = 0;
      }

      this.updateBullets(dt);

      for (const mod of this.registry.getAll()) {
        mod.updateWorld?.(dt, elapsed, pPos);
      }
      if (this.monsterSystem && this.activePlay) {
        const allowRespawn = this.gameState.hasWeapon();
        const combat = this.monsterSystem.update(dt, elapsed, pPos.x, pPos.z, allowRespawn);

        if (combat.respawned.length > 0) {
          for (const r of combat.respawned) {
            this.particles?.emitBurst(r.position, 0xa855f7, 20);
          }
          const pan = this.computeStereoPan(combat.respawned[0].position);
          this.audio.playMonsterGrowl(pan, 0.55);
        }

        if (combat.nearestAliveDist <= 18 && combat.nearestAlivePos) {
          this.monsterGrowlTimer -= dt;
          if (this.monsterGrowlTimer <= 0) {
            this.monsterGrowlTimer = combat.anyChasing ? 2.8 : 4.6;
            const pan = this.computeStereoPan(combat.nearestAlivePos);
            const intensity = Math.max(0.2, 1 - combat.nearestAliveDist / 20);
            this.audio.playMonsterGrowl(pan, intensity);
          }
        }

        if (combat.damageDealt > 0) {
          const pan = combat.attackerPos ? this.computeStereoPan(combat.attackerPos) : 0;
          this.audio.playMonsterAttack(pan);
          this.ui?.hud.flashDamage();
          const hp = this.gameState.damagePlayer(combat.damageDealt);
          this.ui?.hud.refreshQuestAndXp();
          if (hp <= 0) {
            this.restartAfterDeath();
          } else {
            this.ui?.hud.pushNotification(
              'Under Attack!',
              `${combat.attackerName ?? 'Glitch Monster'} hit you (-${combat.damageDealt} HP)!`,
              'warning'
            );
          }
        }
      }
      const activeLab = this.ui?.getActiveLabController();
      if (activeLab) {
        activeLab.update(dt, (snap) => this.ui?.inWorldLabBar.update(snap));
      }
    }

    if (this.renderer && this.inWorld) {
      this.renderer.render(this.sceneManager.scene, this.camera.instance, dt);
      this.telemetryTimer += dt;
      if (this.telemetryTimer >= 0.4) {
        this.telemetryTimer = 0;
        this.ui?.hud.updateGpuTelemetry(this.renderer.getTelemetry());
      }
    }
  }

  private handleResize(): void {
    const w = this.viewportEl.clientWidth || window.innerWidth;
    const h = this.viewportEl.clientHeight || window.innerHeight;
    this.camera.updateAspect(w, h);
    this.menuScene?.updateAspect(w, h);
    this.renderer?.resize();
    if (this.inWorld && !this.activePlay) {
      this.renderSingleFrame();
    }
  }

  getTelemetry(): GpuTelemetry | null {
    return this.renderer ? this.renderer.getTelemetry() : null;
  }

  private teardownActiveWorld(): void {
    this.clearActiveBullets();
    if (this.weaponViewmodel) {
      this.camera.instance.remove(this.weaponViewmodel);
      this.weaponViewmodel = null;
    }
    this.sceneManager.scene.remove(this.camera.instance);
    this.monsterSystem = null;
    this.interactionManager?.dispose();
    this.interactionManager = null;
    this.manipulator = null;
    this.player?.dispose();
    this.player = null;
    this.particles?.clear();
    this.particles = null;
    this.animations.clear();
    this.interactables.clear();
    this.registry.disposeAll();
    this.sceneManager.clearScene();
    this.physics?.dispose();
    this.physics = null;
  }

  dispose(): void {
    this.loop?.stop();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('mousedown', this.onMouseDownBound);
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers = [];
    this.teardownActiveWorld();
    this.menuScene?.dispose();
    this.menuScene = null;
    this.renderer?.dispose();
    this.assetManager.dispose();
    this.audio.dispose();
    this.input.dispose();
    this.eventBus.clear();
  }
}
