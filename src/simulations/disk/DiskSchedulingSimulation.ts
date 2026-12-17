import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export type DiskAlgorithm = 'FCFS' | 'SSTF' | 'SCAN' | 'C-SCAN' | 'LOOK' | 'C-LOOK';

export interface DiskInput {
  algorithm: DiskAlgorithm;
  initialHead: number;
  requests: number[];
  maxCylinder?: number; // Default 199 (cylinders 0..199)
  direction?: 'up' | 'down';
}

export interface DiskSeekStep {
  from: number;
  to: number;
  distance: number;
}

export interface DiskState {
  currentHead: number;
  sequence: number[];
  steps: DiskSeekStep[];
}

export interface DiskMetrics {
  totalHeadMovement: number;
  averageSeekLength: number;
  requestCount: number;
  sequenceText: string;
  [key: string]: number | string;
}

/**
 * Deterministic Disk Scheduling Simulation Engine (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK).
 */
export class DiskSchedulingSimulation
  implements ISimulationEngine<DiskInput, DiskState, DiskMetrics>
{
  public readonly id = 'disk_scheduling';
  public readonly name = 'Disk Head Scheduling Simulator';

  run(input: DiskInput): SimulationEngineResult<DiskState, DiskMetrics> {
    const maxCylinder = Math.max(10, Math.floor(input.maxCylinder ?? 199));
    const headStart = Math.max(0, Math.min(maxCylinder, Math.floor(input.initialHead)));
    const direction = input.direction ?? 'up';
    const requests = input.requests.map((r) => Math.max(0, Math.min(maxCylinder, Math.floor(r))));

    const initialState: DiskState = {
      currentHead: headStart,
      sequence: [headStart],
      steps: []
    };

    if (requests.length === 0) {
      return {
        simulationType: this.id,
        algorithm: input.algorithm,
        initialState,
        finalState: initialState,
        metrics: {
          totalHeadMovement: 0,
          averageSeekLength: 0,
          requestCount: 0,
          sequenceText: String(headStart)
        },
        events: [],
        explanation: 'No pending cylinder I/O requests.'
      };
    }

    const order: number[] = [];
    if (input.algorithm === 'FCFS') {
      order.push(...requests);
    } else if (input.algorithm === 'SSTF') {
      const pool = [...requests];
      let cur = headStart;
      while (pool.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < pool.length; i++) {
          const d = Math.abs(pool[i] - cur);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const [next] = pool.splice(bestIdx, 1);
        order.push(next);
        cur = next;
      }
    } else {
      const lower = requests.filter((r) => r < headStart).sort((a, b) => a - b);
      const upper = requests.filter((r) => r >= headStart).sort((a, b) => a - b);

      if (input.algorithm === 'SCAN') {
        if (direction === 'up') {
          order.push(...upper);
          if (lower.length > 0) {
            if (upper[upper.length - 1] !== maxCylinder) order.push(maxCylinder);
            order.push(...lower.reverse());
          }
        } else {
          order.push(...lower.reverse());
          if (upper.length > 0) {
            if (lower[lower.length - 1] !== 0) order.push(0);
            order.push(...upper);
          }
        }
      } else if (input.algorithm === 'C-SCAN') {
        if (direction === 'up') {
          order.push(...upper);
          if (lower.length > 0) {
            if (upper[upper.length - 1] !== maxCylinder) order.push(maxCylinder);
            order.push(0);
            order.push(...lower);
          }
        } else {
          order.push(...lower.reverse());
          if (upper.length > 0) {
            if (lower[lower.length - 1] !== 0) order.push(0);
            order.push(maxCylinder);
            order.push(...upper.reverse());
          }
        }
      } else if (input.algorithm === 'LOOK') {
        if (direction === 'up') {
          order.push(...upper, ...lower.reverse());
        } else {
          order.push(...lower.reverse(), ...upper);
        }
      } else if (input.algorithm === 'C-LOOK') {
        if (direction === 'up') {
          order.push(...upper, ...lower);
        } else {
          order.push(...lower.reverse(), ...upper.reverse());
        }
      }
    }

    const sequence = [headStart, ...order];
    const steps: DiskSeekStep[] = [];
    const events: SimulationStepEvent<DiskState>[] = [];
    let totalHeadMovement = 0;

    for (let i = 1; i < sequence.length; i++) {
      const from = sequence[i - 1];
      const to = sequence[i];
      const distance = Math.abs(to - from);
      totalHeadMovement += distance;
      steps.push({ from, to, distance });
      events.push({
        stepIndex: i - 1,
        time: i - 1,
        description: `Disk arm moved ${from} -> ${to} (seek ${distance} cylinders)`,
        state: {
          currentHead: to,
          sequence: sequence.slice(0, i + 1),
          steps: steps.map((s) => ({ ...s }))
        }
      });
    }

    const averageSeekLength = Number((totalHeadMovement / requests.length).toFixed(2));
    return {
      simulationType: this.id,
      algorithm: input.algorithm,
      initialState,
      finalState: {
        currentHead: sequence[sequence.length - 1],
        sequence,
        steps
      },
      metrics: {
        totalHeadMovement,
        averageSeekLength,
        requestCount: requests.length,
        sequenceText: sequence.join(' -> ')
      },
      events,
      explanation: `${input.algorithm} (start=${headStart}, dir=${direction}) served ${requests.length} requests with total head movement of ${totalHeadMovement} cylinders (avg ${averageSeekLength} per request).`
    };
  }
}
