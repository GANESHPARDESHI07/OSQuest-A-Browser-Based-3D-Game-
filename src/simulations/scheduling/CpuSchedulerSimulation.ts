import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export type SchedulingAlgorithm = 'FCFS' | 'SJF' | 'SRTF' | 'PRIORITY' | 'RR';

export interface ProcessSpec {
  id: string;
  arrivalTime: number;
  burstTime: number;
  priority: number; // Lower number = higher priority
}

export interface CpuSchedulerInput {
  algorithm: SchedulingAlgorithm;
  processes: ProcessSpec[];
  timeQuantum?: number;
}

export interface GanttSegment {
  processId: string; // 'IDLE' for CPU idle gaps
  start: number;
  end: number;
}

export interface ProcessMetrics {
  id: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  completionTime: number;
  turnaroundTime: number;
  waitingTime: number;
  responseTime: number;
}

export interface CpuSchedulerState {
  time: number;
  runningProcess: string | null;
  readyQueue: string[];
  completed: string[];
  gantt: GanttSegment[];
}

export interface CpuSchedulerMetrics {
  avgWaitingTime: number;
  avgTurnaroundTime: number;
  avgResponseTime: number;
  cpuUtilizationPercent: number;
  throughput: number;
  totalTime: number;
  perProcess: ProcessMetrics[];
  [key: string]: number | string | ProcessMetrics[];
}

/**
 * Deterministic CPU Scheduling Simulation Engine (Three.js-independent).
 * Supports FCFS, non-preemptive SJF, preemptive SRTF, non-preemptive Priority, and Round Robin.
 */
