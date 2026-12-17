import { describe, it, expect } from 'vitest';
import { CpuSchedulerSimulation } from '../../src/simulations/scheduling/CpuSchedulerSimulation';

describe('CpuSchedulerSimulation', () => {
  const sim = new CpuSchedulerSimulation();

  it('handles an empty process list cleanly', () => {
    const res = sim.run({ algorithm: 'FCFS', processes: [] });
    expect(res.metrics.avgWaitingTime).toBe(0);
    expect(res.metrics.totalTime).toBe(0);
    expect(res.finalState.gantt).toHaveLength(0);
  });

  it('computes exact 3.00 ms optimal SJF average waiting time for the OS_Game dataset (NOT 3.25 ms)', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
      { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
      { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 },
      { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 1 }
    ];
    const res = sim.run({ algorithm: 'SJF', processes });
    expect(res.finalState.gantt.map((g) => g.processId)).toEqual(['P4', 'P2', 'P3', 'P1']);
    expect(res.metrics.avgWaitingTime).toBe(3);
    expect(res.metrics.avgTurnaroundTime).toBe(7);

    const manual = sim.evaluateManualOrder(['P4', 'P2', 'P3', 'P1'], processes);
    expect(manual.avgWaitingTime).toBe(3);
    expect(manual.isOptimalSjf).toBe(true);
  });

  it('handles equal burst times deterministically in FCFS and SJF', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 4, priority: 1 },
      { id: 'P2', arrivalTime: 0, burstTime: 4, priority: 1 },
      { id: 'P3', arrivalTime: 0, burstTime: 4, priority: 1 }
    ];
    const res = sim.run({ algorithm: 'SJF', processes });
    expect(res.metrics.avgWaitingTime).toBe(4);
    expect(res.metrics.cpuUtilizationPercent).toBe(100);
  });

  it('handles staggered arrival times and idle CPU gaps', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 3, priority: 1 },
      { id: 'P2', arrivalTime: 6, burstTime: 2, priority: 1 }
    ];
    const res = sim.run({ algorithm: 'FCFS', processes });
    expect(res.finalState.gantt).toEqual([
      { processId: 'P1', start: 0, end: 3 },
      { processId: 'IDLE', start: 3, end: 6 },
      { processId: 'P2', start: 6, end: 8 }
    ]);
    expect(res.metrics.avgWaitingTime).toBe(0);
    expect(res.metrics.cpuUtilizationPercent).toBe(62.5);
  });

  it('performs preemptive SRTF accurately', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 1 },
      { id: 'P2', arrivalTime: 1, burstTime: 4, priority: 1 },
      { id: 'P3', arrivalTime: 2, burstTime: 9, priority: 1 },
      { id: 'P4', arrivalTime: 3, burstTime: 5, priority: 1 }
    ];
    const res = sim.run({ algorithm: 'SRTF', processes });
    // Textbook Silberschatz SRTF avg wait = (9 + 0 + 15 + 2) / 4 = 6.5 ms
    expect(res.metrics.avgWaitingTime).toBe(6.5);
  });

  it('executes non-preemptive Priority scheduling', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 10, priority: 3 },
      { id: 'P2', arrivalTime: 0, burstTime: 1, priority: 1 },
      { id: 'P3', arrivalTime: 0, burstTime: 2, priority: 4 },
      { id: 'P4', arrivalTime: 0, burstTime: 1, priority: 5 },
      { id: 'P5', arrivalTime: 0, burstTime: 5, priority: 2 }
    ];
    const res = sim.run({ algorithm: 'PRIORITY', processes });
    expect(res.finalState.gantt.map((g) => g.processId)).toEqual(['P2', 'P5', 'P1', 'P3', 'P4']);
    expect(res.metrics.avgWaitingTime).toBe(8.2);
  });

  it('handles Round Robin quantum edge cases (quantum=1 and quantum >= maxBurst)', () => {
    const processes = [
      { id: 'P1', arrivalTime: 0, burstTime: 4, priority: 1 },
      { id: 'P2', arrivalTime: 0, burstTime: 3, priority: 1 }
    ];
    const rr1 = sim.run({ algorithm: 'RR', processes, timeQuantum: 1 });
    expect(rr1.metrics.totalTime).toBe(7);
    expect(rr1.metrics.avgWaitingTime).toBe(3);

    const rrLarge = sim.run({ algorithm: 'RR', processes, timeQuantum: 10 });
    const fcfs = sim.run({ algorithm: 'FCFS', processes });
    expect(rrLarge.metrics.avgWaitingTime).toBe(fcfs.metrics.avgWaitingTime);
  });
});
