import { EventBus } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { SettingsManager } from '../core/SettingsManager';
import { ModuleRegistry } from '../core/ModuleRegistry';
import { AudioManager } from '../core/AudioManager';
import { SaveManager } from '../core/SaveManager';
import { ACHIEVEMENTS } from '../gameplay/achievements/achievementsData';
import { IMPROVEMENT_ROADMAP, RoadmapPriority } from '../data/roadmap/improvements';
import { EnvironmentMode, GpuPowerPreference, GpuTelemetry, GraphicsQualityPreset, KeyBindings, ZoneId } from '../types/common';
import { HudOverlay } from './hud/HudOverlay';
import { DialogueModal } from './dialogue/DialogueModal';
import { LabTopicTab, SimulationLabModal } from './laboratory/SimulationLabModal';
import { InWorldLabControlBar, Active3DLabId } from './laboratory/InWorldLabControlBar';
import { ILabController } from '../labs/common/LabController';
import { LearningGuideView } from './learning-guide/LearningGuideView';
import { LearningModuleId } from './learning-guide/LearningGuideTypes';
import { CampusMapView } from './components/CampusMapView';
import { NpcDistrictContext } from '../subjects/contracts/SubjectModule';

export type ModalScreenName =
  | 'main_menu'
  | 'pause_menu'
  | 'tutorial'
  | 'inventory'
  | 'journal'
  | 'map'
  | 'guide'
  | 'achievements'
  | 'credits'
  | 'diagnostics'
  | 'settings'
  | 'need_improvement';

export interface UIActions {
  onStartNewGame: () => void;
  onContinueGame: () => void;
  onResumePlay: () => void;
  onSaveNow: () => Promise<void>;
  onResetSave: () => Promise<void>;
  onTeleportZone: (zoneId: ZoneId) => void;
  onDemonstrateLab: (labId: Active3DLabId, zoneId: ZoneId) => void;
  onModuleCompleted?: (moduleId: LearningModuleId) => void;
  onDialogueClosed?: () => void;
  onReturnToMainMenu: () => void;
  onRequestPointerLock: () => void;
  getTelemetry: () => GpuTelemetry | null;
}

/**
 * Coordinates the Cinematic Main Menu (OSQUEST), Loading Screen, HUD,
 * Stepped Learning Guide, Interactive Campus Map, Simulation Laboratory, Credits,
 * Diagnostics, Settings, and Improvement Roadmap.
 */
export class UIManager {
  public readonly hud: HudOverlay;
  public readonly labModal: SimulationLabModal;
  public readonly inWorldLabBar: InWorldLabControlBar;
  public readonly dialogueModal: DialogueModal;

  private readonly mainMenuRoot: HTMLElement;
  private readonly modalRoot: HTMLElement;
  private readonly loadingRoot: HTMLElement;
  private activeLabController: ILabController | null = null;
  private learningGuideView: LearningGuideView | null = null;

  private activeModal: ModalScreenName | null = 'main_menu';
  private hasSave = false;
  private roadmapFilter: 'ALL' | RoadmapPriority = 'ALL';
  private selectedGuideIndex = 0;

