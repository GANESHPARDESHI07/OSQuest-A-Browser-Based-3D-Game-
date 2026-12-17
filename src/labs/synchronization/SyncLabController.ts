import * as THREE from 'three';
import {
  SynchronizationScenario,
  SynchronizationSimulation,
  SynchronizationState
} from '../../simulations/synchronization/SynchronizationSimulation';
import { SimulationEngineResult } from '../../simulations/common/SimulationEvents';
import { LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';
import { ILabController } from '../common/LabController';

export interface SyncLabRig {
  threadA: THREE.Object3D;
  threadB: THREE.Object3D;
  mutexGate: THREE.Object3D;
  gateIndicator: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshBasicMaterial;
  centerPos: THREE.Vector3;
}

/**
 * Interactive 3D Process Synchronization Lab Controller.
 */
export class SyncLabController implements ILabController {
  public readonly labId = 'sync' as const;
  private readonly sim = new SynchronizationSimulation();

  private scenario: SynchronizationScenario = 'mutex_protected';
  private result: SimulationEngineResult<SynchronizationState, ReturnType<SynchronizationSimulation['run']>['metrics']>;
  private playing = false;
  private speed: 0.5 | 1 | 2 = 1;
  private stepIndex = 0;
  private timerAccum = 0;
  private targetA = new THREE.Vector3();
  private targetB = new THREE.Vector3();
  private canvas: HTMLCanvasElement;
  private texture: THREE.CanvasTexture;

  constructor(
    private readonly rig: SyncLabRig,
    private readonly onValidatedSafe?: () => void
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rig.wallMat.map = this.texture;
    this.rig.wallMat.needsUpdate = true;

    this.result = this.sim.run({ scenario: this.scenario, steps: 10 });
    this.applyState();
  }

  selectOption(option: string): LabPlaybackSnapshot {
    this.scenario = option as SynchronizationScenario;
    this.result = this.sim.run({ scenario: this.scenario, steps: 10 });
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
    if (this.result.metrics.raceErrors === 0 && this.stepIndex >= this.result.events.length - 1) {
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
      labId: 'sync',
      title: 'Synchronization Automation Machine',
      options: [
        { value: 'mutex_protected', label: 'Mutex Lock ON (Safe)' },
        { value: 'race_condition', label: 'Mutex Lock OFF (Race Condition)' },
        { value: 'producer_consumer', label: 'Producer-Consumer Buffer' },
        { value: 'readers_writers', label: 'Readers-Writers Lock' },
        { value: 'dining_philosophers', label: 'Dining Philosophers (Hierarchy)' }
      ],
      selectedOption: this.scenario,
      playing: this.playing,
      speed: this.speed,
      stepIndex: this.stepIndex,
      totalSteps: this.result.events.length,
      statusLine: ev ? ev.description : this.result.explanation,
      metricsSummary: `Counter: ${m.finalCounter}/${m.expectedCounter} | Race Errors: ${m.raceErrors}`,
      theoryShort:
        'Mutexes serialize access to the critical section so Thread A and Thread B never overwrite shared state simultaneously.'
    };
  }

  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void {
    const alpha = 1 - Math.exp(-9 * dt);
    this.rig.threadA.position.lerp(this.targetA, alpha);
    this.rig.threadB.position.lerp(this.targetB, alpha);

    if (!this.playing) return;
    this.timerAccum += dt * this.speed;
    if (this.timerAccum >= 0.85) {
      this.timerAccum = 0;
      if (this.stepIndex < this.result.events.length - 1) {
        this.stepIndex++;
        this.applyState();
        onTickSnapshot?.(this.getSnapshot());
        if (this.stepIndex >= this.result.events.length - 1) {
          this.playing = false;
          if (this.result.metrics.raceErrors === 0) this.onValidatedSafe?.();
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
    const cx = this.rig.centerPos.x;
    const cz = this.rig.centerPos.z;
    const race = st.raceErrors > 0;

    this.rig.gateIndicator.emissive.setHex(race ? 0xef4444 : 0x22c55e);
    this.rig.mutexGate.rotation.y = race ? 0 : Math.PI / 2;

    if (race) {
      this.targetA.set(cx - 0.55, 1.0, cz);
      this.targetB.set(cx + 0.55, 1.0, cz);
    } else if (this.stepIndex % 2 === 0) {
      this.targetA.set(cx, 1.0, cz);
      this.targetB.set(cx + 2.8, 1.0, cz);
    } else {
      this.targetA.set(cx - 2.8, 1.0, cz);
      this.targetB.set(cx, 1.0, cz);
    }
    this.drawWall(st);
  }

  private drawWall(st: SynchronizationState): void {
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = this.canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = st.raceErrors > 0 ? '#ef4444' : '#0ea5e9';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 1008, 368);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`SYNCHRONIZATION // ${this.scenario.toUpperCase()}`, 28, 52);

    ctx.fillStyle = st.raceErrors > 0 ? '#f87171' : '#86efac';
    ctx.font = '24px monospace';
    ctx.fillText(
      `Shared Counter: ${st.sharedCounter} / Expected: ${st.expectedCounter}   Race Errors: ${st.raceErrors}`,
      28,
      112
    );
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`Semaphore: ${st.semaphoreValue}   Buffer: ${st.bufferItems}/${st.bufferCapacity}`, 28, 158);
    const ev = this.result.events[this.stepIndex];
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px monospace';
    ctx.fillText(ev ? ev.description.slice(0, 74) : this.result.explanation.slice(0, 74), 28, 240);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
