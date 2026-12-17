import {
  AllocationStrategy,
  FileEntry,
  FileOperation,
  FileSystemSimulation
} from '../../../simulations/filesystem/FileSystemSimulation';
import {
  LearningConceptCard,
  LearningModuleAdapter,
  LearningModuleContext,
  LearningModuleDescriptor
} from '../LearningGuideTypes';
import { ProgressiveStepWidget } from '../ProgressiveStepWidget';
import { buildFileSystemSteps, FileSystemStepState } from '../sequences/FileSystemSteps';

export class FileSystemLearningModule implements LearningModuleAdapter {
  public readonly descriptor: LearningModuleDescriptor = {
    id: 'filesystem',
    moduleNumber: 5,
    name: 'File Systems & Inodes',
    icon: '📁',
    shortDescription: 'Explore directory trees, inodes, permissions, and Contiguous, Linked, and Indexed block allocation.',
    guideId: 'guide_filesystem',
    zoneId: 'filesystem_underground',
    professorName: 'SysAdmin Ken Inode',
    quiz: [
      {
        id: 'fs_q1',
        question: 'Which allocation method eliminates external disk fragmentation while providing O(1) direct access to any block?',
        options: ['Contiguous allocation', 'Indexed allocation', 'Unlinked raw blocks'],
        correctIndex: 1,
        explanation: 'Indexed allocation stores all block pointers inside an inode/index block, supporting scattered blocks with direct lookup.'
      },
      {
        id: 'fs_q2',
        question: 'When you rename or move a file within the same filesystem (`mv a.log b.log`), what happens to its Inode number?',
        options: [
          'Its Inode number is preserved; only the directory name mapping changes',
          'All disk blocks are copied to a new Inode',
          'Its permissions are wiped'
        ],
        correctIndex: 0,
        explanation: 'Inodes store metadata and block pointers independently of filename strings in directory entries.'
      },
      {
        id: 'fs_q3',
        question: 'Why does Contiguous allocation fail even when total free blocks exceed a new file’s size?',
        options: [
          'Because free blocks are fragmented into smaller non-adjacent runs (external fragmentation)',
          'Because Inodes cannot point to contiguous blocks',
          'Because directories require index blocks'
        ],
        correctIndex: 0,
        explanation: 'Contiguous allocation needs a single unbroken run of free blocks equal to the file size.'
      }
    ]
  };

  private readonly sim = new FileSystemSimulation();
  private readonly progWidget = new ProgressiveStepWidget<FileSystemStepState, string>();
  private progStrat: AllocationStrategy = 'indexed';
  private strategy: AllocationStrategy = 'indexed';
  private operations: FileOperation[] = [
    { op: 'mkdir', path: '/kernel' },
    { op: 'create', path: '/kernel/boot.bin', sizeBlocks: 3, permissions: 'rwxr-xr-x' },
    { op: 'create', path: '/kernel/init.log', sizeBlocks: 2, permissions: 'rw-r--r--' },
    { op: 'chmod', path: '/kernel/init.log', permissions: 'rw-------' },
    { op: 'move', path: '/kernel/init.log', targetPath: '/kernel/system.log' }
  ];
  private inspectedPath = '/kernel/boot.bin';
  private stepCursor = 0;
  private playTimer: number | null = null;

  private challengeStrategy: AllocationStrategy = 'contiguous';
  private challengePassed = false;

