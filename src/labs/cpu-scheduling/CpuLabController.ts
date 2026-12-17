import * as THREE from 'three';
import {
  CpuSchedulerSimulation,
  CpuSchedulerState,
  ProcessSpec,
  SchedulingAlgorithm
} from '../../simulations/scheduling/CpuSchedulerSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface CpuCapsuleBinding {
  id: string;
  mesh: THREE.Object3D;
  targetPos: THREE.Vector3;
  readyPos: THREE.Vector3;
  waitingPos: THREE.Vector3;
  cpuPos: THREE.Vector3;
  donePos: THREE.Vector3;
}

export interface CpuLabRig {
  fanRotor: THREE.Group;
  coreGlow: THREE.MeshStandardMaterial;
  contextFlashMat: THREE.MeshStandardMaterial;
  ganttWallMat: THREE.MeshBasicMaterial;
  capsules: Map<string, CpuCapsuleBinding>;
}

/**
 * Reference 3D Laboratory Controller for CPU Scheduling.
 * Consumes validated CpuSchedulerSimulation results and animates Process Capsules
 * across Ready Queue -> CPU Execution Chamber -> Waiting/Preempted Bay -> Completed Bay,
 * while updating a live 3D Gantt Wall Monitor inside the laboratory.
 */
export class CpuLabController implements ILabController {
  public readonly labId = 'cpu' as const;
  private readonly sim = new CpuSchedulerSimulation();

