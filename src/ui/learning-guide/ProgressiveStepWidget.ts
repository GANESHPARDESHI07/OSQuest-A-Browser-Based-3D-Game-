import {
  ProgressiveStep,
  StepEngineSnapshot,
  StepExecutionEngine
} from '../../simulations/common/StepExecutionEngine';
import { LearningModuleContext } from './LearningGuideTypes';

export interface ProgressiveStepModeOption {
  id: string;
  label: string;
}

export interface ProgressiveWidgetConfig<TState, TAction = unknown> {
  moduleId: string;
  modes: ProgressiveStepModeOption[];
  selectedMode: string;
  onSelectMode: (modeId: string) => void;
  steps: Array<ProgressiveStep<TState, TAction>>;
  renderVisual: (snapshot: StepEngineSnapshot<TState, TAction>, submitAction: (action: TAction) => void) => string;
  wireVisualEvents?: (
    visualHost: HTMLElement,
    snapshot: StepEngineSnapshot<TState, TAction>,
    submitAction: (action: TAction) => void
  ) => void;
  renderMetrics: (snapshot: StepEngineSnapshot<TState, TAction>) => string;
  onTaskTransition?: (snapshot: StepEngineSnapshot<TState, TAction>) => void;
}

/**
 * Reusable Step-by-Step Progressive Simulation presenter powered by StepExecutionEngine.
 * Enforces synchronized animations, non-blocking rAF timing, Pause/Resume/Reset/Speed,
 * Previous/Continue gating, and inline Player Action validation.
 */
export class ProgressiveStepWidget<TState, TAction = unknown> {
  private engine: StepExecutionEngine<TState, TAction> | null = null;
  private lastSnapshot: StepEngineSnapshot<TState, TAction> | null = null;

