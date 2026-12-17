export type Active3DLabId = 'cpu' | 'deadlock' | 'memory' | 'sync' | 'filesystem' | 'disk';

export interface LabControlOption {
  value: string;
  label: string;
}

export interface LabPlaybackSnapshot {
  labId: Active3DLabId;
  title: string;
  options: LabControlOption[];
  selectedOption: string;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  stepIndex: number;
  totalSteps: number;
  statusLine: string;
  metricsSummary: string;
  theoryShort: string;
}

export interface InWorldLabCallbacks {
  onSelectOption: (labId: Active3DLabId, optionValue: string) => void;
  onPlayPause: (labId: Active3DLabId) => void;
  onStepForward: (labId: Active3DLabId) => void;
  onStepBackward: (labId: Active3DLabId) => void;
  onReset: (labId: Active3DLabId) => void;
  onCycleSpeed: (labId: Active3DLabId) => void;
  onOpenFullLab: (labId: Active3DLabId) => void;
  onClose: () => void;
}

/**
 * Compact translucent viewport control bar allowing players to operate
 * and observe 3D OS laboratory machinery directly inside the 3D room.
 */
export class InWorldLabControlBar {
  private readonly root: HTMLElement;
  private openLabId: Active3DLabId | null = null;
  private showTheory = false;

  constructor(container: HTMLElement, private readonly callbacks: InWorldLabCallbacks) {
    this.root = document.createElement('div');
    this.root.id = 'inworld-lab-bar';
    this.root.style.cssText = `
      position: fixed;
      left: 20px;
      right: 20px;
      bottom: 64px;
      z-index: 22;
      display: none;
      pointer-events: auto;
    `;
    container.appendChild(this.root);
  }

  isOpen(): boolean {
    return this.openLabId !== null;
  }

  getOpenLabId(): Active3DLabId | null {
    return this.openLabId;
  }

  open(snapshot: LabPlaybackSnapshot): void {
    this.openLabId = snapshot.labId;
    this.showTheory = false;
    this.root.style.display = 'block';
    this.render(snapshot);
  }

  update(snapshot: LabPlaybackSnapshot): void {
    if (this.openLabId !== snapshot.labId) return;
    this.render(snapshot);
  }

  close(): void {
    this.openLabId = null;
    this.root.style.display = 'none';
  }

  private render(s: LabPlaybackSnapshot): void {
    this.root.innerHTML = `
      <div style="background:rgba(9,15,29,0.92);border:1px solid var(--accent);border-radius:12px;padding:14px 18px;backdrop-filter:blur(10px);box-shadow:0 16px 48px rgba(0,0,0,0.65);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-family:var(--font-display);font-size:22px;color:#fff;">${s.title}</strong>
            <select id="iw-algo-select" style="padding:6px 10px;">
              ${s.options.map((o) => `<option value="${o.value}" ${o.value === s.selectedOption ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
            <span class="tag ok">${s.metricsSummary}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn" id="iw-step-back" ${s.stepIndex <= 0 ? 'disabled' : ''}>⏮ Step Back</button>
            <button class="btn btn-primary" id="iw-play-pause">${s.playing ? '⏸ Pause' : '▶ Play 3D Sim'}</button>
            <button class="btn" id="iw-step-fwd" ${s.stepIndex >= s.totalSteps - 1 ? 'disabled' : ''}>Step Fwd ⏭</button>
            <button class="btn" id="iw-reset">↺ Reset</button>
            <button class="btn" id="iw-speed">${s.speed}x</button>
            <button class="btn" id="iw-theory">${this.showTheory ? 'Hide Theory' : 'Theory'}</button>
            <button class="btn" id="iw-full-lab">Configure Workload</button>
            <button class="btn btn-danger" id="iw-close">Exit [ESC]</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;font-family:var(--font-mono);font-size:14px;">
          <span style="color:#e2e8f0;">${s.statusLine}</span>
          <span style="color:var(--accent);white-space:nowrap;">Step ${Math.min(s.stepIndex + 1, Math.max(1, s.totalSteps))} / ${Math.max(1, s.totalSteps)}</span>
        </div>
        ${this.showTheory ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);font-size:15px;color:var(--muted);">${s.theoryShort}</div>` : ''}
      </div>
    `;

    this.root.querySelector<HTMLSelectElement>('#iw-algo-select')?.addEventListener('change', (e) => {
      this.callbacks.onSelectOption(s.labId, (e.target as HTMLSelectElement).value);
    });
    this.root.querySelector('#iw-play-pause')?.addEventListener('click', () => this.callbacks.onPlayPause(s.labId));
    this.root.querySelector('#iw-step-fwd')?.addEventListener('click', () => this.callbacks.onStepForward(s.labId));
    this.root.querySelector('#iw-step-back')?.addEventListener('click', () => this.callbacks.onStepBackward(s.labId));
    this.root.querySelector('#iw-reset')?.addEventListener('click', () => this.callbacks.onReset(s.labId));
    this.root.querySelector('#iw-speed')?.addEventListener('click', () => this.callbacks.onCycleSpeed(s.labId));
    this.root.querySelector('#iw-theory')?.addEventListener('click', () => {
      this.showTheory = !this.showTheory;
      this.render(s);
    });
    this.root.querySelector('#iw-full-lab')?.addEventListener('click', () => {
      this.close();
      this.callbacks.onOpenFullLab(s.labId);
    });
    this.root.querySelector('#iw-close')?.addEventListener('click', () => {
      this.close();
      this.callbacks.onClose();
    });
  }
}