  constructor(
    rootEl: HTMLElement,
    eventBus: EventBus,
    private readonly gameState: GameState,
    private readonly settingsManager: SettingsManager,
    private readonly registry: ModuleRegistry,
    private readonly audio: AudioManager,
    private readonly saveManager: SaveManager,
    private readonly actions: UIActions
  ) {
    this.hud = new HudOverlay(
      rootEl,
      eventBus,
      gameState,
      settingsManager,
      () => this.actions.onRequestPointerLock()
    );

    this.labModal = new SimulationLabModal(
      rootEl,
      gameState,
      eventBus,
      audio,
      () => this.handleSubModalClosed()
    );

    this.inWorldLabBar = new InWorldLabControlBar(rootEl, {
      onSelectOption: (_id, val) => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.selectOption(val));
        }
      },
      onPlayPause: () => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.togglePlay());
        }
      },
      onStepForward: () => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.stepForward());
        }
      },
      onStepBackward: () => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.stepBackward());
        }
      },
      onReset: () => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.reset());
        }
      },
      onCycleSpeed: () => {
        if (this.activeLabController) {
          this.inWorldLabBar.update(this.activeLabController.cycleSpeed());
        }
      },
      onOpenFullLab: (id) => {
        this.activeLabController = null;
        this.openLab(id, true);
      },
      onClose: () => {
        this.activeLabController = null;
        this.handleSubModalClosed();
      }
    });

    this.dialogueModal = new DialogueModal(
      rootEl,
      gameState,
      eventBus,
      (tab, fromMission) => this.labModal.open(tab, fromMission),
      (labId, zoneId) => this.actions.onDemonstrateLab(labId, zoneId),
      (moduleId) => {
        const modOrder: LearningModuleId[] = ['cpu', 'deadlock', 'memory', 'sync', 'filesystem', 'disk'];
        const idx = modOrder.indexOf(moduleId);
        if (idx >= 0) this.selectedGuideIndex = idx;
        this.actions.onDialogueClosed?.();
        this.openScreen('guide');
      },
      () => {
        this.actions.onDialogueClosed?.();
        this.handleSubModalClosed();
      }
    );

    this.mainMenuRoot = document.createElement('div');
    this.mainMenuRoot.className = 'main-menu-backdrop open';
    this.mainMenuRoot.id = 'osquest-main-menu';
    rootEl.appendChild(this.mainMenuRoot);

    this.modalRoot = document.createElement('div');
    this.modalRoot.className = 'overlay-screen';
    this.modalRoot.id = 'app-screen-overlay';
    rootEl.appendChild(this.modalRoot);

    this.loadingRoot = document.createElement('div');
    this.loadingRoot.className = 'loading-overlay';
    this.loadingRoot.id = 'osquest-loading';
    rootEl.appendChild(this.loadingRoot);

    this.renderMainMenu();
  }

  setLoading(visible: boolean, message = 'Initializing Operating Systems Campus...', percent = 30): void {
    if (!visible) {
      this.loadingRoot.classList.remove('open');
      return;
    }
    this.loadingRoot.classList.add('open');
    this.loadingRoot.innerHTML = `
      <div class="loading-box">
        <h2 style="font-size:32px;color:#fff;">OSQUEST</h2>
        <p style="color:var(--muted);margin-top:8px;">${message}</p>
        <div class="progress-track"><div class="progress-fill" style="width:${percent}%;"></div></div>
        <div style="font-family:var(--font-mono);font-size:13px;color:var(--accent);">${percent}%</div>
      </div>
    `;
  }

  setHasExistingSave(exists: boolean): void {
    this.hasSave = exists;
    if (this.activeModal === 'main_menu') {
      this.renderMainMenu();
    }
  }

  isAnyMenuOpen(): boolean {
    return (
      this.activeModal !== null ||
      this.labModal.isOpen() ||
      this.dialogueModal.isOpen() ||
      this.inWorldLabBar.isOpen()
    );
  }

  getActiveLabController(): ILabController | null {
    return this.activeLabController;
  }

  openInWorldLab(controller: ILabController): void {
    this.activeModal = null;
    this.mainMenuRoot.classList.remove('open');
    this.modalRoot.classList.remove('open');
    this.hud.setClickToLockVisible(false);
    this.activeLabController = controller;
    this.inWorldLabBar.open(controller.getSnapshot());
  }

  getActiveModal(): ModalScreenName | null {
    return this.activeModal;
  }

  openScreen(screen: ModalScreenName, guideStageOverride?: number): void {
    if (screen !== 'guide') {
      this.learningGuideView?.dispose();
      this.learningGuideView = null;
    }
    this.activeModal = screen;
    this.hud.setClickToLockVisible(false);

    if (screen === 'main_menu') {
      this.modalRoot.classList.remove('open');
      this.mainMenuRoot.classList.add('open');
      this.renderMainMenu();
      return;
    }

    this.mainMenuRoot.classList.remove('open');
    this.modalRoot.classList.add('open');
    this.renderScreen(screen, guideStageOverride);
  }

  closeAllModals(): void {
    this.learningGuideView?.dispose();
    this.learningGuideView = null;
    this.activeModal = null;
    this.mainMenuRoot.classList.remove('open');
    this.modalRoot.classList.remove('open');
    if (this.labModal.isOpen()) this.labModal.close();
    if (this.dialogueModal.isOpen()) this.dialogueModal.close();
    if (this.inWorldLabBar.isOpen()) {
      this.inWorldLabBar.close();
      this.activeLabController = null;
    }
  }

  openLab(tab: LabTopicTab = 'cpu', _fromMission = false): void {
    const modOrder: LearningModuleId[] = ['cpu', 'deadlock', 'memory', 'sync', 'filesystem', 'disk'];
    const idx = modOrder.indexOf(tab);
    if (idx >= 0) this.selectedGuideIndex = idx;
    this.openScreen('guide', 3); // Open unified Learning Guide directly on the Experiment/Sim stage
  }

  openNpcDialogue(npcId: string, districtContext?: NpcDistrictContext): void {
    const npc = this.registry.getAllNpcs().find((n) => n.id === npcId);
    const guideByModule: Record<LearningModuleId, string> = {
      cpu: 'guide_cpu_scheduling',
      deadlock: 'guide_deadlock',
      memory: 'guide_memory',
      sync: 'guide_synchronization',
      filesystem: 'guide_filesystem',
      disk: 'guide_disk'
    };
    const desiredGuideId = districtContext ? guideByModule[districtContext.moduleId] : npc?.guideId;
    const guide = desiredGuideId
      ? this.registry.getAllGuides().find((g) => g.id === desiredGuideId)
      : undefined;
    if (!npc || !guide) return;
    this.activeModal = null;
    this.mainMenuRoot.classList.remove('open');
    this.modalRoot.classList.remove('open');
    this.hud.setClickToLockVisible(false);
    this.dialogueModal.open(npc, guide, districtContext);
  }

  private handleSubModalClosed(): void {
    this.actions.onResumePlay();
  }

  private renderScreen(screen: ModalScreenName, guideStageOverride?: number): void {
    if (screen === 'pause_menu') this.renderPauseMenu();
    else if (screen === 'tutorial') this.renderTutorial();
    else if (screen === 'inventory') this.renderInventory();
    else if (screen === 'journal') this.renderJournal();
    else if (screen === 'map') this.renderWorldMap();
    else if (screen === 'guide') this.renderLearningGuide(guideStageOverride);
    else if (screen === 'achievements') this.renderAchievementsAndStats();
    else if (screen === 'credits') this.renderCredits();
    else if (screen === 'diagnostics') this.renderDiagnostics();
    else if (screen === 'settings') this.renderSettings();
    else if (screen === 'need_improvement') this.renderNeedImprovement();
  }

  private renderMainMenu(): void {
    const t = this.actions.getTelemetry();
    const gpuLabel = t
      ? t.isSoftwareRenderer
        ? `⚠ CPU Software Fallback (${t.gpuRenderer})`
        : `${t.backend} • ${t.gpuRenderer.slice(0, 32)}`
      : 'Three.js WebGL2 Ready';

    this.mainMenuRoot.innerHTML = `
      <div class="main-menu-card">
        <h1 class="menu-brand-title">OSQUEST</h1>
        <p class="menu-brand-subtitle">An educational first-person Computer Science exploration game.</p>

        <div class="menu-stack">
          <button class="menu-btn primary" id="mm-new">PLAY</button>
          <button class="menu-btn" id="mm-continue" ${this.hasSave ? '' : 'disabled'}>CONTINUE</button>
          <button class="menu-btn" id="mm-guide">LEARNING GUIDE</button>
          <button class="menu-btn" id="mm-lab">SIMULATION LABORATORY</button>
          <button class="menu-btn" id="mm-settings">SETTINGS</button>
          <button class="menu-btn" id="mm-credits">CREDITS</button>
        </div>

        <div class="menu-status-row">
          <span>${gpuLabel}</span>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="mm-tutorial" style="padding:6px 10px;font-size:13px;">Tutorial</button>
            <button class="btn" id="mm-improve" style="padding:6px 10px;font-size:13px;">Improvement Roadmap</button>
          </div>
        </div>
      </div>
    `;

    this.mainMenuRoot.querySelector('#mm-new')?.addEventListener('click', () => {
      this.audio.play('click');
      this.actions.onStartNewGame();
    });
    this.mainMenuRoot.querySelector('#mm-continue')?.addEventListener('click', () => {
      this.audio.play('click');
      this.actions.onContinueGame();
    });
    this.mainMenuRoot.querySelector('#mm-guide')?.addEventListener('click', () => {
      this.audio.play('click');
      this.openScreen('guide');
    });
    this.mainMenuRoot.querySelector('#mm-lab')?.addEventListener('click', () => {
      this.audio.play('click');
      this.openLab('cpu', false);
    });
    this.mainMenuRoot.querySelector('#mm-settings')?.addEventListener('click', () => {
      this.audio.play('click');
      this.openScreen('settings');
    });
    this.mainMenuRoot.querySelector('#mm-credits')?.addEventListener('click', () => {
      this.audio.play('click');
      this.openScreen('credits');
    });
    this.mainMenuRoot.querySelector('#mm-tutorial')?.addEventListener('click', () => this.openScreen('tutorial'));
    this.mainMenuRoot.querySelector('#mm-improve')?.addEventListener('click', () => this.openScreen('need_improvement'));
  }

  private renderPauseMenu(): void {
    const env = this.settingsManager.get().environmentMode;
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:720px;">
        <div class="panel-header">
          <h2>Game Paused</h2>
          <button class="btn btn-primary" id="pm-resume">Resume [ESC]</button>
        </div>
        <div class="panel-body">
          <div class="card" style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong>Sky & Weather Environment [V]:</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${(['day', 'night', 'rain', 'snow'] as EnvironmentMode[])
                  .map(
                    (m) =>
                      `<button class="btn ${env === m ? 'btn-primary' : ''}" data-pm-env="${m}">${
                        m === 'day' ? '☀️ Day' : m === 'night' ? '🌙 Night' : m === 'rain' ? '🌧️ Rain' : '❄️ Snow'
                      }</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>
          <div class="grid-cards" style="grid-template-columns:repeat(2,1fr);">
            <button class="btn btn-primary" id="pm-resume-2">Resume Exploration</button>
            <button class="btn btn-success" id="pm-save">Save Checkpoint</button>
            <button class="btn" id="pm-journal">Mission Center [J]</button>
            <button class="btn" id="pm-inventory">Inventory [Tab]</button>
            <button class="btn" id="pm-map">Campus Map [M]</button>
            <button class="btn" id="pm-guide">Learning Guide [I]</button>
            <button class="btn" id="pm-lab">Simulation Laboratory</button>
            <button class="btn" id="pm-stats">Achievements & Stats</button>
            <button class="btn" id="pm-diag">GPU Diagnostics [F3]</button>
            <button class="btn" id="pm-settings">Settings</button>
            <button class="btn" id="pm-improve">Improvement Roadmap</button>
            <button class="btn" id="pm-export">Export Save JSON</button>
            <button class="btn btn-danger" id="pm-reset">Reset Progress</button>
            <button class="btn" id="pm-main">Return to Menu</button>
          </div>
        </div>
      </div>
    `;

    const resume = () => {
      this.closeAllModals();
      this.actions.onResumePlay();
    };
    this.modalRoot.querySelector('#pm-resume')?.addEventListener('click', resume);
    this.modalRoot.querySelector('#pm-resume-2')?.addEventListener('click', resume);
    this.modalRoot.querySelector('#pm-save')?.addEventListener('click', () => void this.actions.onSaveNow());
    this.modalRoot.querySelector('#pm-journal')?.addEventListener('click', () => this.openScreen('journal'));
    this.modalRoot.querySelector('#pm-inventory')?.addEventListener('click', () => this.openScreen('inventory'));
    this.modalRoot.querySelector('#pm-map')?.addEventListener('click', () => this.openScreen('map'));
    this.modalRoot.querySelector('#pm-guide')?.addEventListener('click', () => this.openScreen('guide'));
    this.modalRoot.querySelector('#pm-lab')?.addEventListener('click', () => this.openLab('cpu', false));
    this.modalRoot.querySelector('#pm-stats')?.addEventListener('click', () => this.openScreen('achievements'));
    this.modalRoot.querySelector('#pm-diag')?.addEventListener('click', () => this.openScreen('diagnostics'));
    this.modalRoot.querySelector('#pm-settings')?.addEventListener('click', () => this.openScreen('settings'));
    this.modalRoot.querySelector('#pm-improve')?.addEventListener('click', () => this.openScreen('need_improvement'));
    this.modalRoot.querySelector('#pm-export')?.addEventListener('click', () => {
      const json = this.saveManager.exportJson(this.gameState.getSnapshot());
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `osquest-save-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
    this.modalRoot.querySelector('#pm-reset')?.addEventListener('click', () => void this.actions.onResetSave());
    this.modalRoot.querySelector('#pm-main')?.addEventListener('click', () => this.actions.onReturnToMainMenu());
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-pm-env]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextEnv = btn.dataset.pmEnv as EnvironmentMode;
        this.settingsManager.update({ environmentMode: nextEnv });
        this.hud.refreshQuestAndXp();
        this.renderPauseMenu();
      });
    });
  }

  private renderTutorial(): void {
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:820px;">
        <div class="panel-header">
          <h2>First-Time Explorer Onboarding</h2>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="tut-back">Back</button>
            <button class="btn btn-primary" id="tut-start">Start Exploring</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="grid-cards">
            <div class="card">
              <h4>1. First-Person Movement</h4>
              <p style="color:var(--muted);margin-top:6px;">Use <strong>W A S D</strong> to walk, <strong>Shift</strong> to sprint, <strong>Space</strong> to jump, and move your mouse to look (or turn on Accessible Look Mode in Settings).</p>
            </div>
            <div class="card">
              <h4>2. Contextual Interaction</h4>
              <p style="color:var(--muted);margin-top:6px;">Aim the center reticle at lab doors, switches, simulation terminals, and instructors, then press <strong>E</strong> to interact.</p>
            </div>
            <div class="card">
              <h4>3. Physical 3D Objects</h4>
              <p style="color:var(--muted);margin-top:6px;">Pick up Process Cubes (P1–P4) and Page Cubes with <strong>F</strong>, rotate with <strong>R</strong>, and press <strong>E</strong> on target pedestals to install them.</p>
            </div>
            <div class="card">
              <h4>4. Navigation & Guides</h4>
              <p style="color:var(--muted);margin-top:6px;">Press <strong>J</strong> for Missions, <strong>M</strong> for the interactive Campus Map, <strong>I</strong> for stepped Learning Guides, and <strong>F3</strong> for GPU diagnostics.</p>
            </div>
            <div class="card" style="grid-column:1 / -1;border-color:rgba(56,189,248,0.4);">
              <h4 style="color:var(--accent);">5. Unlocking the OS Blaster &amp; Defeating Glitch Monsters</h4>
              <p style="color:var(--muted);margin-top:6px;">Complete any Operating Systems module's <strong>Practical Challenge</strong> or <strong>Knowledge Check</strong> (<kbd>I</kbd>) to equip the <strong>OS Blaster</strong>. Aim at roaming Glitch Monsters and <strong>Left-Click</strong> or press <strong>G</strong> to fire plasma bullets (2 hits eliminate a monster for +25 XP). Note: restarting resets your weapon, so complete a module again to re-arm!</p>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#tut-back')?.addEventListener('click', () => this.openScreen('main_menu'));
    this.modalRoot.querySelector('#tut-start')?.addEventListener('click', () => this.actions.onStartNewGame());
  }

  private renderInventory(): void {
    const items = this.gameState.getInventory();
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:780px;">
        <div class="panel-header">
          <h2>Inventory</h2>
          <button class="btn btn-primary" id="inv-close">Back [ESC]</button>
        </div>
        <div class="panel-body">
          ${
            items.length === 0
              ? `<p style="color:var(--muted);">No items collected yet. Pick up Process Cubes or Page Cubes inside the Operating Systems labs.</p>`
              : `<div class="grid-cards">${items
                  .map(
                    (it) => `
                  <div class="card">
                    <span class="tag">${it.category}</span>
                    <h4 style="margin:8px 0 4px;">${it.name}</h4>
                    <p style="color:var(--muted);">${it.description}</p>
                  </div>`
                  )
                  .join('')}</div>`
          }
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#inv-close')?.addEventListener('click', () => {
      this.closeAllModals();
      this.actions.onResumePlay();
    });
  }

  private renderJournal(): void {
    const missions = this.gameState.getMissions();
    const activeId = this.gameState.getActiveMissionId();
    this.modalRoot.innerHTML = `
      <div class="panel-window">
        <div class="panel-header">
          <h2>Mission Center — Operating Systems</h2>
          <button class="btn btn-primary" id="jrn-close">Back [ESC]</button>
        </div>
        <div class="panel-body">
          <div class="grid-cards">
            ${missions
              .map((m) => {
                const done = this.gameState.isMissionCompleted(m.id);
                const isActive = m.id === activeId;
                const locked = m.prerequisites.some((p) => !this.gameState.isMissionCompleted(p));
                return `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                      <span class="tag ${done ? 'ok' : isActive ? 'warn' : ''}">${done ? 'Completed' : locked ? 'Locked' : isActive ? 'Active' : 'Available'}</span>
                      <span class="tag">${m.difficulty} • +${m.xpReward} XP</span>
                    </div>
                    <h4>${m.title}</h4>
                    <p style="color:var(--muted);margin:6px 0 10px;">${m.story}</p>
                    <ul style="margin-left:18px;margin-bottom:12px;">
                      ${m.objectives
                        .map((o) => {
                          const oDone = this.gameState.isObjectiveCompleted(m.id, o.id);
                          return `<li style="color:${oDone ? 'var(--success)' : 'var(--text)'};">${oDone ? '✓ ' : ''}${o.description}</li>`;
                        })
                        .join('')}
                    </ul>
                    ${
                      !done && !locked
                        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                             <button class="btn btn-primary" data-focus-mission="${m.id}">Track & Travel</button>
                             <button class="btn" data-enter-lab="${m.id}" data-zone="${m.zoneId}">Enter 3D Lab</button>
                           </div>`
                        : `<button class="btn" data-enter-lab="${m.id}" data-zone="${m.zoneId}">Enter 3D Lab</button>`
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#jrn-close')?.addEventListener('click', () => {
      this.closeAllModals();
      this.actions.onResumePlay();
    });
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-focus-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mission = missions.find((m) => m.id === btn.dataset.focusMission);
        if (!mission) return;
        this.gameState.setActiveMission(mission.id);
        this.hud.refreshQuestAndXp();
        this.closeAllModals();
        this.actions.onTeleportZone(mission.zoneId);
        this.actions.onResumePlay();
      });
    });
    const zoneToLab: Partial<Record<ZoneId, Active3DLabId>> = {
      cpu_arena: 'cpu',
      memory_lab: 'memory',
      deadlock_dungeon: 'deadlock',
      sync_factory: 'sync',
      filesystem_underground: 'filesystem',
      disk_facility: 'disk'
    };
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-enter-lab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mId = btn.dataset.enterLab;
        const zone = btn.dataset.zone as ZoneId | undefined;
        if (!zone) return;
        const lab = zoneToLab[zone];
        if (!lab) return;
        if (mId) {
          this.gameState.setActiveMission(mId);
          this.hud.refreshQuestAndXp();
        }
        this.closeAllModals();
        this.actions.onDemonstrateLab(lab, zone);
      });
    });
  }

  private renderWorldMap(): void {
    const zones = this.registry.getAllWorlds();
    const npcs = this.registry.getAllNpcs();
    this.modalRoot.innerHTML = `
      <div class="panel-window">
        <div class="panel-header">
          <h2>Campus Map</h2>
          <button class="btn btn-primary" id="map-close">Back [ESC]</button>
        </div>
        <div class="panel-body">
          <div id="campus-map-mount"></div>
        </div>
      </div>
    `;
    const mount = this.modalRoot.querySelector<HTMLElement>('#campus-map-mount')!;
    new CampusMapView(
      mount,
      zones,
      npcs,
      this.gameState,
      this.gameState.getPlayerPosition(),
      (zoneId) => {
        this.closeAllModals();
        this.actions.onTeleportZone(zoneId);
        this.actions.onResumePlay();
      }
    );

    this.modalRoot.querySelector('#map-close')?.addEventListener('click', () => {
      this.closeAllModals();
      this.actions.onResumePlay();
    });
  }

  private renderLearningGuide(guideStageOverride?: number): void {
    this.learningGuideView?.dispose();
    this.modalRoot.innerHTML = `<div id="lg-unified-mount"></div>`;
    const mount = this.modalRoot.querySelector<HTMLElement>('#lg-unified-mount')!;
    this.learningGuideView = new LearningGuideView(
      mount,
      this.gameState,
      this.registry,
      this.audio,
      {
        onClose: () => {
          this.learningGuideView = null;
          this.actions.onResumePlay();
        },
        onEnter3DLab: (labId, zoneId) => {
          this.learningGuideView = null;
          this.closeAllModals();
          this.actions.onDemonstrateLab(labId, zoneId);
        },
        onProgressChanged: () => {
          this.hud.refreshQuestAndXp();
          void this.saveManager.save(this.gameState.getSnapshot());
        },
        onModuleCompleted: (moduleId) => {
          this.actions.onModuleCompleted?.(moduleId);
        }
      },
      this.selectedGuideIndex,
      guideStageOverride
    );
  }

  private renderAchievementsAndStats(): void {
    const snap = this.gameState.getSnapshot();
    const t = this.actions.getTelemetry();
    this.modalRoot.innerHTML = `
      <div class="panel-window">
        <div class="panel-header">
          <h2>Achievements & Player Statistics</h2>
          <button class="btn btn-primary" id="ach-close">Back [ESC]</button>
        </div>
        <div class="panel-body">
          <div class="grid-cards" style="margin-bottom:18px;">
            <div class="card"><h4>Total XP</h4><div style="font-size:32px;color:var(--accent);">${snap.xp}</div></div>
            <div class="card"><h4>Missions Completed</h4><div style="font-size:32px;color:var(--success);">${snap.completedMissions.length} / ${this.gameState.getMissions().length}</div></div>
            <div class="card"><h4>Renderer</h4><div style="font-size:14px;font-family:var(--font-mono);margin-top:6px;">${t ? `${t.backend} • ${t.fps} FPS` : 'N/A'}</div></div>
          </div>
          <h3>Achievements (${snap.achievements.length}/${ACHIEVEMENTS.length})</h3>
          <div class="grid-cards" style="margin-bottom:18px;">
            ${ACHIEVEMENTS.map((a) => {
              const unlocked = snap.achievements.includes(a.id);
              return `
                <div class="card" style="opacity:${unlocked ? 1 : 0.55};">
                  <span class="tag ${unlocked ? 'ok' : ''}">${unlocked ? 'Unlocked' : 'Locked'} • +${a.xpBonus} XP</span>
                  <h4 style="margin:6px 0 4px;">${a.title}</h4>
                  <p style="color:var(--muted);">${a.description}</p>
                </div>`;
            }).join('')}
          </div>
          <h3>Concept Mastery Assessment</h3>
          <table>
            <thead><tr><th>Mission</th><th>Attempts</th><th>Correct</th><th>Hints</th><th>Mistakes</th><th>Mastery Score</th></tr></thead>
            <tbody>
              ${Object.entries(snap.mastery)
                .map(
                  ([id, m]) =>
                    `<tr><td>${id}</td><td>${m.attempts}</td><td>${m.correctSubmissions}</td><td>${m.hintsUsed}</td><td>${m.repeatedMistakes}</td><td>${m.score}/100</td></tr>`
                )
                .join('') || '<tr><td colspan="6">Complete a lab challenge to record mastery analytics.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#ach-close')?.addEventListener('click', () => this.openScreen('pause_menu'));
  }

  private renderCredits(): void {
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:820px;">
        <div class="panel-header">
          <h2>Credits & Licensing</h2>
          <button class="btn btn-primary" id="cred-close">Return to Menu</button>
        </div>
        <div class="panel-body">
          <div class="card" style="display:flex;gap:18px;align-items:center;margin-bottom:16px;flex-wrap:wrap;">
            <img src="assets/images/osquest_kernel_emblem.jpg" alt="OSQUEST Kernel Emblem" style="width:120px;height:120px;object-fit:cover;border-radius:12px;border:1px solid var(--border);" />
            <div style="flex:1;min-width:240px;">
              <h3>OSQUEST — Educational Computer Science 3D Platform</h3>
              <p style="color:var(--muted);">Built with Three.js (WebGL2), Rapier 3D WASM physics, TypeScript, Web Audio API, and IndexedDB.</p>
            </div>
          </div>
          <div class="grid-cards">
            <div class="card">
              <h4>3D Assets & Textures</h4>
              <p style="color:var(--muted);">Poly Haven (CC0 1.0): Terrain, Concrete, Metal, Cobblestone, Roof Tiles, Lantern_01, SchoolDesk_01.<br>Khronos glTF Sample Assets / Cesium (CC BY 4.0): CesiumMan & BoxAnimated.</p>
            </div>
            <div class="card">
              <h4>Audio & Typography</h4>
              <p style="color:var(--muted);">Kenney Interface Sounds via Free-Sound-Effects (CC0 1.0).<br>Local Fonts: Rajdhani, Inter, JetBrains Mono (SIL OFL 1.1).</p>
            </div>
          </div>
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#cred-close')?.addEventListener('click', () => this.openScreen('main_menu'));
  }

  private renderDiagnostics(): void {
    const t = this.actions.getTelemetry();
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:740px;">
        <div class="panel-header">
          <h2>GPU Rendering & Performance Diagnostics</h2>
          <button class="btn btn-primary" id="diag-close">Back</button>
        </div>
        <div class="panel-body">
          ${
            t
              ? `<div class="grid-cards">
                  <div class="card"><h4>Graphics Backend</h4><p style="font-family:var(--font-mono);color:var(--accent);">${t.backend}</p><p style="color:var(--muted);">${t.gpuRenderer}</p></div>
                  <div class="card"><h4>Frame Pacing</h4><p style="font-family:var(--font-mono);color:var(--success);">${t.fps} FPS (${t.frameTimeMs} ms/frame)</p><p style="color:var(--muted);">Scale: ${Math.round(t.resolutionScale * 100)}%</p></div>
                  <div class="card"><h4>Scene Load</h4><p style="font-family:var(--font-mono);">Draw Calls: ${t.drawCalls}<br>Triangles: ${t.triangles}</p></div>
                  <div class="card"><h4>GPU Memory Objects</h4><p style="font-family:var(--font-mono);">Geometries: ${t.geometries}<br>Textures: ${t.textures}</p></div>
                </div>`
              : `<p style="color:var(--muted);">WebGL context is not active.</p>`
          }
        </div>
      </div>
    `;
    this.modalRoot.querySelector('#diag-close')?.addEventListener('click', () => this.openScreen('pause_menu'));
  }

  private renderSettings(): void {
    const s = this.settingsManager.get();
    this.modalRoot.innerHTML = `
      <div class="panel-window" style="max-width:920px;">
        <div class="panel-header">
          <h2>Settings & Accessibility</h2>
          <button class="btn btn-primary" id="set-close">Done</button>
        </div>
        <div class="panel-body">
          <div class="grid-cards">
            <div class="card">
              <h4>Controls & Accessibility</h4>
              <div class="form-row" style="margin-top:10px;">
                <label>Mouse Sensitivity: <input id="set-sens" type="range" min="0.3" max="2.5" step="0.1" value="${s.mouseSensitivity}"></label>
                <label>Move Speed: <input id="set-speed" type="range" min="4" max="14" step="0.5" value="${s.moveSpeed}"></label>
                <label>Text Size: <input id="set-text" type="range" min="0.85" max="1.35" step="0.05" value="${s.textScale}"></label>
              </div>
              <label style="display:block;margin:6px 0;"><input id="set-access-look" type="checkbox" ${s.accessibleLookMode ? 'checked' : ''}> Non-Pointer-Lock Accessible Look Mode (drag / arrows)</label>
              <label style="display:block;margin:6px 0;"><input id="set-contrast" type="checkbox" ${s.highContrast ? 'checked' : ''}> High Contrast Mode</label>
              <label style="display:block;margin:6px 0;"><input id="set-subtitles" type="checkbox" ${s.subtitlesEnabled ? 'checked' : ''}> Enable Subtitles</label>
              <label style="display:block;margin:6px 0;"><input id="set-reduced" type="checkbox" ${s.reducedMotion ? 'checked' : ''}> Reduced Motion</label>
            </div>
            <div class="card">
              <h4>Graphics (GPU) & Audio</h4>
              <div class="form-row" style="margin-top:10px;">
                <label>Sky & Weather:
                  <select id="set-env">
                    <option value="day" ${s.environmentMode === 'day' ? 'selected' : ''}>Day (Default)</option>
                    <option value="night" ${s.environmentMode === 'night' ? 'selected' : ''}>Night (Stars & Moon)</option>
                    <option value="rain" ${s.environmentMode === 'rain' ? 'selected' : ''}>Rainfall</option>
                    <option value="snow" ${s.environmentMode === 'snow' ? 'selected' : ''}>Snow</option>
                  </select>
                </label>
                <label>GPU Mode:
                  <select id="set-gpu-pref">
                    <option value="integrated" ${s.gpuPreference === 'integrated' ? 'selected' : ''}>Integrated GPU (low-power)</option>
                    <option value="high-performance" ${s.gpuPreference === 'high-performance' ? 'selected' : ''}>High Performance (dGPU)</option>
                    <option value="auto" ${s.gpuPreference === 'auto' ? 'selected' : ''}>Browser Auto</option>
                  </select>
                </label>
                <label>FPS Cap:
                  <select id="set-max-fps">
                    <option value="30" ${s.maxFps === 30 ? 'selected' : ''}>30 FPS (Cool / Battery)</option>
                    <option value="60" ${s.maxFps === 60 ? 'selected' : ''}>60 FPS (Balanced)</option>
                    <option value="0" ${s.maxFps === 0 ? 'selected' : ''}>Uncapped</option>
                  </select>
                </label>
                <label>Quality Preset:
                  <select id="set-gfx">
                    <option value="low" ${s.graphicsQuality === 'low' ? 'selected' : ''}>Low</option>
                    <option value="medium" ${s.graphicsQuality === 'medium' ? 'selected' : ''}>Medium (iGPU Default)</option>
                    <option value="high" ${s.graphicsQuality === 'high' ? 'selected' : ''}>High</option>
                    <option value="custom" ${s.graphicsQuality === 'custom' ? 'selected' : ''}>Custom</option>
                  </select>
                </label>
                <label>Shadow Quality:
                  <select id="set-shadow-size">
                    <option value="0" ${!s.shadowsEnabled ? 'selected' : ''}>Off</option>
                    <option value="512" ${s.shadowsEnabled && s.shadowMapSize === 512 ? 'selected' : ''}>Low (512px)</option>
                    <option value="1024" ${s.shadowsEnabled && s.shadowMapSize === 1024 ? 'selected' : ''}>Medium (1024px)</option>
                    <option value="2048" ${s.shadowsEnabled && s.shadowMapSize === 2048 ? 'selected' : ''}>High (2048px)</option>
                  </select>
                </label>
                <label>Texture Quality:
                  <select id="set-tex-quality">
                    <option value="low" ${s.textureQuality === 'low' ? 'selected' : ''}>Low (1x Aniso)</option>
                    <option value="standard" ${s.textureQuality === 'standard' ? 'selected' : ''}>Standard (4x Aniso)</option>
                  </select>
                </label>
                <label>View Distance:
                  <select id="set-view-dist">
                    <option value="near" ${s.viewDistance === 'near' ? 'selected' : ''}>Near</option>
                    <option value="balanced" ${s.viewDistance === 'balanced' ? 'selected' : ''}>Balanced</option>
                    <option value="far" ${s.viewDistance === 'far' ? 'selected' : ''}>Far</option>
                  </select>
                </label>
                <label>Particle Density:
                  <select id="set-part-density">
                    <option value="0" ${s.particleDensity === 0 ? 'selected' : ''}>Off (0%)</option>
                    <option value="0.5" ${s.particleDensity === 0.5 ? 'selected' : ''}>Medium (50%)</option>
                    <option value="1" ${s.particleDensity === 1 ? 'selected' : ''}>Full (100%)</option>
                  </select>
                </label>
                <label>Resolution Scale: <input id="set-res" type="range" min="0.5" max="1.25" step="0.05" value="${s.resolutionScale}"></label>
                <label>Master Volume: <input id="set-vol" type="range" min="0" max="1" step="0.05" value="${s.masterVolume}"></label>
              </div>
              <label style="display:block;margin:6px 0;"><input id="set-aa" type="checkbox" ${s.antialiasEnabled ? 'checked' : ''}> Antialiasing (recreates context on menu)</label>
              <label style="display:block;margin:6px 0;"><input id="set-pp" type="checkbox" ${s.postProcessingEnabled ? 'checked' : ''}> ACES Tone Mapping</label>
            </div>
          </div>
          <div class="card" style="margin-top:14px;">
            <h4>Key Bindings (Click to Rebind)</h4>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
              ${(Object.entries(s.keyBindings) as Array<[keyof KeyBindings, string]>)
                .map(([action, code]) => `<button class="btn" data-rebind="${action}">${action}: <strong>${code}</strong></button>`)
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#set-close')?.addEventListener('click', () => {
      this.actions.onResumePlay();
    });

    this.modalRoot.querySelector('#set-sens')?.addEventListener('input', (e) =>
      this.settingsManager.update({ mouseSensitivity: Number((e.target as HTMLInputElement).value) })
    );
    this.modalRoot.querySelector('#set-speed')?.addEventListener('input', (e) =>
      this.settingsManager.update({ moveSpeed: Number((e.target as HTMLInputElement).value) })
    );
    this.modalRoot.querySelector('#set-text')?.addEventListener('input', (e) =>
      this.settingsManager.update({ textScale: Number((e.target as HTMLInputElement).value) })
    );
    this.modalRoot.querySelector('#set-access-look')?.addEventListener('change', (e) =>
      this.settingsManager.update({ accessibleLookMode: (e.target as HTMLInputElement).checked })
    );
    this.modalRoot.querySelector('#set-contrast')?.addEventListener('change', (e) =>
      this.settingsManager.update({ highContrast: (e.target as HTMLInputElement).checked })
    );
    this.modalRoot.querySelector('#set-subtitles')?.addEventListener('change', (e) =>
      this.settingsManager.update({ subtitlesEnabled: (e.target as HTMLInputElement).checked })
    );
    this.modalRoot.querySelector('#set-reduced')?.addEventListener('change', (e) =>
      this.settingsManager.update({ reducedMotion: (e.target as HTMLInputElement).checked })
    );
    this.modalRoot.querySelector('#set-env')?.addEventListener('change', (e) => {
      this.settingsManager.update({ environmentMode: (e.target as HTMLSelectElement).value as EnvironmentMode });
      this.hud.refreshQuestAndXp();
    });
    this.modalRoot.querySelector('#set-gpu-pref')?.addEventListener('change', (e) =>
      this.settingsManager.update({ gpuPreference: (e.target as HTMLSelectElement).value as GpuPowerPreference })
    );
    this.modalRoot.querySelector('#set-max-fps')?.addEventListener('change', (e) =>
      this.settingsManager.update({ maxFps: Number((e.target as HTMLSelectElement).value) as 30 | 60 | 0 })
    );
    this.modalRoot.querySelector('#set-gfx')?.addEventListener('change', (e) => {
      this.settingsManager.applyGraphicsPreset((e.target as HTMLSelectElement).value as GraphicsQualityPreset);
      this.renderSettings();
    });
    this.modalRoot.querySelector('#set-shadow-size')?.addEventListener('change', (e) => {
      const val = Number((e.target as HTMLSelectElement).value);
      if (val === 0) {
        this.settingsManager.update({ graphicsQuality: 'custom', shadowsEnabled: false });
      } else {
        this.settingsManager.update({
          graphicsQuality: 'custom',
          shadowsEnabled: true,
          shadowMapSize: val as 512 | 1024 | 2048
        });
      }
    });
    this.modalRoot.querySelector('#set-tex-quality')?.addEventListener('change', (e) =>
      this.settingsManager.update({ graphicsQuality: 'custom', textureQuality: (e.target as HTMLSelectElement).value as 'low' | 'standard' })
    );
    this.modalRoot.querySelector('#set-view-dist')?.addEventListener('change', (e) =>
      this.settingsManager.update({ graphicsQuality: 'custom', viewDistance: (e.target as HTMLSelectElement).value as 'near' | 'balanced' | 'far' })
    );
    this.modalRoot.querySelector('#set-part-density')?.addEventListener('change', (e) => {
      const d = Number((e.target as HTMLSelectElement).value) as 0 | 0.5 | 1;
      this.settingsManager.update({ graphicsQuality: 'custom', particleDensity: d, particlesEnabled: d > 0 });
    });
    this.modalRoot.querySelector('#set-res')?.addEventListener('input', (e) =>
      this.settingsManager.update({ graphicsQuality: 'custom', resolutionScale: Number((e.target as HTMLInputElement).value) })
    );
    this.modalRoot.querySelector('#set-vol')?.addEventListener('input', (e) =>
      this.settingsManager.update({ masterVolume: Number((e.target as HTMLInputElement).value) })
    );
    this.modalRoot.querySelector('#set-aa')?.addEventListener('change', (e) =>
      this.settingsManager.update({ graphicsQuality: 'custom', antialiasEnabled: (e.target as HTMLInputElement).checked })
    );
    this.modalRoot.querySelector('#set-pp')?.addEventListener('change', (e) =>
      this.settingsManager.update({ graphicsQuality: 'custom', postProcessingEnabled: (e.target as HTMLInputElement).checked })
    );

    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-rebind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.rebind as keyof KeyBindings;
        btn.textContent = `${action}: Press any key...`;
        const listener = (ev: KeyboardEvent) => {
          ev.preventDefault();
          window.removeEventListener('keydown', listener, true);
          this.settingsManager.update({ keyBindings: { ...this.settingsManager.get().keyBindings, [action]: ev.code } });
          this.renderSettings();
        };
        window.addEventListener('keydown', listener, true);
      });
    });
  }

  private renderNeedImprovement(): void {
    const filtered =
      this.roadmapFilter === 'ALL'
        ? IMPROVEMENT_ROADMAP
        : IMPROVEMENT_ROADMAP.filter((i) => i.priority === this.roadmapFilter);

    this.modalRoot.innerHTML = `
      <div class="panel-window">
        <div class="panel-header">
          <div>
            <h2>Improvement Roadmap</h2>
            <small style="color:var(--accent);font-family:var(--font-mono);">25 Tracked Engineering Capabilities (Implemented vs Planned vs Experimental)</small>
          </div>
          <button class="btn btn-primary" id="imp-close">Back</button>
        </div>
        <div class="panel-body">
          <div class="tab-strip">
            ${(['ALL', 'HIGH', 'MEDIUM', 'EXPERIMENTAL'] as const)
              .map(
                (p) =>
                  `<button class="tab-btn ${this.roadmapFilter === p ? 'active' : ''}" data-filter="${p}">${p}</button>`
              )
              .join('')}
          </div>
          <div class="grid-cards">
            ${filtered
              .map(
                (item) => `
              <div class="card">
                <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                  <span class="tag ${item.status === 'Implemented' ? 'ok' : item.status === 'Experimental' ? 'danger' : 'warn'}">${item.status}</span>
                  <span class="tag">${item.priority} • ${item.complexity}</span>
                </div>
                <h4>#${item.id} ${item.name}</h4>
                <p style="margin:6px 0;">${item.description}</p>
                <p style="color:var(--muted);margin-bottom:4px;"><strong>Why Useful:</strong> ${item.whyUseful}</p>
                <p style="color:var(--muted);margin-bottom:4px;"><strong>Technical Idea:</strong> ${item.technicalIdea}</p>
                <p style="font-size:14px;color:var(--accent);"><strong>Deps:</strong> ${item.dependencies.join(', ')}</p>
                <p style="font-size:14px;color:var(--success);margin-top:4px;"><strong>Acceptance:</strong> ${item.acceptanceCriteria.join(' | ')}</p>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    this.modalRoot.querySelector('#imp-close')?.addEventListener('click', () => this.openScreen('main_menu'));
    this.modalRoot.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.roadmapFilter = btn.dataset.filter as 'ALL' | RoadmapPriority;
        this.renderNeedImprovement();
      });
    });
  }
}
