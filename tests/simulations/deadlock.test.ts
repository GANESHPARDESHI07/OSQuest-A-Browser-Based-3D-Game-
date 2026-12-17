import { describe, it, expect } from 'vitest';
import { DeadlockSimulation } from '../../src/simulations/deadlock/DeadlockSimulation';

describe('DeadlockSimulation', () => {
  const sim = new DeadlockSimulation();

  it('finds a valid safe sequence in Silberschatz Banker dataset', () => {
    const res = sim.run({
      mode: 'bankers',
      available: [3, 3, 2],
      processes: [
        { id: 'P0', allocation: [0, 1, 0], max: [7, 5, 3] },
        { id: 'P1', allocation: [2, 0, 0], max: [3, 2, 2] },
        { id: 'P2', allocation: [3, 0, 2], max: [9, 0, 2] },
        { id: 'P3', allocation: [2, 1, 1], max: [2, 2, 2] },
        { id: 'P4', allocation: [0, 0, 2], max: [4, 3, 3] }
      ]
    });
    expect(res.metrics.isSafe).toBe(1);
    expect(res.finalState.safeSequence).toEqual(['P1', 'P3', 'P4', 'P0', 'P2']);
  });

  it('detects unsafe states when available resources cannot satisfy Need', () => {
    const res = sim.run({
      mode: 'bankers',
      available: [0, 0, 0],
      processes: [
        { id: 'P0', allocation: [1, 0, 0], max: [3, 2, 2] },
        { id: 'P1', allocation: [0, 1, 0], max: [2, 3, 2] }
      ]
    });
    expect(res.metrics.isSafe).toBe(0);
    expect(res.finalState.safe).toBe(false);
  });

  it('detects circular wait cycles in Wait-For Graph and explains victim selection assumptions', () => {
    const res = sim.run({
      mode: 'wait_for_graph',
      available: [0, 0, 0],
      processes: [
        { id: 'T1', allocation: [1, 0, 0], max: [1, 1, 0], progressPercent: 85, priority: 2 },
        { id: 'T2', allocation: [0, 1, 0], max: [0, 1, 1], progressPercent: 10, priority: 4 },
        { id: 'T3', allocation: [0, 0, 1], max: [1, 0, 1], progressPercent: 70, priority: 3 }
      ],
      waitForEdges: [
        { from: 'T1', to: 'T2', resource: 'B' },
        { from: 'T2', to: 'T3', resource: 'C' },
        { from: 'T3', to: 'T1', resource: 'A' }
      ]
    });
    expect(res.metrics.cycleCount).toBeGreaterThan(0);
    expect(res.finalState.coffmanConditions.circularWait).toBe(true);
    expect(res.metrics.recommendedVictim).toBe('T2');
    expect(String(res.metrics.victimRationale)).toContain('assumption');
  });

  it('detects deadlock in single-instance RAG cycles and distinguishes safe multi-instance cycles', () => {
    const single = sim.analyzeResourceAllocationGraph({
      processes: ['P1', 'P2', 'P3'],
      resources: [
        { id: 'R1', instances: 1 },
        { id: 'R2', instances: 1 },
        { id: 'R3', instances: 1 }
      ],
      allocations: [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R2', process: 'P2', units: 1 },
        { resource: 'R3', process: 'P3', units: 1 }
      ],
      requests: [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P2', resource: 'R3', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ]
    });
    expect(single.hasCycle).toBe(true);
    expect(single.isDeadlocked).toBe(true);
    expect(single.deadlockedProcesses).toEqual(['P1', 'P2', 'P3']);

    // Multi-instance cycle where P2 & P4 can finish and release extra instances of R1 & R2
    const multi = sim.analyzeResourceAllocationGraph({
      processes: ['P1', 'P2', 'P3', 'P4'],
      resources: [
        { id: 'R1', instances: 2 },
        { id: 'R2', instances: 2 }
      ],
      allocations: [
        { resource: 'R1', process: 'P1', units: 1 },
        { resource: 'R1', process: 'P2', units: 1 },
        { resource: 'R2', process: 'P3', units: 1 },
        { resource: 'R2', process: 'P4', units: 1 }
      ],
      requests: [
        { process: 'P1', resource: 'R2', units: 1 },
        { process: 'P3', resource: 'R1', units: 1 }
      ]
    });
    expect(multi.hasCycle).toBe(true);
    expect(multi.isMultiInstance).toBe(true);
    expect(multi.isDeadlocked).toBe(false);
    expect(multi.deadlockedProcesses).toEqual([]);
  });
});
