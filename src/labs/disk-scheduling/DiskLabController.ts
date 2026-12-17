import * as THREE from 'three';
import { DiskAlgorithm, DiskSchedulingSimulation, DiskState } from '../../simulations/disk/DiskSchedulingSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface DiskLabRig {
  platter: THREE.Object3D;
  armPivot: THREE.Group;
  requestPins: Array<{ cylinder: number; mat: THREE.MeshStandardMaterial }>;
  wallMat: THREE.MeshBasicMaterial;
}

/**
 * Interactive 3D Disk Scheduling Lab Controller.
 * Animates the articulated actuator arm across exact cylinder radii (0..199)
 * and lights served request pins on the rotating platter.
 */
export class DiskLabController implements ILabController {
  public readonly labId = 'disk' as const;
  private readonly sim = new DiskSchedulingSimulation();

  private algorithm: DiskAlgorithm = 'SSTF';
  private readonly requests = [98, 183, 37, 122, 14, 124, 65, 67];
  private result: SimulationEngineResult<DiskState, ReturnType<DiskSchedulingSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private targetArmAngle = -0.2;
  private canvas: HTMLCanvasElement;
  private texture: THREE.CanvasTexture;

  constructor(
    private readonly rig: DiskLabRig,
    private readonly onValidatedOptimal?: () => void
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rig.wallMat.map = this.texture;
    this.rig.wallMat.needsUpdate = true;

    this.result = this.sim.run({ algorithm: this.algorithm, initialHead: 53, requests: this.requests });
    this.applyState();
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.algorithm = option as DiskAlgorithm;
    this.result = this.sim.run({ algorithm: this.algorithm, initialHead: 53, requests: this.requests });
    this.stepIndex = 0;
    this.timerAccum = 0;
    this.playing = true;
    this.applyState();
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
    if (this.result.metrics.totalHeadMovement < 260 && this.stepIndex >= this.result.events.length - 1) {
      this.onValidatedOptimal?.();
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
      labId: 'disk',
      title: 'Disk Scheduling Platter & Actuator',
      options: [
        { value: 'SSTF', label: 'SSTF (Shortest Seek First — 236 cyl)' },
        { value: 'LOOK', label: 'LOOK (Elevator — 299 cyl)' },
        { value: 'C-LOOK', label: 'C-LOOK (322 cyl)' },
        { value: 'SCAN', label: 'SCAN (331 cyl)' },
        { value: 'C-SCAN', label: 'C-SCAN (382 cyl)' },
        { value: 'FCFS', label: 'FCFS (640 cyl)' }
      ],
      selectedOption: this.algorithm,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `Total Seek: ${m.totalHeadMovement} cylinders | Avg: ${m.averageSeekLength}`,
      theoryShort:
        'Minimizing radial head travel cuts seek time. Compare FCFS (640 cylinders) vs SSTF (236 cylinders) on the animated platter.'
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
    // Smoothly sweep disk actuator arm toward current track angle
    this.rig.armPivot.rotation.y = THREE.MathUtils.lerp(
      this.rig.armPivot.rotation.y,
      this.targetArmAngle,
      1 - Math.exp(-10 * dt)
    );

    if (!this.playing) return;

    this.rig.platter.rotation.y += dt * 3.2 * this.speed;
    this.timerAccum += dt * this.speed;
    if (this.timerAccum >= 0.8) {
      this.timerAccum = 0;
      if (this.stepIndex < this.result.events.length - 1) {
        this.stepIndex++;
        this.applyState();
        onTickSnapshot?.(this.getSnapshot());
        if (this.stepIndex >= this.result.events.length - 1) {
          this.playing = false;
          if (this.result.metrics.totalHeadMovement < 260) this.onValidatedOptimal?.();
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
    const ratio = THREE.MathUtils.clamp(st.currentHead / 199, 0, 1);
    this.targetArmAngle = -0.35 + ratio * 0.7;

    for (const pin of this.rig.requestPins) {
      const served = st.sequence.includes(pin.cylinder);
      pin.mat.color.setHex(served ? 0x22c55e : 0xf43f5e);
      pin.mat.emissive.setHex(served ? 0x16a34a : 0xbe123c);
    }
    this.drawWall(st);
  }

  private drawWall(st: DiskState): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`DISK SCHEDULING // ${this.algorithm}`, 28, 52);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px monospace';
    ctx.fillText(`Current Head: Cylinder ${st.currentHead}   Total Seek: ${this.result.metrics.totalHeadMovement}`, 28, 110);
    ctx.font = '20px monospace';
    ctx.fillText(`Served Order: ${st.sequence.join(' -> ')}`, 28, 162);

    // Visual track ruler 0..199
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, 220, 968, 28);
    const hx = 28 + (st.currentHead / 199) * 968;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(hx - 6, 212, 12, 44);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('0', 28, 280);
    ctx.fillText('199', 955, 280);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