export class CpuSchedulerSimulation
  implements ISimulationEngine<CpuSchedulerInput, CpuSchedulerState, CpuSchedulerMetrics>
{
  public readonly id = 'cpu_scheduling';
  public readonly name = 'CPU Scheduling Simulator';

  run(input: CpuSchedulerInput): SimulationEngineResult<CpuSchedulerState, CpuSchedulerMetrics> {
    const processes = input.processes
      .filter((p) => p.burstTime > 0)
      .map((p) => ({
        ...p,
        arrivalTime: Math.max(0, Math.floor(p.arrivalTime)),
        burstTime: Math.max(1, Math.floor(p.burstTime)),
        priority: Math.floor(p.priority)
      }));

    const initialState: CpuSchedulerState = {
      time: 0,
      runningProcess: null,
      readyQueue: [],
      completed: [],
      gantt: []
    };

    if (processes.length === 0) {
      return {
        simulationType: this.id,
        algorithm: input.algorithm,
        initialState,
        finalState: initialState,
        metrics: {
          avgWaitingTime: 0,
          avgTurnaroundTime: 0,
          avgResponseTime: 0,
          cpuUtilizationPercent: 0,
          throughput: 0,
          totalTime: 0,
          perProcess: []
        },
        events: [],
        explanation: 'No runnable processes in the queue. Add at least one process with burst time > 0.'
      };
    }

    const quantum = Math.max(1, Math.floor(input.timeQuantum ?? 2));
    const remaining = new Map<string, number>();
    const firstStart = new Map<string, number>();
    const completion = new Map<string, number>();
    const byId = new Map<string, ProcessSpec>();

    for (const p of processes) {
      remaining.set(p.id, p.burstTime);
      byId.set(p.id, p);
    }

    const gantt: GanttSegment[] = [];
    const events: SimulationStepEvent<CpuSchedulerState>[] = [];
    const completedSet = new Set<string>();
    const readyQueue: string[] = [];
    const arrivedSet = new Set<string>();

    const sortedByArrival = [...processes].sort(
      (a, b) => a.arrivalTime - b.arrivalTime || a.id.localeCompare(b.id)
    );

    const enqueueArrivals = (upToTime: number) => {
      for (const p of sortedByArrival) {
        if (p.arrivalTime <= upToTime && !arrivedSet.has(p.id)) {
          arrivedSet.add(p.id);
          readyQueue.push(p.id);
        }
      }
    };

    let time = 0;
    let busyTime = 0;
    let stepIndex = 0;

    const pushGantt = (pid: string, start: number, end: number) => {
      const last = gantt[gantt.length - 1];
      if (last && last.processId === pid && last.end === start) {
        last.end = end;
      } else {
        gantt.push({ processId: pid, start, end });
      }
    };

    if (input.algorithm === 'SRTF') {
      // Discrete 1-ms tick simulation for exact preemptive SRTF
      while (completedSet.size < processes.length) {
        enqueueArrivals(time);
        const candidates = readyQueue.filter((id) => !completedSet.has(id));
        if (candidates.length === 0) {
          const nextArrival = sortedByArrival.find((p) => !arrivedSet.has(p.id))?.arrivalTime ?? time + 1;
          pushGantt('IDLE', time, nextArrival);
          events.push({
            stepIndex: stepIndex++,
            time,
            description: `CPU idle from t=${time} to t=${nextArrival}`,
            state: {
              time: nextArrival,
              runningProcess: null,
              readyQueue: [],
              completed: Array.from(completedSet),
              gantt: gantt.map((g) => ({ ...g }))
            }
          });
          time = nextArrival;
          continue;
        }

        candidates.sort((a, b) => {
          const ra = remaining.get(a)!;
          const rb = remaining.get(b)!;
          if (ra !== rb) return ra - rb;
          const pa = byId.get(a)!;
          const pb = byId.get(b)!;
          return pa.arrivalTime - pb.arrivalTime || a.localeCompare(b);
        });

        const pid = candidates[0];
        if (!firstStart.has(pid)) firstStart.set(pid, time);
        remaining.set(pid, remaining.get(pid)! - 1);
        pushGantt(pid, time, time + 1);
        busyTime += 1;
        time += 1;

        if (remaining.get(pid) === 0) {
          completedSet.add(pid);
          completion.set(pid, time);
        }

        events.push({
          stepIndex: stepIndex++,
          time,
          description: `Executed ${pid} during [${time - 1}, ${time}] (rem=${remaining.get(pid)}ms)`,
          state: {
            time,
            runningProcess: pid,
            readyQueue: candidates.filter((id) => !completedSet.has(id)),
            completed: Array.from(completedSet),
            gantt: gantt.map((g) => ({ ...g }))
          }
        });
      }
    } else if (input.algorithm === 'RR') {
      enqueueArrivals(0);
      while (completedSet.size < processes.length) {
        if (readyQueue.length === 0) {
          const nextArrival = sortedByArrival.find((p) => !arrivedSet.has(p.id))?.arrivalTime;
          if (nextArrival === undefined) break;
          pushGantt('IDLE', time, nextArrival);
          time = nextArrival;
          enqueueArrivals(time);
          continue;
        }

        const pid = readyQueue.shift()!;
        if (!firstStart.has(pid)) firstStart.set(pid, time);
        const rem = remaining.get(pid)!;
        const slice = Math.min(quantum, rem);
        const start = time;
        const end = time + slice;
        pushGantt(pid, start, end);
        busyTime += slice;
        time = end;
        remaining.set(pid, rem - slice);

        // Enqueue arrivals strictly up to end before re-queuing preempted process
        enqueueArrivals(time);

        if (remaining.get(pid) === 0) {
          completedSet.add(pid);
          completion.set(pid, time);
        } else {
          readyQueue.push(pid);
        }

        events.push({
          stepIndex: stepIndex++,
          time,
          description: `Round Robin quantum: ${pid} ran [${start}, ${end}] (rem=${remaining.get(pid)}ms)`,
          state: {
            time,
            runningProcess: pid,
            readyQueue: [...readyQueue],
            completed: Array.from(completedSet),
            gantt: gantt.map((g) => ({ ...g }))
          }
        });
      }
    } else {
      // Non-preemptive: FCFS, SJF, PRIORITY
      while (completedSet.size < processes.length) {
        enqueueArrivals(time);
        const available = readyQueue.filter((id) => !completedSet.has(id));
        if (available.length === 0) {
          const nextArrival = sortedByArrival.find((p) => !arrivedSet.has(p.id))?.arrivalTime;
          if (nextArrival === undefined) break;
          pushGantt('IDLE', time, nextArrival);
          time = nextArrival;
          continue;
        }

        if (input.algorithm === 'SJF') {
          available.sort((a, b) => {
            const pa = byId.get(a)!;
            const pb = byId.get(b)!;
            return pa.burstTime - pb.burstTime || pa.arrivalTime - pb.arrivalTime || a.localeCompare(b);
          });
        } else if (input.algorithm === 'PRIORITY') {
          available.sort((a, b) => {
            const pa = byId.get(a)!;
            const pb = byId.get(b)!;
            return pa.priority - pb.priority || pa.arrivalTime - pb.arrivalTime || a.localeCompare(b);
          });
        } else {
          available.sort((a, b) => {
            const pa = byId.get(a)!;
            const pb = byId.get(b)!;
            return pa.arrivalTime - pb.arrivalTime || a.localeCompare(b);
          });
        }

        const pid = available[0];
        const spec = byId.get(pid)!;
        const start = time;
        const end = time + spec.burstTime;
        firstStart.set(pid, start);
        completion.set(pid, end);
        completedSet.add(pid);
        pushGantt(pid, start, end);
        busyTime += spec.burstTime;
        time = end;

        events.push({
          stepIndex: stepIndex++,
          time,
          description: `Dispatched ${pid} (${spec.burstTime}ms) from t=${start} to t=${end}`,
          state: {
            time,
            runningProcess: pid,
            readyQueue: available.slice(1),
            completed: Array.from(completedSet),
            gantt: gantt.map((g) => ({ ...g }))
          }
        });
      }
    }

    const perProcess: ProcessMetrics[] = processes.map((p) => {
      const ct = completion.get(p.id)!;
      const tat = ct - p.arrivalTime;
      const wt = tat - p.burstTime;
      const rt = firstStart.get(p.id)! - p.arrivalTime;
      return {
        id: p.id,
        arrivalTime: p.arrivalTime,
        burstTime: p.burstTime,
        priority: p.priority,
        completionTime: ct,
        turnaroundTime: tat,
        waitingTime: wt,
        responseTime: rt
      };
    });

    const n = perProcess.length;
    const avgWaitingTime = Number((perProcess.reduce((s, p) => s + p.waitingTime, 0) / n).toFixed(4));
    const avgTurnaroundTime = Number((perProcess.reduce((s, p) => s + p.turnaroundTime, 0) / n).toFixed(4));
    const avgResponseTime = Number((perProcess.reduce((s, p) => s + p.responseTime, 0) / n).toFixed(4));
    const totalTime = time;
    const cpuUtilizationPercent = totalTime > 0 ? Number(((busyTime / totalTime) * 100).toFixed(2)) : 0;
    const throughput = totalTime > 0 ? Number((n / totalTime).toFixed(4)) : 0;

    return {
      simulationType: this.id,
      algorithm: input.algorithm,
      initialState,
      finalState: {
        time: totalTime,
        runningProcess: null,
        readyQueue: [],
        completed: Array.from(completedSet),
        gantt
      },
      metrics: {
        avgWaitingTime,
        avgTurnaroundTime,
        avgResponseTime,
        cpuUtilizationPercent,
        throughput,
        totalTime,
        perProcess
      },
      events,
      explanation: `${input.algorithm} completed ${n} processes in ${totalTime} ms with average waiting time ${avgWaitingTime.toFixed(2)} ms and average turnaround time ${avgTurnaroundTime.toFixed(2)} ms.`
    };
  }

  /**
   * Evaluates a player-arranged non-preemptive schedule against theoretical SJF optimality.
   */
  evaluateManualOrder(
    orderedProcessIds: string[],
    processes: ProcessSpec[]
  ): { avgWaitingTime: number; avgTurnaroundTime: number; gantt: GanttSegment[]; isOptimalSjf: boolean; optimalAvgWait: number } {
    const byId = new Map(processes.map((p) => [p.id, p]));
    let time = 0;
    let totalWait = 0;
    let totalTat = 0;
    const gantt: GanttSegment[] = [];

    for (const id of orderedProcessIds) {
      const p = byId.get(id);
      if (!p) continue;
      if (time < p.arrivalTime) {
        gantt.push({ processId: 'IDLE', start: time, end: p.arrivalTime });
        time = p.arrivalTime;
      }
      const start = time;
      const end = start + p.burstTime;
      gantt.push({ processId: p.id, start, end });
      const tat = end - p.arrivalTime;
      const wait = tat - p.burstTime;
      totalTat += tat;
      totalWait += wait;
      time = end;
    }

    const optimal = this.run({ algorithm: 'SJF', processes });
    const count = orderedProcessIds.length || 1;
    const avgWaitingTime = Number((totalWait / count).toFixed(4));
    const avgTurnaroundTime = Number((totalTat / count).toFixed(4));
    const optimalAvgWait = optimal.metrics.avgWaitingTime;

    return {
      avgWaitingTime,
      avgTurnaroundTime,
      gantt,
      isOptimalSjf:
        orderedProcessIds.length === processes.length &&
        Math.abs(avgWaitingTime - optimalAvgWait) < 1e-6,
      optimalAvgWait
    };
  }
}