  mount(
    container: HTMLElement,
    config: ProgressiveWidgetConfig<TState, TAction>,
    ctx: LearningModuleContext
  ): void {
    this.dispose();

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span style="font-weight:700;color:var(--accent);">Sequence:</span>
          ${config.modes
            .map(
              (m) =>
                `<button class="btn ${m.id === config.selectedMode ? 'btn-primary' : ''}" data-prog-mode="${m.id}">${m.label}</button>`
            )
            .join('')}
        </div>
        <div id="prog-status-pill"></div>
      </div>

      <div class="prog-step-banner" id="prog-step-banner"></div>
      <div class="lg-viz-box" id="prog-visual-host"></div>
      <div class="lg-metrics-row" id="prog-metrics-host"></div>
      <div id="prog-controls-host"></div>
    `;

    container.querySelectorAll<HTMLButtonElement>('[data-prog-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.onSelectMode(btn.dataset.progMode!);
      });
    });

    const renderSnap = (snap: StepEngineSnapshot<TState, TAction>) => {
      this.lastSnapshot = snap;
      if (snap.taskStatus === 'COMPLETED' || snap.taskStatus === 'FAILED' || snap.taskStatus === 'IN_PROGRESS') {
        ctx.recordTaskStatus(`${config.moduleId}:${config.selectedMode}:${snap.step.id}`, snap.taskStatus, 5);
      }
      config.onTaskTransition?.(snap);

      const statusEl = container.querySelector<HTMLElement>('#prog-status-pill');
      const bannerEl = container.querySelector<HTMLElement>('#prog-step-banner');
      const visualEl = container.querySelector<HTMLElement>('#prog-visual-host');
      const metricsEl = container.querySelector<HTMLElement>('#prog-metrics-host');
      const controlsEl = container.querySelector<HTMLElement>('#prog-controls-host');
      if (!bannerEl || !visualEl || !metricsEl || !controlsEl) return;

      const pct = Math.round(snap.animationProgress * 100);
      if (statusEl) {
        const tone =
          snap.taskStatus === 'COMPLETED'
            ? 'ok'
            : snap.taskStatus === 'FAILED'
            ? 'danger'
            : 'warn';
        statusEl.innerHTML = `<span class="tag ${tone}">Task ${snap.stepIndex + 1}/${snap.totalSteps} • ${snap.taskStatus}</span>`;
      }

      bannerEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-family:var(--font-display);font-size:21px;font-weight:700;color:#fff;">
              ${snap.step.title}
            </div>
            <p style="margin:4px 0 0;color:#e2e8f0;font-size:17px;">${snap.step.explanation}</p>
          </div>
          <span class="tag">${snap.step.stageKind}</span>
        </div>
        <div style="margin-top:8px;display:flex;align-items:center;gap:10px;">
          <div class="progress-track" style="flex:1;margin:0;height:8px;">
            <div class="progress-fill" style="width:${pct}%;"></div>
          </div>
          <span style="font-family:var(--font-mono);font-size:13px;color:var(--accent);">
            ${snap.status === 'ANIMATING' ? `Animating (${pct}%)` : snap.step.visualAction}
          </span>
        </div>
        ${
          snap.feedback
            ? `<div class="prog-action-box" style="margin-top:10px;border-color:${
                snap.taskStatus === 'COMPLETED' ? 'var(--success)' : snap.taskStatus === 'FAILED' ? 'var(--danger)' : 'var(--warning)'
              };">${snap.feedback}</div>`
            : ''
        }
      `;

      const submitAction = (action: TAction) => {
        const res = this.engine?.submitPlayerAction(action);
        if (res) {
          ctx.setProfessorNote(res.feedback, res.valid ? 'success' : 'error');
        }
      };

      visualEl.innerHTML = config.renderVisual(snap, submitAction);
      config.wireVisualEvents?.(visualEl, snap, submitAction);
      metricsEl.innerHTML = config.renderMetrics(snap);

      const isIntro = snap.stepIndex === 0 && snap.step.stageKind === 'INTRODUCTION';
      const isAnimating = snap.status === 'ANIMATING';
      const isPaused = snap.status === 'PAUSED';

      controlsEl.innerHTML = `
        <div class="prog-step-controls">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn" id="prog-prev" ${snap.stepIndex <= 0 ? 'disabled' : ''}>← Previous</button>
            ${
              isIntro
                ? `<button class="btn btn-primary" id="prog-start">Start Learning ▶</button>`
                : `<button class="btn btn-primary" id="prog-continue" ${snap.canContinue ? '' : 'disabled'}>Continue →</button>`
            }
            ${
              isAnimating
                ? `<button class="btn" id="prog-pause">⏸ Pause</button>`
                : isPaused
                ? `<button class="btn btn-success" id="prog-resume">▶ Resume</button>`
                : ''
            }
            <button class="btn" id="prog-reset">↺ Reset</button>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span style="font-size:14px;color:var(--muted);">Speed:</span>
            ${([0.5, 1, 2] as const)
              .map(
                (sp) =>
                  `<button class="btn ${snap.speed === sp ? 'btn-primary' : ''}" data-prog-speed="${sp}">${sp}x</button>`
              )
              .join('')}
          </div>
        </div>
      `;

      controlsEl.querySelector('#prog-prev')?.addEventListener('click', () => {
        this.engine?.previousStep();
      });
      controlsEl.querySelector('#prog-start')?.addEventListener('click', () => {
        this.engine?.startLearning();
      });
      controlsEl.querySelector('#prog-continue')?.addEventListener('click', () => {
        this.engine?.continueStep();
      });
      controlsEl.querySelector('#prog-pause')?.addEventListener('click', () => {
        this.engine?.pause();
      });
      controlsEl.querySelector('#prog-resume')?.addEventListener('click', () => {
        this.engine?.resume();
      });
      controlsEl.querySelector('#prog-reset')?.addEventListener('click', () => {
        this.engine?.reset();
      });
      controlsEl.querySelectorAll<HTMLButtonElement>('[data-prog-speed]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine?.setSpeed(Number(btn.dataset.progSpeed) as 0.5 | 1 | 2);
        });
      });

      ctx.setProfessorNote(`${snap.step.title}: ${snap.step.explanation}`, snap.taskStatus === 'FAILED' ? 'error' : 'info');
      ctx.refreshConceptPanel();
    };

    this.engine = new StepExecutionEngine<TState, TAction>(config.steps, renderSnap);
    renderSnap(this.engine.getSnapshot());
  }

  getSnapshot(): StepEngineSnapshot<TState, TAction> | null {
    return this.lastSnapshot;
  }

  dispose(): void {
    this.engine?.dispose();
    this.engine = null;
  }
}
