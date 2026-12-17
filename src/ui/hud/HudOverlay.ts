import { EventBus } from '../../core/EventBus';
import { GameState } from '../../core/GameState';
import { NotificationManager, NotificationTone } from '../../core/NotificationManager';
import { SettingsManager } from '../../core/SettingsManager';
import { GpuTelemetry } from '../../types/common';

/**
 * First-person gameplay HUD: crosshair, interaction prompt, mission tracker,
 * XP, live GPU telemetry, F3 Diagnostics Drawer, subtitles, and notifications.
 */
export class HudOverlay {
  private readonly root: HTMLElement;
  private readonly crosshair: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly zoneEl: HTMLElement;
  private readonly xpEl: HTMLElement;
  private readonly healthTextEl: HTMLElement;
  private readonly healthFillEl: HTMLElement;
  private readonly weaponEl: HTMLElement;
  private readonly combatGuideEl: HTMLElement;
  private readonly combatGuideTitleEl: HTMLElement;
  private readonly combatGuideBodyEl: HTMLElement;
  private readonly weatherEl: HTMLElement;
  private readonly damageFlashEl: HTMLElement;
  private readonly questEl: HTMLElement;
  private readonly gpuEl: HTMLElement;
  private readonly diagEl: HTMLElement;
  private readonly notifications: NotificationManager;
  private readonly subtitleEl: HTMLElement;
  private readonly lockBanner: HTMLElement;
  private subtitleTimer: number | null = null;
  private diagnosticsOpen = false;

  constructor(
    container: HTMLElement,
    private readonly eventBus: EventBus,
    private readonly gameState: GameState,
    private readonly settingsManager: SettingsManager,
    onRequestLock: () => void
  ) {
    this.root = document.createElement('div');
    this.root.id = 'hud-layer';
    this.root.innerHTML = `
      <div id="hud-damage-flash" style="position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 45%,rgba(220,38,38,0.55) 100%);opacity:0;transition:opacity 0.2s ease;"></div>
      <div class="hud-top-bar">
        <div style="display:flex;flex-direction:column;align-items:flex-start;">
          <div class="hud-pill" style="min-width:260px;">
            <div class="hud-zone" id="hud-zone-title">Main Campus</div>
            <div class="hud-sub" id="hud-xp-text">XP: 0 • Level 1</div>
            <div style="margin-top:6px;">
              <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:12px;margin-bottom:3px;">
                <span id="hud-health-text" style="color:#86efac;">HP: 100 / 100</span>
                <span id="hud-weather-badge" style="color:#bae6fd;">☀️ Day [V]</span>
              </div>
              <div style="width:100%;height:7px;background:#0f172a;border-radius:999px;overflow:hidden;border:1px solid var(--border);">
                <div id="hud-health-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#22c55e,#4ade80);transition:width 0.15s ease;"></div>
              </div>
            </div>
            <div id="hud-weapon-status" style="margin-top:5px;font-family:var(--font-mono);font-size:12px;color:var(--warning);">
              Blaster Locked — Finish any OS concept to equip
            </div>
          </div>
          <div class="hud-combat-guide locked" id="hud-combat-guide">
            <div class="hud-combat-guide-title" id="hud-combat-guide-title">How to Kill Glitch Monsters</div>
            <div class="hud-combat-guide-body" id="hud-combat-guide-body">
              Press <kbd>I</kbd> to open the Learning Guide and complete any OS module (Challenge or Knowledge Check) to unlock your <strong>OS Blaster</strong>, then aim &amp; <kbd>Left-Click</kbd> or <kbd>G</kbd> to shoot bullets!
            </div>
          </div>
        </div>
        <div class="hud-pill hud-quest-box" id="hud-quest-box"></div>
      </div>
      <div class="hud-pill hud-diagnostics" id="hud-diagnostics"></div>
      <div class="hud-crosshair" id="hud-crosshair"></div>
      <div class="hud-prompt" id="hud-prompt"></div>
      <div class="hud-notifications" id="hud-notifications"></div>
      <div class="hud-subtitle" id="hud-subtitle"></div>
      <div class="hud-bottom-bar">
        <div class="hud-pill hud-bottom-controls">
          WASD Move • Shift Sprint • E Interact • F Pick up • G/Click Fire • V Sky/Weather • J Missions • M Map • I Guide • F3 GPU • ESC Pause
        </div>
        <div class="hud-pill hud-gpu-badge" id="hud-gpu-badge">GPU: Initializing...</div>
      </div>
    `;
    container.appendChild(this.root);

    this.lockBanner = document.createElement('div');
    this.lockBanner.className = 'click-to-lock-banner';
    this.lockBanner.id = 'click-to-start-overlay';
    this.lockBanner.innerHTML = `
      <div class="click-to-lock-card">
        <h3 style="margin-bottom: 10px; color: #fff;">Click to Enter First-Person View</h3>
        <p style="color: var(--muted); font-size: 16px; margin-bottom: 18px;">
          Locks your pointer for smooth 3D camera rotation. Press <strong>ESC</strong> anytime to open the Pause Menu.
        </p>
        <button class="btn btn-primary" id="btn-lock-pointer">Click Anywhere to Play</button>
      </div>
    `;
    this.lockBanner.addEventListener('click', () => onRequestLock());
    container.appendChild(this.lockBanner);

    this.crosshair = this.root.querySelector('#hud-crosshair')!;
    this.promptEl = this.root.querySelector('#hud-prompt')!;
    this.zoneEl = this.root.querySelector('#hud-zone-title')!;
    this.xpEl = this.root.querySelector('#hud-xp-text')!;
    this.healthTextEl = this.root.querySelector('#hud-health-text')!;
    this.healthFillEl = this.root.querySelector('#hud-health-fill')!;
    this.weaponEl = this.root.querySelector('#hud-weapon-status')!;
    this.combatGuideEl = this.root.querySelector('#hud-combat-guide')!;
    this.combatGuideTitleEl = this.root.querySelector('#hud-combat-guide-title')!;
    this.combatGuideBodyEl = this.root.querySelector('#hud-combat-guide-body')!;
    this.weatherEl = this.root.querySelector('#hud-weather-badge')!;
    this.damageFlashEl = this.root.querySelector('#hud-damage-flash')!;
    this.questEl = this.root.querySelector('#hud-quest-box')!;
    this.gpuEl = this.root.querySelector('#hud-gpu-badge')!;
    this.diagEl = this.root.querySelector('#hud-diagnostics')!;
    const notifEl = this.root.querySelector<HTMLElement>('#hud-notifications')!;
    this.notifications = new NotificationManager(notifEl);
    this.subtitleEl = this.root.querySelector('#hud-subtitle')!;

    this.wireEvents();
    this.refreshQuestAndXp();
  }