  getConceptCards(_stageIndex: number): LearningConceptCard[] {
    const res = this.sim.run({ strategy: this.strategy, totalBlocks: 16, operations: this.operations });
    const inspected = res.finalState.files.find((f) => f.path === this.inspectedPath) ?? res.finalState.files[0];
    return [
      {
        icon: '🌳',
        title: 'Directory Tree',
        summary: 'Hierarchical namespace mapping human-readable filenames to numeric Inode IDs.',
        example: `Entries: ${res.finalState.files.length} (Files: ${res.metrics.fileCount})`,
        badge: `${res.finalState.files.length} nodes`,
        badgeTone: 'info'
      },
      {
        icon: '🏷️',
        title: 'Inode Metadata',
        summary: 'Stores permissions, type, block list, and index block separately from filenames.',
        example: inspected
          ? `${inspected.path} → Inode #${inspected.inode} (${inspected.permissions})`
          : 'Click any file to inspect Inode',
        badge: inspected ? `Inode #${inspected.inode}` : 'Inode',
        badgeTone: 'ok'
      },
      {
        icon: '🧩',
        title: 'Block Allocation & Fragmentation',
        summary: 'Contiguous needs adjacent blocks; Linked chains pointers; Indexed uses an index block.',
        example: `Used: ${res.metrics.usedBlocks}/16 | Free: ${res.metrics.freeBlocks}`,
        badge: this.strategy.toUpperCase(),
        badgeTone: res.metrics.failedOperations > 0 ? 'danger' : 'ok'
      },
      {
        icon: '♻️',
        title: 'Space Recovery',
        summary: 'Deleting a file frees its data blocks and index block immediately in the free-space bitmap.',
        example: `Fragments: ${res.metrics.fragmentationFragments} | Failed ops: ${res.metrics.failedOperations}`,
        badge: res.metrics.failedOperations > 0 ? 'Alloc Failed' : 'Clean',
        badgeTone: res.metrics.failedOperations > 0 ? 'danger' : 'ok'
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
      this.strategy = 'indexed';
      this.operations = [
        { op: 'mkdir', path: '/kernel' },
        { op: 'create', path: '/kernel/boot.bin', sizeBlocks: 3, permissions: 'rwxr-xr-x' },
        { op: 'create', path: '/kernel/init.log', sizeBlocks: 2, permissions: 'rw-r--r--' },
        { op: 'chmod', path: '/kernel/init.log', permissions: 'rw-------' },
        { op: 'move', path: '/kernel/init.log', targetPath: '/kernel/system.log' }
      ];
      this.inspectedPath = '/kernel/boot.bin';
    } else if (stageIndex === 5) {
      this.challengeStrategy = 'contiguous';
      this.challengePassed = false;
    }
    ctx.setProfessorNote('File System workspace reset.', 'info');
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
        <h3>File Systems, Inodes & Block Storage</h3>
        <p style="margin:8px 0;color:var(--muted);">
          Operating systems organize raw disk sectors into hierarchical directories and files using Inodes and allocation strategies that balance sequential speed, fragmentation, and random access.
        </p>
        <p style="margin:6px 0;color:var(--accent);">
          <strong>Expected Outcome:</strong> Step through file creation, Inode allocation, Index/Data block mapping, random block access, and storage reclamation upon deletion.
        </p>
        <div class="form-row" style="margin-top:12px;">
          <button class="btn btn-primary" id="fs-intro-start">Start Learning ▶</button>
        </div>
        <div class="lg-metrics-row" style="margin-top:10px;">
          <div class="lg-metric"><div class="lg-metric-label">Contiguous</div><div class="lg-metric-val">Fast Seq / Ext Frag</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Linked</div><div class="lg-metric-val">No Ext Frag / O(N)</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Indexed</div><div class="lg-metric-val">No Ext Frag / O(1)</div></div>
          <div class="lg-metric"><div class="lg-metric-label">Metadata</div><div class="lg-metric-val">POSIX Inodes</div></div>
        </div>
      </div>
    `;
    container.querySelector('#fs-intro-start')?.addEventListener('click', () => ctx.startProgressiveSim());
  }

  private renderVisualExplanation(container: HTMLElement, ctx: LearningModuleContext): void {
    const steps = buildFileSystemSteps(this.progStrat);
    this.progWidget.mount(
      container,
      {
        moduleId: 'filesystem',
        modes: [
          { id: 'indexed', label: 'Indexed (13 Steps)' },
          { id: 'contiguous', label: 'Contiguous' },
          { id: 'linked', label: 'Linked' }
        ],
        selectedMode: this.progStrat,
        onSelectMode: (modeId) => {
          this.progStrat = modeId as AllocationStrategy;
          this.renderVisualExplanation(container, ctx);
        },
        steps,
        renderVisual: (snap) => {
          const st = snap.currentState;
          return `
            ${this.renderBlockGridHtml(st.blockMap)}
            <div style="margin-top:8px;font-family:var(--font-mono);font-size:14px;color:var(--accent);">
              ${st.note}${st.accessedBlock !== null ? ` • Accessed Block: B${st.accessedBlock}` : ''}
            </div>
            ${
              snap.step.requiresPlayerAction
                ? `<div class="form-row" style="margin-top:10px;">
                    <button class="btn btn-primary" data-fs-prog-act="confirm_blocks">Allocate Selected Free Blocks</button>
                  </div>`
                : ''
            }
          `;
        },
        wireVisualEvents: (host, _snap, submitAction) => {
          host.querySelectorAll<HTMLButtonElement>('[data-fs-prog-act]').forEach((btn) => {
            btn.addEventListener('click', () => submitAction(btn.dataset.fsProgAct!));
          });
        },
        renderMetrics: (snap) => {
          const st = snap.currentState;
          const used = st.blockMap.filter((b) => b !== null).length;
          return `
            <div class="lg-metric"><div class="lg-metric-label">Active File</div><div class="lg-metric-val">${st.activeFile ?? 'None'}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Inode</div><div class="lg-metric-val">${st.inode ? `#${st.inode}` : '—'}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Index Block</div><div class="lg-metric-val">${st.indexBlock !== null ? `B${st.indexBlock}` : '—'}</div></div>
            <div class="lg-metric"><div class="lg-metric-label">Used / Free</div><div class="lg-metric-val">${used} / ${16 - used}</div></div>
          `;
        }
      },
      ctx
    );
  }

  private renderWorkedExample(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({ strategy: 'indexed', totalBlocks: 16, operations: this.operations });
    const idx = Math.min(this.stepCursor, res.events.length - 1);
    const ev = res.events[idx];

    container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="fs-we-back" ${idx <= 0 ? 'disabled' : ''}>⏮ Prev</button>
          <button class="btn btn-primary" id="fs-we-next" ${idx >= res.events.length - 1 ? 'disabled' : ''}>Next Op ⏭</button>
        </div>
        <span class="tag ok">Indexed Allocation Trace</span>
      </div>
      ${this.renderBlockGridHtml(ev.state.blockMap)}
      <table>
        <thead><tr><th>Path</th><th>Type</th><th>Inode</th><th>Perms</th><th>Index Blk</th><th>Data Blocks</th></tr></thead>
        <tbody>
          ${ev.state.files
            .map(
              (f) => `<tr>
                <td><strong>${f.path}</strong></td><td>${f.type}</td><td>#${f.inode}</td>
                <td><code>${f.permissions}</code></td><td>${f.indexBlock ?? '—'}</td>
                <td>[${f.blocks.join(', ')}]</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    container.querySelector('#fs-we-back')?.addEventListener('click', () => {
      if (this.stepCursor > 0) this.stepCursor--;
      this.renderWorkedExample(container, ctx);
    });
    container.querySelector('#fs-we-next')?.addEventListener('click', () => {
      if (this.stepCursor < res.events.length - 1) this.stepCursor++;
      this.renderWorkedExample(container, ctx);
    });
  }

  private renderExperiment(container: HTMLElement, ctx: LearningModuleContext): void {
    const res = this.sim.run({ strategy: this.strategy, totalBlocks: 16, operations: this.operations });
    const files = res.finalState.files;
    const inspected: FileEntry | undefined =
      files.find((f) => f.path === this.inspectedPath) ?? files[files.length - 1];

    container.innerHTML = `
      <div class="form-row">
        <label>Strategy:
          <select id="fs-exp-strat">
            <option value="contiguous" ${this.strategy === 'contiguous' ? 'selected' : ''}>Contiguous</option>
            <option value="linked" ${this.strategy === 'linked' ? 'selected' : ''}>Linked</option>
            <option value="indexed" ${this.strategy === 'indexed' ? 'selected' : ''}>Indexed</option>
          </select>
        </label>
        <input id="fs-new-name" type="text" value="/kernel/app.dat" style="width:150px;" placeholder="/dir/file">
        <input id="fs-new-size" type="number" min="1" max="8" value="2" style="width:58px;" title="Blocks">
        <button class="btn btn-primary" id="fs-btn-create">+ Create File</button>
        <button class="btn" id="fs-btn-mkdir">+ Create Dir</button>
      </div>
      <div class="form-row">
        <label>Target:
          <select id="fs-target-path">
            ${files.filter((f) => f.path !== '/').map((f) => `<option value="${f.path}" ${f.path === inspected?.path ? 'selected' : ''}>${f.path}</option>`).join('')}
          </select>
        </label>
        <input id="fs-rename-to" type="text" value="/kernel/renamed.dat" style="width:160px;">
        <button class="btn" id="fs-btn-move">Rename / Move</button>
        <button class="btn btn-danger" id="fs-btn-del">Delete</button>
      </div>

      ${this.renderBlockGridHtml(res.finalState.blockMap)}

      <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:12px;">
        <div class="card">
          <strong>Directory Tree & Allocation Table</strong>
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
            ${files
              .map(
                (f) => `<button class="btn" style="text-align:left;justify-content:space-between;display:flex;${f.path === inspected?.path ? 'border-color:var(--accent);' : ''}" data-fs-inspect="${f.path}">
                  <span>${f.type === 'dir' ? '📁' : '📄'} ${f.path}</span>
                  <span style="font-family:var(--font-mono);font-size:12px;color:var(--muted);">Inode #${f.inode}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>
        <div class="card">
          <strong>Inode Metadata Inspector</strong>
          ${
            inspected
              ? `<div style="margin-top:8px;font-family:var(--font-mono);font-size:13px;line-height:1.7;">
                  <div>Path: <span style="color:var(--accent);">${inspected.path}</span></div>
                  <div>Inode: #${inspected.inode} (${inspected.type})</div>
                  <div>Permissions: ${inspected.permissions}</div>
                  <div>Size: ${inspected.sizeBlocks} block(s)</div>
                  <div>Index Block: ${inspected.indexBlock ?? 'None'}</div>
                  <div>Data Blocks: [${inspected.blocks.join(', ') || 'None'}]</div>
                </div>`
              : '<p style="color:var(--muted);">Select a file to inspect.</p>'
          }
        </div>
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#fs-exp-strat')?.addEventListener('change', (e) => {
      this.strategy = (e.target as HTMLSelectElement).value as AllocationStrategy;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-fs-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.inspectedPath = btn.dataset.fsInspect!;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      });
    });
    container.querySelector('#fs-btn-create')?.addEventListener('click', () => {
      const path = container.querySelector<HTMLInputElement>('#fs-new-name')?.value.trim() || '/file.bin';
      const size = Math.max(1, Math.min(8, Number(container.querySelector<HTMLInputElement>('#fs-new-size')?.value) || 2));
      this.operations.push({ op: 'create', path, sizeBlocks: size });
      this.inspectedPath = path;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#fs-btn-mkdir')?.addEventListener('click', () => {
      const path = container.querySelector<HTMLInputElement>('#fs-new-name')?.value.trim() || '/newdir';
      this.operations.push({ op: 'mkdir', path });
      this.inspectedPath = path;
      ctx.refreshConceptPanel();
      this.renderExperiment(container, ctx);
    });
    container.querySelector('#fs-btn-move')?.addEventListener('click', () => {
      const target = container.querySelector<HTMLSelectElement>('#fs-target-path')?.value;
      const dest = container.querySelector<HTMLInputElement>('#fs-rename-to')?.value.trim();
      if (target && dest) {
        this.operations.push({ op: 'move', path: target, targetPath: dest });
        this.inspectedPath = dest;
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      }
    });
    container.querySelector('#fs-btn-del')?.addEventListener('click', () => {
      const target = container.querySelector<HTMLSelectElement>('#fs-target-path')?.value;
      if (target) {
        this.operations.push({ op: 'delete', path: target });
        ctx.refreshConceptPanel();
        this.renderExperiment(container, ctx);
      }
    });
  }

  private renderComparison(container: HTMLElement): void {
    const fragmentedOps: FileOperation[] = [
      { op: 'create', path: '/a', sizeBlocks: 4 },
      { op: 'create', path: '/b', sizeBlocks: 3 },
      { op: 'create', path: '/c', sizeBlocks: 4 },
      { op: 'delete', path: '/b' },
      { op: 'create', path: '/d', sizeBlocks: 6 }
    ];
    const strategies: AllocationStrategy[] = ['contiguous', 'linked', 'indexed'];
    const rows = strategies.map((s) => ({
      strategy: s,
      res: this.sim.run({ strategy: s, totalBlocks: 16, operations: fragmentedOps })
    }));

    container.innerHTML = `
      <div class="card">
        <h4>Allocation Strategy Comparison on Fragmented 16-Block Disk</h4>
        <table style="margin-top:10px;">
          <thead><tr><th>Strategy</th><th>Used / Free</th><th>Files Stored</th><th>Failed Ops</th><th>Fragments</th></tr></thead>
          <tbody>
            ${rows
              .map(
                ({ strategy, res }) => `<tr>
                  <td><strong>${strategy.toUpperCase()}</strong></td>
                  <td>${res.metrics.usedBlocks} / ${res.metrics.freeBlocks}</td>
                  <td>${res.metrics.fileCount}</td>
                  <td><span class="tag ${res.metrics.failedOperations > 0 ? 'danger' : 'ok'}">${res.metrics.failedOperations}</span></td>
                  <td>${res.metrics.fragmentationFragments}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private renderChallenge(container: HTMLElement, ctx: LearningModuleContext): void {
    const challengeOps: FileOperation[] = [
      { op: 'create', path: '/sys.bin', sizeBlocks: 4 },
      { op: 'create', path: '/temp.swp', sizeBlocks: 3 },
      { op: 'create', path: '/db.dat', sizeBlocks: 4 },
      { op: 'delete', path: '/temp.swp' },
      { op: 'create', path: '/patch.pkg', sizeBlocks: 6 }
    ];
    const res = this.sim.run({ strategy: this.challengeStrategy, totalBlocks: 16, operations: challengeOps });

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h4>Practical Challenge: Organize Fragmented 16-Block Storage</h4>
            <p style="color:var(--muted);font-size:14px;">
              Deleting <code>/temp.swp</code> leaves scattered free holes (3 + 5 = 8 free blocks). Store <code>/patch.pkg</code> (6 blocks) using an Indexed or Linked allocation plan with zero failures!
            </p>
          </div>
          <span class="tag ${this.challengePassed ? 'ok' : 'warn'}">${this.challengePassed ? 'CHALLENGE PASSED' : 'TARGET: 0 FAILED OPS'}</span>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <label>Allocation Method:
            <select id="fs-ch-strat">
              <option value="contiguous" ${this.challengeStrategy === 'contiguous' ? 'selected' : ''}>Contiguous</option>
              <option value="linked" ${this.challengeStrategy === 'linked' ? 'selected' : ''}>Linked</option>
              <option value="indexed" ${this.challengeStrategy === 'indexed' ? 'selected' : ''}>Indexed</option>
            </select>
          </label>
          <button class="btn btn-primary" id="fs-ch-verify">Run Allocation Plan</button>
        </div>
        ${this.renderBlockGridHtml(res.finalState.blockMap)}
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#fs-ch-strat')?.addEventListener('change', (e) => {
      this.challengeStrategy = (e.target as HTMLSelectElement).value as AllocationStrategy;
      this.renderChallenge(container, ctx);
    });
    container.querySelector('#fs-ch-verify')?.addEventListener('click', () => {
      if (res.metrics.failedOperations === 0) {
        this.challengePassed = true;
        ctx.markChallengePassed(`${this.challengeStrategy.toUpperCase()} stored /patch.pkg across fragmented blocks with 0 failures!`);
      } else {
        ctx.setProfessorNote('Contiguous allocation fails because free blocks are split into 3-block and 5-block holes. Switch to Indexed or Linked!', 'error');
      }
      this.renderChallenge(container, ctx);
    });
  }

  private renderBlockGridHtml(blockMap: Array<string | null>): string {
    return `
      <div class="lg-viz-box">
        <div class="lg-metric-label" style="margin-bottom:6px;">16-Block Physical Disk Storage Map</div>
        <div style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;">
          ${blockMap
            .map(
              (owner, idx) => `<div class="visual-slot ${owner ? (owner.endsWith('#idx') ? 'fault' : 'active') : ''}" style="min-width:0;padding:6px;font-size:11px;">
                <div><strong>B${idx}</strong></div>
                <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${owner ?? 'Free'}</div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }
}
