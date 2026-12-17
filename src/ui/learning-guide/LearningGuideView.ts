import { GameState } from '../../core/GameState';
import { AudioManager } from '../../core/AudioManager';
import { ModuleRegistry } from '../../core/ModuleRegistry';
import { ProfessorSystem } from '../../learning/ProfessorSystem';
import { ZoneId } from '../../types/common';
import {
  LEARNING_STAGES,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleId,
  LearningQuizQuestion
} from './LearningGuideTypes';
import { selectModuleQuestions } from '../../subjects/operating-systems/learning/osQuestionBank';
import { CpuLearningModule } from './modules/CpuLearningModule';
import { DeadlockLearningModule } from './modules/DeadlockLearningModule';
import { MemoryLearningModule } from './modules/MemoryLearningModule';
import { SyncLearningModule } from './modules/SyncLearningModule';
import { FileSystemLearningModule } from './modules/FileSystemLearningModule';
import { DiskLearningModule } from './modules/DiskLearningModule';

export interface LearningGuideCallbacks {
  onClose: () => void;
  onEnter3DLab?: (labId: LearningModuleId, zoneId: ZoneId) => void;
  onProgressChanged?: () => void;
  onModuleCompleted?: (moduleId: LearningModuleId) => void;
}

/**
 * Single reusable Learning Guide framework for all six Operating Systems modules:
 * Header + 6-Module Navigation + 7-Stage Progress + 70% Workspace / 30% Concept Panel + Footer.
 */
export class LearningGuideView {
  private readonly modules: LearningModuleAdapter[];
  private readonly profSystem = new ProfessorSystem();
  private activeModuleIndex = 0;
  private activeStageIndex = 0;
  private professorNote = '';
  private professorTone: 'info' | 'success' | 'warning' | 'error' = 'info';
  private quizSelections: Record<string, number> = {};
  private quizSubmitted = false;
  private drawnQuizCache = new Map<string, LearningQuizQuestion[]>();
  private stageOverride?: number;

  constructor(
    private readonly container: HTMLElement,
    private readonly gameState: GameState,
    private readonly registry: ModuleRegistry,
    private readonly audio: AudioManager,
    private readonly callbacks: LearningGuideCallbacks,
    initialModuleIndex = 0,
    initialStageOverride?: number
  ) {
    this.stageOverride =
      typeof initialStageOverride === 'number'
        ? Math.max(0, Math.min(6, initialStageOverride))
        : undefined;
    this.modules = [
      new CpuLearningModule(),
      new DeadlockLearningModule(),
      new MemoryLearningModule(),
      new SyncLearningModule(),
      new FileSystemLearningModule(),
      new DiskLearningModule()
    ];
    this.activeModuleIndex = Math.max(0, Math.min(this.modules.length - 1, initialModuleIndex));
    const saved = this.gameState.getLearningProgress(this.getActiveModule().descriptor.id);
    this.activeStageIndex =
      typeof initialStageOverride === 'number'
        ? Math.max(0, Math.min(6, initialStageOverride))
        : saved.currentStage;
    this.professorNote = this.profSystem.getStageGuidance(
      this.getActiveModule().descriptor.id,
      this.activeStageIndex
    );
    this.render();
  }

  getActiveModuleIndex(): number {
    return this.activeModuleIndex;
  }

  selectModuleById(id: LearningModuleId): void {
    const idx = this.modules.findIndex((m) => m.descriptor.id === id);
    if (idx >= 0) {
      this.switchModule(idx);
    }
  }

  dispose(): void {
    for (const m of this.modules) {
      m.dispose();
    }
  }

  private getActiveModule(): LearningModuleAdapter {
    return this.modules[this.activeModuleIndex];
  }

