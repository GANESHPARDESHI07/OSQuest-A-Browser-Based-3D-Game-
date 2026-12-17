import * as THREE from 'three';
import { DeadlockSimulation, DeadlockState } from '../../simulations/deadlock/DeadlockSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface DeadlockLabRig {
  beams: THREE.Mesh[];
  valveWheel: THREE.Group;
  valveIndicator: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshBasicMaterial;
}

/**
 * Interactive 3D Deadlock & Banker's Algorithm Lab Controller.
 */
export class DeadlockLabController implements ILabController {
  public readonly labId = 'deadlock' as const;
  private readonly sim = new DeadlockSimulation();

  private modeOption = 'bankers_safe';
  private result: SimulationEngineResult<DeadlockState, ReturnType<DeadlockSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private canvas: HTMLCanvasElement;
  private texture: THREE.CanvasTexture;

  constructor(
    private readonly rig: DeadlockLabRig,
    private readonly onValidatedSafe?: () => void
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rig.wallMat.map = this.texture;
    this.rig.wallMat.needsUpdate = true;

    this.result = this.runMode(this.modeOption);
    this.applyState();
  }

  private runMode(opt: string) {
    const isCycle = opt === 'circular_deadlock';
    return this.sim.run({
      mode: isCycle ? 'wait_for_graph' : 'bankers',
      available: isCycle ? [0, 0, 0] : [3, 3, 2],
      processes: [
        { id: 'P0', allocation: [0, 1, 0], max: [7, 5, 3], progressPercent: 85, priority: 2 },
        { id: 'P1', allocation: [2, 0, 0], max: [3, 2, 2], progressPercent: 10, priority: 4 },
        { id: 'P2', allocation: [3, 0, 2], max: [9, 0, 2], progressPercent: 70, priority: 3 },
        { id: 'P3', allocation: [2, 1, 1], max: [2, 2, 2], progressPercent: 40, priority: 1 }
      ],
      waitForEdges: isCycle
        ? [
            { from: 'P0', to: 'P1', resource: 'R_B' },
            { from: 'P1', to: 'P2', resource: 'R_C' },
            { from: 'P2', to: 'P0', resource: 'R_A' }
          ]
        : []
    });
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.modeOption = option;
    this.result = this.runMode(option);
    this.stepIndex = 0;
    this.timerAccum = 0;
    this.playing = true;
    this.applyState();
    if (this.result.metrics.isSafe === 1) this.onValidatedSafe?.();
    return this.getSnapshot();
  }

  play(): LabPlaybackSnapshot {
    if (this.stepIndex >= this.result.events.length - 1) this.stepIndex = 0;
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
    this.applyState();
    if (this.result.metrics.isSafe === 1 && this.stepIndex >= this.result.events.length - 1) {
      this.onValidatedSafe?.();
    }
    return this.getSnapshot();
  }

  stepBackward(): LabPlaybackSnapshot {
    this.playing = false;
    this.stepIndex = Math.max(0, this.stepIndex - 1);
    this.applyState();
    return this.getSnapshot();
  }

  reset(): LabPlaybackSnapshot {
    this.playing = false;
    this.stepIndex = 0;
    this.timerAccum = 0;
    this.applyState();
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
      labId: 'deadlock',
      title: 'Deadlock & Resource Lab',
      options: [
        { value: 'bankers_safe', label: "Banker's Algorithm (Safe State)" },
        { value: 'circular_deadlock', label: 'Circular Wait (Deadlocked Cycle)' }
      ],
      selectedOption: this.modeOption,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `${m.isSafe === 1 ? 'SAFE' : 'DEADLOCK'} | Sequence: ${m.safeSequenceText}`,
      theoryShort:
        "Break Circular Wait or verify Need <= Available with Banker's Algorithm so every process finishes without stalling."
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
    if (!this.playing) return;
    this.rig.valveWheel.rotation.y += dt * 2.2 * this.speed;
    this.timerAccum += dt * this.speed;
    if (this.timerAccum >= 1.0) {
      this.timerAccum = 0;
      if (this.stepIndex < this.result.events.length - 1) {
        this.stepIndex++;
        this.applyState();
        onTickSnapshot?.(this.getSnapshot());
        if (this.stepIndex >= this.result.events.length - 1) {
          this.playing = false;
          if (this.result.metrics.isSafe === 1) this.onValidatedSafe?.();
          onTickSnapshot?.(this.getSnapshot());
        }
      } else {
        this.playing = false;
        onTickSnapshot?.(this.getSnapshot());
      }
    }
  }

  private applyState(): void {
    const st = this.result.events[this.stepIndex]?.state ?? this.result.finalState;
    const deadlocked = !st.safe || st.deadlockedCycles.length > 0;
    const hex = deadlocked ? 0xef4444 : 0x22c55e;
    this.rig.valveIndicator.color.setHex(hex);
    this.rig.valveIndicator.emissive.setHex(hex);
    for (const b of this.rig.beams) {
      const m = b.material as THREE.MeshStandardMaterial;
      m.color.setHex(hex);
      m.emissive.setHex(hex);
    }
    this.drawWall(st, deadlocked);
  }

  private drawWall(st: DeadlockState, deadlocked: boolean): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = deadlocked ? '#ef4444' : '#22c55e';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = deadlocked ? '#fca5a5' : '#86efac';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(
      deadlocked ? 'DEADLOCK DETECTED // CIRCULAR WAIT' : "BANKER'S SAFE STATE VERIFIED",
      28,
      54
    );

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px monospace';
    ctx.fillText(`Safe Sequence: ${st.safeSequence.join(' -> ') || 'NONE (UNSAFE)'}`, 28, 106);
    ctx.fillText(
      `Coffman: Mutex=${st.coffmanConditions.mutualExclusion}  Hold&Wait=${st.coffmanConditions.holdAndWait}  Circular=${st.coffmanConditions.circularWait}`,
      28,
      152
    );
    const ev = this.result.events[this.stepIndex];
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(ev ? ev.description.slice(0, 68) : this.result.explanation.slice(0, 68), 28, 224);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Victim Analysis: ${String(this.result.metrics.recommendedVictim)}`, 28, 290);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
