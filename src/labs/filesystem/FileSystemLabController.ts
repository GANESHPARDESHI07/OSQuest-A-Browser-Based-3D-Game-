import * as THREE from 'three';
import {
  AllocationStrategy,
  FileSystemSimulation,
  FileSystemState
} from '../../simulations/filesystem/FileSystemSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface FileSystemLabRig {
  blockMeshes: THREE.Mesh[];
  wallMat: THREE.MeshBasicMaterial;
}

/**
 * Interactive 3D File System Storage Lab Controller.
 */
export class FileSystemLabController implements ILabController {
  public readonly labId = 'filesystem' as const;
  private readonly sim = new FileSystemSimulation();

  private strategy: AllocationStrategy = 'indexed';
  private result: SimulationEngineResult<FileSystemState, ReturnType<FileSystemSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private canvas: HTMLCanvasElement;
  private texture: THREE.CanvasTexture;

  constructor(
    private readonly rig: FileSystemLabRig,
    private readonly onValidatedRun?: () => void
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rig.wallMat.map = this.texture;
    this.rig.wallMat.needsUpdate = true;

    this.result = this.runStrategy(this.strategy);
    this.applyState();
  }

  private runStrategy(strategy: AllocationStrategy) {
    return this.sim.run({
      strategy,
      totalBlocks: 16,
      operations: [
        { op: 'mkdir', path: '/os' },
        { op: 'create', path: '/os/boot.bin', sizeBlocks: 3, permissions: 'rwxr-xr-x' },
        { op: 'create', path: '/os/kernel.sys', sizeBlocks: 3, permissions: 'rw-r--r--' },
        { op: 'create', path: '/os/temp.log', sizeBlocks: 3, permissions: 'rw-r--r--' },
        { op: 'delete', path: '/os/boot.bin' },
        { op: 'delete', path: '/os/temp.log' },
        { op: 'create', path: '/os/image.dat', sizeBlocks: 4, permissions: 'rw-r--r--' }
      ]
    });
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.strategy = option as AllocationStrategy;
    this.result = this.runStrategy(this.strategy);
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
    if (this.result.metrics.failedOperations === 0 && this.stepIndex >= this.result.events.length - 1) {
      this.onValidatedRun?.();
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
      labId: 'filesystem',
      title: 'File System Block Storage Array',
      options: [
        { value: 'indexed', label: 'Indexed Allocation' },
        { value: 'linked', label: 'Linked Allocation' },
        { value: 'contiguous', label: 'Contiguous Allocation' }
      ],
      selectedOption: this.strategy,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `Used: ${m.usedBlocks}/16 blocks | Failed Ops: ${m.failedOperations} | Frags: ${m.fragmentationFragments}`,
      theoryShort:
        'Contiguous allocation fails under external fragmentation even when enough total free blocks exist; Indexed allocation solves this using an index block.'
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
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
          if (this.result.metrics.failedOperations === 0) this.onValidatedRun?.();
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
    this.rig.blockMeshes.forEach((mesh, idx) => {
      const owner = st.blockMap[idx];
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!owner) {
        mat.color.setHex(0x334155);
        mat.emissive.setHex(0x000000);
      } else if (owner.includes('#idx')) {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0284c7);
      } else {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0x92400e);
      }
    });
    this.drawWall(st);
  }

  private drawWall(st: FileSystemState): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`FILE SYSTEM INODES // ${this.strategy.toUpperCase()}`, 28, 52);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px monospace';
    st.files.slice(0, 5).forEach((f, idx) => {
      ctx.fillText(
        `${f.path.padEnd(18)} inode#${f.inode}  ${f.permissions}  blocks:[${f.blocks.join(',')}]`,
        28,
        104 + idx * 34
      );
    });

    const ev = this.result.events[this.stepIndex];
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(ev ? ev.description.slice(0, 74) : this.result.explanation.slice(0, 74), 28, 330);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
