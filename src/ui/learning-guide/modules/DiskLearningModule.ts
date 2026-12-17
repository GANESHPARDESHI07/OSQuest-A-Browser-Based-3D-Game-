import {
  DiskAlgorithm,
  DiskSchedulingSimulation
} from '../../../simulations/disk/DiskSchedulingSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildDiskSteps, DiskStepState } from '../sequences/DiskSteps';

export class DiskLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'disk',
    moduleNumber: 6,
    name: 'Disk Scheduling',
    icon: '💿',
    shortDescription: 'Optimize disk actuator arm movement across tracks 0..199 using FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK.',
    guideId: 'guide_disk',
    zoneId: 'disk_facility',
    professorName: 'SysAdmin Ken Inode',
    quiz: [
      {
        id: 'disk_q1',
        question: 'How does LOOK differ from SCAN (Elevator)?',
        options: [
          'LOOK serves requests strictly in FIFO order',
          'LOOK reverses direction at the last pending request rather than traveling all the way to cylinder 0 or 199',
          'LOOK ignores head direction'
        ],
        correctIndex: 1,
        explanation: 'LOOK saves wasted seek distance by reversing at the outermost pending request.'
      },
      {
        id: 'disk_q2',
        question: 'On queue [98, 183, 37, 122, 14, 124, 65, 67] with initial head at 53, what total head movement does SSTF achieve?',
        options: ['640 cylinders', '236 cylinders', '382 cylinders'],
        correctIndex: 1,
        explanation: 'SSTF greedily picks the nearest cylinder (53→65→67→37→14→98→122→124→183) for 236 cylinders total.'
      },
      {
        id: 'disk_q3',
        question: 'Why does C-SCAN provide more uniform wait times than standard SCAN?',
        options: [
          'C-SCAN sweeps in one service direction and resets to track 0 without starving requests at the far edge',
          'C-SCAN visits track 0 between every two requests',
          'C-SCAN avoids crossing cylinder 100'
        ],
        correctIndex: 0,
        explanation: 'In SCAN, tracks just behind the reversing head wait nearly two full sweeps; C-SCAN makes every track wait evenly.'
      }
    ]
  };

  private readonly sim = new DiskSchedulingSimulation();
  private readonly progWidget = new ProgressiveStepWidget<DiskStepState, string>();
  private progAlgo: DiskAlgorithm = 'SCAN';
  private algorithm: DiskAlgorithm = 'SSTF';
  private initialHead = 53;
  private direction: 'up' | 'down' = 'up';
  private requests = [98, 183, 37, 122, 14, 124, 65, 67];
  private stepCursor = 0;
  private playTimer: number | null = null;

  private challengeAlgo: DiskAlgorithm = 'FCFS';
  private challengeDir: 'up' | 'down' = 'up';
  private challengePassed = false;

  getConceptCards(_stageIndex: number): LearningConceptCard[] {
    const res = this.sim.run({
      algorithm: this.algorithm,
      initialHead: this.initialHead,
      requests: this.requests,
      direction: this.direction
    });
    return [
      {
        icon: '💿',
        title: 'Concentric Tracks (0–199)',
        summary: 'Disk platters store data on concentric cylinders; moving the actuator arm between tracks incurs seek time.',
        example: `Start Head: ${this.initialHead} | Requests: ${this.requests.length}`,
        badge: `Head @ ${this.initialHead}`,
        badgeTone: 'info'
      },
      {
        icon: '📏',
        title: 'Seek Distance & Avg Seek',
        summary: 'Total Head Movement = Σ |nextCylinder − currentCylinder|. Lower seek distance boosts disk throughput.',
        example: `Total: ${res.metrics.totalHeadMovement} cyl | Avg: ${res.metrics.averageSeekLength}`,
        badge: `${res.metrics.totalHeadMovement} cyl`,
        badgeTone: res.metrics.totalHeadMovement <= 250 ? 'ok' : 'warn'
      },
      {
        icon: '↔️',
        title: 'Elevator vs Circular Policies',
        summary: 'SCAN/LOOK sweep back and forth; C-SCAN/C-LOOK service in one direction for uniform latency.',
        example: `Active: ${this.algorithm} (${this.direction})`,
        badge: this.algorithm,
        badgeTone: 'info'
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
      this.algorithm = 'SSTF';
      this.initialHead = 53;
      this.direction = 'up';
      this.requests = [98, 183, 37, 122, 14, 124, 65, 67];
    } else if (stageIndex === 5) {
      this.challengeAlgo = 'FCFS';
      this.challengeDir = 'up';
      this.challengePassed = false;
    }
    ctx.setProfessorNote('Disk Scheduling workspace reset.', 'info');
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
        <h3>Disk Head Scheduling</h3>
        <p style="margin:8px 0;color:var(--muted);">
          Reordering pending disk I/O cylinder requests dramatically reduces mechanical seek distance compared to naive FCFS ordering.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Step through platter initialization, seek arm movement, boundary reversals (SCAN), and head-movement calculations.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="disk-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:10px;">
          <div class="lg-metric"><div class="lg-metric-label">FCFS</div><div class="lg-metric-val">640 cyl</div></div>
          <div class="lg-metric"><div class="lg-metric-label">SSTF</div><div class="lg-metric-val">236 cyl</div></div>
          <div class="lg-metric"><div class="lg-metric-label">SCAN</div><div class="lg-metric-val">236 cyl</div></div>
          <div class="lg-metric"><div class="lg-metric-label">LOOK</div><div class="lg-metric-val">299 cyl</div></div>
        </div>
      </div>
    `;
    container.querySelector('#disk-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildDiskSteps(this.progAlgo, this.direction);
    this.progWidget.mount(
      container,
      {
        moduleId: 'disk',
        modes: [
          { id: 'SCAN', label: 'SCAN (Progressive)' },
          { id: 'SSTF', label: 'SSTF' },
          { id: 'FCFS', label: 'FCFS' },
          { id: 'LOOK', label: 'LOOK' },
          { id: 'C-SCAN', label: 'C-SCAN' },
          { id: 'C-LOOK', label: 'C-LOOK' }
        ],
        selectedMode: this.progAlgo,
        onSelectMode: (modeId) => {
          this.progAlgo = modeId as DiskAlgorithm;
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          return `
            ${this.renderPlatterAndTrackSvg(st.head, st.requests, st.sequence)}
            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:10px;">
                    <button class="btn btn-primary" data-disk-prog-act="confirm_dir">Start ${st.algorithm} (${st.direction.toUpperCase()})</button>
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-disk-prog-act]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(btn.dataset.diskProgAct!));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Current Head</div><div class="lg-metric-val">Track ${st.head}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Serviced</div><div class="lg-metric-val">${st.serviced.length}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Total Movement</div><div class="lg-metric-val">${st.totalMovement} cyl</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Policy</div><div class="lg-metric-val">${st.algorithm}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: 'SSTF',
      initialHead: 53,
      requests: [98, 183, 37, 122, 14, 124, 65, 67]
    });
    const idx = Math.min(this.stepCursor, res.events.length - 1);
    const ev = res.events[idx];

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="disk-we-back" ${idx <= 0 ? 'disabled' : ''}>⏮ Prev</button>
          <button class="btn btn-primary" id="disk-we-next" ${idx >= res.events.length - 1 ? 'disabled' : ''}>Next Seek ⏭</button>
        </div>
        <span class="tag ok">SSTF Total: ${res.metrics.totalHeadMovement} cylinders</span>
      </div>
      <table>
        <thead><tr><th>Step</th><th>From → To</th><th>Seek Distance</th></tr></thead>
        <tbody>
          ${ev.state.steps
            .map((s, i) => `<tr><td>${i + 1}</td><td>${s.from} → ${s.to}</td><td>${s.distance} cyl</td></tr>`)
            .join('')}
        </tbody>
      </table>
    `;

    container.querySelector('#disk-we-back')?.addEventListener('click', () => {
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#disk-we-next')?.addEventListener('click', () => {
      if (this.stepCursor < res.events.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: this.algorithm,
      initialHead: this.initialHead,
      requests: this.requests,
      direction: this.direction
    });

    container.innerHTML = `
      <div class="form-row">
        <label>Algorithm:
          <select id="disk-exp-algo">
            ${(['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'] as DiskAlgorithm[])
              .map((a) => `<option value="${a}" ${a === this.algorithm ? 'selected' : ''}>${a}</option>`)
              .join('')}
          </select>
        </label>
        <label>Head: <input id="disk-exp-head" type="number" min="0" max="199" value="${this.initialHead}" style="width:68px;"></label>
        <label>Direction:
          <select id="disk-exp-dir">
            <option value="up" ${this.direction === 'up' ? 'selected' : ''}>Up (→ 199)</option>
            <option value="down" ${this.direction === 'down' ? 'selected' : ''}>Down (→ 0)</option>
          </select>
        </label>
        <button class="btn" id="disk-exp-rand">Random Requests</button>
      </div>
      <div class="form-row">
        <label style="flex:1;">Queue (0..199):
          <input id="disk-exp-reqs" type="text" value="${this.requests.join(', ')}" style="width:100%;">
        </label>
        <button class="btn btn-primary" id="disk-exp-run">Run Simulation</button>
      </div>
      ${this.renderPlatterAndTrackSvg(res.finalState.currentHead, this.requests, res.finalState.sequence)}
      <div class="lg-metrics-row">
        <div class="lg-metric"><div class="lg-metric-label">Total Movement</div><div class="lg-metric-val">${res.metrics.totalHeadMovement} cyl</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Avg Seek</div><div class="lg-metric-val">${res.metrics.averageSeekLength} cyl</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Completed</div><div class="lg-metric-val">${res.metrics.requestCount}</div></div>
      </div>
    `;

    container.querySelector('#disk-exp-run')?.addEventListener('click', () => {
      this.algorithm = (container.querySelector<HTMLSelectElement>('#disk-exp-algo')?.value ?? 'SSTF') as DiskAlgorithm;
      this.initialHead = Math.max(0, Math.min(199, Number(container.querySelector<HTMLInputElement>('#disk-exp-head')?.value) || 53));
      this.direction = (container.querySelector<HTMLSelectElement>('#disk-exp-dir')?.value ?? 'up') as 'up' | 'down';
      const parsed = (container.querySelector<HTMLInputElement>('#disk-exp-reqs')?.value ?? '')
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 199);
      if (parsed.length > 0) this.requests = parsed;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#disk-exp-rand')?.addEventListener('click', () => {
      this.requests = Array.from({ length: 8 }, () => Math.floor(Math.random() * 195) + 2);
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
  }

  private renderComparison(container: HTMLElement): void {
    const algos: DiskAlgorithm[] = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];
    const rows = algos.map((a) => ({
      algo: a,
      res: this.sim.run({
        algorithm: a,
        initialHead: this.initialHead,
        requests: this.requests,
        direction: this.direction
      })
    }));
    const best = Math.min(...rows.map((r) => r.res.metrics.totalHeadMovement));

    container.innerHTML = `
      <div class="card">
        <h4>All 6 Disk Scheduling Algorithms Compared (Head=${this.initialHead}, Dir=${this.direction})</h4>
        <table style="margin-top:10px;">
          <thead><tr><th>Algorithm</th><th>Total Movement</th><th>Avg Seek</th><th>Service Sequence</th></tr></thead>
          <tbody>
            ${rows
              .map(
                ({ algo, res }) => `<tr>
                  <td><strong>${algo}</strong> ${res.metrics.totalHeadMovement === best ? '<span class="tag ok">Lowest</span>' : ''}</td>
                  <td>${res.metrics.totalHeadMovement} cyl</td>
                  <td>${res.metrics.averageSeekLength} cyl</td>
                  <td style="font-family:var(--font-mono);font-size:12px;">${res.metrics.sequenceText}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: this.challengeAlgo,
      initialHead: 53,
      requests: [98, 183, 37, 122, 14, 124, 65, 67],
      direction: this.challengeDir
    });

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Minimize Disk Head Movement</h4>
            <p style="color:var(--muted);font-size:14px;">
              Head starts at <strong>53</strong> with requests <code>[98, 183, 37, 122, 14, 124, 65, 67]</code>. Select an algorithm & direction achieving <strong>&lt; 240 cylinders</strong> total movement.
            </p>
          </div>
          <span class="tag ${this.challengePassed ? 'ok' : 'warn'}">${this.challengePassed ? 'CHALLENGE PASSED' : 'TARGET < 240 CYL'}</span>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <label>Algorithm:
            <select id="disk-ch-algo">
              ${(['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'] as DiskAlgorithm[])
                .map((a) => `<option value="${a}" ${a === this.challengeAlgo ? 'selected' : ''}>${a}</option>`)
                .join('')}
            </select>
          </label>
          <label>Direction:
            <select id="disk-ch-dir">
              <option value="up" ${this.challengeDir === 'up' ? 'selected' : ''}>Up</option>
              <option value="down" ${this.challengeDir === 'down' ? 'selected' : ''}>Down</option>
            </select>
          </label>
          <button class="btn btn-primary" id="disk-ch-verify">Verify Seek Movement</button>
        </div>
        <div class="lg-metrics-row">
          <div class="lg-metric"><div class="lg-metric-label">Total Movement</div><div class="lg-metric-val">${res.metrics.totalHeadMovement} cyl</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Avg Seek</div><div class="lg-metric-val">${res.metrics.averageSeekLength} cyl</div></div>
        </div>
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#disk-ch-algo')?.addEventListener('change', (e) => {
      this.challengeAlgo = (e.target as HTMLSelectElement).value as DiskAlgorithm;
      this.renderChallenge(container, ctx);
    });
    container.querySelector<HTMLSelectElement>('#disk-ch-dir')?.addEventListener('change', (e) => {
      this.challengeDir = (e.target as HTMLSelectElement).value as 'up' | 'down';
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#disk-ch-verify')?.addEventListener('click', () => {
      if (res.metrics.totalHeadMovement < 240) {
        this.challengePassed = true;
        ctx.markChallengePassed(`${this.challengeAlgo} (${this.challengeDir}) achieved ${res.metrics.totalHeadMovement} cylinders total movement!`);
      } else {
        ctx.setProfessorNote(`${this.challengeAlgo} (${this.challengeDir}) moved ${res.metrics.totalHeadMovement} cylinders. Try SSTF or SCAN (down)!`, 'error');
      }
      this.renderChallenge(container, ctx);
    });
  }

  private renderPlatterAndTrackSvg(head: number, requests: number[], sequence: number[]): string {
    const headRadius = 24 + (head / 199) * 86;
    const seekPoints = sequence
      .map((cyl, idx) => {
        const x = 18 + (cyl / 199) * 324;
        const y = 18 + (idx / Math.max(1, sequence.length - 1)) * 164;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return `
      <div class="lg-viz-box" style="display:grid;grid-template-columns:240px 1fr;gap:12px;align-items:center;">
        <svg viewBox="0 0 240 240" style="width:100%;max-width:220px;height:auto;margin:auto;display:block;">
          <circle cx="120" cy="120" r="110" fill="#091122" stroke="#283a5a" stroke-width="2" />
          ${[24, 52, 80, 108].map((r) => `<circle cx="120" cy="120" r="${r}" fill="none" stroke="#1e293b" stroke-width="1" />`).join('')}
          ${requests
            .map((req, idx) => {
              const r = 24 + (req / 199) * 86;
              const ang = (idx / Math.max(1, requests.length)) * Math.PI * 2;
              const px = 120 + Math.cos(ang) * r;
              const py = 120 + Math.sin(ang) * r;
              const visited = sequence.includes(req);
              return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${visited ? '#22c55e' : '#f59e0b'}" />`;
            })
            .join('')}
          <circle cx="120" cy="120" r="${headRadius.toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4,3" />
          <line x1="218" y1="22" x2="120" y2="${(120 - headRadius).toFixed(1)}" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round" />
          <circle cx="120" cy="${(120 - headRadius).toFixed(1)}" r="5.5" fill="#38bdf8" />
          <circle cx="120" cy="120" r="10" fill="#334155" />
        </svg>
        <svg viewBox="0 0 360 200" style="width:100%;height:190px;display:block;">
          <line x1="18" y1="14" x2="342" y2="14" stroke="#283a5a" stroke-width="1.5" />
          <text x="18" y="10" fill="#94a3b8" font-size="10">0</text>
          <text x="172" y="10" fill="#94a3b8" font-size="10">100</text>
          <text x="328" y="10" fill="#94a3b8" font-size="10">199</text>
          <polyline fill="none" stroke="#38bdf8" stroke-width="2.5" points="${seekPoints}" />
          ${sequence
            .map((cyl, idx) => {
              const x = 18 + (cyl / 199) * 324;
              const y = 18 + (idx / Math.max(1, sequence.length - 1)) * 164;
              return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#22c55e" />
                <text x="${(x + 6).toFixed(1)}" y="${(y + 4).toFixed(1)}" fill="#e2e8f0" font-size="10">${cyl}</text>`;
            })
            .join('')}
        </svg>
      </div>
    `;
  }
}