  private switchModule(index: number): void {
    this.getActiveModule().dispose();
    this.activeModuleIndex = Math.max(0, Math.min(this.modules.length - 1, index));
    const mod = this.getActiveModule();
    const saved = this.gameState.getLearningProgress(mod.descriptor.id);
    this.activeStageIndex = this.stageOverride !== undefined ? this.stageOverride : saved.currentStage;
    this.quizSelections = {};
    this.quizSubmitted = false;
    this.professorTone = 'info';
    this.professorNote = this.profSystem.getStageGuidance(mod.descriptor.id, this.activeStageIndex);
    this.render();
  }

  private switchStage(stageIndex: number): void {
    this.getActiveModule().dispose();
    this.activeStageIndex = Math.max(0, Math.min(6, stageIndex));
    const modId = this.getActiveModule().descriptor.id;
    this.gameState.setLearningStage(modId, this.activeStageIndex);
    this.professorTone = 'info';
    this.professorNote = this.profSystem.getStageGuidance(modId, this.activeStageIndex);
    this.render();
  }

  private createModuleContext(): LearningModuleContext {
    const mod = this.getActiveModule();
    return {
      stageIndex: this.activeStageIndex,
      setProfessorNote: (note, tone = 'info') => {
        this.professorNote = note;
        this.professorTone = tone;
        this.updateFooterNote();
      },
      markChallengePassed: (summary) => {
        const hintsUsed = this.profSystem.getRevealedHintCount(mod.descriptor.guideId);
        const res = this.gameState.recordLearningChallenge(mod.descriptor.id, true, hintsUsed, 60);
        this.audio.play('confirmation');
        this.professorTone = 'success';
        this.professorNote = res.firstPass
          ? `${summary} (+60 XP awarded, Mastery ${res.score}%)`
          : `${summary} (Mastery ${res.score}%)`;
        this.callbacks.onProgressChanged?.();
        this.callbacks.onModuleCompleted?.(mod.descriptor.id);
        this.updateFooterNote();
        this.renderProgressBarAndFooter();
      },
      recordTaskStatus: (taskId, status, xpAward = 5) => {
        const awarded = this.gameState.recordLearningTaskStatus(mod.descriptor.id, taskId, status, xpAward);
        if (awarded) {
          this.callbacks.onProgressChanged?.();
        }
      },
      startProgressiveSim: () => {
        this.gameState.completeLearningStage(mod.descriptor.id, 0, 10);
        this.switchStage(1);
      },
      refreshConceptPanel: () => {
        this.renderConceptCards();
      }
    };
  }

