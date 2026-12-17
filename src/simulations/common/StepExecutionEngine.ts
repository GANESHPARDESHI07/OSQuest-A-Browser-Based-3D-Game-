export type StepExecutionStatus =
  | 'IDLE'
  | 'INTRO'
  | 'ANIMATING'
  | 'PAUSED'
  | 'AWAITING_ACTION'
  | 'COMPLETED'
  | 'ERROR';

export type TaskLifecycleStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

export type StepStageKind =
  | 'INTRODUCTION'
  | 'INITIAL_STATE'
  | 'SIMULATION_TASK'
  | 'PLAYER_ACTION'
  | 'RESULT'
  | 'CHALLENGE';

export interface StepValidationResult<TState> {
  valid: boolean;
  feedback: string;
  nextState?: TState;
}

export interface ProgressiveStep<TState, TAction = unknown> {
  id: string;
  stageKind: StepStageKind;
  title: string;
  explanation: string;
  visualAction: string;
  initialState: TState;
  expectedState: TState;
  durationMs: number;
  requiresPlayerAction?: boolean;
  actionPrompt?: string;
  validateAction?: (action: TAction, currentState: TState) => StepValidationResult<TState>;
  isComplete: (state: TState) => boolean;
  nextStepId: string | null;
}

export interface StepEngineSnapshot<TState, TAction = unknown> {
  stepIndex: number;
  totalSteps: number;
  step: ProgressiveStep<TState, TAction>;
  status: StepExecutionStatus;
  taskStatus: TaskLifecycleStatus;
  animationProgress: number; // 0..1
  speed: 0.5 | 1 | 2;
  previousState: TState;
  currentState: TState;
  feedback: string;
  canContinue: boolean;
}

/**
 * Reusable, non-blocking, time-based Step Execution Engine for progressive OS simulations.
 * Uses requestAnimationFrame + performance.now(), guards against duplicate loops and overlapping Continue calls.
 */
export class StepExecutionEngine<TState, TAction = unknown> {
  private steps: Array<ProgressiveStep<TState, TAction>> = [];
  private stepIndex = 0;
  private status: StepExecutionStatus = 'INTRO';
  private taskStatuses = new Map<string, TaskLifecycleStatus>();
  private speed: 0.5 | 1 | 2 = 1;
  private animationProgress = 0;
  private animElapsedMs = 0;
  private animLastFrameMs = 0;
  private rafId: number | null = null;
  private previousState!: TState;
  private currentState!: TState;
  private feedback = '';
  private disposed = false;

  constructor(
    steps: Array<ProgressiveStep<TState, TAction>>,
    private readonly onUpdate: (snapshot: StepEngineSnapshot<TState, TAction>) => void
  ) {
    this.loadSteps(steps);
  }

  loadSteps(steps: Array<ProgressiveStep<TState, TAction>>): void {
    this.cancelAnimation();
    if (steps.length === 0) {
      throw new Error('StepExecutionEngine requires at least one step.');
    }
    this.steps = steps;
    this.stepIndex = 0;
    this.taskStatuses.clear();
    for (const s of steps) {
      this.taskStatuses.set(s.id, 'NOT_STARTED');
    }
    this.enterStep(0, false);
  }

  getSnapshot(): StepEngineSnapshot<TState, TAction> {
    const step = this.steps[this.stepIndex];
    const taskStatus = this.taskStatuses.get(step.id) ?? 'NOT_STARTED';
    const canContinue =
      this.status !== 'ANIMATING' &&
      this.stepIndex < this.steps.length - 1 &&
      (!step.requiresPlayerAction || taskStatus === 'COMPLETED');

    return {
      stepIndex: this.stepIndex,
      totalSteps: this.steps.length,
      step,
      status: this.status,
      taskStatus,
      animationProgress: this.animationProgress,
      speed: this.speed,
      previousState: this.previousState,
      currentState: this.currentState,
      feedback: this.feedback,
      canContinue
    };
  }

  startLearning(): void {
    if (this.disposed) return;
    if (this.stepIndex === 0 && this.steps.length > 1) {
      this.taskStatuses.set(this.steps[0].id, 'COMPLETED');
      this.enterStep(1, true);
    } else {
      this.continueStep();
    }
  }

  continueStep(): boolean {
    if (this.disposed) return false;
    // Prevent overlapping Continue while an operation is actively animating
    if (this.status === 'ANIMATING') {
      return false;
    }

    const cur = this.steps[this.stepIndex];
    const taskStatus = this.taskStatuses.get(cur.id);
    if (cur.requiresPlayerAction && taskStatus !== 'COMPLETED') {
      this.status = 'AWAITING_ACTION';
      this.feedback = cur.actionPrompt ?? 'Complete the highlighted action before continuing.';
      this.emit();
      return false;
    }

    if (this.stepIndex >= this.steps.length - 1) {
      this.taskStatuses.set(cur.id, 'COMPLETED');
      this.status = 'COMPLETED';
      this.emit();
      return false;
    }

    this.taskStatuses.set(cur.id, 'COMPLETED');
    this.enterStep(this.stepIndex + 1, true);
    return true;
  }

  previousStep(): boolean {
    if (this.disposed || this.stepIndex <= 0) return false;
    this.cancelAnimation();
    this.enterStep(this.stepIndex - 1, false);
    return true;
  }

  jumpToStep(index: number): void {
    if (this.disposed) return;
    const clamped = Math.max(0, Math.min(this.steps.length - 1, index));
    this.cancelAnimation();
    this.enterStep(clamped, clamped > 0);
  }

