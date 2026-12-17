import * as THREE from 'three';
import { MemoryManagementSimulation, MemoryState, PageReplacementAlgorithm } from '../../simulations/memory/MemoryManagementSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface MemoryStickBinding {
  page: number;
  mesh: THREE.Object3D;
  targetPos: THREE.Vector3;
  parkPos: THREE.Vector3;
}

export interface MemoryLabRig {
  slotPositions: THREE.Vector3[];
  sticks: Map<number, MemoryStickBinding>;
  faultBeacon: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshBasicMaterial;
}

/**
 * Interactive 3D Memory Management & Paging Lab Controller.
 */
export class MemoryLabController implements ILabController {
  public readonly labId = 'memory' as const;
  private readonly sim = new MemoryManagementSimulation();

  private algorithm: PageReplacementAlgorithm = 'LRU';
  private readonly referenceString = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3];
  private result: SimulationEngineResult<MemoryState, ReturnType<MemoryManagementSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private canvas: HTMLCanvasElement;
  private texture: THREE.CanvasTexture;

  constructor(
    private readonly rig: MemoryLabRig,
    private readonly onValidatedRun?: () => void
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rig.wallMat.map = this.texture;
    this.rig.wallMat.needsUpdate = true;

    this.result = this.runAlgo(this.algorithm);
    this.applyState();
  }

  private runAlgo(algo: PageReplacementAlgorithm) {
    return this.sim.run({
      algorithm: algo,
      frameCount: 3,
      tlbCapacity: 2,
      pageSizeBytes: 4096,
      referenceString: this.referenceString
    });
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.algorithm = option as PageReplacementAlgorithm;
    this.result = this.runAlgo(this.algorithm);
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
    if (this.stepIndex >= this.result.events.length - 1) this.onValidatedRun?.();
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
      labId: 'memory',
      title: 'Memory Management & Paging Rack',
      options: [
        { value: 'LRU', label: 'LRU (Least Recently Used)' },
        { value: 'FIFO', label: 'FIFO (First-In First-Out)' },
        { value: 'OPTIMAL', label: 'Optimal Page Replacement' }
      ],
      selectedOption: this.algorithm,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `Hits: ${m.pageHits} | Faults: ${m.pageFaults} | Evictions: ${m.evictions} | TLB Hits: ${m.tlbHits}`,
      theoryShort:
        'Virtual addresses translate via TLB -> Page Table -> Physical RAM Frame. Watch RAM DIMM modules swap on Page Faults.'
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
    const alpha = 1 - Math.exp(-8 * dt);
    for (const st of this.rig.sticks.values()) {
      st.mesh.position.lerp(st.targetPos, alpha);
    }

    if (!this.playing) return;
    this.timerAccum += dt * this.speed;
    if (this.timerAccum >= 0.9) {
      this.timerAccum = 0;
      if (this.stepIndex < this.result.events.length - 1) {
        this.stepIndex++;
        this.applyState();
        onTickSnapshot?.(this.getSnapshot());
        if (this.stepIndex >= this.result.events.length - 1) {
          this.playing = false;
          this.onValidatedRun?.();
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
    const last = st.timeline[st.timeline.length - 1];
    this.rig.faultBeacon.emissive.setHex(last ? (last.hit ? 0x22c55e : 0xef4444) : 0x38bdf8);

    for (const [page, stick] of this.rig.sticks.entries()) {
      const slotIdx = st.frames.indexOf(page);
      if (slotIdx !== -1 && this.rig.slotPositions[slotIdx]) {
        stick.targetPos.copy(this.rig.slotPositions[slotIdx]);
      } else {
        stick.targetPos.copy(stick.parkPos);
      }
    }
    this.drawWall(st);
  }

  private drawWall(st: MemoryState): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const last = st.timeline[st.timeline.length - 1];
    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`MMU & PAGE REPLACEMENT // ${this.algorithm}`, 28, 52);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px monospace';
    ctx.fillText(`RAM Frames: [ ${st.frames.map((f) => (f === null ? '--' : `P${f}`)).join(' | ')} ]`, 28, 110);
    ctx.fillText(`TLB Cache:  [ ${st.tlb.map((p) => `P${p}`).join(', ') || 'Empty'} ]`, 28, 152);

    ctx.fillStyle = last?.hit ? '#22c55e' : '#f87171';
    ctx.fillText(
      last ? `Ref Page ${last.reference}: ${last.hit ? 'HIT' : `PAGE FAULT (Evicted ${last.evicted ?? 'None'})`}` : 'Ready',
      28,
      208
    );

    const tr = st.addressTranslation;
    ctx.fillStyle = '#38bdf8';
    ctx.font = '21px monospace';
    ctx.fillText(
      `VA ${tr.virtualAddress} -> Page #${tr.pageNumber} + Offset ${tr.offset} -> ${tr.physicalAddress !== null ? `PA ${tr.physicalAddress} (Frame ${tr.frameNumber})` : 'Page Fault'}`,
      28,
      274
    );
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `Hits: ${this.result.metrics.pageHits}  Faults: ${this.result.metrics.pageFaults}  Hit Ratio: ${this.result.metrics.hitRatioPercent}%`,
      28,
      328
    );
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