  render(): void {
    const mod = this.getActiveModule();
    const desc = mod.descriptor;
    const progress = this.gameState.getLearningProgress(desc.id);
    const totalStages = LEARNING_STAGES.length;
    const completedCount = progress.completedStages.length;
    const pct = Math.round((completedCount / totalStages) * 100);

    this.container.innerHTML = `
      <div class="lg-shell" id="learning-guide-shell">
        <div class="lg-header">
          <div class="lg-header-meta">
            <span class="lg-badge">Module 0${desc.moduleNumber}</span>
            <div>
              <div class="lg-header-title">Learning Guide — ${desc.icon} ${desc.name}</div>
              <div class="lg-header-desc">${desc.shortDescription}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${
              this.callbacks.onEnter3DLab
                ? `<button class="btn" id="lg-enter-3d">Enter 3D Lab</button>`
                : ''
            }
            <button class="btn btn-primary" id="lg-close">Close [ESC]</button>
          </div>
        </div>

        <div class="lg-module-nav" role="tablist" aria-label="OS Learning Guide Modules">
          ${this.modules
            .map((m, i) => {
              const mp = this.gameState.getLearningProgress(m.descriptor.id);
              const doneBadge = mp.completedStages.length === totalStages ? ' ✓' : '';
              return `<button class="lg-mod-btn ${i === this.activeModuleIndex ? 'active' : ''}" data-lg-mod="${i}">
                <span>${m.descriptor.icon}</span>
                <span>0${m.descriptor.moduleNumber}. ${m.descriptor.name}${doneBadge}</span>
              </button>`;
            })
            .join('')}
        </div>

        <div class="lg-progress-strip" id="lg-progress-strip">
          <div class="lg-progress-top">
            <span>Section ${this.activeStageIndex + 1} / ${totalStages} — <strong>${LEARNING_STAGES[this.activeStageIndex]}</strong></span>
            <span id="lg-completed-label">Completed: ${completedCount} / ${totalStages} (${pct}%)</span>
          </div>
          <div class="progress-track" style="margin:0 0 8px 0;height:8px;">
            <div class="progress-fill" id="lg-progress-fill" style="width:${pct}%;"></div>
          </div>
          <div class="lg-stage-pills">
            ${LEARNING_STAGES.map((title, i) => {
              const isDone = progress.completedStages.includes(i);
              const isCur = i === this.activeStageIndex;
              return `<button class="lg-stage-pill ${isCur ? 'active' : isDone ? 'done' : ''}" data-lg-stage="${i}" title="${title}">
                ${isDone ? '✓ ' : ''}${title}
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="lg-split">
          <div class="lg-workspace" id="lg-main-workspace"></div>
          <aside class="lg-concepts" id="lg-concept-panel" aria-label="Concept Cards"></aside>
        </div>

        <div class="lg-footer">
          <div class="lg-prof-bar ${this.professorTone}" id="lg-prof-note">
            <strong>${desc.professorName}:</strong> <span id="lg-prof-text">${this.professorNote}</span>
          </div>
          <div class="lg-footer-actions">
            <button class="btn" id="lg-back" ${this.activeStageIndex <= 0 ? 'disabled' : ''}>← Back</button>
            <button class="btn btn-primary" id="lg-continue" ${this.activeStageIndex >= totalStages - 1 ? 'disabled' : ''}>Continue →</button>
            <button class="btn" id="lg-hint">Request Hint</button>
            <button class="btn" id="lg-start-exp">Start Experiment</button>
            <button class="btn" id="lg-reset">Reset</button>
            <button class="btn btn-success" id="lg-attempt-challenge">Attempt Challenge</button>
          </div>
        </div>
      </div>
    `;

    const ctx = this.createModuleContext();
    const ws = this.container.querySelector<HTMLElement>('#lg-main-workspace')!;
    if (this.activeStageIndex === 6) {
      this.renderKnowledgeCheck(ws, ctx);
    } else {
      mod.renderWorkspace(ws, this.activeStageIndex, ctx);
    }

    this.renderConceptCards();
    this.wireEvents(ctx);
  }

  private renderConceptCards(): void {
    const panel = this.container.querySelector<HTMLElement>('#lg-concept-panel');
    if (!panel) return;
    const mod = this.getActiveModule();
    const cards = mod.getConceptCards(this.activeStageIndex);

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h4 style="color:var(--accent);font-size:18px;">Concept Panel</h4>
        <span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">${cards.length} Cards</span>
      </div>
      ${cards
        .map(
          (c) => `
        <div class="lg-concept-card">
          <div class="lg-concept-head">
            <span class="lg-concept-title">${c.icon} ${c.title}</span>
            ${c.badge ? `<span class="tag ${c.badgeTone === 'ok' ? 'ok' : c.badgeTone === 'warn' ? 'warn' : c.badgeTone === 'danger' ? 'danger' : ''}">${c.badge}</span>` : ''}
          </div>
          <p style="font-size:14px;color:var(--muted);margin:0;">${c.summary}</p>
          <div class="lg-concept-example">${c.example}</div>
        </div>
      `
        )
        .join('')}
    `;
  }

  private getModuleQuizQuestions(moduleId: LearningModuleId): LearningQuizQuestion[] {
    const round = this.gameState.getQuestionRound();
    const cacheKey = `${moduleId}:${round}`;
    const existing = this.drawnQuizCache.get(cacheKey);
    if (existing) return existing;

    const prevIds = this.gameState.getLastQuizIds(moduleId);
    const drawn = selectModuleQuestions(moduleId, round, 5, prevIds);
    if (round > 0) {
      this.gameState.setLastQuizIds(moduleId, drawn.map((q) => q.id));
    }
    this.drawnQuizCache.set(cacheKey, drawn);
    return drawn;
  }

