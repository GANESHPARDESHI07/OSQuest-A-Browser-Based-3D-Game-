import {
  MemoryManagementSimulation,
  PageReplacementAlgorithm
} from '../../../simulations/memory/MemoryManagementSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildMemorySteps, MemoryStepState } from '../sequences/MemorySteps';

export class MemoryLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'memory',
    moduleNumber: 3,
    name: 'Virtual Memory & Paging',
    icon: '💾',
    shortDescription: 'Translate virtual addresses through TLB and Page Tables into physical RAM frames using FIFO, LRU, and Optimal.',
    guideId: 'guide_memory',
    zoneId: 'memory_lab',
    professorName: 'Eng. Grace Pager',
    quiz: [
      {
        id: 'mem_q1',
        question: 'RAM frames hold [7, 0, 1] where Page 7 is least recently used. Page 2 arrives. Which page does LRU evict?',
        options: ['Page 7', 'Page 0', 'Page 1'],
        correctIndex: 0,
        explanation: 'LRU evicts the resident page untouched for the longest time — Page 7.'
      },
      {
        id: 'mem_q2',
        question: 'With 4096-byte pages, Virtual Address 8448 maps to Page 2, Offset 256. If Page 2 resides in Frame 3, what is the Physical Address?',
        options: ['3 + 256 = 259', '3 × 4096 + 256 = 12544', '2 × 4096 + 256 = 8448'],
        correctIndex: 1,
        explanation: 'Physical Address = FrameNumber × PageSize + Offset = 3 × 4096 + 256 = 12544.'
      },
      {
        id: 'mem_q3',
        question: 'Which replacement policy can suffer from Belady’s Anomaly (more physical frames causing MORE page faults)?',
        options: ['Optimal', 'LRU', 'FIFO'],
        correctIndex: 2,
        explanation: 'FIFO is not a stack algorithm, so adding frames can counter-intuitively increase page faults on some reference strings.'
      }
    ]
  };

  private readonly sim = new MemoryManagementSimulation();
  private readonly progWidget = new ProgressiveStepWidget<MemoryStepState, number>();
  private progAlgo: PageReplacementAlgorithm = 'LRU';
  private algorithm: PageReplacementAlgorithm = 'LRU';
  private frameCount = 3;
  private tlbCapacity = 2;
  private refString = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
  private sampleVa = 8448;
  private stepCursor = 0;
  private playTimer: number | null = null;

  // Challenge state
  private challengeAlgo: PageReplacementAlgorithm = 'FIFO';
  private challengePassed = false;

  getConceptCards(_stageIndex: number): LearningConceptCard[] {
    const res = this.sim.run({
      algorithm: this.algorithm,
      frameCount: this.frameCount,
      referenceString: this.refString,
      tlbCapacity: this.tlbCapacity,
      sampleVirtualAddress: this.sampleVa
    });
    const trans = res.finalState.addressTranslation;
    return [
      {
        icon: '🧭',
        title: 'Virtual Address → Page + Offset',
        summary: 'MMU splits virtual addresses into Page Number (p = VA / PageSize) and Offset (d = VA % PageSize).',
        example: `VA ${trans.virtualAddress} → Page ${trans.pageNumber}, Offset ${trans.offset}`,
        badge: `${trans.pageSizeBytes}B page`,
        badgeTone: 'info'
      },
      {
        icon: '⚡',
        title: 'TLB (Translation Lookaside Buffer)',
        summary: 'Fast hardware associative cache storing recent Page → Frame translations to skip slow Page Table walks.',
        example: `TLB Hits: ${res.metrics.tlbHits}/${res.metrics.totalReferences} (${res.metrics.tlbHitRatioPercent}%)`,
        badge: `${this.tlbCapacity}-entry TLB`,
        badgeTone: 'ok'
      },
      {
        icon: '🧱',
        title: 'Page Table & RAM Frames',
        summary: 'Maps virtual pages to physical frames. Missing entries trigger a Page Fault trap into the OS kernel.',
        example: `Hits: ${res.metrics.pageHits} | Faults: ${res.metrics.pageFaults}`,
        badge: `${res.metrics.hitRatioPercent}% hit`,
        badgeTone: res.metrics.hitRatioPercent >= 40 ? 'ok' : 'warn'
      },
      {
        icon: '🔁',
        title: 'Replacement Policies',
        summary: 'FIFO evicts oldest arrival; LRU evicts least recently used; Optimal evicts farthest future use.',
        example: `Active: ${this.algorithm} (${res.metrics.evictions} evictions)`,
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
      this.algorithm = 'LRU';
      this.frameCount = 3;
      this.tlbCapacity = 2;
      this.refString = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
      this.sampleVa = 8448;
    } else if (stageIndex === 5) {
      this.challengeAlgo = 'FIFO';
      this.challengePassed = false;
    }
    ctx.setProfessorNote('Memory & Paging workspace reset.', 'info');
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
        <h3>Virtual Memory & Paging</h3>
        <p style="margin:8px 0;color:var(--muted);">
          Virtual memory gives every process a private, contiguous address space while the hardware MMU maps active pages into scattered physical RAM frames on demand.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Trace TLB lookups, Page Table updates, Hits, Faults, and LRU/FIFO/Optimal page evictions step by step.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="mem-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:10px;">
          <div class="lg-metric"><div class="lg-metric-label">Address Split</div><div class="lg-metric-val">Page | Offset</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Fast Cache</div><div class="lg-metric-val">Hardware TLB</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Miss Handling</div><div class="lg-metric-val">Page Fault</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Algorithms</div><div class="lg-metric-val">FIFO / LRU / OPT</div></div>
        </div>
      </div>
      <div class="card">
        <h4>MMU Translation Pipeline</h4>
        <div class="gantt-bar" style="margin-top:10px;justify-content:center;">
          <div class="visual-slot active">Virtual Address (p | d)</div>
          <span style="color:var(--accent);">→</span>
          <div class="visual-slot">TLB Lookup</div>
          <span style="color:var(--accent);">→</span>
          <div class="visual-slot">Page Table[p] = f</div>
          <span style="color:var(--success);">→</span>
          <div class="visual-slot hit">Physical RAM (f × 4096 + d)</div>
        </div>
      </div>
    `;
    container.querySelector('#mem-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildMemorySteps(this.progAlgo);
    this.progWidget.mount(
      container,
      {
        moduleId: 'memory',
        modes: [
          { id: 'LRU', label: 'LRU (Progressive)' },
          { id: 'FIFO', label: 'FIFO' },
          { id: 'OPTIMAL', label: 'Optimal' }
        ],
        selectedMode: this.progAlgo,
        onSelectMode: (modeId) => {
          this.progAlgo = modeId as PageReplacementAlgorithm;
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          return `
            <div style="margin-bottom:8px;">
              <div class="lg-metric-label">Reference String</div>
              <div class="visual-row" style="margin-top:6px;">
                ${st.referenceString
                  .map(
                    (pg, idx) =>
                      `<div class="visual-slot ${idx === st.stepCursor ? (st.lastOutcome === 'FAULT' ? 'fault' : 'hit') : idx < st.stepCursor ? 'active' : ''}" style="min-width:46px;padding:6px;">P${pg}</div>`
                  )
                  .join('') || '<span style="color:var(--muted);">Waiting to load reference string...</span>'}
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;">
              <div class="lg-viz-box">
                <div class="lg-metric-label">TLB Cache (2 slots)</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  ${st.tlb.map((p) => `<span class="tag ok">Page ${p}</span>`).join('') || '<span style="color:var(--muted);">Empty</span>'}
                </div>
              </div>
              <div class="lg-viz-box" style="border-color:var(--accent);">
                <div class="lg-metric-label">Physical RAM (3 Frames)</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  ${st.frames
                    .map(
                      (p, fi) =>
                        `<div class="visual-slot ${p !== null && p === st.activePage ? (st.lastOutcome === 'FAULT' ? 'fault' : 'hit') : ''}" style="min-width:74px;padding:6px;">F${fi}: ${p ?? 'Free'}</div>`
                    )
                    .join('') || '<span style="color:var(--muted);">Not initialized</span>'}
                </div>
              </div>
              <div class="lg-viz-box">
                <div class="lg-metric-label">Page Table</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;font-family:var(--font-mono);font-size:13px;">
                  ${Object.entries(st.pageTable)
                    .filter(([, f]) => f !== null)
                    .map(([pg, fr]) => `<span class="tag">P${pg}→F${fr}</span>`)
                    .join('') || '<span style="color:var(--muted);">No mappings</span>'}
                </div>
              </div>
            </div>

            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:10px;">
                    ${st.frames
                      .filter((f): f is number => f !== null)
                      .map((f) => `<button class="btn btn-primary" data-mem-evict="${f}">Evict Page ${f}</button>`)
                      .join('')}
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-mem-evict]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(Number(btn.dataset.memEvict)));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Hits</div><div class="lg-metric-val">${st.pageHits}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Faults</div><div class="lg-metric-val">${st.pageFaults}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Hit Ratio</div><div class="lg-metric-val">${st.hitRatioPercent}%</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Evicted</div><div class="lg-metric-val">${st.evictedPage !== null ? `Page ${st.evictedPage}` : 'None'}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: 'LRU',
      frameCount: 3,
      referenceString: [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2],
      tlbCapacity: 2,
      sampleVirtualAddress: 8448
    });
    const idx = Math.min(this.stepCursor, res.finalState.timeline.length - 1);
    const trans = res.finalState.addressTranslation;

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="mem-we-back" ${idx <= 0 ? 'disabled' : ''}>⏮ Prev</button>
          <button class="btn btn-primary" id="mem-we-next" ${idx >= res.finalState.timeline.length - 1 ? 'disabled' : ''}>Next Ref ⏭</button>
        </div>
        <span class="tag ok">LRU: ${res.metrics.pageFaults} Faults / ${res.metrics.pageHits} Hits</span>
      </div>
      <table>
        <thead><tr><th>Step</th><th>Ref Page</th><th>Frames</th><th>Result</th><th>TLB</th><th>Evicted</th></tr></thead>
        <tbody>
          ${res.finalState.timeline
            .slice(0, idx + 1)
            .map(
              (r, i) => `<tr style="${i === idx ? 'background:rgba(56,189,248,0.12);' : ''}">
                <td>${i + 1}</td><td><strong>${r.reference}</strong></td>
                <td>[${r.frames.map((f) => f ?? '-').join(', ')}]</td>
                <td><span class="tag ${r.hit ? 'ok' : 'danger'}">${r.hit ? 'HIT' : 'FAULT'}</span></td>
                <td>${r.tlbHit ? 'TLB Hit' : 'Miss'}</td>
                <td>${r.evicted !== null ? `Page ${r.evicted}` : '—'}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div class="card">
        <strong>Address Translation Example:</strong> VA ${trans.virtualAddress} = Page ${trans.pageNumber} + Offset ${trans.offset} → Frame ${trans.frameNumber ?? 'Unmapped'} → PA ${trans.physicalAddress ?? 'Page Fault'}
      </div>
    `;

    container.querySelector('#mem-we-back')?.addEventListener('click', () => {
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#mem-we-next')?.addEventListener('click', () => {
      if (this.stepCursor < res.finalState.timeline.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({
      algorithm: this.algorithm,
      frameCount: this.frameCount,
      referenceString: this.refString,
      tlbCapacity: this.tlbCapacity,
      sampleVirtualAddress: this.sampleVa
    });
    const trans = res.finalState.addressTranslation;

    container.innerHTML = `
      <div class="form-row">
        <label>Algorithm:
          <select id="mem-exp-algo">
            ${(['LRU', 'FIFO', 'OPTIMAL'] as PageReplacementAlgorithm[])
              .map((a) => `<option value="${a}" ${a === this.algorithm ? 'selected' : ''}>${a}</option>`)
              .join('')}
          </select>
        </label>
        <label>Frames: <input id="mem-exp-frames" type="number" min="1" max="6" value="${this.frameCount}" style="width:62px;"></label>
        <label>TLB: <input id="mem-exp-tlb" type="number" min="0" max="5" value="${this.tlbCapacity}" style="width:62px;"></label>
        <label>Sample VA: <input id="mem-exp-va" type="number" min="0" max="65535" value="${this.sampleVa}" style="width:84px;"></label>
      </div>
      <div class="form-row">
        <label style="flex:1;">Reference String:
          <input id="mem-exp-refs" type="text" value="${this.refString.join(', ')}" style="width:100%;">
        </label>
        <button class="btn btn-primary" id="mem-exp-run">Apply & Run</button>
      </div>

      <div class="lg-metrics-row">
        <div class="lg-metric"><div class="lg-metric-label">Page Hits</div><div class="lg-metric-val">${res.metrics.pageHits}</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Page Faults</div><div class="lg-metric-val">${res.metrics.pageFaults}</div></div>
        <div class="lg-metric"><div class="lg-metric-label">Hit Ratio</div><div class="lg-metric-val">${res.metrics.hitRatioPercent}%</div></div>
        <div class="lg-metric"><div class="lg-metric-label">TLB Hits</div><div class="lg-metric-val">${res.metrics.tlbHits} (${res.metrics.tlbHitRatioPercent}%)</div></div>
      </div>

      <div class="lg-viz-box">
        <div class="visual-row">
          ${res.finalState.timeline
            .map((t) => `<div class="visual-slot ${t.hit ? 'hit' : 'fault'}" style="min-width:68px;padding:6px;"><div>P${t.reference}</div><small>[${t.frames.map((f) => f ?? '-').join(',')}]</small></div>`)
            .join('')}
        </div>
        <div style="margin-top:8px;font-family:var(--font-mono);font-size:13px;">
          VA ${trans.virtualAddress} → Page ${trans.pageNumber}, Offset ${trans.offset} → ${trans.physicalAddress !== null ? `PA ${trans.physicalAddress} (Frame ${trans.frameNumber})` : 'Not Resident (Fault)'}
        </div>
      </div>
    `;

    container.querySelector('#mem-exp-run')?.addEventListener('click', () => {
      this.algorithm = (container.querySelector<HTMLSelectElement>('#mem-exp-algo')?.value ?? 'LRU') as PageReplacementAlgorithm;
      this.frameCount = Math.max(1, Math.min(6, Number(container.querySelector<HTMLInputElement>('#mem-exp-frames')?.value) || 3));
      this.tlbCapacity = Math.max(0, Math.min(5, Number(container.querySelector<HTMLInputElement>('#mem-exp-tlb')?.value) || 2));
      this.sampleVa = Math.max(0, Number(container.querySelector<HTMLInputElement>('#mem-exp-va')?.value) || 8448);
      const parsed = (container.querySelector<HTMLInputElement>('#mem-exp-refs')?.value ?? '')
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);
      if (parsed.length > 0) this.refString = parsed;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
  }

  private renderComparison(container: HTMLElement): void {
    const policies: PageReplacementAlgorithm[] = ['FIFO', 'LRU', 'OPTIMAL'];
    const rows = policies.map((p) => ({
      policy: p,
      res: this.sim.run({
        algorithm: p,
        frameCount: this.frameCount,
        referenceString: this.refString,
        tlbCapacity: this.tlbCapacity
      })
    }));
    const belady3 = this.sim.run({ algorithm: 'FIFO', frameCount: 3, referenceString: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] });
    const belady4 = this.sim.run({ algorithm: 'FIFO', frameCount: 4, referenceString: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] });

    container.innerHTML = `
      <div class="card">
        <h4>Page Replacement Policy Comparison (${this.frameCount} Frames)</h4>
        <table style="margin-top:10px;">
          <thead><tr><th>Policy</th><th>Page Faults</th><th>Page Hits</th><th>Hit Ratio</th><th>Evictions</th></tr></thead>
          <tbody>
            ${rows
              .map(
                ({ policy, res }) => `<tr>
                  <td><strong>${policy}</strong></td>
                  <td>${res.metrics.pageFaults}</td>
                  <td>${res.metrics.pageHits}</td>
                  <td>${res.metrics.hitRatioPercent}%</td>
                  <td>${res.metrics.evictions}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
      <div class="card">
        <h4>Belady’s Anomaly Demonstration (FIFO on [1,2,3,4,1,2,5,1,2,3,4,5])</h4>
        <p style="color:var(--muted);margin-top:6px;">
          FIFO with <strong>3 frames</strong> causes <strong>${belady3.metrics.pageFaults}</strong> faults, while increasing to <strong>4 frames</strong> increases faults to <strong>${belady4.metrics.pageFaults}</strong>!
        </p>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
    const res = this.sim.run({
      algorithm: this.challengeAlgo,
      frameCount: 3,
      referenceString: refs,
      tlbCapacity: 2
    });

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Minimize Page Faults (3 RAM Frames)</h4>
            <p style="color:var(--muted);font-size:14px;">
              Reference string: <code>7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2</code>. Select the policy that beats FIFO (10 faults) and achieves ≤ 8 page faults (or LRU ≤ 8).
            </p>
          </div>
          <span class="tag ${this.challengePassed ? 'ok' : 'warn'}">${this.challengePassed ? 'CHALLENGE PASSED' : 'TARGET ≤ 8 FAULTS'}</span>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <label>Choose Policy:
            <select id="mem-ch-algo">
              ${(['FIFO', 'LRU', 'OPTIMAL'] as PageReplacementAlgorithm[])
                .map((a) => `<option value="${a}" ${a === this.challengeAlgo ? 'selected' : ''}>${a}</option>`)
                .join('')}
            </select>
          </label>
          <button class="btn btn-primary" id="mem-ch-verify">Execute & Verify Fault Count</button>
        </div>
        <div class="lg-metrics-row">
          <div class="lg-metric"><div class="lg-metric-label">Policy</div><div class="lg-metric-val">${this.challengeAlgo}</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Page Faults</div><div class="lg-metric-val">${res.metrics.pageFaults}</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Hit Ratio</div><div class="lg-metric-val">${res.metrics.hitRatioPercent}%</div></div>
        </div>
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#mem-ch-algo')?.addEventListener('change', (e) => {
      this.challengeAlgo = (e.target as HTMLSelectElement).value as PageReplacementAlgorithm;
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#mem-ch-verify')?.addEventListener('click', () => {
      if (res.metrics.pageFaults <= 8) {
        this.challengePassed = true;
        ctx.markChallengePassed(`${this.challengeAlgo} achieved ${res.metrics.pageFaults} page faults (${res.metrics.hitRatioPercent}% hit ratio)!`);
      } else {
        ctx.setProfessorNote(
          `${this.challengeAlgo} produced ${res.metrics.pageFaults} faults. Try LRU or Optimal to avoid evicting hot pages!`,
          'error'
        );
      }
      this.renderChallenge(container, ctx);
    });
  }
}
