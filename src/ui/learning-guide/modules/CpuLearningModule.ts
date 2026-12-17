import {
  CpuSchedulerSimulation,
  ProcessSpec,
  SchedulingAlgorithm
} from '../../../simulations/scheduling/CpuSchedulerSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildCpuSteps, CpuStepState } from '../sequences/CpuSteps';

export class CpuLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'cpu',
    moduleNumber: 1,
    name: 'CPU Scheduling',
    icon: '⚡',
    shortDescription: 'Dispatch Ready processes onto the CPU core, trace I/O blocking, Gantt charts, and minimize waiting time.',
    guideId: 'guide_cpu_scheduling',
    zoneId: 'cpu_arena',
    professorName: 'Prof. Ada Kernel',
    quiz: [
      {
        id: 'cpu_q1',
        question: 'For processes P1(8ms), P2(2ms), P3(5ms), P4(1ms) arriving at t=0, what is the optimal SJF average waiting time?',
        options: ['3.00 ms (P4 → P2 → P3 → P1)', '3.25 ms', '6.50 ms'],
        correctIndex: 0,
        explanation: 'Waiting times are 0 + 1 + 3 + 8 = 12 ms / 4 = 3.00 ms.'
      },
      {
        id: 'cpu_q2',
        question: 'What happens to a Running process when it requests a disk read (I/O)?',
        options: [
          'It stays spinning on the CPU core until the disk finishes',
          'It moves to the Waiting / Blocked Queue for the I/O device while another Ready process takes the CPU',
          'It is immediately terminated'
        ],
        correctIndex: 1,
        explanation: 'Moving blocked processes to the Waiting Queue lets the scheduler dispatch another Ready process, keeping CPU utilization high.'
      },
      {
        id: 'cpu_q3',
        question: 'What is the main risk of choosing an extremely small Time Quantum in Round Robin?',
        options: [
          'High context-switch overhead reducing effective CPU throughput',
          'Starvation of short interactive processes',
          'FCFS convoy effect'
        ],
        correctIndex: 0,
        explanation: 'Every quantum expiration incurs a context switch saving/restoring PCB state.'
      }
    ]
  };

  private readonly sim = new CpuSchedulerSimulation();
  private readonly progWidget = new ProgressiveStepWidget<CpuStepState, string>();
  private progAlgo: SchedulingAlgorithm = 'SJF';
  private algorithm: SchedulingAlgorithm = 'SJF';
  private quantum = 2;
  private simulateIoBlock = true;
  private processes: ProcessSpec[] = [
    { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
    { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
    { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
    { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
  ];
  private stepCursor = 0;
  private playTimer: number | null = null;
  private speedMs = 750;
  private challengeOrder: string[] = [];
  private challengePassed = false;

  getConceptCards(stageIndex: number): LearningConceptCard[] {
    const res = this.sim.run({
      algorithm: this.algorithm,
      processes: this.processes,
      timeQuantum: this.quantum
    });
    return [
      {
        icon: '🖥️',
        title: 'CPU Core & Dispatcher',
        summary: 'Executes one thread at a time per core; switches Process Control Blocks (PCBs) during context switches.',
        example: `Active policy: ${this.algorithm} | Utilization: ${res.metrics.cpuUtilizationPercent}%`,
        badge: this.algorithm,
        badgeTone: 'info'
      },
      {
        icon: '📥',
        title: 'Ready vs Waiting (I/O) Queue',
        summary: 'Ready processes wait for CPU time; Blocked processes wait in the I/O Queue until the I/O device completes.',
        example: 'Disk read moves P1 to Waiting Queue → Dispatcher runs P2 on CPU.',
        badge: this.simulateIoBlock ? 'I/O Active' : 'CPU-Only',
        badgeTone: 'ok'
      },
      {
        icon: '⏱️',
        title: 'Waiting & Turnaround Time',
        summary: 'Turnaround = Completion − Arrival; Waiting = Turnaround − Burst; Response = First Start − Arrival.',
        example: `Current Avg Wait: ${res.metrics.avgWaitingTime.toFixed(2)} ms`,
        badge: `${res.metrics.avgWaitingTime.toFixed(2)} ms`,
        badgeTone: res.metrics.avgWaitingTime <= 3.01 ? 'ok' : 'warn'
      },
      {
        icon: '⚠️',
        title: 'Convoy Effect & Preemption',
        summary: 'In FCFS, short jobs wait behind long CPU bursts. Preemptive SRTF & Round Robin improve responsiveness.',
        example: stageIndex === 4 ? 'Compare FCFS (6.50 ms) vs SJF (3.00 ms)!' : 'RR quantum balances fairness vs context-switch cost.',
        badge: 'Key Trade-off',
        badgeTone: 'info'
      }
    ];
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
    if (stageIndex === 3) {
      this.algorithm = 'SJF';
      this.quantum = 2;
      this.processes = [
        { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
        { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
        { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
        { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
      ];
    } else if (stageIndex === 5) {
      this.challengeOrder = [];
      this.challengePassed = false;
    }
    ctx.setProfessorNote('CPU Scheduler reset to default workload.', 'info');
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
        <h3>Why CPU Scheduling Matters</h3>
        <p style="margin:8px 0;color:var(--muted);">
          Modern systems multiplex many runnable threads across finite CPU cores. The scheduler decides who gets the CPU next to balance throughput, waiting time, and interactive responsiveness.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Step through Ready Queue loading, burst comparison, CPU execution, Gantt updates, and waiting time math for SJF, FCFS, SRTF, Priority, and Round Robin.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="cpu-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:10px;">
          <div class="lg-metric"><div class="lg-metric-label">Non-Preemptive</div><div class="lg-metric-val">FCFS / SJF</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Preemptive</div><div class="lg-metric-val">SRTF / RR</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Priority</div><div class="lg-metric-val">Static / Aging</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Linux Kernel</div><div class="lg-metric-val">EEVDF / CFS</div></div>
        </div>
      </div>
      <div class="card">
        <h4>Process Lifecycle Pipeline</h4>
        <div class="gantt-bar" style="margin-top:10px;justify-content:center;">
          <div class="visual-slot">New Arrival</div>
          <span style="color:var(--accent);">→</span>
          <div class="visual-slot active">Ready Queue</div>
          <span style="color:var(--accent);">→</span>
          <div class="visual-slot hit">CPU Core</div>
          <span style="color:var(--warning);">⇄</span>
          <div class="visual-slot fault">Waiting / I/O Device</div>
          <span style="color:var(--success);">→</span>
          <div class="visual-slot hit">Completed</div>
        </div>
      </div>
    `;
    container.querySelector('#cpu-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildCpuSteps(this.progAlgo, this.quantum);
    this.progWidget.mount(
      container,
      {
        moduleId: 'cpu',
        modes: [
          { id: 'SJF', label: 'SJF (13 Steps)' },
          { id: 'FCFS', label: 'FCFS' },
          { id: 'SRTF', label: 'SRTF' },
          { id: 'PRIORITY', label: 'Priority' },
          { id: 'RR', label: 'Round Robin' }
        ],
        selectedMode: this.progAlgo,
        onSelectMode: (modeId) => {
          this.progAlgo = modeId as SchedulingAlgorithm;
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          return `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-bottom:10px;">
              <div class="lg-viz-box">
                <div class="lg-metric-label">Ready Queue</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  ${st.readyQueue
                    .map((id) => {
                      const spec = st.processes.find((p) => p.id === id);
                      return `<span class="tag ${st.highlightBurstCompare ? 'warn' : ''}">${id}${spec ? ` (${spec.burstTime}ms)` : ''}</span>`;
                    })
                    .join('') || '<span style="color:var(--muted);">Empty</span>'}
                </div>
              </div>
              <div class="lg-viz-box" style="border-color:var(--accent);">
                <div class="lg-metric-label">CPU Core (Running)</div>
                <div style="margin-top:8px;font-size:22px;font-weight:700;color:var(--accent);font-family:var(--font-mono);">
                  ${st.runningProcess ?? 'IDLE'}
                </div>
              </div>
              <div class="lg-viz-box" style="border-color:var(--success);">
                <div class="lg-metric-label">Completed</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  ${st.completed.map((id) => `<span class="tag ok">${id}</span>`).join('') || '<span style="color:var(--muted);">None yet</span>'}
                </div>
              </div>
            </div>

            <div class="lg-metric-label" style="margin-bottom:6px;">Gantt Execution Timeline</div>
            <div class="gantt-bar">
              ${st.gantt.map((g) => `<div class="gantt-seg">${g.processId} (${g.start}–${g.end}ms)</div>`).join('') || '<span style="color:var(--muted);">Waiting for first CPU dispatch...</span>'}
            </div>

            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:8px;">
                    ${st.processes
                      .map(
                        (p) =>
                          `<button class="btn btn-primary" data-cpu-prog-pick="${p.id}">Dispatch ${p.id} (${p.burstTime}ms, Prio ${p.priority})</button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-cpu-prog-pick]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(btn.dataset.cpuProgPick!));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Clock</div><div class="lg-metric-val">${st.time} ms</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Ready Count</div><div class="lg-metric-val">${st.readyQueue.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Completed</div><div class="lg-metric-val">${st.completed.length} / ${st.processes.length || 3}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Avg Wait</div><div class="lg-metric-val">${st.avgWaitingTime !== null ? `${st.avgWaitingTime.toFixed(2)} ms` : 'Pending'}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: 'SJF',
      processes: [
        { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
        { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
        { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
        { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
      ]
    });
    const events = res.events;
    const idx = Math.min(this.stepCursor, events.length - 1);
    const active = events[idx];

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="cpu-we-back" ${idx <= 0 ? 'disabled' : ''}>⏮ Prev</button>
          <button class="btn btn-primary" id="cpu-we-next" ${idx >= events.length - 1 ? 'disabled' : ''}>Next Dispatch ⏭</button>
        </div>
        <span class="tag ok">SJF Optimal Avg Wait = ${res.metrics.avgWaitingTime.toFixed(2)} ms</span>
      </div>
      <div class="lg-viz-box">
        <div class="gantt-bar">
          ${active.state.gantt.map((g) => `<div class="gantt-seg">${g.processId}: ${g.start}→${g.end}ms</div>`).join('')}
        </div>
        <p style="font-family:var(--font-mono);font-size:13px;">${active.description}</p>
      </div>
      <table>
        <thead><tr><th>Process</th><th>Burst</th><th>Completion</th><th>Turnaround</th><th>Waiting</th><th>Response</th></tr></thead>
        <tbody>
          ${res.metrics.perProcess
            .map(
              (p) => `<tr>
                <td><strong>${p.id}</strong></td><td>${p.burstTime} ms</td><td>${p.completionTime} ms</td>
                <td>${p.turnaroundTime} ms</td><td><strong>${p.waitingTime} ms</strong></td><td>${p.responseTime} ms</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    container.querySelector('#cpu-we-back')?.addEventListener('click', () => {
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#cpu-we-next')?.addEventListener('click', () => {
      if (this.stepCursor < events.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: this.algorithm,
      processes: this.processes,
      timeQuantum: this.quantum
    });
    const events = res.events;
    const clamped = Math.min(this.stepCursor, Math.max(0, events.length - 1));
    const stepState = events[clamped]?.state;

    container.innerHTML = `
      <div class="form-row">
        <label>Algorithm:
          <select id="cpu-exp-algo">
            ${(['FCFS', 'SJF', 'SRTF', 'PRIORITY', 'RR'] as SchedulingAlgorithm[])
              .map((a) => `<option value="${a}" ${a === this.algorithm ? 'selected' : ''}>${a}</option>`)
              .join('')}
          </select>
        </label>
        <label>Quantum (ms): <input id="cpu-exp-q" type="number" min="1" max="15" value="${this.quantum}" style="width:68px;"></label>
        <button class="btn" id="cpu-exp-add">+ Process</button>
        <button class="btn btn-primary" id="cpu-exp-play">${this.playTimer ? '⏸ Pause' : '▶ Play'}</button>
        <button class="btn" id="cpu-exp-step" ${clamped >= events.length - 1 ? 'disabled' : ''}>Step ⏭</button>
        <button class="btn" id="cpu-exp-speed">${this.speedMs === 750 ? '1x' : '2x'}</button>
      </div>

      <table>
        <thead><tr><th>PID</th><th>Arrival</th><th>Burst</th><th>Priority</th><th>Wait</th><th>TAT</th><th>Resp</th><th>Remove</th></tr></thead>
        <tbody>
          ${this.processes
            .map((p, i) => {
              const pm = res.metrics.perProcess.find((m) => m.id === p.id);
              return `<tr>
                <td><strong>${p.id}</strong></td>
                <td><input type="number" min="0" max="50" value="${p.arrivalTime}" data-cpu-arr="${i}" style="width:64px;"></td>
                <td><input type="number" min="1" max="30" value="${p.burstTime}" data-cpu-burst="${i}" style="width:64px;"></td>
                <td><input type="number" min="1" max="10" value="${p.priority}" data-cpu-prio="${i}" style="width:64px;"></td>
                <td>${pm ? pm.waitingTime : 0} ms</td>
                <td>${pm ? pm.turnaroundTime : 0} ms</td>
                <td>${pm ? pm.responseTime : 0} ms</td>
                <td><button class="btn btn-danger" data-cpu-del="${i}" ${this.processes.length <= 1 ? 'disabled' : ''}>×</button></td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>

      <div class="lg-viz-box">
        <div class="gantt-bar">
          ${(stepState?.gantt ?? res.finalState.gantt).map((g) => `<div class="gantt-seg">${g.processId} [${g.start}-${g.end}]</div>`).join('')}
        </div>
        <div class="lg-metrics-row">
          <div class="lg-metric"><div class="lg-metric-label">Avg Wait</div><div class="lg-metric-val">${res.metrics.avgWaitingTime.toFixed(2)} ms</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Avg Turnaround</div><div class="lg-metric-val">${res.metrics.avgTurnaroundTime.toFixed(2)} ms</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Avg Response</div><div class="lg-metric-val">${res.metrics.avgResponseTime.toFixed(2)} ms</div></div>
          <div class="lg-metric"><div class="lg-metric-label">CPU Util</div><div class="lg-metric-val">${res.metrics.cpuUtilizationPercent}%</div></div>
        </div>
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#cpu-exp-algo')?.addEventListener('change', (e) => {
      this.algorithm = (e.target as HTMLSelectElement).value as SchedulingAlgorithm;
      this.stepCursor = 0;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector<HTMLInputElement>('#cpu-exp-q')?.addEventListener('change', (e) => {
      this.quantum = Math.max(1, Math.floor(Number((e.target as HTMLInputElement).value) || 2));
      this.stepCursor = 0;
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#cpu-exp-add')?.addEventListener('click', () => {
      this.processes.push({
        id: `P${this.processes.length + 1}`,
        arrivalTime: 0,
        burstTime: 3,
        priority: 2
      });
      this.stepCursor = 0;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelectorAll<HTMLInputElement>('[data-cpu-arr]').forEach((inp) => {
      inp.addEventListener('change', () => {
        this.processes[Number(inp.dataset.cpuArr)].arrivalTime = Math.max(0, Number(inp.value) || 0);
        this.stepCursor = 0;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });
    });
    container.querySelectorAll<HTMLInputElement>('[data-cpu-burst]').forEach((inp) => {
      inp.addEventListener('change', () => {
        this.processes[Number(inp.dataset.cpuBurst)].burstTime = Math.max(1, Number(inp.value) || 1);
        this.stepCursor = 0;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });
    });
    container.querySelectorAll<HTMLInputElement>('[data-cpu-prio]').forEach((inp) => {
      inp.addEventListener('change', () => {
        this.processes[Number(inp.dataset.cpuPrio)].priority = Math.max(1, Number(inp.value) || 1);
        this.stepCursor = 0;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-cpu-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.processes.splice(Number(btn.dataset.cpuDel), 1);
        this.stepCursor = 0;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });
    });
    container.querySelector('#cpu-exp-step')?.addEventListener('click', () => {
      this.stopPlay();
      if (this.stepCursor < events.length - 1) this.stepCursor++;
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#cpu-exp-speed')?.addEventListener('click', () => {
      this.speedMs = this.speedMs === 750 ? 375 : 750;
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#cpu-exp-play')?.addEventListener('click', () => {
      if (this.playTimer) {
        this.stopPlay();
        this.renderExperiment(container, ctx);
      } else {
        if (this.stepCursor >= events.length - 1) this.stepCursor = 0;
        this.playTimer = window.setInterval(() => {
          if (this.stepCursor < events.length - 1) {
            this.stepCursor++;
            this.renderExperiment(container, ctx);
          } else {
            this.stopPlay();
            this.renderExperiment(container, ctx);
          }
        }, this.speedMs);
        this.renderExperiment(container, ctx);
      }
    });
  }

  private renderComparison(container: HTMLElement): void {
    const algos: SchedulingAlgorithm[] = ['FCFS', 'SJF', 'SRTF', 'PRIORITY', 'RR'];
    const rows = algos.map((a) => ({
      algo: a,
      res: this.sim.run({ algorithm: a, processes: this.processes, timeQuantum: this.quantum })
    }));
    const best = Math.min(...rows.map((r) => r.res.metrics.avgWaitingTime));

    container.innerHTML = `
      <div class="card">
        <h4>Policy Comparison on Current Workload (${this.processes.length} Processes)</h4>
        <table style="margin-top:10px;">
          <thead><tr><th>Algorithm</th><th>Avg Waiting</th><th>Avg Turnaround</th><th>Avg Response</th><th>CPU Util</th></tr></thead>
          <tbody>
            ${rows
              .map(({ algo, res }) => {
                const isBest = Math.abs(res.metrics.avgWaitingTime - best) < 1e-4;
                return `<tr>
                  <td><strong>${algo}</strong> ${isBest ? '<span class="tag ok">Lowest Wait</span>' : ''}</td>
                  <td>${res.metrics.avgWaitingTime.toFixed(2)} ms</td>
                  <td>${res.metrics.avgTurnaroundTime.toFixed(2)} ms</td>
                  <td>${res.metrics.avgResponseTime.toFixed(2)} ms</td>
                  <td>${res.metrics.cpuUtilizationPercent}%</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const workload: ProcessSpec[] = [
      { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
      { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
      { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
      { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
    ];
    const remaining = workload.filter((p) => !this.challengeOrder.includes(p.id));
    const evalRes =
      this.challengeOrder.length === workload.length
        ? this.sim.evaluateManualOrder(this.challengeOrder, workload)
        : null;

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Minimize Average Waiting Time</h4>
            <p style="color:var(--muted);font-size:14px;">
              Dispatch P1(8ms), P2(2ms), P3(5ms), and P4(1ms) into the Ready Queue in the order that achieves the minimum possible average waiting time (3.00 ms).
            </p>
          </div>
          <span class="tag ${this.challengePassed ? 'ok' : 'warn'}">${this.challengePassed ? 'CHALLENGE PASSED' : 'IN PROGRESS'}</span>
        </div>
        <div class="form-row" style="margin-top:12px;">
          ${remaining.map((p) => `<button class="btn btn-primary" data-cpu-ch-pick="${p.id}">Queue ${p.id} (${p.burstTime}ms)</button>`).join('') || '<span class="tag ok">All 4 queued</span>'}
        </div>
        <div class="gantt-bar">
          ${this.challengeOrder.map((id) => `<div class="gantt-seg">${id}</div>`).join('') || '<span style="color:var(--muted);">Click process buttons above to build your dispatch schedule...</span>'}
        </div>
        <div class="form-row">
          <button class="btn" id="cpu-ch-clear">Clear Order</button>
          <button class="btn btn-success" id="cpu-ch-verify" ${this.challengeOrder.length < workload.length ? 'disabled' : ''}>Verify Schedule</button>
        </div>
        ${
          evalRes
            ? `<div style="font-family:var(--font-mono);font-size:14px;color:${evalRes.isOptimalSjf ? 'var(--success)' : 'var(--warning)'};">
                Your Avg Waiting Time: ${evalRes.avgWaitingTime.toFixed(2)} ms (Optimal: ${evalRes.optimalAvgWait.toFixed(2)} ms)
              </div>`
            : ''
        }
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>('[data-cpu-ch-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.challengeOrder.push(btn.dataset.cpuChPick!);
        this.renderChallenge(container, ctx);
      });
    });
    container.querySelector('#cpu-ch-clear')?.addEventListener('click', () => {
      this.challengeOrder = [];
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#cpu-ch-verify')?.addEventListener('click', () => {
      const check = this.sim.evaluateManualOrder(this.challengeOrder, workload);
      if (check.isOptimalSjf) {
        this.challengePassed = true;
        ctx.markChallengePassed(`Optimal SJF schedule verified (${check.avgWaitingTime.toFixed(2)} ms average wait)!`);
      } else {
        ctx.setProfessorNote(
          `Your order averaged ${check.avgWaitingTime.toFixed(2)} ms. Dispatch shortest burst first (1ms → 2ms → 5ms → 8ms) to reach 3.00 ms!`,
          'error'
        );
      }
      this.renderChallenge(container, ctx);
    });
  }
}
