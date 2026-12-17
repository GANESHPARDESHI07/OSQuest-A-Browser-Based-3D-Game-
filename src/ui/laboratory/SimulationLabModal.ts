import { CpuSchedulerSimulation, CpuSchedulerState, ProcessSpec, SchedulingAlgorithm } from '../../simulations/scheduling/CpuSchedulerSimulation';
import { DeadlockSimulation, DeadlockState } from '../../simulations/deadlock/DeadlockSimulation';
import { MemoryManagementSimulation, MemoryState, PageReplacementAlgorithm } from '../../simulations/memory/MemoryManagementSimulation';
import { SynchronizationScenario, SynchronizationSimulation, SynchronizationState } from '../../simulations/synchronization/SynchronizationSimulation';
import { AllocationStrategy, FileOperation, FileSystemSimulation, FileSystemState } from '../../simulations/filesystem/FileSystemSimulation';
import { DiskAlgorithm, DiskSchedulingSimulation, DiskState } from '../../simulations/disk/DiskSchedulingSimulation';
import { GameState } from '../../core/GameState';
import { EventBus } from '../../core/EventBus';
import { AudioManager } from '../../core/AudioManager';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';

export type LabTopicTab = 'cpu' | 'deadlock' | 'memory' | 'sync' | 'filesystem' | 'disk';

/**
 * Interactive 6-section Visual Simulation Laboratory.
 * Calculations remain 100% inside src/simulations/; UI strictly visualizes engine output.
 */
export class SimulationLabModal {
  private readonly root: HTMLElement;
  private activeTab: LabTopicTab = 'cpu';
  private missionContext = false;
  private lastResult: SimulationEngineResult<unknown, Record<string, unknown>> | null = null;
  private stepCursor = 0;
  private playTimer: number | null = null;

  private readonly cpuSim = new CpuSchedulerSimulation();
  private readonly deadlockSim = new DeadlockSimulation();
  private readonly memorySim = new MemoryManagementSimulation();
  private readonly syncSim = new SynchronizationSimulation();
  private readonly fsSim = new FileSystemSimulation();
  private readonly diskSim = new DiskSchedulingSimulation();