  private algorithm: SchedulingAlgorithm = 'SJF';
  private timeQuantum = 2;
  private processes: ProcessSpec[] = [
    { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
    { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
    { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
    { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
  ];

  private result: SimulationEngineResult<CpuSchedulerState, ReturnType<CpuSchedulerSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private contextFlashTimer = 0;
  private lastRunningPid: string | null = null;
  private ganttCanvas: HTMLCanvasElement;
  private ganttTexture: THREE.CanvasTexture;

  constructor(
    private readonly rig: CpuLabRig,
    private readonly onValidatedRun?: (
      algorithm: SchedulingAlgorithm,
      avgWait: number,
      isOptimalSjf: boolean
    ) => void
  ) {
    this.ganttCanvas = document.createElement('canvas');
    this.ganttCanvas.width = 1024;
    this.ganttCanvas.height = 384;
    this.ganttTexture = new THREE.CanvasTexture(this.ganttCanvas);
    this.ganttTexture.colorSpace = THREE.SRGBColorSpace;
    this.rig.ganttWallMat.map = this.ganttTexture;
    this.rig.ganttWallMat.needsUpdate = true;

    this.result = this.sim.run({
      algorithm: this.algorithm,
      processes: this.processes,
      timeQuantum: this.timeQuantum
    });
    this.applyStepState();
  }

  setWorkload(processes: ProcessSpec[], algorithm?: SchedulingAlgorithm, quantum?: number): LabPlaybackSnapshot {
    this.processes = processes.map((p) => ({ ...p }));
    if (algorithm) this.algorithm = algorithm;
    if (quantum) this.timeQuantum = quantum;
    return this.selectOption(this.algorithm);
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.algorithm = option as SchedulingAlgorithm;
    this.result = this.sim.run({
      algorithm: this.algorithm,
      processes: this.processes,
      timeQuantum: this.timeQuantum
    });
    this.stepIndex = 0;
    this.timerAccum = 0;
    this.playing = true;
    this.lastRunningPid = null;
    this.applyStepState();
    this.notifyIfComplete();
    return this.getSnapshot();
  }

  play(): LabPlaybackSnapshot {
    if (this.stepIndex >= this.result.events.length - 1) {
      this.stepIndex = 0;
    }
    this.playing = true;
    return this.getSnapshot();
  }

  pause(): LabPlaybackSnapshot {
    this.playing = false;
    return this.getSnapshot();
  }

  togglePlay(): LabPlaybackSnapshot {
    return this.playing ? this.pause() : this.play();
  }

  stepForward(): LabPlaybackSnapshot {
    this.playing = false;
    this.stepIndex = Math.min(Math.max(0, this.result.events.length - 1), this.stepIndex + 1);
    this.applyStepState();
    this.notifyIfComplete();
    return this.getSnapshot();
  }

  stepBackward(): LabPlaybackSnapshot {
    this.playing = false;
    this.stepIndex = Math.max(0, this.stepIndex - 1);
    this.applyStepState();
    return this.getSnapshot();
  }

  reset(): LabPlaybackSnapshot {
    this.playing = false;
    this.stepIndex = 0;
    this.timerAccum = 0;
    this.lastRunningPid = null;
    this.applyStepState();
    return this.getSnapshot();
  }

  cycleSpeed(): LabPlaybackSnapshot {
    this.speed = this.speed === 0.5 ? 1 : this.speed === 1 ? 2 : 0.5;
    return this.getSnapshot();
  }

  getSnapshot(): LabPlaybackSnapshot {
    const m = this.result.metrics;
    const ev = this.result.events[this.stepIndex];
    return {
      labId: 'cpu',
      title: 'CPU Scheduling Workstation',
      options: [
        { value: 'SJF', label: 'SJF (Shortest Job First)' },
        { value: 'FCFS', label: 'FCFS (First-Come First-Served)' },
        { value: 'SRTF', label: 'SRTF (Preemptive)' },
        { value: 'PRIORITY', label: 'Priority Scheduling' },
        { value: 'RR', label: 'Round Robin (q=2ms)' }
      ],
      selectedOption: this.algorithm,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `Wait: ${m.avgWaitingTime.toFixed(2)} ms | TAT: ${m.avgTurnaroundTime.toFixed(2)} ms | Resp: ${m.avgResponseTime.toFixed(2)} ms | Util: ${m.cpuUtilizationPercent}%`,
      theoryShort:
        'Challenge: Compare FCFS, SJF, and Round Robin on the 3D CPU machine. Under SJF (P4->P2->P3->P1), average waiting time reaches the 3.00 ms theoretical minimum.'
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
    // Smoothly interpolate process capsules toward their simulation target positions
    const alpha = 1 - Math.exp(-8 * dt);
    for (const cap of this.rig.capsules.values()) {
      cap.mesh.position.lerp(cap.targetPos, alpha);
    }

    if (this.contextFlashTimer > 0) {
      this.contextFlashTimer = Math.max(0, this.contextFlashTimer - dt);
      this.rig.contextFlashMat.emissiveIntensity = 0.25 + this.contextFlashTimer * 2.0;
    }

    if (!this.playing) return;

    // Spin CPU cooling fan strictly while active simulation is playing
    this.rig.fanRotor.rotation.y += dt * 11 * this.speed;

    const period = this.algorithm === 'SRTF' ? 0.35 : 0.95;
    this.timerAccum += dt * this.speed;
    if (this.timerAccum >= period) {
      this.timerAccum = 0;
      if (this.stepIndex < this.result.events.length - 1) {
        this.stepIndex++;
        this.applyStepState();
        onTickSnapshot?.(this.getSnapshot());
        if (this.stepIndex >= this.result.events.length - 1) {
          this.playing = false;
          this.notifyIfComplete();
          onTickSnapshot?.(this.getSnapshot());
        }
      } else {
        this.playing = false;
        this.notifyIfComplete();
        onTickSnapshot?.(this.getSnapshot());
      }
    }
  }

  private applyStepState(): void {
    const state = this.result.events[this.stepIndex]?.state ?? this.result.finalState;

    // Trigger context-switch indicator when running process swaps
    if (this.lastRunningPid && state.runningProcess && this.lastRunningPid !== state.runningProcess) {
      this.contextFlashTimer = 0.45;
    }
    this.lastRunningPid = state.runningProcess;

    this.rig.coreGlow.emissive.setHex(state.runningProcess ? 0x22c55e : 0x0284c7);

    for (const [pid, cap] of this.rig.capsules.entries()) {
      if (state.runningProcess === pid) {
        cap.targetPos.copy(cap.cpuPos);
      } else if (state.completed.includes(pid)) {
        cap.targetPos.copy(cap.donePos);
      } else if (state.readyQueue.includes(pid)) {
        cap.targetPos.copy(cap.readyPos);
      } else {
        // Preempted / waiting bay
        cap.targetPos.copy(cap.waitingPos);
      }
    }

    this.drawGanttWall(state);
  }

  private drawGanttWall(state: CpuSchedulerState): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.ganttCanvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`CPU SCHEDULER GANTT WALL  //  POLICY: ${this.algorithm}`, 28, 52);

    const m = this.result.metrics;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px monospace';
    ctx.fillText(
      `Avg Wait: ${m.avgWaitingTime.toFixed(2)} ms   Avg TAT: ${m.avgTurnaroundTime.toFixed(2)} ms   Util: ${m.cpuUtilizationPercent}%`,
      28,
      92
    );

    const total = Math.max(1, this.result.metrics.totalTime);
    const barX = 28;
    const barY = 138;
    const barW = 968;
    const barH = 110;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, barY, barW, barH);

    const colors: Record<string, string> = {
      P1: '#ef4444',
      P2: '#22c55e',
      P3: '#eab308',
      P4: '#3b82f6',
      IDLE: '#475569'
    };

    for (const seg of state.gantt) {
      const sx = barX + (seg.start / total) * barW;
      const sw = Math.max(24, ((seg.end - seg.start) / total) * barW);
      ctx.fillStyle = colors[seg.processId] ?? '#0ea5e9';
      ctx.fillRect(sx + 2, barY + 6, sw - 4, barH - 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(seg.processId, sx + 8, barY + 52);
      ctx.font = '16px monospace';
      ctx.fillText(`${seg.start}-${seg.end}`, sx + 8, barY + 82);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '22px monospace';
    ctx.fillText(`Running: ${state.runningProcess ?? 'IDLE'}   Ready: [${state.readyQueue.join(', ')}]   Done: [${state.completed.join(', ')}]`, 28, 305);
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`Step ${this.stepIndex + 1} / ${Math.max(1, this.result.events.length)}   (Tip: Minimize Avg Waiting Time to 3.00 ms with SJF!)`, 28, 345);

    this.ganttTexture.needsUpdate = true;
  }

  private notifyIfComplete(): void {
    const isOptimalSjf =
      this.algorithm === 'SJF' && Math.abs(this.result.metrics.avgWaitingTime - 3) < 0.01;
    this.onValidatedRun?.(this.algorithm, this.result.metrics.avgWaitingTime, isOptimalSjf);
  }

  dispose(): void {
    this.ganttTexture.dispose();
  }
}