  pause(): void {
    if (this.status === 'ANIMATING') {
      this.cancelAnimation();
      this.status = 'PAUSED';
      this.emit();
    }
  }

  resume(): void {
    if (this.status === 'PAUSED') {
      this.startAnimationLoop();
    }
  }

  reset(): void {
    if (this.disposed) return;
    this.cancelAnimation();
    for (const s of this.steps) {
      this.taskStatuses.set(s.id, 'NOT_STARTED');
    }
    this.enterStep(0, false);
  }

  setSpeed(speed: 0.5 | 1 | 2): void {
    this.speed = speed;
    this.emit();
  }

  /**
   * Deterministically advances an active or paused animation by dtMs (useful in tests or step-skipping).
   */
  advanceAnimation(dtMs: number): void {
    if (this.disposed) return;
    if (this.status !== 'ANIMATING' && this.status !== 'PAUSED') return;
    const step = this.steps[this.stepIndex];
    this.animElapsedMs += Math.max(0, dtMs) * this.speed;
    this.animationProgress = Math.min(1, this.animElapsedMs / Math.max(1, step.durationMs));
    if (this.animationProgress >= 1) {
      this.cancelAnimation();
      this.currentState = structuredClone(step.expectedState);
      this.taskStatuses.set(step.id, step.isComplete(this.currentState) ? 'COMPLETED' : 'IN_PROGRESS');
      this.status = this.stepIndex >= this.steps.length - 1 ? 'COMPLETED' : 'IDLE';
    }
    this.emit();
  }

  submitPlayerAction(action: TAction): StepValidationResult<TState> {
    const cur = this.steps[this.stepIndex];
    if (!cur.validateAction) {
      return { valid: true, feedback: 'No validation required.' };
    }
    try {
      const result = cur.validateAction(action, this.currentState);
      if (result.valid) {
        this.previousState = structuredClone(this.currentState);
        this.currentState = structuredClone(result.nextState ?? cur.expectedState);
        this.taskStatuses.set(cur.id, 'COMPLETED');
        this.status = this.stepIndex >= this.steps.length - 1 ? 'COMPLETED' : 'IDLE';
        this.animationProgress = 1;
        this.feedback = result.feedback;
      } else {
        this.taskStatuses.set(cur.id, 'FAILED');
        this.status = 'AWAITING_ACTION';
        this.feedback = result.feedback;
      }
      this.emit();
      return result;
    } catch (err) {
      this.status = 'ERROR';
      this.taskStatuses.set(cur.id, 'FAILED');
      this.feedback = `Validation error: ${String(err)}`;
      this.emit();
      return { valid: false, feedback: this.feedback };
    }
  }

  dispose(): void {
    this.disposed = true;
    this.cancelAnimation();
  }

  private enterStep(index: number, animate: boolean): void {
    this.cancelAnimation();
    this.stepIndex = index;
    const step = this.steps[index];
    this.previousState = structuredClone(step.initialState);
    this.currentState = structuredClone(step.initialState);
    this.feedback = '';
    this.animElapsedMs = 0;

    if (step.stageKind === 'INTRODUCTION') {
      this.status = 'INTRO';
      this.animationProgress = 1;
      this.taskStatuses.set(step.id, 'IN_PROGRESS');
      this.emit();
      return;
    }

    if (step.requiresPlayerAction) {
      this.status = 'AWAITING_ACTION';
      this.animationProgress = 0;
      this.taskStatuses.set(step.id, 'IN_PROGRESS');
      this.feedback = step.actionPrompt ?? '';
      this.emit();
      return;
    }

    if (animate && step.durationMs > 0 && typeof requestAnimationFrame === 'function') {
      this.taskStatuses.set(step.id, 'IN_PROGRESS');
      this.animationProgress = 0;
      this.startAnimationLoop();
    } else {
      this.currentState = structuredClone(step.expectedState);
      this.animationProgress = 1;
      this.taskStatuses.set(step.id, step.isComplete(this.currentState) ? 'COMPLETED' : 'IN_PROGRESS');
      this.status = index >= this.steps.length - 1 ? 'COMPLETED' : 'IDLE';
      this.emit();
    }
  }

  private startAnimationLoop(): void {
    if (this.disposed || this.rafId !== null) return;
    const step = this.steps[this.stepIndex];
    this.status = 'ANIMATING';
    this.animLastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.emit();

    const tick = (now: number) => {
      if (this.disposed || this.status !== 'ANIMATING') {
        this.rafId = null;
        return;
      }
      const rawDt = Math.max(0, Math.min(100, now - this.animLastFrameMs));
      this.animLastFrameMs = now;
      this.animElapsedMs += rawDt * this.speed;

      const duration = Math.max(1, step.durationMs);
      this.animationProgress = Math.min(1, this.animElapsedMs / duration);

      if (this.animationProgress >= 1) {
        this.rafId = null;
        this.currentState = structuredClone(step.expectedState);
        this.taskStatuses.set(step.id, step.isComplete(this.currentState) ? 'COMPLETED' : 'IN_PROGRESS');
        this.status = this.stepIndex >= this.steps.length - 1 ? 'COMPLETED' : 'IDLE';
        this.emit();
        return;
      }

      this.emit();
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private cancelAnimation(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private emit(): void {
    if (!this.disposed) {
      this.onUpdate(this.getSnapshot());
    }
  }
}