  private renderKnowledgeCheck(ws: HTMLElement, ctx: LearningModuleContext): void {
    const mod = this.getActiveModule();
    const questions = this.getModuleQuizQuestions(mod.descriptor.id);
    const progress = this.gameState.getLearningProgress(mod.descriptor.id);
    const allCorrect = questions.every((q) => this.quizSelections[q.id] === q.correctIndex);
    const blasterLocked = !this.gameState.hasWeapon();

    ws.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h3>7. Knowledge Check — ${mod.descriptor.name}</h3>
            <p style="color:var(--muted);font-size:14px;">
              Answer all ${questions.length} foundational questions correctly to earn module mastery XP${blasterLocked ? ' and unlock the <strong>OS Blaster</strong> to defeat Glitch Monsters' : ''}.
            </p>
          </div>
          <span class="tag ${progress.quizPassed && !blasterLocked ? 'ok' : 'warn'}">${
            blasterLocked ? 'UNLOCKS OS BLASTER' : progress.quizPassed ? 'QUIZ MASTERED' : 'EVALUATION'
          }</span>
        </div>
      </div>

      ${questions
        .map((q, qi) => {
          const chosen = this.quizSelections[q.id];
          const isRight = chosen === q.correctIndex;
          return `
            <div class="card">
              <p style="font-weight:600;margin-bottom:8px;">Q${qi + 1}. ${q.question}</p>
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${q.options
                  .map(
                    (opt, oi) => `<button class="btn ${chosen === oi ? 'btn-primary' : ''}" style="text-align:left;" data-lg-quiz="${q.id}" data-opt="${oi}">
                      ${opt}
                    </button>`
                  )
                  .join('')}
              </div>
              ${
                this.quizSubmitted && chosen !== undefined
                  ? `<div style="margin-top:8px;font-size:13px;color:${isRight ? 'var(--success)' : 'var(--warning)'};">
                      ${isRight ? `✓ Correct: ${q.explanation}` : '✗ Not quite — re-check the Concept Panel or Visual Explanation.'}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('')}

      <div class="form-row">
        <button class="btn btn-primary" id="lg-quiz-submit">Submit Knowledge Check</button>
        <button class="btn" id="lg-quiz-shuffle">New Random Questions</button>
        ${this.quizSubmitted ? `<span class="tag ${allCorrect ? 'ok' : 'danger'}">${allCorrect ? '100% Passed!' : 'Review highlighted answers'}</span>` : ''}
      </div>
    `;

    ws.querySelectorAll<HTMLButtonElement>('[data-lg-quiz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.quizSelections[btn.dataset.lgQuiz!] = Number(btn.dataset.opt);
        this.renderKnowledgeCheck(ws, ctx);
      });
    });

    ws.querySelector('#lg-quiz-shuffle')?.addEventListener('click', () => {
      this.audio.play('click');
      const nextRound = this.gameState.advanceQuestionRound();
      this.drawnQuizCache.delete(`${mod.descriptor.id}:${nextRound}`);
      this.quizSelections = {};
      this.quizSubmitted = false;
      this.renderKnowledgeCheck(ws, ctx);
    });

    ws.querySelector('#lg-quiz-submit')?.addEventListener('click', () => {
      this.quizSubmitted = true;
      const hintsUsed = this.profSystem.getRevealedHintCount(mod.descriptor.guideId);
      const passed = questions.every((q) => this.quizSelections[q.id] === q.correctIndex);
      const res = this.gameState.recordLearningQuiz(mod.descriptor.id, passed, hintsUsed, 40);
      if (passed) {
        this.audio.play('confirmation');
        ctx.setProfessorNote(
          res.firstPass
            ? `Great job! All ${questions.length} answers right (+40 XP).`
            : `All ${questions.length} answers right (Mastery ${res.score}%).`,
          'success'
        );
        this.callbacks.onProgressChanged?.();
        this.callbacks.onModuleCompleted?.(mod.descriptor.id);
        this.updateFooterNote();
        this.renderProgressBarAndFooter();
      } else {
        this.audio.play('error');
        ctx.setProfessorNote(
          this.profSystem.explainMistake(
            mod.descriptor.id,
            'One or more answers are incorrect. Review the Concept Panel and Worked Example, then retry.'
          ),
          'error'
        );
      }
      this.renderKnowledgeCheck(ws, ctx);
    });
  }

  private updateFooterNote(): void {
    const bar = this.container.querySelector<HTMLElement>('#lg-prof-note');
    const txt = this.container.querySelector<HTMLElement>('#lg-prof-text');
    if (bar) {
      bar.className = `lg-prof-bar ${this.professorTone}`;
    }
    if (txt) {
      txt.textContent = this.professorNote;
    }
  }

  private renderProgressBarAndFooter(): void {
    const mod = this.getActiveModule();
    const progress = this.gameState.getLearningProgress(mod.descriptor.id);
    const totalStages = LEARNING_STAGES.length;
    const completedCount = progress.completedStages.length;
    const pct = Math.round((completedCount / totalStages) * 100);
    const label = this.container.querySelector('#lg-completed-label');
    const fill = this.container.querySelector<HTMLElement>('#lg-progress-fill');
    if (label) label.textContent = `Completed: ${completedCount} / ${totalStages} (${pct}%)`;
    if (fill) fill.style.width = `${pct}%`;
  }

  private wireEvents(ctx: LearningModuleContext): void {
    const mod = this.getActiveModule();
    this.container.querySelector('#lg-close')?.addEventListener('click', () => {
      this.dispose();
      this.callbacks.onClose();
    });
    this.container.querySelector('#lg-enter-3d')?.addEventListener('click', () => {
      this.dispose();
      this.callbacks.onEnter3DLab?.(mod.descriptor.id, mod.descriptor.zoneId);
    });
    this.container.querySelectorAll<HTMLButtonElement>('[data-lg-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.play('click');
        this.switchModule(Number(btn.dataset.lgMod));
      });
    });
    this.container.querySelectorAll<HTMLButtonElement>('[data-lg-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.play('click');
        this.switchStage(Number(btn.dataset.lgStage));
      });
    });
    this.container.querySelector('#lg-back')?.addEventListener('click', () => {
      if (this.activeStageIndex > 0) {
        this.switchStage(this.activeStageIndex - 1);
      }
    });
    this.container.querySelector('#lg-continue')?.addEventListener('click', () => {
      if (this.activeStageIndex < 5) {
        const awarded = this.gameState.completeLearningStage(mod.descriptor.id, this.activeStageIndex, 10);
        if (awarded) this.callbacks.onProgressChanged?.();
      }
      if (this.activeStageIndex < LEARNING_STAGES.length - 1) {
        this.switchStage(this.activeStageIndex + 1);
      }
    });
    this.container.querySelector('#lg-hint')?.addEventListener('click', () => {
      const guide = this.registry.getAllGuides().find((g) => g.id === mod.descriptor.guideId);
      if (guide) {
        const hint = this.profSystem.requestHint(guide);
        this.professorTone = 'warning';
        this.professorNote = `Hint ${hint.tier}/3: ${hint.text}`;
        this.updateFooterNote();
      }
    });
    this.container.querySelector('#lg-start-exp')?.addEventListener('click', () => {
      this.switchStage(3);
    });
    this.container.querySelector('#lg-reset')?.addEventListener('click', () => {
      mod.reset(this.activeStageIndex, ctx);
      this.render();
    });
    this.container.querySelector('#lg-attempt-challenge')?.addEventListener('click', () => {
      this.switchStage(5);
    });
  }
}