  private cpuProcesses: ProcessSpec[] = [
    { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
    { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
    { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
    { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
  ];

  private fsOps: FileOperation[] = [
    { op: 'mkdir', path: '/kernel' },
    { op: 'create', path: '/kernel/boot.bin', sizeBlocks: 3, permissions: 'rwxr-xr-x' },
    { op: 'create', path: '/kernel/init.log', sizeBlocks: 2, permissions: 'rw-r--r--' },
    { op: 'chmod', path: '/kernel/init.log', permissions: 'rw-------' },
    { op: 'move', path: '/kernel/init.log', targetPath: '/kernel/system.log' }
  ];

  constructor(
    container: HTMLElement,
    private readonly gameState: GameState,
    private readonly eventBus: EventBus,
    private readonly audio: AudioManager,
    private readonly onClose: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'overlay-screen';
    this.root.id = 'simulation-lab-modal';
    container.appendChild(this.root);
  }

  open(tab: LabTopicTab = 'cpu', fromMissionTerminal = false): void {
    this.activeTab = tab;
    this.missionContext = fromMissionTerminal;
    this.stopPlayback();
    this.lastResult = null;
    this.root.classList.add('open');
    this.render();
  }

  close(): void {
    this.stopPlayback();
    this.root.classList.remove('open');
    this.onClose();
  }

  isOpen(): boolean {
    return this.root.classList.contains('open');
  }

  private stopPlayback(): void {
    if (this.playTimer !== null) {
      window.clearInterval(this.playTimer);
      this.playTimer = null;
    }
  }

  private render(): void {
    const tabs: Array<{ id: LabTopicTab; label: string }> = [
      { id: 'cpu', label: 'CPU Scheduling Lab' },
      { id: 'deadlock', label: 'Deadlock Lab' },
      { id: 'memory', label: 'Memory Management Lab' },
      { id: 'sync', label: 'Synchronization Lab' },
      { id: 'filesystem', label: 'File System Lab' },
      { id: 'disk', label: 'Disk Scheduling Lab' }
    ];

    this.root.innerHTML = `
      <div class="panel-window">
        <div class="panel-header">
          <div>
            <h2>Simulation Laboratory</h2>
            <small style="color:var(--accent);font-family:var(--font-mono);">
              ${this.missionContext ? 'Mission Mode: Validated runs complete your active lab objective.' : 'Interactive OS Algorithm Visualizer & Experiment Workbench'}
            </small>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="lab-export-btn">Export JSON</button>
            <button class="btn btn-primary" id="lab-close-btn">Close [ESC]</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="lab-section">
            <div class="lab-section-title">1. Simulation Selection</div>
            <div class="tab-strip" style="margin-bottom:0;">
              ${tabs
                .map(
                  (t) =>
                    `<button class="tab-btn ${t.id === this.activeTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
                )
                .join('')}
            </div>
          </div>
          <div id="lab-workspace"></div>
          <div id="lab-output"></div>
        </div>
      </div>
    `;

    this.root.querySelector('#lab-close-btn')?.addEventListener('click', () => this.close());
    this.root.querySelector('#lab-export-btn')?.addEventListener('click', () => this.exportResults());
    this.root.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.play('click');
        this.stopPlayback();
        this.lastResult = null;
        this.activeTab = btn.dataset.tab as LabTopicTab;
        this.render();
      });
    });

    this.renderActiveWorkspace();
  }

  private renderActiveWorkspace(): void {
    const ws = this.root.querySelector('#lab-workspace')!;
    if (this.activeTab === 'cpu') {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Policy:
              <select id="cpu-algo">
                <option value="SJF">SJF (Non-preemptive)</option>
                <option value="FCFS">FCFS</option>
                <option value="SRTF">SRTF (Preemptive)</option>
                <option value="PRIORITY">Priority</option>
                <option value="RR">Round Robin</option>
              </select>
            </label>
            <label>RR Quantum (ms): <input id="cpu-quantum" type="number" min="1" max="20" value="2" style="width:76px;"></label>
            <button class="btn" id="cpu-add-proc">+ Add Process</button>
            <button class="btn" id="cpu-reset-procs">Reset Default</button>
            <button class="btn btn-primary" id="cpu-run-btn">Execute Simulation</button>
            <button class="btn" id="cpu-compare-btn">Compare All Policies</button>
          </div>
          <div class="visual-row" id="cpu-process-cards" style="margin-bottom:10px;"></div>
          <table>
            <thead><tr><th>Process</th><th>Arrival (ms)</th><th>Burst (ms)</th><th>Priority</th><th>Action</th></tr></thead>
            <tbody id="cpu-proc-tbody"></tbody>
          </table>
        </div>
      `;
      this.renderCpuTable();
      ws.querySelector('#cpu-add-proc')?.addEventListener('click', () => {
        const nextNum = this.cpuProcesses.length + 1;
        this.cpuProcesses.push({ id: `P${nextNum}`, arrivalTime: 0, burstTime: 3, priority: 2 });
        this.renderCpuTable();
      });
      ws.querySelector('#cpu-reset-procs')?.addEventListener('click', () => {
        this.cpuProcesses = [
          { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
          { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
          { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
          { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
        ];
        this.renderCpuTable();
      });
      ws.querySelector('#cpu-run-btn')?.addEventListener('click', () => this.runCpu());
      ws.querySelector('#cpu-compare-btn')?.addEventListener('click', () => this.compareCpuPolicies());
    } else if (this.activeTab === 'deadlock') {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Mode:
              <select id="dl-mode">
                <option value="bankers">Banker's Algorithm (Safe Sequence)</option>
                <option value="wait_for_graph">Wait-For Graph (Circular Wait)</option>
              </select>
            </label>
            <label>Available [A, B, C]: <input id="dl-avail" type="text" value="3, 3, 2" style="width:120px;"></label>
            <button class="btn btn-primary" id="dl-run-btn">Analyze Safety & Graph</button>
            <button class="btn btn-danger" id="dl-unsafe-preset">Simulate Circular Deadlock</button>
          </div>
        </div>
      `;
      ws.querySelector('#dl-run-btn')?.addEventListener('click', () => this.runDeadlock(false));
      ws.querySelector('#dl-unsafe-preset')?.addEventListener('click', () => this.runDeadlock(true));
    } else if (this.activeTab === 'memory') {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Policy:
              <select id="mem-algo">
                <option value="LRU">LRU</option>
                <option value="FIFO">FIFO</option>
                <option value="OPTIMAL">Optimal</option>
              </select>
            </label>
            <label>RAM Frames: <input id="mem-frames" type="number" min="1" max="8" value="3" style="width:72px;"></label>
            <label>TLB Size: <input id="mem-tlb" type="number" min="0" max="6" value="2" style="width:72px;"></label>
            <label>Page Reference String: <input id="mem-refs" type="text" value="7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2" style="width:280px;"></label>
            <button class="btn btn-primary" id="mem-run-btn">Simulate Paging & TLB</button>
            <button class="btn" id="mem-compare-btn">Compare Policies</button>
          </div>
        </div>
      `;
      ws.querySelector('#mem-run-btn')?.addEventListener('click', () => this.runMemory());
      ws.querySelector('#mem-compare-btn')?.addEventListener('click', () => this.compareMemory());
    } else if (this.activeTab === 'sync') {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Concurrency Scenario:
              <select id="sync-scenario">
                <option value="mutex_protected">Mutex-Protected Critical Section</option>
                <option value="race_condition">Unsynchronized Race Condition</option>
                <option value="producer_consumer">Producer-Consumer (Bounded Buffer)</option>
                <option value="readers_writers">Readers-Writers Problem</option>
                <option value="dining_philosophers">Dining Philosophers (Resource Hierarchy)</option>
              </select>
            </label>
            <label>Execution Steps: <input id="sync-steps" type="number" min="4" max="24" value="10" style="width:76px;"></label>
            <button class="btn btn-primary" id="sync-run-btn">Execute Concurrent Trace</button>
          </div>
        </div>
      `;
      ws.querySelector('#sync-run-btn')?.addEventListener('click', () => this.runSync());
    } else if (this.activeTab === 'filesystem') {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Allocation Method:
              <select id="fs-strategy">
                <option value="indexed">Indexed Allocation</option>
                <option value="linked">Linked Allocation</option>
                <option value="contiguous">Contiguous Allocation</option>
              </select>
            </label>
            <label>Total Blocks: <input id="fs-blocks" type="number" min="8" max="32" value="16" style="width:76px;"></label>
            <button class="btn" id="fs-add-file">+ Add File</button>
            <button class="btn btn-primary" id="fs-run-btn">Execute File Operations</button>
          </div>
          <div id="fs-ops-preview" style="font-family:var(--font-mono);font-size:13px;color:var(--muted);"></div>
        </div>
      `;
      this.renderFsOps();
      ws.querySelector('#fs-add-file')?.addEventListener('click', () => {
        const idx = this.fsOps.length + 1;
        this.fsOps.push({ op: 'create', path: `/kernel/mod_${idx}.dat`, sizeBlocks: 2, permissions: 'rw-r--r--' });
        this.renderFsOps();
      });
      ws.querySelector('#fs-run-btn')?.addEventListener('click', () => this.runFileSystem());
    } else {
      ws.innerHTML = `
        <div class="lab-section">
          <div class="lab-section-title">2. Input Configuration & Execution Controls</div>
          <div class="form-row">
            <label>Disk Policy:
              <select id="disk-algo">
                <option value="SSTF">SSTF</option>
                <option value="LOOK">LOOK</option>
                <option value="C-LOOK">C-LOOK</option>
                <option value="SCAN">SCAN (Elevator)</option>
                <option value="C-SCAN">C-SCAN</option>
                <option value="FCFS">FCFS</option>
              </select>
            </label>
            <label>Initial Head: <input id="disk-head" type="number" min="0" max="199" value="53" style="width:76px;"></label>
            <label>Track Requests: <input id="disk-reqs" type="text" value="98, 183, 37, 122, 14, 124, 65, 67" style="width:260px;"></label>
            <button class="btn btn-primary" id="disk-run-btn">Simulate Disk Head</button>
            <button class="btn" id="disk-compare-btn">Compare All 6</button>
          </div>
        </div>
      `;
      ws.querySelector('#disk-run-btn')?.addEventListener('click', () => this.runDisk());
      ws.querySelector('#disk-compare-btn')?.addEventListener('click', () => this.compareDisk());
    }
  }

  private renderCpuTable(): void {
    const cards = this.root.querySelector('#cpu-process-cards');
    if (cards) {
      cards.innerHTML = this.cpuProcesses
        .map((p) => `<div class="visual-slot active"><strong>${p.id}</strong><br>Burst: ${p.burstTime}ms • P${p.priority}</div>`)
        .join('');
    }
    const tbody = this.root.querySelector('#cpu-proc-tbody');
    if (!tbody) return;
    tbody.innerHTML = this.cpuProcesses
      .map(
        (p, idx) => `
        <tr>
          <td>${p.id}</td>
          <td><input type="number" min="0" value="${p.arrivalTime}" data-idx="${idx}" data-field="arrivalTime" style="width:76px;"></td>
          <td><input type="number" min="1" value="${p.burstTime}" data-idx="${idx}" data-field="burstTime" style="width:76px;"></td>
          <td><input type="number" min="1" value="${p.priority}" data-idx="${idx}" data-field="priority" style="width:76px;"></td>
          <td><button class="btn btn-danger" data-del="${idx}">Remove</button></td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.dataset.idx);
        const field = inp.dataset.field as 'arrivalTime' | 'burstTime' | 'priority';
        this.cpuProcesses[idx][field] = Math.max(field === 'arrivalTime' ? 0 : 1, Number(inp.value) || 0);
        this.renderCpuTable();
      });
    });
    tbody.querySelectorAll<HTMLButtonElement>('button[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cpuProcesses.splice(Number(btn.dataset.del), 1);
        this.renderCpuTable();
      });
    });
  }

  private runCpu(): void {
    const algo = (this.root.querySelector('#cpu-algo') as HTMLSelectElement).value as SchedulingAlgorithm;
    const quantum = Number((this.root.querySelector('#cpu-quantum') as HTMLInputElement).value) || 2;
    const result = this.cpuSim.run({ algorithm: algo, processes: this.cpuProcesses, timeQuantum: quantum });
    this.recordAndRender(result);

    const passed = algo === 'SJF' && Math.abs(result.metrics.avgWaitingTime - 3) < 0.01;
    this.eventBus.emit('simulation:completed', {
      simulationType: 'cpu_scheduling',
      algorithm: algo,
      passed,
      metrics: { avgWaitingTime: result.metrics.avgWaitingTime }
    });

    if (this.missionContext) {
      if (passed) {
        this.gameState.completeObjective('os_mission_cpu', 'cpu_verify_sim');
        this.gameState.recordMissionAttempt('os_mission_cpu', true, 0);
        this.audio.play('confirmation');
      } else {
        this.gameState.recordMissionAttempt('os_mission_cpu', false, 0);
        this.audio.play('error');
      }
    }
  }

  private compareCpuPolicies(): void {
    const policies: SchedulingAlgorithm[] = ['FCFS', 'SJF', 'SRTF', 'PRIORITY', 'RR'];
    const rows = policies.map((p) => {
      const r = this.cpuSim.run({ algorithm: p, processes: this.cpuProcesses, timeQuantum: 2 });
      return `<tr><td>${p}</td><td>${r.metrics.avgWaitingTime.toFixed(2)} ms</td><td>${r.metrics.avgTurnaroundTime.toFixed(2)} ms</td><td>${r.metrics.cpuUtilizationPercent}%</td></tr>`;
    });
    this.renderCustomHtml(`
      <div class="lab-section">
        <div class="lab-section-title">Policy Comparison Results</div>
        <table><thead><tr><th>Policy</th><th>Avg Waiting</th><th>Avg Turnaround</th><th>CPU Utilization</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      </div>
    `);
  }

  private runDeadlock(unsafePreset: boolean): void {
    const mode = (this.root.querySelector('#dl-mode') as HTMLSelectElement).value as 'bankers' | 'wait_for_graph';
    const availStr = (this.root.querySelector('#dl-avail') as HTMLInputElement).value;
    const available = unsafePreset
      ? [0, 0, 0]
      : availStr.split(',').map((s) => Math.max(0, Number(s.trim()) || 0));

    const result = this.deadlockSim.run({
      mode: unsafePreset ? 'wait_for_graph' : mode,
      available: available.length >= 3 ? available.slice(0, 3) : [3, 3, 2],
      processes: [
        { id: 'P0', allocation: [0, 1, 0], max: [7, 5, 3], progressPercent: 85, priority: 2 },
        { id: 'P1', allocation: [2, 0, 0], max: [3, 2, 2], progressPercent: 10, priority: 4 },
        { id: 'P2', allocation: [3, 0, 2], max: [9, 0, 2], progressPercent: 70, priority: 3 },
        { id: 'P3', allocation: [2, 1, 1], max: [2, 2, 2], progressPercent: 40, priority: 1 }
      ],
      waitForEdges: unsafePreset
        ? [
            { from: 'P0', to: 'P1', resource: 'R_B' },
            { from: 'P1', to: 'P2', resource: 'R_C' },
            { from: 'P2', to: 'P0', resource: 'R_A' }
          ]
        : []
    });
    this.recordAndRender(result);

    const passed = result.metrics.isSafe === 1;
    if (this.missionContext) {
      if (passed) {
        this.gameState.completeObjective('os_mission_deadlock', 'dl_verify_banker');
        this.gameState.recordMissionAttempt('os_mission_deadlock', true, 0);
        this.audio.play('confirmation');
      } else {
        this.gameState.recordMissionAttempt('os_mission_deadlock', false, 0);
        this.audio.play('error');
      }
    }
  }

  private runMemory(): void {
    const algo = (this.root.querySelector('#mem-algo') as HTMLSelectElement).value as PageReplacementAlgorithm;
    const frames = Number((this.root.querySelector('#mem-frames') as HTMLInputElement).value) || 3;
    const tlb = Number((this.root.querySelector('#mem-tlb') as HTMLInputElement).value) || 2;
    const refs = (this.root.querySelector('#mem-refs') as HTMLInputElement).value
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const result = this.memorySim.run({
      algorithm: algo,
      frameCount: frames,
      tlbCapacity: tlb,
      referenceString: refs
    });
    this.recordAndRender(result);

    const passed = result.metrics.pageFaults > 0 && result.metrics.hitRatioPercent >= 20;
    if (this.missionContext && passed) {
      this.gameState.completeObjective('os_mission_memory', 'mem_verify_lru');
      this.gameState.recordMissionAttempt('os_mission_memory', true, 0);
      this.audio.play('confirmation');
    }
  }

  private compareMemory(): void {
    const frames = Number((this.root.querySelector('#mem-frames') as HTMLInputElement).value) || 3;
    const refs = (this.root.querySelector('#mem-refs') as HTMLInputElement).value
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const algos: PageReplacementAlgorithm[] = ['FIFO', 'LRU', 'OPTIMAL'];
    const rows = algos.map((a) => {
      const r = this.memorySim.run({ algorithm: a, frameCount: frames, referenceString: refs });
      return `<tr><td>${a}</td><td>${r.metrics.pageHits}</td><td>${r.metrics.pageFaults}</td><td>${r.metrics.evictions}</td><td>${r.metrics.hitRatioPercent}%</td></tr>`;
    });
    this.renderCustomHtml(`
      <div class="lab-section">
        <div class="lab-section-title">Page Replacement Comparison (${frames} Physical Frames)</div>
        <table><thead><tr><th>Algorithm</th><th>Hits</th><th>Faults</th><th>Evictions</th><th>Hit Ratio</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      </div>
    `);
  }

  private runSync(): void {
    const scenario = (this.root.querySelector('#sync-scenario') as HTMLSelectElement).value as SynchronizationScenario;
    const steps = Number((this.root.querySelector('#sync-steps') as HTMLInputElement).value) || 10;
    const result = this.syncSim.run({ scenario, steps });
    this.recordAndRender(result);

    const passed = result.metrics.raceErrors === 0 && result.metrics.deadlocked === 0;
    if (this.missionContext) {
      if (passed) {
        this.gameState.completeObjective('os_mission_sync', 'sync_verify_sim');
        this.gameState.recordMissionAttempt('os_mission_sync', true, 0);
        this.audio.play('confirmation');
      } else {
        this.gameState.recordMissionAttempt('os_mission_sync', false, 0);
        this.audio.play('error');
      }
    }
  }

  private renderFsOps(): void {
    const el = this.root.querySelector('#fs-ops-preview');
    if (!el) return;
    el.innerHTML = this.fsOps.map((o, i) => `${i + 1}. ${o.op.toUpperCase()} ${o.path} ${o.targetPath ?? ''}`).join(' &nbsp;|&nbsp; ');
  }

  private runFileSystem(): void {
    const strategy = (this.root.querySelector('#fs-strategy') as HTMLSelectElement).value as AllocationStrategy;
    const totalBlocks = Number((this.root.querySelector('#fs-blocks') as HTMLInputElement).value) || 16;
    const result = this.fsSim.run({ strategy, totalBlocks, operations: this.fsOps });
    this.recordAndRender(result);

    if (this.missionContext && result.metrics.failedOperations === 0) {
      this.gameState.completeObjective('os_mission_filesystem', 'fs_verify_alloc');
      this.gameState.recordMissionAttempt('os_mission_filesystem', true, 0);
      this.audio.play('confirmation');
    }
  }

  private runDisk(): void {
    const algo = (this.root.querySelector('#disk-algo') as HTMLSelectElement).value as DiskAlgorithm;
    const head = Number((this.root.querySelector('#disk-head') as HTMLInputElement).value) || 53;
    const reqs = (this.root.querySelector('#disk-reqs') as HTMLInputElement).value
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const result = this.diskSim.run({ algorithm: algo, initialHead: head, requests: reqs });
    this.recordAndRender(result);

    const passed = result.metrics.totalHeadMovement < 260;
    if (this.missionContext) {
      if (passed) {
        this.gameState.completeObjective('os_mission_disk', 'disk_verify_sim');
        this.gameState.recordMissionAttempt('os_mission_disk', true, 0);
        this.audio.play('confirmation');
      } else {
        this.gameState.recordMissionAttempt('os_mission_disk', false, 0);
        this.audio.play('error');
      }
    }
  }

  private compareDisk(): void {
    const head = Number((this.root.querySelector('#disk-head') as HTMLInputElement).value) || 53;
    const reqs = (this.root.querySelector('#disk-reqs') as HTMLInputElement).value
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    const algos: DiskAlgorithm[] = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];
    const rows = algos.map((a) => {
      const r = this.diskSim.run({ algorithm: a, initialHead: head, requests: reqs });
      return `<tr><td>${a}</td><td>${r.metrics.totalHeadMovement}</td><td>${r.metrics.averageSeekLength}</td><td>${r.metrics.sequenceText}</td></tr>`;
    });
    this.renderCustomHtml(`
      <div class="lab-section">
        <div class="lab-section-title">Disk Scheduling Comparison</div>
        <table><thead><tr><th>Policy</th><th>Total Head Movement</th><th>Avg Seek</th><th>Track Sequence</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      </div>
    `);
  }

  private recordAndRender<TState, TMetrics extends Record<string, unknown>>(
    result: SimulationEngineResult<TState, TMetrics>
  ): void {
    this.stopPlayback();
    this.lastResult = result as SimulationEngineResult<unknown, Record<string, unknown>>;
    this.stepCursor = Math.max(0, result.events.length - 1);
    this.gameState.addSimulationHistory({
      topic: result.simulationType,
      algorithm: result.algorithm,
      summary: result.explanation,
      metrics: Object.fromEntries(
        Object.entries(result.metrics).filter(([, v]) => typeof v === 'number' || typeof v === 'string')
      ) as Record<string, number | string>
    });
    this.renderResultView();
  }

  private renderDomainVisualizer(): string {
    if (!this.lastResult) return '';
    const r = this.lastResult;
    const evState = r.events[this.stepCursor]?.state ?? r.finalState;

    if (r.simulationType === 'cpu_scheduling') {
      const st = evState as CpuSchedulerState;
      return `
        <div class="visual-row" style="margin-bottom:10px;">
          <div class="visual-slot active"><strong>Running CPU</strong><br>${st.runningProcess ?? 'IDLE'}</div>
          <div class="visual-slot"><strong>Ready Queue</strong><br>${st.readyQueue.join(', ') || 'Empty'}</div>
          <div class="visual-slot hit"><strong>Completed</strong><br>${st.completed.join(', ') || 'None'}</div>
        </div>
        <div class="gantt-bar">
          ${(st.gantt ?? []).map((g) => `<div class="gantt-seg ${g.processId === 'IDLE' ? 'idle' : ''}">${g.processId} [${g.start}-${g.end}ms]</div>`).join('')}
        </div>
      `;
    }

    if (r.simulationType === 'memory_management') {
      const st = evState as MemoryState;
      const lastStep = st.timeline[st.timeline.length - 1];
      const tr = st.addressTranslation;
      return `
        <div class="visual-row" style="margin-bottom:10px;">
          ${st.frames.map((f, i) => `<div class="visual-slot ${f !== null ? 'active' : ''}"><strong>RAM Frame ${i}</strong><br>${f !== null ? `Page ${f}` : 'Empty'}</div>`).join('')}
          <div class="visual-slot"><strong>TLB Cache</strong><br>${st.tlb.map((p) => `P${p}`).join(', ') || 'Empty'}</div>
          ${lastStep ? `<div class="visual-slot ${lastStep.hit ? 'hit' : 'fault'}"><strong>Last Ref: Page ${lastStep.reference}</strong><br>${lastStep.hit ? 'HIT' : `PAGE FAULT${lastStep.evicted !== null ? ` (Evicted ${lastStep.evicted})` : ''}`}</div>` : ''}
        </div>
        <div class="visual-slot" style="text-align:left;">
          <strong>Address Translation:</strong> VA ${tr.virtualAddress} -> Page #${tr.pageNumber} + Offset ${tr.offset} -> ${tr.frameNumber !== null ? `Frame ${tr.frameNumber} -> PA ${tr.physicalAddress}` : 'Not resident in RAM'}
        </div>
      `;
    }

    if (r.simulationType === 'deadlock') {
      const st = evState as DeadlockState;
      const hasCycle = st.deadlockedCycles.length > 0;
      const cycleStroke = hasCycle ? '#ef4444' : '#22c55e';
      return `
        <div class="visual-row" style="margin-bottom:12px;">
          <div class="visual-slot ${st.safe ? 'hit' : 'fault'}"><strong>System State</strong><br>${st.safe ? 'SAFE' : 'UNSAFE / DEADLOCK'}</div>
          <div class="visual-slot"><strong>Safe Sequence</strong><br>${st.safeSequence.join(' → ') || 'None'}</div>
          <div class="visual-slot ${hasCycle ? 'fault' : 'hit'}"><strong>Circular Wait</strong><br>${hasCycle ? st.deadlockedCycles.map((c) => c.join('→')).join('; ') : 'No Cycle'}</div>
        </div>
        <div style="background:#070b14;border:1px solid var(--border);border-radius:8px;padding:10px;">
          <svg width="100%" height="145" viewBox="0 0 520 145">
            <defs>
              <marker id="dl-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="${cycleStroke}" />
              </marker>
            </defs>
            <circle cx="90" cy="40" r="22" fill="#1e293b" stroke="${cycleStroke}" stroke-width="2" />
            <text x="90" y="45" text-anchor="middle" fill="#fff" font-size="13" font-family="JetBrains Mono">P0</text>
            <rect x="195" y="22" width="44" height="34" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
            <text x="217" y="44" text-anchor="middle" fill="#38bdf8" font-size="12" font-family="JetBrains Mono">R_B</text>
            <circle cx="340" cy="40" r="22" fill="#1e293b" stroke="${cycleStroke}" stroke-width="2" />
            <text x="340" y="45" text-anchor="middle" fill="#fff" font-size="13" font-family="JetBrains Mono">P1</text>
            <rect x="425" y="58" width="44" height="34" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
            <text x="447" y="80" text-anchor="middle" fill="#38bdf8" font-size="12" font-family="JetBrains Mono">R_C</text>
            <circle cx="217" cy="112" r="22" fill="#1e293b" stroke="${cycleStroke}" stroke-width="2" />
            <text x="217" y="117" text-anchor="middle" fill="#fff" font-size="13" font-family="JetBrains Mono">P2</text>
            <rect x="68" y="95" width="44" height="34" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
            <text x="90" y="117" text-anchor="middle" fill="#38bdf8" font-size="12" font-family="JetBrains Mono">R_A</text>
            <line x1="112" y1="40" x2="191" y2="40" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
            <line x1="239" y1="40" x2="314" y2="40" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
            <line x1="360" y1="50" x2="421" y2="70" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
            <line x1="425" y1="82" x2="243" y2="112" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
            <line x1="195" y1="112" x2="116" y2="112" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
            <line x1="90" y1="95" x2="90" y2="66" stroke="${cycleStroke}" stroke-width="2" marker-end="url(#dl-arrow)" />
          </svg>
        </div>
      `;
    }

    if (r.simulationType === 'synchronization') {
      const st = evState as SynchronizationState;
      return `
        <div class="visual-row">
          <div class="visual-slot active"><strong>Mutex Owner</strong><br>${st.mutexOwner ?? 'Unlocked'}</div>
          <div class="visual-slot"><strong>Semaphore</strong><br>${st.semaphoreValue}</div>
          <div class="visual-slot ${st.raceErrors > 0 ? 'fault' : 'hit'}"><strong>Shared Counter</strong><br>${st.sharedCounter} / ${st.expectedCounter} (Errors: ${st.raceErrors})</div>
          <div class="visual-slot"><strong>Buffer</strong><br>${st.bufferItems} / ${st.bufferCapacity}</div>
        </div>
      `;
    }

    if (r.simulationType === 'file_system') {
      const st = evState as FileSystemState;
      return `
        <div style="margin-bottom:10px;">
          <table>
            <thead><tr><th>Path</th><th>Type</th><th>Inode</th><th>Permissions</th><th>Blocks</th></tr></thead>
            <tbody>
              ${st.files.map((f) => `<tr><td>${f.path}</td><td>${f.type}</td><td>#${f.inode}</td><td>${f.permissions}</td><td>[${f.blocks.join(', ')}]</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="visual-row">
          ${st.blockMap.map((owner, idx) => `<div class="visual-slot ${owner ? 'active' : ''}" style="min-width:74px;padding:6px;">B${idx}<br><span style="font-size:11px;">${owner ? owner.split('/').pop() : 'free'}</span></div>`).join('')}
        </div>
      `;
    }

    const st = evState as DiskState;
    const headPct = Math.min(100, Math.max(0, (st.currentHead / 199) * 100));
    return `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:13px;">
          <span>Cylinder 0</span><span>Disk Head: <strong>${st.currentHead}</strong></span><span>Cylinder 199</span>
        </div>
        <div style="position:relative;height:18px;background:#070b14;border:1px solid var(--border);border-radius:999px;margin:8px 0;">
          <div style="position:absolute;left:${headPct}%;top:-3px;width:14px;height:22px;background:var(--accent);border-radius:4px;transform:translateX(-50%);"></div>
        </div>
        <div style="font-family:var(--font-mono);font-size:14px;">Served Order: ${st.sequence.join(' → ')}</div>
      </div>
    `;
  }

  private renderResultView(): void {
    if (!this.lastResult) return;
    const r = this.lastResult;
    const scalarMetrics = Object.entries(r.metrics)
      .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
      .map(([k, v]) => `<div class="tag">${k}: <strong>${v}</strong></div>`)
      .join(' ');

    const activeEvent = r.events[this.stepCursor];
    const eventsHtml = r.events
      .map(
        (ev, idx) =>
          `<div style="padding:4px 8px;border-radius:4px;${idx === this.stepCursor ? 'background:rgba(56,189,248,0.18);color:#fff;' : 'color:var(--muted);'}">[Step ${ev.stepIndex + 1}] ${ev.description}</div>`
      )
      .join('');

    this.renderCustomHtml(`
      <div class="lab-section">
        <div class="lab-section-title">3. Live Visualization & 4. Step Playback</div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <span class="tag ok">${r.algorithm}</span>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="sim-step-reset">Reset Step</button>
            <button class="btn" id="sim-step-next">Step Forward</button>
            <button class="btn btn-primary" id="sim-step-play">${this.playTimer ? 'Pause' : 'Play Timeline'}</button>
          </div>
        </div>
        ${this.renderDomainVisualizer()}
        ${activeEvent ? `<div class="tag ok" style="margin-top:8px;">Active Step ${this.stepCursor + 1}/${r.events.length}: ${activeEvent.description}</div>` : ''}
      </div>

      <div class="lab-section">
        <div class="lab-section-title">5. Results & Metrics</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">${scalarMetrics}</div>
      </div>

      <div class="lab-section">
        <div class="lab-section-title">6. Explanation & Step Trace</div>
        <p style="margin-bottom:10px;">${r.explanation}</p>
        <details>
          <summary style="cursor:pointer;color:var(--accent);font-weight:600;">Expand Full Execution Trace (${r.events.length} steps)</summary>
          <div style="max-height:170px;overflow-y:auto;font-family:var(--font-mono);font-size:13px;background:#070b14;padding:10px;border-radius:6px;border:1px solid var(--border);margin-top:8px;">
            ${eventsHtml || 'No discrete step events.'}
          </div>
        </details>
      </div>
    `);

    const out = this.root.querySelector('#lab-output')!;
    out.querySelector('#sim-step-reset')?.addEventListener('click', () => {
      this.stopPlayback();
      this.stepCursor = 0;
      this.renderResultView();
    });
    out.querySelector('#sim-step-next')?.addEventListener('click', () => {
      this.stopPlayback();
      this.stepCursor = Math.min(r.events.length - 1, this.stepCursor + 1);
      this.renderResultView();
    });
    out.querySelector('#sim-step-play')?.addEventListener('click', () => {
      if (this.playTimer !== null) {
        this.stopPlayback();
        this.renderResultView();
        return;
      }
      this.stepCursor = 0;
      this.renderResultView();
      this.playTimer = window.setInterval(() => {
        if (this.stepCursor >= r.events.length - 1) {
          this.stopPlayback();
          this.renderResultView();
          return;
        }
        this.stepCursor++;
        this.renderResultView();
      }, 550);
    });
  }

  private renderCustomHtml(html: string): void {
    const out = this.root.querySelector('#lab-output');
    if (out) out.innerHTML = html;
  }

  private exportResults(): void {
    if (!this.lastResult) return;
    const blob = new Blob([JSON.stringify(this.lastResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `osquest-${this.lastResult.simulationType}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
