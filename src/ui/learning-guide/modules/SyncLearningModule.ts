import {
  SynchronizationScenario,
  SynchronizationSimulation
} from '../../../simulations/synchronization/SynchronizationSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildSyncSteps, SyncProgressiveMode, SyncStepState } from '../sequences/SyncSteps';

export class SyncLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'sync',
    moduleNumber: 4,
    name: 'Process Synchronization',
    icon: '🚦',
    shortDescription: 'Eliminate race conditions using Mutexes and Semaphores across critical sections and classic concurrency patterns.',
    guideId: 'guide_synchronization',
    zoneId: 'sync_factory',
    professorName: 'Eng. Grace Pager',
    quiz: [
      {
        id: 'sync_q1',
        question: 'Why do two unsynchronized threads incrementing a shared counter lose updates?',
        options: [
          'The CPU turns off L1 cache',
          'Both threads read the same stale counter value before either writes back',
          'The OS deletes idle threads'
        ],
        correctIndex: 1,
        explanation: 'Without mutual exclusion around the read-modify-write critical section, interleaved writes overwrite earlier increments.'
      },
      {
        id: 'sync_q2',
        question: 'What is the core difference between a Mutex and a Counting Semaphore?',
        options: [
          'A Mutex enforces strict ownership (same thread locks/unlocks) for binary exclusion; a Semaphore tracks N resource permits via wait()/signal()',
          'Semaphores only work on single-core CPUs',
          'Mutexes allow unlimited threads into a critical section'
        ],
        correctIndex: 0,
        explanation: 'A mutex has locking ownership; a counting semaphore coordinates N concurrent permits or producer/consumer signals.'
      },
      {
        id: 'sync_q3',
        question: 'How does Resource Hierarchy prevent deadlock in Dining Philosophers?',
        options: [
          'Every philosopher picks up the lowest-numbered fork first, breaking Circular Wait',
          'All philosophers grab their left fork simultaneously',
          'Forks are duplicated endlessly'
        ],
        correctIndex: 0,
        explanation: 'Ordering fork acquisition breaks Circular Wait so at least one philosopher always acquires two forks.'
      }
    ]
  };

  private readonly sim = new SynchronizationSimulation();
  private readonly progWidget = new ProgressiveStepWidget<SyncStepState, string>();
  private progMode: SyncProgressiveMode = 'producer_consumer';
  private scenario: SynchronizationScenario = 'race_condition';
  private mutexEnabled = false;
  private semaphoreValue = 1;
  private philosopherStrategy: 'naive_deadlock' | 'resource_hierarchy' = 'resource_hierarchy';
  private steps = 10;
  private stepCursor = 0;
  private playTimer: number | null = null;
  private challengeMutex = false;
  private challengePassed = false;

  getConceptCards(_stageIndex: number): LearningConceptCard[] {
    const res = this.sim.run({
      scenario: this.scenario,
      steps: this.steps,
      mutexEnabled: this.mutexEnabled,
      philosopherStrategy: this.philosopherStrategy
    });
    return [
      {
        icon: '⚡',
        title: 'Race Condition',
        summary: 'Outcome depends on unpredictable thread interleaving when shared variables are modified without locks.',
        example: `Race Errors: ${res.metrics.raceErrors} (counter ${res.metrics.finalCounter}/${res.metrics.expectedCounter})`,
        badge: res.metrics.raceErrors > 0 ? 'Race!' : 'Safe',
        badgeTone: res.metrics.raceErrors > 0 ? 'danger' : 'ok'
      },
      {
        icon: '🔐',
        title: 'Critical Section & Mutex',
        summary: 'Only one thread may execute inside the critical section at a time while holding the mutex lock.',
        example: this.mutexEnabled || this.scenario === 'mutex_protected' ? 'Mutex Lock Held / Serialized' : 'Unprotected Critical Section',
        badge: this.mutexEnabled || this.scenario === 'mutex_protected' ? 'Locked' : 'Unlocked',
        badgeTone: this.mutexEnabled || this.scenario === 'mutex_protected' ? 'ok' : 'warn'
      },
      {
        icon: '🚦',
        title: 'Semaphore (wait / signal)',
        summary: 'Integer counter S coordinating N available permits or producer-consumer buffer slots.',
        example: `S = ${this.semaphoreValue} (${this.semaphoreValue > 0 ? 'enter allowed' : 'waiters block'})`,
        badge: `S=${this.semaphoreValue}`,
        badgeTone: 'info'
      },
      {
        icon: '🍝',
        title: 'Classic Problems',
        summary: 'Producer-Consumer (bounded buffer), Readers-Writers, and Dining Philosophers.',
        example: 'Resource hierarchy avoids circular wait among 5 philosophers.',
        badge: res.metrics.deadlocked ? 'Deadlocked' : 'Liveness OK',
        badgeTone: res.metrics.deadlocked ? 'danger' : 'ok'
      }
    ];
  }

  renderWorkspace(container: HTMLElement, stageIndex: number, ctx: LearningModuleContext): void {
    this.stopPlay();
    this.progWidget.dispose();
    if (stageIndex === 0) this.renderIntroduction(container, ctx);
    else if (stageIndex === 1) this.renderVisualExplanation(container, ctx);
    else if (stageIndex === 2) this.renderWorkedExample(container, ctx);
    else if (stageIndex === 3) this.renderExperiment(container, ctx);
    else if (stageIndex === 4) this.renderComparison(container);
    else if (stageIndex === 5) this.renderChallenge(container, ctx);
  }

  reset(stageIndex: number, ctx: LearningModuleContext): void {
    this.stopPlay();
    this.stepCursor = 0;
    if (stageIndex === 3) {
      this.scenario = 'race_condition';
      this.mutexEnabled = false;
      this.semaphoreValue = 1;
      this.steps = 10;
    } else if (stageIndex === 5) {
      this.challengeMutex = false;
      this.challengePassed = false;
    }
    ctx.setProfessorNote('Synchronization workspace reset.', 'info');
    ctx.refreshConceptPanel();
  }

  dispose(): void {
    this.stopPlay();
    this.progWidget.dispose();
  }

  private stopPlay(): void {
    if (this.playTimer !== null) {
      window.clearInterval(this.playTimer);
      this.playTimer = null;
    }
  }

  private renderIntroduction(container: HTMLElement, ctx: LearningModuleContext): void {
    container.innerHTML = `
      <div class="card">
        <h3>Concurrent Processes & Mutual Exclusion</h3>
        <p style="margin:8px 0;color:var(--muted);">
          When threads share memory or buffers, OS synchronization primitives (Mutexes, Semaphores, Condition Variables) guarantee data integrity without deadlocks.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Step through Producer-Consumer buffer operations, semaphore updates, race conditions, and Mutex-protected critical sections.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="sync-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:10px;">
          <div class="lg-metric"><div class="lg-metric-label">Problem</div><div class="lg-metric-val">Lost Updates</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Binary Lock</div><div class="lg-metric-val">Mutex</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Counting</div><div class="lg-metric-val">Semaphore</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Classic</div><div class="lg-metric-val">Prod-Cons / Phil</div></div>
        </div>
      </div>
    `;
    container.querySelector('#sync-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildSyncSteps(this.progMode);
    this.progWidget.mount(
      container,
      {
        moduleId: 'sync',
        modes: [
          { id: 'producer_consumer', label: 'Producer-Consumer (14 Steps)' },
          { id: 'mutex', label: 'Mutex' },
          { id: 'semaphores', label: 'Semaphores' },
          { id: 'race_condition', label: 'Race Condition' },
          { id: 'critical_section', label: 'Critical Section' }
        ],
        selectedMode: this.progMode,
        onSelectMode: (modeId) => {
          this.progMode = modeId as SyncProgressiveMode;
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:10px;">
              <div class="lg-viz-box">
                <div class="lg-metric-label">Producer / Thread-A</div>
                <div style="margin-top:6px;font-family:var(--font-mono);color:${st.mutexOwner === 'Producer' ? 'var(--accent)' : 'var(--text)'};">
                  ${st.producerReady ? (st.mutexOwner === 'Producer' ? 'HOLDING MUTEX' : 'Ready') : 'Not Loaded'}
                </div>
              </div>
              <div class="lg-viz-box" style="border-color:${st.raceErrors > 0 ? 'var(--danger)' : st.mutexProtected ? 'var(--success)' : 'var(--warning)'};">
                <div class="lg-metric-label">Bounded Buffer (Cap ${st.bufferCapacity})</div>
                <div class="visual-row" style="margin-top:6px;">
                  ${Array.from({ length: st.bufferCapacity }, (_, i) => {
                    const item = st.buffer[i];
                    return `<div class="visual-slot ${item === 'CORRUPT' ? 'fault' : item ? 'hit' : ''}" style="min-width:64px;padding:5px;">${item ?? 'Empty'}</div>`;
                  }).join('')}
                </div>
              </div>
              <div class="lg-viz-box">
                <div class="lg-metric-label">Consumer / Thread-B</div>
                <div style="margin-top:6px;font-family:var(--font-mono);color:${st.mutexOwner === 'Consumer' ? 'var(--accent)' : 'var(--text)'};">
                  ${st.consumerReady ? (st.mutexOwner === 'Consumer' ? 'HOLDING MUTEX' : 'Ready') : 'Not Loaded'}
                </div>
              </div>
            </div>
            <div style="font-family:var(--font-mono);font-size:14px;color:var(--muted);">${st.conditionNote}</div>
            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:10px;">
                    <button class="btn btn-success" data-sync-prog-act="enable_mutex">Engage Mutex / Semaphore Protection</button>
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-sync-prog-act]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(btn.dataset.syncProgAct!));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Empty Sem</div><div class="lg-metric-val">${st.emptySem}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Full Sem</div><div class="lg-metric-val">${st.fullSem}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Mutex</div><div class="lg-metric-val">${st.mutexProtected ? 'Protected' : 'OFF'}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Race Errors</div><div class="lg-metric-val">${st.raceErrors}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({ scenario: 'producer_consumer', steps: 8, bufferCapacity: 4 });
    const idx = Math.min(this.stepCursor, res.events.length - 1);
    const ev = res.events[idx];

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="sync-we-back" ${idx <= 0 ? 'disabled' : ''}>⏮ Prev</button>
          <button class="btn btn-primary" id="sync-we-next" ${idx >= res.events.length - 1 ? 'disabled' : ''}>Next Step ⏭</button>
        </div>
        <span class="tag ok">Buffer: ${ev.state.bufferItems} / ${ev.state.bufferCapacity}</span>
      </div>
      <div class="lg-viz-box">
        <div class="visual-row">
          ${Array.from({ length: ev.state.bufferCapacity }, (_, i) => `<div class="visual-slot ${i < ev.state.bufferItems ? 'active' : ''}">Slot ${i}: ${i < ev.state.bufferItems ? 'ITEM' : 'Empty'}</div>`).join('')}
        </div>
        <p style="margin-top:8px;font-family:var(--font-mono);font-size:13px;">${ev.description}</p>
      </div>
    `;

    container.querySelector('#sync-we-back')?.addEventListener('click', () => {
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#sync-we-next')?.addEventListener('click', () => {
      if (this.stepCursor < res.events.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      scenario: this.scenario,
      steps: this.steps,
      mutexEnabled: this.mutexEnabled,
      philosopherStrategy: this.philosopherStrategy
    });
    const idx = Math.min(this.stepCursor, Math.max(0, res.events.length - 1));
    const ev = res.events[idx];

    container.innerHTML = `
      <div class="form-row">
        <label>Scenario:
          <select id="sync-exp-scen">
            <option value="race_condition" ${this.scenario === 'race_condition' ? 'selected' : ''}>Race Condition</option>
            <option value="mutex_protected" ${this.scenario === 'mutex_protected' ? 'selected' : ''}>Mutex Protected</option>
            <option value="producer_consumer" ${this.scenario === 'producer_consumer' ? 'selected' : ''}>Producer-Consumer</option>
            <option value="readers_writers" ${this.scenario === 'readers_writers' ? 'selected' : ''}>Readers-Writers</option>
            <option value="dining_philosophers" ${this.scenario === 'dining_philosophers' ? 'selected' : ''}>Dining Philosophers</option>
          </select>
        </label>
        <label>Semaphore S:
          <input id="sync-exp-sem" type="number" min="0" max="5" value="${this.semaphoreValue}" style="width:62px;">
        </label>
        <button class="btn" id="sync-exp-lock">${this.mutexEnabled ? 'Release Mutex' : 'Acquire Mutex'}</button>
        <button class="btn btn-primary" id="sync-exp-play">${this.playTimer ? '⏸ Pause' : '▶ Play'}</button>
        <button class="btn" id="sync-exp-step" ${idx >= res.events.length - 1 ? 'disabled' : ''}>Step ⏭</button>
      </div>
      <div class="lg-metrics-row">
        <div class="lg-metric"><div class="lg-metric-label">Final Counter</div><div class="lg-metric-val">${res.metrics.finalCounter}/${res.metrics.expectedCounter}</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Race Errors</div><div class="lg-metric-val">${res.metrics.raceErrors}</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Deadlocked</div><div class="lg-metric-val">${res.metrics.deadlocked ? 'YES' : 'NO'}</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Throughput</div><div class="lg-metric-val">${res.metrics.throughputOps} ops</div></div>
      </div>
      <div class="card">
        <strong>Step ${idx + 1}/${res.events.length}:</strong> ${ev?.description ?? res.explanation}
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#sync-exp-scen')?.addEventListener('change', (e) => {
      this.scenario = (e.target as HTMLSelectElement).value as SynchronizationScenario;
      this.stepCursor = 0;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector<HTMLInputElement>('#sync-exp-sem')?.addEventListener('change', (e) => {
      this.semaphoreValue = Math.max(0, Math.min(5, Number((e.target as HTMLInputElement).value) || 0));
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#sync-exp-lock')?.addEventListener('click', () => {
      this.mutexEnabled = !this.mutexEnabled;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#sync-exp-step')?.addEventListener('click', () => {
      if (this.stepCursor < res.events.length - 1) this.stepCursor++;
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#sync-exp-play')?.addEventListener('click', () => {
      if (this.playTimer) {
        this.stopPlay();
        this.renderExperiment(container, ctx);
      } else {
        if (this.stepCursor >= res.events.length - 1) this.stepCursor = 0;
        this.playTimer = window.setInterval(() => {
          if (this.stepCursor < res.events.length - 1) {
            this.stepCursor++;
            this.renderExperiment(container, ctx);
          } else {
            this.stopPlay();
            this.renderExperiment(container, ctx);
          }
        }, 650);
        this.renderExperiment(container, ctx);
      }
    });
  }

  private renderComparison(container: HTMLElement): void {
    const race = this.sim.run({ scenario: 'race_condition', steps: 10 });
    const mutex = this.sim.run({ scenario: 'mutex_protected', steps: 10 });
    const naivePhil = this.sim.run({ scenario: 'dining_philosophers', philosopherStrategy: 'naive_deadlock' });
    const hierPhil = this.sim.run({ scenario: 'dining_philosophers', philosopherStrategy: 'resource_hierarchy' });

    container.innerHTML = `
      <div class="card">
        <h4>Synchronization Strategy Comparison</h4>
        <table style="margin-top:10px;">
          <thead><tr><th>Mode</th><th>Final / Expected</th><th>Race Errors</th><th>Deadlocked?</th><th>Throughput</th></tr></thead>
          <tbody>
            <tr><td><strong>Unsynchronized Threads</strong></td><td>${race.metrics.finalCounter} / ${race.metrics.expectedCounter}</td><td><span class="tag danger">${race.metrics.raceErrors}</span></td><td>No</td><td>${race.metrics.throughputOps}</td></tr>
            <tr><td><strong>Mutex Critical Section</strong></td><td>${mutex.metrics.finalCounter} / ${mutex.metrics.expectedCounter}</td><td><span class="tag ok">0</span></td><td>No</td><td>${mutex.metrics.throughputOps}</td></tr>
            <tr><td><strong>Dining Phil (Naive)</strong></td><td>—</td><td>0</td><td><span class="tag danger">YES</span></td><td>${naivePhil.metrics.throughputOps}</td></tr>
            <tr><td><strong>Dining Phil (Hierarchy)</strong></td><td>—</td><td>0</td><td><span class="tag ok">NO</span></td><td>${hierPhil.metrics.throughputOps}</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      scenario: this.challengeMutex ? 'mutex_protected' : 'race_condition',
      steps: 12,
      mutexEnabled: this.challengeMutex
    });

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Zero Race Errors</h4>
            <p style="color:var(--muted);font-size:14px;">
              Thread-A and Thread-B increment the shared counter 12 times each (expected: 24). Engage the Mutex lock and verify zero lost updates.
            </p>
          </div>
          <span class="tag ${this.challengePassed ? 'ok' : 'warn'}">${this.challengePassed ? 'CHALLENGE PASSED' : 'UNPROTECTED'}</span>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn ${this.challengeMutex ? 'btn-success' : ''}" id="sync-ch-toggle">
            ${this.challengeMutex ? '🔒 Mutex Guard ENABLED' : '🔓 Mutex Guard DISABLED'}
          </button>
          <button class="btn btn-primary" id="sync-ch-verify">Execute & Verify Trace</button>
        </div>
        <div class="lg-metrics-row">
          <div class="lg-metric"><div class="lg-metric-label">Counter</div><div class="lg-metric-val">${res.metrics.finalCounter}/${res.metrics.expectedCounter}</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Race Errors</div><div class="lg-metric-val">${res.metrics.raceErrors}</div></div>
        </div>
      </div>
    `;

    container.querySelector('#sync-ch-toggle')?.addEventListener('click', () => {
      this.challengeMutex = !this.challengeMutex;
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#sync-ch-verify')?.addEventListener('click', () => {
      if (res.metrics.raceErrors === 0 && res.metrics.finalCounter === res.metrics.expectedCounter) {
        this.challengePassed = true;
        ctx.markChallengePassed(`All ${res.metrics.expectedCounter} increments serialized with 0 race errors!`);
      } else {
        ctx.setProfessorNote(`Lost ${res.metrics.raceErrors} updates due to unsynchronized interleaving. Enable the Mutex Guard first!`, 'error');
      }
      this.renderChallenge(container, ctx);
    });
  }
}