  private wireEvents(): void {
    this.eventBus.on('zone:entered', ({ title }) => {
      this.zoneEl.textContent = title;
    });

    this.eventBus.on('xp:gained', () => {
      this.refreshQuestAndXp();
    });

    this.eventBus.on('mission:objective_updated', () => {
      this.refreshQuestAndXp();
    });

    this.eventBus.on('mission:completed', ({ xpReward }) => {
      this.refreshQuestAndXp();
      this.pushNotification('Mission Complete!', `Earned +${xpReward} XP and unlocked new progress!`, 'success');
    });

    this.eventBus.on('achievement:unlocked', ({ title }) => {
      this.pushNotification('Achievement Unlocked', title, 'success');
    });

    this.eventBus.on('notification:show', ({ title, message, tone }) => {
      this.pushNotification(title, message, tone ?? 'info');
    });

    this.eventBus.on('subtitle:show', ({ speaker, text, durationMs }) => {
      if (!this.settingsManager.get().subtitlesEnabled) return;
      this.subtitleEl.innerHTML = `<strong>${speaker}:</strong> ${text}`;
      this.subtitleEl.style.display = 'block';
      if (this.subtitleTimer !== null) window.clearTimeout(this.subtitleTimer);
      this.subtitleTimer = window.setTimeout(() => {
        this.subtitleEl.style.display = 'none';
      }, durationMs ?? 4500);
    });

    this.eventBus.on('interaction:target_changed', ({ targetId, label, actionKey, secondaryAction }) => {
      if (!label) {
        this.crosshair.classList.remove('targeting');
        this.promptEl.style.display = 'none';
        return;
      }
      this.crosshair.classList.toggle('targeting', Boolean(targetId));
      const keyBadge = actionKey ? `<kbd>${actionKey}</kbd>` : '';
      const sec = secondaryAction ? `<span style="color:var(--muted); margin-left:10px;">${secondaryAction}</span>` : '';
      this.promptEl.innerHTML = `${keyBadge}${label}${sec}`;
      this.promptEl.style.display = 'block';
    });
  }

