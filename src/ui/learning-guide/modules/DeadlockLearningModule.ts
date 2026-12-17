import {
  DeadlockSimulation,
  RagAllocationEdge,
  RagRequestEdge,
  RagResourceNode,
  ResourceAllocationProcess
} from '../../../simulations/deadlock/DeadlockSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildDeadlockSteps, DeadlockStepState } from '../sequences/DeadlockSteps';

interface NodePos {
  x: number;
  y: number;
}

export class DeadlockLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'deadlock',
    moduleNumber: 2,
    name: 'Deadlocks & Banker’s Algorithm',
    icon: '🔒',
    shortDescription: 'Interactive Resource Allocation Graphs, Coffman conditions, cycle vs deadlock, and Banker’s safety check.',
    guideId: 'guide_deadlock',
    zoneId: 'deadlock_dungeon',
    professorName: 'Dr. Edsger Lock',
    quiz: [
      {
        id: 'dl_q1',
        question: 'In a Resource Allocation Graph (RAG), what does a directed edge from a Resource node to a Process node (R → P) represent?',
        options: [
          'Process P is requesting an instance of Resource R',
          'One instance of Resource R is currently allocated to Process P',
          'Resource R has been preempted permanently'
        ],
        correctIndex: 1,
        explanation: 'Allocation edges point Resource → Process (R → P); Request edges point Process → Resource (P → R).'
      },
      {
        id: 'dl_q2',
        question: 'When does a directed cycle in a Resource Allocation Graph NOT guarantee a deadlock?',
        options: [
          'When each resource type has multiple instances and unblocked processes can finish and release units',
          'When Mutual Exclusion is enabled on every resource',
          'When all processes hold 100% of their maximum claim'
        ],
        correctIndex: 0,
        explanation: 'A cycle is necessary for deadlock, but only sufficient when every resource has 1 instance. Extra free/releasable instances allow graph reduction.'
      },
      {
        id: 'dl_q3',
        question: 'Which Coffman condition is eliminated when threads must acquire locks in strictly ascending ID order?',
        options: ['Mutual Exclusion', 'No Preemption', 'Circular Wait'],
        correctIndex: 2,
        explanation: 'Total lock ordering guarantees no closed dependency cycle can ever form, breaking Circular Wait.'
      }
    ]
  };

  private readonly sim = new DeadlockSimulation();
  private readonly progWidget = new ProgressiveStepWidget<DeadlockStepState, string>();
  private progMode: 'circular_wait' | 'coffman' | 'bankers' = 'circular_wait';

  // Interactive RAG state (Experiment & Visual Explanation)
  private processes: string[] = ['P1', 'P2', 'P3', 'P4'];
  private resources: RagResourceNode[] = [
    { id: 'R1', instances: 1 },
    { id: 'R2', instances: 1 },
    { id: 'R3', instances: 1 }
  ];
  private allocations: RagAllocationEdge[] = [
    { resource: 'R1', process: 'P1', units: 1 },
    { resource: 'R2', process: 'P2', units: 1 },
    { resource: 'R3', process: 'P3', units: 1 }
  ];
  private requests: RagRequestEdge[] = [
    { process: 'P1', resource: 'R2', units: 1 },
    { process: 'P2', resource: 'R3', units: 1 },
    { process: 'P3', resource: 'R1', units: 1 }
  ];

  private nodePositions: Record<string, NodePos> = {
    P1: { x: 110, y: 75 },
    P2: { x: 430, y: 75 },
    P3: { x: 270, y: 240 },
    P4: { x: 520, y: 240 },
    R1: { x: 270, y: 58 },
    R2: { x: 130, y: 205 },
    R3: { x: 410, y: 205 }
  };

  private selectedProcess = 'P1';
  private selectedResource = 'R2';
  private stepCursor = 0;
  private playTimer: number | null = null;
  private visualMode: 'single_deadlock' | 'multi_safe_cycle' = 'single_deadlock';
  private subTab: 'rag' | 'banker' = 'rag';
  private cleanupDragListeners: (() => void) | null = null;

  // Banker's editable state
  private bankerAvailable: number[] = [3, 3, 2];
  private bankerProcs: ResourceAllocationProcess[] = [
    { id: 'P0', allocation: [0, 1, 0], max: [7, 5, 3], progressPercent: 20, priority: 3 },
    { id: 'P1', allocation: [2, 0, 0], max: [3, 2, 2], progressPercent: 65, priority: 2 },
    { id: 'P2', allocation: [3, 0, 2], max: [9, 0, 2], progressPercent: 30, priority: 4 },
    { id: 'P3', allocation: [2, 1, 1], max: [2, 2, 2], progressPercent: 75, priority: 1 },
    { id: 'P4', allocation: [0, 0, 2], max: [4, 3, 3], progressPercent: 50, priority: 3 }
  ];

  // Challenge state (isolated from free experiment so challenge stays fair)
  private challengeAllocs: RagAllocationEdge[] = [
    { resource: 'R1', process: 'P1', units: 1 },
    { resource: 'R2', process: 'P2', units: 1 },
    { resource: 'R3', process: 'P3', units: 1 }
  ];
  private challengeReqs: RagRequestEdge[] = [
    { process: 'P1', resource: 'R2', units: 1 },
    { process: 'P2', resource: 'R3', units: 1 },
    { process: 'P3', resource: 'R1', units: 1 }
  ];
  private challengeSolved = false;

  getConceptCards(stageIndex: number): LearningConceptCard[] {
    const rag =
      stageIndex === 5
        ? this.sim.analyzeResourceAllocationGraph({
            processes: ['P1', 'P2', 'P3'],
            resources: [
              { id: 'R1', instances: 1 },
              { id: 'R2', instances: 1 },
              { id: 'R3', instances: 1 }
            ],
            allocations: this.challengeAllocs,
            requests: this.challengeReqs
          })
        : this.getActiveRagAnalysis(stageIndex);

    const hasHoldWait =
      this.allocations.some((a) => a.units > 0) && this.requests.some((r) => r.units > 0);

    return [
      {
        icon: '🔐',
        title: '1. Mutual Exclusion',
        summary: 'At least one resource must be held in non-shareable mode so only one process uses an instance at a time.',
        example: 'Printer mutex or single kernel spinlock held by P1.',
        badge: 'Active',
        badgeTone: 'info'
      },
      {
        icon: '✋',
        title: '2. Hold and Wait',
        summary: 'A process holds at least one allocated resource while waiting to acquire additional resources held by others.',
        example: 'P1 holds R1 (R1 → P1) while requesting R2 (P1 → R2).',
        badge: hasHoldWait ? 'Present' : 'Broken',
        badgeTone: hasHoldWait ? 'warn' : 'ok'
      },
      {
        icon: '⛔',
        title: '3. No Preemption',
        summary: 'Resources cannot be forcibly taken away; a process releases held resources only voluntarily after finishing.',
        example: 'OS will not snatch a held database write lock mid-transaction.',
        badge: 'Active',
        badgeTone: 'info'
      },
      {
        icon: '🔄',
        title: '4. Circular Wait',
        summary: 'A closed chain of processes exists where each process waits for a resource held by the next process in the chain.',
        example: 'P1 → R2 → P2 → R3 → P3 → R1 → P1.',
        badge: rag.isDeadlocked ? 'Deadlock Cycle' : rag.hasCycle ? 'Safe Cycle' : 'No Cycle',
        badgeTone: rag.isDeadlocked ? 'danger' : rag.hasCycle ? 'warn' : 'ok'
      }
    ];
  }

  private getActiveRagAnalysis(stageIndex: number) {
    if (stageIndex === 1 && this.visualMode === 'multi_safe_cycle') {
      return this.sim.analyzeResourceAllocationGraph({
        processes: ['P1', 'P2', 'P3', 'P4'],
        resources: [
          { id: 'R1', instances: 2 },
          { id: 'R2', instances: 2 }
        ],
        allocations: [
          { resource: 'R1', process: 'P1', units: 1 },
          { resource: 'R1', process: 'P2', units: 1 },
          { resource: 'R2', process: 'P3', units: 1 },
          { resource: 'R2', process: 'P4', units: 1 }
        ],
        requests: [
          { process: 'P1', resource: 'R2', units: 1 },
          { process: 'P3', resource: 'R1', units: 1 }
        ]
      });
    }
    return this.sim.analyzeResourceAllocationGraph({
      processes: this.processes,
      resources: this.resources,
      allocations: this.allocations,
      requests: this.requests
    });
  }

  renderWorkspace(container: HTMLElement, stageIndex: number, ctx: LearningModuleContext): void {
    this.stopPlay();
    this.progWidget.dispose();
    if (stageIndex === 0) {
      this.renderIntroduction(container, ctx);
    } else if (stageIndex === 1) {
      this.renderVisualExplanation(container, ctx);
    } else if (stageIndex === 2) {
      this.renderWorkedExample(container, ctx);
    } else if (stageIndex === 3) {
      this.renderExperiment(container, ctx);
    } else if (stageIndex === 4) {
      this.renderComparison(container);
    } else if (stageIndex === 5) {
      this.renderChallenge(container, ctx);
    }
  }

  reset(stageIndex: number, ctx: LearningModuleContext): void {
    this.stopPlay();
    this.stepCursor = 0;
    if (stageIndex === 1) {
      this.visualMode = 'single_deadlock';
    } else if (stageIndex === 3) {
      this.resources = [
        { id: 'R1', instances: 1 },
        { id: 'R2', instances: 1 },
        { id: 'R3', instances: 1 }
      ];
      this.allocations = [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R2', process: 'P2', units: 1 },
        { resource: 'R3', process: 'P3', units: 1 }
      ];
      this.requests = [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P2', resource: 'R3', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ];
      this.bankerAvailable = [3, 3, 2];
    } else if (stageIndex === 5) {
      this.challengeAllocs = [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R2', process: 'P2', units: 1 },
        { resource: 'R3', process: 'P3', units: 1 }
      ];
      this.challengeReqs = [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P2', resource: 'R3', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ];
      this.challengeSolved = false;
    }
    ctx.setProfessorNote('Deadlock workspace reset to baseline scenario.', 'info');
    ctx.refreshConceptPanel();
  }

  dispose(): void {
    this.stopPlay();
    this.progWidget.dispose();
    this.cleanupDragListeners?.();
    this.cleanupDragListeners = null;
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
        <h3>What Is a Deadlock?</h3>
        <p style="margin:8px 0;color:var(--muted);">
          A deadlock occurs when a set of processes each hold at least one resource while waiting indefinitely for resources held by other processes in the same cycle.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Watch P1, P2, R1, and R2 form a Circular Wait step by step, break one dependency to recover, and verify Banker's safety sequence.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="dl-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:12px;">
          <div class="lg-metric"><div class="lg-metric-label">Allocation Edge</div><div class="lg-metric-val">R → P</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Request Edge</div><div class="lg-metric-val">P → R</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Required Conditions</div><div class="lg-metric-val">4 Coffman</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Avoidance</div><div class="lg-metric-val">Banker's</div></div>
        </div>
      </div>
      <div class="card">
        <h4>Real-World Kernel & Database Examples</h4>
        <ul style="margin:8px 0 0 18px;color:var(--muted);font-size:16px;">
          <li><strong>Linux Kernel <code>lockdep</code>:</strong> Tracks lock acquisition graphs at runtime to detect potential AB-BA circular waits before hangs occur.</li>
          <li><strong>PostgreSQL Deadlock Detector:</strong> Inspects Wait-For Graphs across concurrent transactions and rolls back a minimum-cost victim.</li>
          <li><strong>Banker’s Safety Check:</strong> Verifies <code>Need ≤ Work</code> for all threads before granting resource requests.</li>
        </ul>
      </div>
    `;
    container.querySelector('#dl-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildDeadlockSteps(this.progMode);
    this.progWidget.mount(
      container,
      {
        moduleId: 'deadlock',
        modes: [
          { id: 'circular_wait', label: 'Circular Wait (15 Steps)' },
          { id: 'coffman', label: '4 Coffman Conditions' },
          { id: 'bankers', label: "Banker's Algorithm" }
        ],
        selectedMode: this.progMode,
        onSelectMode: (modeId) => {
          this.progMode = modeId as 'circular_wait' | 'coffman' | 'bankers';
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          if (this.progMode === 'bankers') {
            return `
              <div style="padding:10px;">
                <div style="font-family:var(--font-mono);font-size:16px;color:var(--accent);margin-bottom:8px;">${st.bankerNote ?? ''}</div>
                <div class="visual-row">
                  ${st.processes.map((p) => `<div class="visual-slot ${st.activeNodeId === p ? 'active' : ''}">${p}</div>`).join('')}
                </div>
              </div>
            `;
          }
          const positions: Record<string, NodePos> = {
            P1: { x: 130, y: 145 },
            P2: { x: 470, y: 145 },
            R1: { x: 300, y: 55 },
            R2: { x: 300, y: 235 }
          };
          const drawArrow = (fromId: string, toId: string, color: string, dashed: boolean) => {
            const a = positions[fromId] ?? { x: 100, y: 100 };
            const b = positions[toId] ?? { x: 200, y: 100 };
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 1;
            const pad = 28;
            return `<line x1="${a.x + (dx / dist) * pad}" y1="${a.y + (dy / dist) * pad}" x2="${b.x - (dx / dist) * pad}" y2="${b.y - (dy / dist) * pad}"
              stroke="${color}" stroke-width="${st.cycleHighlight ? 3.5 : 2.5}" ${dashed ? 'stroke-dasharray="6,4"' : ''}
              marker-end="url(#${dashed ? 'prog-req' : 'prog-alloc'})" />`;
          };
          return `
            <svg viewBox="0 0 600 280" style="width:100%;height:240px;display:block;">
              <defs>
                <marker id="prog-alloc" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#22c55e" /></marker>
                <marker id="prog-req" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#f59e0b" /></marker>
              </defs>
              ${st.allocations.map((a) => drawArrow(a.resource, a.process, '#22c55e', false)).join('')}
              ${st.requests.map((r) => drawArrow(r.process, r.resource, st.cycleHighlight ? '#ef4444' : '#f59e0b', true)).join('')}
              ${st.resources.map((r) => {
                const p = positions[r.id];
                const act = st.activeNodeId === r.id;
                return `<rect x="${p.x - 28}" y="${p.y - 22}" width="56" height="44" rx="8" fill="#10203b" stroke="${act ? '#38bdf8' : '#64748b'}" stroke-width="${act ? 3.5 : 2}" />
                        <text x="${p.x}" y="${p.y + 4}" fill="#fff" font-size="14" font-weight="700" text-anchor="middle">${r.id}</text>`;
              }).join('')}
              ${st.processes.map((pid) => {
                const p = positions[pid];
                const blk = st.blockedProcesses.includes(pid);
                const act = st.activeNodeId === pid;
                return `<circle cx="${p.x}" cy="${p.y}" r="24" fill="${blk ? '#450a0a' : '#0b2538'}" stroke="${blk ? '#ef4444' : act ? '#38bdf8' : '#22c55e'}" stroke-width="${act || blk ? 3.5 : 2}" />
                        <text x="${p.x}" y="${p.y + 5}" fill="#fff" font-size="15" font-weight="700" text-anchor="middle">${pid}</text>`;
              }).join('')}
            </svg>
            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:8px;">
                    <button class="btn btn-primary" data-dl-prog-act="break_p2_r1">Break Circular Wait (Cancel P2 → R1)</button>
                    <button class="btn" data-dl-prog-act="keep_wait">Wait Longer (No-Op)</button>
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-dl-prog-act]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(btn.dataset.dlProgAct!));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Processes</div><div class="lg-metric-val">${st.processes.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Resources</div><div class="lg-metric-val">${st.resources.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Allocations (R→P)</div><div class="lg-metric-val">${st.allocations.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Requests (P→R)</div><div class="lg-metric-val">${st.requests.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Blocked</div><div class="lg-metric-val">${st.blockedProcesses.length}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      mode: 'bankers',
      processes: this.bankerProcs,
      available: [3, 3, 2]
    });
    const events = res.events;
    const clampedStep = Math.max(0, Math.min(events.length - 1, this.stepCursor));

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn" id="dl-ex-back" ${clampedStep <= 0 ? 'disabled' : ''}>⏮ Step Back</button>
          <button class="btn btn-primary" id="dl-ex-play">${this.playTimer ? '⏸ Pause' : '▶ Animate Safety Check'}</button>
          <button class="btn" id="dl-ex-fwd" ${clampedStep >= events.length - 1 ? 'disabled' : ''}>Step Fwd ⏭</button>
          <button class="btn" id="dl-ex-reset">↺ Reset</button>
        </div>
        <span class="tag ok">Step ${clampedStep + 1} / ${events.length}</span>
      </div>

      ${this.renderBankerMatrixHtml(this.bankerProcs, [3, 3, 2], res.finalState.needMatrix, res.finalState.safeSequence.slice(0, clampedStep + 1))}

      <div class="card">
        <strong style="color:var(--accent);">Execution Trace:</strong>
        <div style="margin-top:6px;font-family:var(--font-mono);font-size:13px;">
          ${events
            .map(
              (ev, i) =>
                `<div style="padding:4px 8px;border-radius:6px;margin-bottom:4px;background:${
                  i === clampedStep ? 'rgba(56,189,248,0.18)' : 'transparent'
                };opacity:${i <= clampedStep ? 1 : 0.45};">${i + 1}. ${ev.description}</div>`
            )
            .join('')}
        </div>
      </div>
    `;

    container.querySelector('#dl-ex-back')?.addEventListener('click', () => {
      this.stopPlay();
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#dl-ex-fwd')?.addEventListener('click', () => {
      this.stopPlay();
      if (this.stepCursor < events.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#dl-ex-reset')?.addEventListener('click', () => {
      this.stopPlay();
      this.stepCursor = 0;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#dl-ex-play')?.addEventListener('click', () => {
      if (this.playTimer) {
        this.stopPlay();
        this.renderWorkedExample(container, ctx);
      } else {
        if (this.stepCursor >= events.length - 1) this.stepCursor = 0;
        this.playTimer = window.setInterval(() => {
          if (this.stepCursor < events.length - 1) {
            this.stepCursor++;
            this.renderWorkedExample(container, ctx);
          } else {
            this.stopPlay();
            this.renderWorkedExample(container, ctx);
          }
        }, 900);
        this.renderWorkedExample(container, ctx);
      }
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const rag = this.sim.analyzeResourceAllocationGraph({
      processes: this.processes,
      resources: this.resources,
      allocations: this.allocations,
      requests: this.requests
    });
    const banker = this.sim.run({
      mode: 'bankers',
      processes: this.bankerProcs,
      available: this.bankerAvailable
    });

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn ${this.subTab === 'rag' ? 'btn-primary' : ''}" id="dl-tab-rag">Interactive RAG (Drag Nodes)</button>
          <button class="btn ${this.subTab === 'banker' ? 'btn-primary' : ''}" id="dl-tab-banker">Banker's Algorithm Matrix</button>
        </div>
        <span class="tag ${rag.isDeadlocked ? 'danger' : 'ok'}">
          ${rag.isDeadlocked ? `Deadlock: ${rag.deadlockedProcesses.join(', ')}` : 'RAG Safe / Reducible'}
        </span>
      </div>
      <div id="dl-exp-body"></div>
    `;

    const body = container.querySelector<HTMLElement>('#dl-exp-body')!;
    if (this.subTab === 'rag') {
      body.innerHTML = `
        <div class="form-row" style="gap:6px;margin-bottom:6px;">
          <select id="dl-sel-proc" aria-label="Process">
            ${this.processes.map((p) => `<option value="${p}" ${p === this.selectedProcess ? 'selected' : ''}>Proc ${p}</option>`).join('')}
          </select>
          <select id="dl-sel-res" aria-label="Resource">
            ${this.resources.map((r) => `<option value="${r.id}" ${r.id === this.selectedResource ? 'selected' : ''}>${r.id} (${r.instances})</option>`).join('')}
          </select>
          <button class="btn btn-primary" style="padding:6px 10px;font-size:13px;" id="dl-btn-request">Req ${this.selectedProcess}→${this.selectedResource}</button>
          <button class="btn btn-success" style="padding:6px 10px;font-size:13px;" id="dl-btn-allocate">Alloc ${this.selectedResource}→${this.selectedProcess}</button>
          <button class="btn" style="padding:6px 10px;font-size:13px;" id="dl-btn-release">Release</button>
          <button class="btn btn-danger" style="padding:6px 10px;font-size:13px;" id="dl-btn-cycle">Circular Deadlock</button>
          <button class="btn" style="padding:6px 10px;font-size:13px;" id="dl-btn-multi">Multi-Inst Safe</button>
          <button class="btn" style="padding:6px 10px;font-size:13px;" id="dl-btn-break">Break Edge</button>
          <button class="btn btn-primary" style="padding:6px 10px;font-size:13px;" id="dl-btn-detect">Detect</button>
        </div>
        <div class="lg-viz-box" id="dl-exp-svg-host"></div>
        <div class="card" style="margin-top:8px;">
          <strong>Analysis:</strong> ${rag.explanation}
          <div style="font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-top:4px;">
            Available: ${Object.entries(rag.available).map(([k, v]) => `${k}=${v}`).join(' | ')} • Drag any P or R node to rearrange the graph.
          </div>
        </div>
      `;

      this.mountRagSvg(
        body.querySelector('#dl-exp-svg-host')!,
        this.processes,
        this.resources,
        this.allocations,
        this.requests,
        rag.deadlockedProcesses,
        true,
        ctx,
        () => this.renderExperiment(container, ctx)
      );

      body.querySelector<HTMLSelectElement>('#dl-sel-proc')?.addEventListener('change', (e) => {
        this.selectedProcess = (e.target as HTMLSelectElement).value;
        this.renderExperiment(container, ctx);
      });
      body.querySelector<HTMLSelectElement>('#dl-sel-res')?.addEventListener('change', (e) => {
        this.selectedResource = (e.target as HTMLSelectElement).value;
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-request')?.addEventListener('click', () => {
        if (!this.requests.some((r) => r.process === this.selectedProcess && r.resource === this.selectedResource)) {
          this.requests.push({ process: this.selectedProcess, resource: this.selectedResource, units: 1 });
        }
        ctx.setProfessorNote(`Added Request edge ${this.selectedProcess} → ${this.selectedResource}.`, 'info');
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-allocate')?.addEventListener('click', () => {
        const resObj = this.resources.find((r) => r.id === this.selectedResource);
        const used = this.allocations.filter((a) => a.resource === this.selectedResource).reduce((s, a) => s + a.units, 0);
        if (resObj && used < resObj.instances) {
          this.allocations.push({ resource: this.selectedResource, process: this.selectedProcess, units: 1 });
          this.requests = this.requests.filter(
            (r) => !(r.process === this.selectedProcess && r.resource === this.selectedResource)
          );
          ctx.setProfessorNote(`Allocated ${this.selectedResource} → ${this.selectedProcess}.`, 'success');
        } else {
          ctx.setProfessorNote(
            `Cannot allocate ${this.selectedResource}: all ${resObj?.instances ?? 1} instance(s) are currently held!`,
            'warning'
          );
        }
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-release')?.addEventListener('click', () => {
        this.allocations = this.allocations.filter(
          (a) => !(a.resource === this.selectedResource && a.process === this.selectedProcess)
        );
        this.requests = this.requests.filter(
          (r) => !(r.process === this.selectedProcess && r.resource === this.selectedResource)
        );
        ctx.setProfessorNote(`Released edges between ${this.selectedProcess} and ${this.selectedResource}.`, 'info');
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-cycle')?.addEventListener('click', () => {
        this.resources = [
          { id: 'R1', instances: 1 },
          { id: 'R2', instances: 1 },
          { id: 'R3', instances: 1 }
        ];
        this.allocations = [
          { resource: 'R1', process: 'P1', units: 1 },
          { resource: 'R2', process: 'P2', units: 1 },
          { resource: 'R3', process: 'P3', units: 1 }
        ];
        this.requests = [
          { process: 'P1', resource: 'R2', units: 1 },
          { process: 'P2', resource: 'R3', units: 1 },
          { process: 'P3', resource: 'R1', units: 1 }
        ];
        ctx.setProfessorNote('Created circular wait: P1 → R2 → P2 → R3 → P3 → R1 → P1.', 'warning');
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-multi')?.addEventListener('click', () => {
        this.resources = [
          { id: 'R1', instances: 2 },
          { id: 'R2', instances: 2 },
          { id: 'R3', instances: 1 }
        ];
        this.allocations = [
          { resource: 'R1', process: 'P1', units: 1 },
          { resource: 'R1', process: 'P2', units: 1 },
          { resource: 'R2', process: 'P3', units: 1 },
          { resource: 'R2', process: 'P4', units: 1 }
        ];
        this.requests = [
          { process: 'P1', resource: 'R2', units: 1 },
          { process: 'P3', resource: 'R1', units: 1 }
        ];
        ctx.setProfessorNote('Multi-instance cycle loaded: cycle exists, but P2 & P4 can finish and free R1 & R2!', 'success');
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-break')?.addEventListener('click', () => {
        if (this.requests.length > 0) {
          const removed = this.requests.pop()!;
          ctx.setProfessorNote(`Broke dependency ${removed.process} → ${removed.resource}.`, 'success');
        } else if (this.allocations.length > 0) {
          const freed = this.allocations.pop()!;
          ctx.setProfessorNote(`Preempted ${freed.resource} from ${freed.process}.`, 'info');
        }
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });

      body.querySelector('#dl-btn-detect')?.addEventListener('click', () => {
        ctx.setProfessorNote(rag.explanation, rag.isDeadlocked ? 'error' : 'success');
      });
    } else {
      body.innerHTML = `
        <div class="form-row">
          <label>Available [A, B, C]:
            <input id="dl-exp-avail" type="text" value="${this.bankerAvailable.join(', ')}" style="width:130px;">
          </label>
          <button class="btn btn-primary" id="dl-exp-run-banker">Run Banker's Safety Check</button>
          <button class="btn btn-danger" id="dl-exp-unsafe-banker">Set Unsafe [0, 1, 0]</button>
          <button class="btn" id="dl-exp-safe-banker">Set Safe [3, 3, 2]</button>
        </div>
        ${this.renderBankerMatrixHtml(this.bankerProcs, this.bankerAvailable, banker.finalState.needMatrix, banker.finalState.safeSequence)}
        <div class="card" style="margin-top:8px;">
          <strong>Banker's Result:</strong> ${banker.explanation}
          ${!banker.finalState.safe ? `<div style="margin-top:6px;color:var(--warning);">${banker.metrics.victimRationale}</div>` : ''}
        </div>
      `;

      body.querySelector('#dl-exp-run-banker')?.addEventListener('click', () => {
        const raw = body.querySelector<HTMLInputElement>('#dl-exp-avail')?.value ?? '3,3,2';
        const parsed = raw
          .split(',')
          .map((n) => Math.max(0, Math.floor(Number(n.trim()) || 0)));
        if (parsed.length === 3) this.bankerAvailable = parsed;
        this.renderExperiment(container, ctx);
      });
      body.querySelector('#dl-exp-unsafe-banker')?.addEventListener('click', () => {
        this.bankerAvailable = [0, 1, 0];
        ctx.setProfessorNote('With Available=[0, 1, 0], no process Need ≤ Work — unsafe state!', 'error');
        this.renderExperiment(container, ctx);
      });
      body.querySelector('#dl-exp-safe-banker')?.addEventListener('click', () => {
        this.bankerAvailable = [3, 3, 2];
        ctx.setProfessorNote('Safe sequence restored: P1 → P3 → P4 → P0 → P2.', 'success');
        this.renderExperiment(container, ctx);
      });
    }

    container.querySelector('#dl-tab-rag')?.addEventListener('click', () => {
      this.subTab = 'rag';
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#dl-tab-banker')?.addEventListener('click', () => {
      this.subTab = 'banker';
      this.renderExperiment(container, ctx);
    });
  }

  private renderComparison(container: HTMLElement): void {
    const single = this.sim.analyzeResourceAllocationGraph({
      processes: ['P1', 'P2', 'P3'],
      resources: [
        { id: 'R1', instances: 1 },
        { id: 'R2', instances: 1 },
        { id: 'R3', instances: 1 }
      ],
      allocations: [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R2', process: 'P2', units: 1 },
        { resource: 'R3', process: 'P3', units: 1 }
      ],
      requests: [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P2', resource: 'R3', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ]
    });
    const multi = this.sim.analyzeResourceAllocationGraph({
      processes: ['P1', 'P2', 'P3', 'P4'],
      resources: [
        { id: 'R1', instances: 2 },
        { id: 'R2', instances: 2 }
      ],
      allocations: [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R1', process: 'P2', units: 1 },
        { resource: 'R2', process: 'P3', units: 1 },
        { resource: 'R2', process: 'P4', units: 1 }
      ],
      requests: [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ]
    });

    container.innerHTML = `
      <div class="card">
        <h4>Deadlock Handling Strategies & Graph Comparison</h4>
        <table style="margin-top:10px;">
          <thead>
            <tr><th>Scenario / Strategy</th><th>Cycle Present?</th><th>Deadlocked?</th><th>Guarantee / Trade-off</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Single-Instance RAG Cycle</strong></td>
              <td>${single.hasCycle ? 'Yes' : 'No'}</td>
              <td><span class="tag danger">${single.isDeadlocked ? 'YES (Deadlock)' : 'No'}</span></td>
              <td>A directed cycle is both necessary and sufficient for deadlock.</td>
            </tr>
            <tr>
              <td><strong>Multi-Instance RAG Cycle</strong></td>
              <td>${multi.hasCycle ? 'Yes' : 'No'}</td>
              <td><span class="tag ok">${multi.isDeadlocked ? 'Yes' : 'NO (Reducible)'}</span></td>
              <td>Extra instances allow P2 & P4 to finish (${multi.reductionOrder.join(' → ')}).</td>
            </tr>
            <tr>
              <td><strong>Deadlock Prevention (Lock Ordering)</strong></td>
              <td>Prevented</td>
              <td><span class="tag ok">NO</span></td>
              <td>Eliminates Circular Wait statically; low runtime overhead.</td>
            </tr>
            <tr>
              <td><strong>Banker's Avoidance</strong></td>
              <td>Avoided</td>
              <td><span class="tag ok">Safe Sequence Only</span></td>
              <td>Requires knowing Max claims ahead of time; O(m·n²) per request.</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const procs = ['P1', 'P2', 'P3'];
    const res: RagResourceNode[] = [
      { id: 'R1', instances: 1 },
      { id: 'R2', instances: 1 },
      { id: 'R3', instances: 1 }
    ];
    const analysis = this.sim.analyzeResourceAllocationGraph({
      processes: procs,
      resources: res,
      allocations: this.challengeAllocs,
      requests: this.challengeReqs
    });

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Resolve the Circular Deadlock</h4>
            <p style="color:var(--muted);font-size:14px;">
              P1, P2, and P3 are stuck in a circular wait. Break a dependency or preempt a resource below, then verify a deadlock-free state.
            </p>
          </div>
          <span class="tag ${this.challengeSolved ? 'ok' : analysis.isDeadlocked ? 'danger' : 'warn'}">
            ${this.challengeSolved ? 'CHALLENGE PASSED' : analysis.isDeadlocked ? 'DEADLOCKED' : 'READY TO VERIFY'}
          </span>
        </div>
        <div class="form-row" style="margin-top:10px;">
          <button class="btn" id="dl-ch-drop-req">Cancel P3 → R1 Request</button>
          <button class="btn" id="dl-ch-preempt-r1">Preempt R1 from P1</button>
          <button class="btn btn-primary" id="dl-ch-verify">Verify Safe State</button>
        </div>
      </div>
      <div class="lg-viz-box" id="dl-ch-svg-host"></div>
      <div class="card">
        <strong>Current Graph Status:</strong> ${analysis.explanation}
      </div>
    `;

    this.mountRagSvg(
      container.querySelector('#dl-ch-svg-host')!,
      procs,
      res,
      this.challengeAllocs,
      this.challengeReqs,
      analysis.deadlockedProcesses,
      true,
      ctx,
      () => this.renderChallenge(container, ctx)
    );

    container.querySelector('#dl-ch-drop-req')?.addEventListener('click', () => {
      this.challengeReqs = this.challengeReqs.filter((r) => !(r.process === 'P3' && r.resource === 'R1'));
      ctx.setProfessorNote('Cancelled P3 → R1 request edge. Now click Verify Safe State!', 'info');
      ctx.refreshConceptPanel();
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#dl-ch-preempt-r1')?.addEventListener('click', () => {
      this.challengeAllocs = this.challengeAllocs.filter((a) => !(a.resource === 'R1' && a.process === 'P1'));
      ctx.setProfessorNote('Preempted R1 from P1 so P3 can acquire R1. Click Verify Safe State!', 'info');
      ctx.refreshConceptPanel();
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#dl-ch-verify')?.addEventListener('click', () => {
      const check = this.sim.analyzeResourceAllocationGraph({
        processes: procs,
        resources: res,
        allocations: this.challengeAllocs,
        requests: this.challengeReqs
      });
      if (!check.isDeadlocked) {
        this.challengeSolved = true;
        ctx.markChallengePassed(`Deadlock resolved! Reduction order: ${check.reductionOrder.join(' → ')}.`);
      } else {
        ctx.setProfessorNote('Still deadlocked — cancel a request or preempt a held resource to break the cycle.', 'error');
      }
      this.renderChallenge(container, ctx);
    });
  }

  private renderBankerMatrixHtml(
    procs: ResourceAllocationProcess[],
    avail: number[],
    need: Record<string, number[]>,
    safeSeq: string[]
  ): string {
    return `
      <div class="lg-viz-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
          <strong style="color:var(--accent);">Banker's Matrices (Available = [${avail.join(', ')}])</strong>
          <span class="tag ${safeSeq.length > 0 ? 'ok' : 'danger'}">
            Safe Sequence: ${safeSeq.length > 0 ? safeSeq.join(' → ') : 'NONE (UNSAFE)'}
          </span>
        </div>
        <table>
          <thead><tr><th>Process</th><th>Allocation [A,B,C]</th><th>Max [A,B,C]</th><th>Need (Max−Alloc)</th><th>State</th></tr></thead>
          <tbody>
            ${procs
              .map((p) => {
                const done = safeSeq.includes(p.id);
                return `<tr>
                  <td><strong>${p.id}</strong></td>
                  <td>[${p.allocation.join(', ')}]</td>
                  <td>[${p.max.join(', ')}]</td>
                  <td>[${(need[p.id] ?? []).join(', ')}]</td>
                  <td><span class="tag ${done ? 'ok' : 'warn'}">${done ? 'Finished' : 'Pending'}</span></td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private mountRagSvg(
    host: HTMLElement,
    processes: string[],
    resources: RagResourceNode[],
    allocations: RagAllocationEdge[],
    requests: RagRequestEdge[],
    deadlockedProcs: string[],
    draggable: boolean,
    ctx: LearningModuleContext,
    onRedraw: () => void
  ): void {
    const pos: Record<string, NodePos> = { ...this.nodePositions };
    const deadSet = new Set(deadlockedProcs);

    const drawArrow = (fromId: string, toId: string, color: string, dashed: boolean, label: string) => {
      const a = pos[fromId] ?? { x: 100, y: 100 };
      const b = pos[toId] ?? { x: 200, y: 100 };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pad = 28;
      const x1 = a.x + (dx / dist) * pad;
      const y1 = a.y + (dy / dist) * pad;
      const x2 = b.x - (dx / dist) * pad;
      const y2 = b.y - (dy / dist) * pad;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 - 6;
      return `
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2.5"
          ${dashed ? 'stroke-dasharray="6,4"' : ''} marker-end="url(#${dashed ? 'arrow-req' : 'arrow-alloc'})" />
        <text x="${mx}" y="${my}" fill="${color}" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="middle">${label}</text>
      `;
    };

    host.innerHTML = `
      <svg id="rag-svg-canvas" viewBox="0 0 600 290" style="width:100%;height:260px;display:block;user-select:none;touch-action:none;">
        <defs>
          <marker id="arrow-alloc" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
            <path d="M0,0 L0,6 L9,3 z" fill="#22c55e" />
          </marker>
          <marker id="arrow-req" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
            <path d="M0,0 L0,6 L9,3 z" fill="#f59e0b" />
          </marker>
        </defs>
        ${allocations.map((a) => drawArrow(a.resource, a.process, '#22c55e', false, 'Alloc')).join('')}
        ${requests.map((r) => drawArrow(r.process, r.resource, '#f59e0b', true, 'Req')).join('')}
        ${resources
          .map((r) => {
            const p = pos[r.id] ?? { x: 250, y: 120 };
            const isSel = r.id === this.selectedResource;
            const dots = Array.from({ length: r.instances }, (_, i) => {
              const ox = (i - (r.instances - 1) / 2) * 14;
              return `<circle cx="${p.x + ox}" cy="${p.y + 10}" r="4" fill="#38bdf8" />`;
            }).join('');
            return `
              <g class="rag-node" data-rag-node="${r.id}" data-kind="resource" style="cursor:${draggable ? 'grab' : 'pointer'};">
                <rect x="${p.x - 28}" y="${p.y - 22}" width="56" height="44" rx="8" fill="#10203b"
                  stroke="${isSel ? '#38bdf8' : '#64748b'}" stroke-width="${isSel ? 3 : 2}" />
                <text x="${p.x}" y="${p.y - 3}" fill="#fff" font-size="13" font-weight="700" font-family="Rajdhani, sans-serif" text-anchor="middle">${r.id}</text>
                ${dots}
              </g>
            `;
          })
          .join('')}
        ${processes
          .map((pid) => {
            const p = pos[pid] ?? { x: 100, y: 100 };
            const dead = deadSet.has(pid);
            const isSel = pid === this.selectedProcess;
            return `
              <g class="rag-node" data-rag-node="${pid}" data-kind="process" style="cursor:${draggable ? 'grab' : 'pointer'};">
                <circle cx="${p.x}" cy="${p.y}" r="23" fill="${dead ? '#450a0a' : '#0b2538'}"
                  stroke="${dead ? '#ef4444' : isSel ? '#38bdf8' : '#22c55e'}" stroke-width="${isSel ? 3 : 2}" />
                <text x="${p.x}" y="${p.y + 5}" fill="#fff" font-size="14" font-weight="700" font-family="Rajdhani, sans-serif" text-anchor="middle">${pid}</text>
              </g>
            `;
          })
          .join('')}
      </svg>
      <div style="display:flex;gap:14px;font-size:12px;font-family:var(--font-mono);color:var(--muted);margin-top:4px;">
        <span style="color:#22c55e;">━━▶ Allocation (R → P)</span>
        <span style="color:#f59e0b;">┈ ┈▶ Request (P → R)</span>
        <span style="color:#38bdf8;">● Resource Instance Dot</span>
      </div>
    `;

    const svg = host.querySelector<SVGSVGElement>('#rag-svg-canvas');
    if (!svg) return;

    this.cleanupDragListeners?.();
    this.cleanupDragListeners = null;

    let draggingId: string | null = null;
    let moved = false;

    const toSvgCoords = (clientX: number, clientY: number): NodePos => {
      const rect = svg.getBoundingClientRect();
      return {
        x: Math.max(36, Math.min(564, ((clientX - rect.left) / Math.max(1, rect.width)) * 600)),
        y: Math.max(30, Math.min(260, ((clientY - rect.top) / Math.max(1, rect.height)) * 290))
      };
    };

    svg.querySelectorAll<SVGGElement>('[data-rag-node]').forEach((g) => {
      g.addEventListener('pointerdown', (ev) => {
        const id = g.dataset.ragNode!;
        const kind = g.dataset.kind;
        if (kind === 'process') this.selectedProcess = id;
        if (kind === 'resource') this.selectedResource = id;
        if (draggable) {
          draggingId = id;
          moved = false;
        } else {
          ctx.setProfessorNote(`Selected ${id}.`, 'info');
          onRedraw();
        }
        ev.stopPropagation();
      });
    });

    const onMove = (ev: PointerEvent) => {
      if (!draggingId) return;
      moved = true;
      this.nodePositions[draggingId] = toSvgCoords(ev.clientX, ev.clientY);
      const p = this.nodePositions[draggingId];
      const nodeEl = svg.querySelector<SVGGElement>(`[data-rag-node="${draggingId}"]`);
      if (nodeEl) {
        // Lightweight visual feedback during drag; full edge redraw happens smoothly on pointerup
        const orig = pos[draggingId] ?? p;
        nodeEl.setAttribute('transform', `translate(${p.x - orig.x}, ${p.y - orig.y})`);
      }
    };

    const onUp = () => {
      if (!draggingId) return;
      const wasMoved = moved;
      draggingId = null;
      this.cleanupDragListeners?.();
      this.cleanupDragListeners = null;
      if (wasMoved || !wasMoved) {
        onRedraw();
      }
    };

    if (draggable) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      this.cleanupDragListeners = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
    }
  }
}