  toggleDiagnostics(): boolean {
    this.diagnosticsOpen = !this.diagnosticsOpen;
    this.diagEl.classList.toggle('open', this.diagnosticsOpen);
    return this.diagnosticsOpen;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) {
      this.lockBanner.style.display = 'none';
    }
  }

  setClickToLockVisible(visible: boolean): void {
    this.lockBanner.style.display = visible ? 'flex' : 'none';
  }

  refreshQuestAndXp(): void {
    const xp = this.gameState.getXp();
    const level = Math.floor(xp / 300) + 1;
    this.xpEl.textContent = `XP: ${xp} • Level ${level}`;

    const hp = this.gameState.getHealth();
    this.healthTextEl.textContent = `HP: ${hp} / 100`;
    this.healthTextEl.style.color = hp <= 30 ? '#fca5a5' : hp <= 60 ? '#fde047' : '#86efac';
    this.healthFillEl.style.width = `${hp}%`;
    this.healthFillEl.style.background =
      hp <= 30
        ? 'linear-gradient(90deg,#dc2626,#ef4444)'
        : hp <= 60
        ? 'linear-gradient(90deg,#d97706,#f59e0b)'
        : 'linear-gradient(90deg,#22c55e,#4ade80)';

    if (this.gameState.hasWeapon()) {
      this.weaponEl.style.color = '#38bdf8';
      this.weaponEl.textContent = '🔫 OS Blaster Equipped [Click / G to Shoot]';
      this.combatGuideEl.classList.remove('locked');
      this.combatGuideTitleEl.textContent = 'OS Blaster Ready — Defeat Monsters';
      this.combatGuideBodyEl.innerHTML =
        'Aim at roaming Glitch Monsters and <kbd>Left-Click</kbd> or press <kbd>G</kbd> to fire bullets (<strong>2 hits = +25 XP</strong>). Monsters respawn automatically!';
    } else {
      this.weaponEl.style.color = 'var(--warning)';
      this.weaponEl.textContent = 'Blaster Locked — Finish any OS concept to equip';
      this.combatGuideEl.classList.add('locked');
      this.combatGuideTitleEl.textContent = 'How to Kill Glitch Monsters';
      this.combatGuideBodyEl.innerHTML =
        'Open Learning Guide (<kbd>I</kbd>) and complete any OS module Challenge or Knowledge Check to unlock your <strong>OS Blaster</strong>, then <kbd>Left-Click</kbd> or <kbd>G</kbd> to fire bullets.';
    }

    const mode = this.settingsManager.get().environmentMode;
    const labelMap = {
      day: '☀️ Day [V]',
      night: '🌙 Night [V]',
      rain: '🌧️ Rain [V]',
      snow: '❄️ Snow [V]'
    };
    this.weatherEl.textContent = labelMap[mode] ?? '☀️ Day [V]';

    const activeId = this.gameState.getActiveMissionId();
    const mission = this.gameState.getMissions().find((m) => m.id === activeId);
    if (!mission) {
      this.questEl.innerHTML = `<h4>All OS Missions Complete!</h4><div style="font-size:14px;color:var(--muted);">Explore Simulation Lab freely.</div>`;
      return;
    }

    const listHtml = mission.objectives
      .map((o) => {
        const done = this.gameState.isObjectiveCompleted(mission.id, o.id);
        return `<li class="${done ? 'done' : ''}">${done ? '[✓]' : '[ ]'} ${o.description}</li>`;
      })
      .join('');
    this.questEl.innerHTML = `<h4>Mission: ${mission.title}</h4><ul>${listHtml}</ul>`;
  }

  updateGpuTelemetry(t: GpuTelemetry): void {
    const shortGpu = t.gpuRenderer.length > 32 ? `${t.gpuRenderer.slice(0, 32)}...` : t.gpuRenderer;
    const warn = t.isSoftwareRenderer ? '⚠ Software CPU Fallback • ' : '';
    this.gpuEl.style.color = t.isSoftwareRenderer ? '#fca5a5' : '#a5f3fc';
    this.gpuEl.textContent = `${warn}${t.backend} • ${shortGpu} • ${t.fps} FPS (${t.frameTimeMs}ms) • ${t.drawCalls} draws`;

    if (this.diagnosticsOpen) {
      this.diagEl.innerHTML = `
        <strong style="color:var(--accent);">GPU & RENDERER DIAGNOSTICS [F3]</strong><br>
        Backend: ${t.backend}<br>
        Preference: ${t.powerPreference}<br>
        Renderer: ${t.gpuRenderer}<br>
        Vendor: ${t.gpuVendor}<br>
        Software Fallback: ${t.isSoftwareRenderer ? 'YES (CPU Raster)' : 'No (Hardware GPU)'}<br>
        FPS / Frame Time: ${t.fps} FPS / ${t.frameTimeMs} ms<br>
        Draw Calls / Tris: ${t.drawCalls} / ${t.triangles}<br>
        GPU Geometries / Tex: ${t.geometries} / ${t.textures}<br>
        Resolution Scale: ${Math.round(t.resolutionScale * 100)}%
      `;
    }
  }

  flashDamage(): void {
    this.damageFlashEl.style.opacity = '1';
    window.setTimeout(() => {
      this.damageFlashEl.style.opacity = '0';
    }, 220);
  }

  pushNotification(
    title: string,
    message: string,
    tone: NotificationTone = 'info',
    priority: 'low' | 'normal' | 'high' = 'normal'
  ): void {
    this.notifications.push({ title, message, tone, priority });
  }
}
