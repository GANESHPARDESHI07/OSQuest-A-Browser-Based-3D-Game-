import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export interface ResourceAllocationProcess {
  id: string;
  allocation: number[];
  max: number[];
  progressPercent?: number;
  priority?: number;
}

export interface DeadlockInput {
  mode: 'bankers' | 'wait_for_graph';
  processes: ResourceAllocationProcess[];
  available: number[];
  resourceNames?: string[];
  /** Explicit wait-for edges for graph deadlock analysis: process -> waitsForProcess */
  waitForEdges?: Array<{ from: string; to: string; resource: string }>;
}

export interface RagResourceNode {
  id: string;
  instances: number;
}

export interface RagAllocationEdge {
  resource: string; // Resource -> Process
  process: string;
  units: number;
}

export interface RagRequestEdge {
  process: string; // Process -> Resource
  resource: string;
  units: number;
}

export interface RagInput {
  processes: string[];
  resources: RagResourceNode[];
  allocations: RagAllocationEdge[];
  requests: RagRequestEdge[];
}

export interface RagAnalysisResult {
  hasCycle: boolean;
  cycles: string[][];
  isDeadlocked: boolean;
  deadlockedProcesses: string[];
  reductionOrder: string[];
  available: Record<string, number>;
  isMultiInstance: boolean;
  trace: string[];
  explanation: string;
}

export interface DeadlockState {
  safe: boolean;
  safeSequence: string[];
  deadlockedCycles: string[][];
  needMatrix: Record<string, number[]>;
  coffmanConditions: {
    mutualExclusion: boolean;
    holdAndWait: boolean;
    noPreemption: boolean;
    circularWait: boolean;
  };
}

export interface DeadlockMetrics {
  isSafe: number; // 1 or 0
  safeSequenceText: string;
  cycleCount: number;
  recommendedVictim: string;
  victimRationale: string;
  [key: string]: number | string;
}

/**
 * Deterministic Deadlock Analysis & Banker's Algorithm Simulation Engine.
 * Evaluates Coffman conditions, Wait-For Graph cycles, Banker's safety sequence,
 * and multi-factor victim selection trade-offs for recovery.
 */
export class DeadlockSimulation
  implements ISimulationEngine<DeadlockInput, DeadlockState, DeadlockMetrics>
{
  public readonly id = 'deadlock';
  public readonly name = 'Deadlock & Banker Simulator';

  run(input: DeadlockInput): SimulationEngineResult<DeadlockState, DeadlockMetrics> {
    const needMatrix: Record<string, number[]> = {};
    for (const p of input.processes) {
      needMatrix[p.id] = p.max.map((m, idx) => Math.max(0, m - (p.allocation[idx] ?? 0)));
    }

    const events: SimulationStepEvent<DeadlockState>[] = [];
    const cycles = this.detectWaitForCycles(input.waitForEdges ?? []);
    const { safe, sequence, trace } = this.runBankersAlgorithm(input.processes, input.available);

    const hasHoldAndWait =
      input.processes.some((p) => p.allocation.some((a) => a > 0)) &&
      input.processes.some((p, idx) => needMatrix[p.id].some((n) => n > 0) && idx >= 0);

    const coffman = {
      mutualExclusion: input.processes.length > 0,
      holdAndWait: hasHoldAndWait,
      noPreemption: true,
      circularWait: cycles.length > 0 || !safe
    };

    const state: DeadlockState = {
      safe,
      safeSequence: sequence,
      deadlockedCycles: cycles,
      needMatrix,
      coffmanConditions: coffman
    };

    trace.forEach((desc, i) => {
      events.push({
        stepIndex: i,
        time: i,
        description: desc,
        state
      });
    });

    // Multi-factor victim selection analysis (explicitly explains assumptions!)
    const cycleMembers = new Set(cycles.flat());
    const candidates = input.processes.filter((p) =>
      cycleMembers.size > 0 ? cycleMembers.has(p.id) : p.allocation.some((a) => a > 0)
    );

    let recommendedVictim = 'None';
    let victimRationale = 'System is in a safe state; no process preemption is required.';
    if (!safe || cycles.length > 0) {
      if (candidates.length > 0) {
        // Weighted cost: progress lost (0.6) + priority protection (0.4) - resources freed bonus
        const scored = candidates.map((p) => {
          const progress = p.progressPercent ?? 50;
          const priority = p.priority ?? 2; // 1=highest, 5=lowest
          const heldCount = p.allocation.reduce((a, b) => a + b, 0);
          const preemptionCost = progress * 0.6 + (6 - priority) * 8 - heldCount * 5;
          return { p, preemptionCost, progress, heldCount };
        });
        scored.sort((a, b) => a.preemptionCost - b.preemptionCost);
        const best = scored[0];
        recommendedVictim = best.p.id;
        victimRationale =
          `Preempting ${best.p.id} minimizes total rollback cost under the assumption that ${best.p.id} is idempotent/rollback-safe (` +
          `${best.progress}% progress lost, frees ${best.heldCount} allocated unit(s)). In production kernels, victim choice also weighs I/O side-effects, priority, and starvation prevention (aging).`;
      }
    }

    return {
      simulationType: this.id,
      algorithm: input.mode === 'bankers' ? "Banker's Algorithm" : 'Wait-For Graph Analysis',
      initialState: { ...state, safeSequence: [] },
      finalState: state,
      metrics: {
        isSafe: safe && cycles.length === 0 ? 1 : 0,
        safeSequenceText: sequence.length > 0 ? sequence.join(' -> ') : 'UNSAFE (No Sequence)',
        cycleCount: cycles.length,
        recommendedVictim,
        victimRationale
      },
      events,
      explanation:
        cycles.length > 0
          ? `Circular wait detected (${cycles.map((c) => c.join(' -> ')).join('; ')}). ${victimRationale}`
          : safe
          ? `System is SAFE. Valid execution sequence: ${sequence.join(' -> ')}.`
          : `System is in an UNSAFE state: available resources cannot satisfy remaining Need vectors without deadlock risk.`
    };
  }

  runBankersAlgorithm(
    processes: ResourceAllocationProcess[],
    available: number[]
  ): { safe: boolean; sequence: string[]; trace: string[] } {
    const work = [...available];
    const finish = processes.map(() => false);
    const sequence: string[] = [];
    const trace: string[] = [];

    let progressMade = true;
    while (sequence.length < processes.length && progressMade) {
      progressMade = false;
      for (let i = 0; i < processes.length; i++) {
        if (finish[i]) continue;
        const p = processes[i];
        const need = p.max.map((m, idx) => Math.max(0, m - (p.allocation[idx] ?? 0)));
        const canRun = need.every((n, idx) => n <= work[idx]);
        if (canRun) {
          for (let r = 0; r < work.length; r++) {
            work[r] += p.allocation[r] ?? 0;
          }
          finish[i] = true;
          sequence.push(p.id);
          trace.push(`${p.id} Need [${need.join(',')}] <= Work; released Allocation -> Work=[${work.join(',')}]`);
          progressMade = true;
        }
      }
    }

    const safe = finish.every(Boolean);
    if (!safe) {
      const stuck = processes.filter((_, i) => !finish[i]).map((p) => p.id);
      trace.push(`Deadlock/Unsafe state reached: [${stuck.join(', ')}] cannot satisfy Need with Work=[${work.join(',')}]`);
    }
    return { safe, sequence, trace };
  }

  detectWaitForCycles(edges: Array<{ from: string; to: string }>): string[][] {
    const adj = new Map<string, string[]>();
    for (const e of edges) {
      if (!adj.has(e.from)) adj.set(e.from, []);
      adj.get(e.from)!.push(e.to);
    }

    const visited = new Set<string>();
    const stack = new Set<string>();
    const path: string[] = [];
    const cycles: string[][] = [];

    const dfs = (node: string) => {
      visited.add(node);
      stack.add(node);
      path.push(node);

      for (const next of adj.get(node) ?? []) {
        if (!visited.has(next)) {
          dfs(next);
        } else if (stack.has(next)) {
          const idx = path.indexOf(next);
          if (idx !== -1) {
            cycles.push([...path.slice(idx), next]);
          }
        }
      }

      path.pop();
      stack.delete(node);
    };

    for (const node of adj.keys()) {
      if (!visited.has(node)) dfs(node);
    }
    return cycles;
  }

  /**
   * Analyzes a Resource Allocation Graph (Allocation: Resource -> Process, Request: Process -> Resource).
   * Distinguishes cycles from actual deadlocks in multi-instance resource systems using graph reduction.
   */
  analyzeResourceAllocationGraph(input: RagInput): RagAnalysisResult {
    const resMap = new Map<string, number>();
    for (const r of input.resources) {
      resMap.set(r.id, Math.max(1, Math.floor(r.instances)));
    }

    const allocByProc = new Map<string, Map<string, number>>();
    const reqByProc = new Map<string, Map<string, number>>();
    const totalAllocated = new Map<string, number>();

    for (const p of input.processes) {
      allocByProc.set(p, new Map());
      reqByProc.set(p, new Map());
    }

    const ragEdges: Array<{ from: string; to: string }> = [];

    for (const a of input.allocations) {
      if (a.units <= 0) continue;
      const used = totalAllocated.get(a.resource) ?? 0;
      const cap = resMap.get(a.resource) ?? 1;
      const grant = Math.min(a.units, Math.max(0, cap - used));
      if (grant <= 0) continue;
      totalAllocated.set(a.resource, used + grant);
      const pm = allocByProc.get(a.process);
      if (pm) pm.set(a.resource, (pm.get(a.resource) ?? 0) + grant);
      ragEdges.push({ from: a.resource, to: a.process });
    }

    for (const req of input.requests) {
      if (req.units <= 0) continue;
      const pm = reqByProc.get(req.process);
      if (pm) pm.set(req.resource, (pm.get(req.resource) ?? 0) + req.units);
      ragEdges.push({ from: req.process, to: req.resource });
    }

    const available: Record<string, number> = {};
    const work = new Map<string, number>();
    let isMultiInstance = false;
    for (const r of input.resources) {
      const cap = resMap.get(r.id) ?? 1;
      if (cap > 1) isMultiInstance = true;
      const avail = Math.max(0, cap - (totalAllocated.get(r.id) ?? 0));
      available[r.id] = avail;
      work.set(r.id, avail);
    }

    const cycles = this.detectWaitForCycles(ragEdges);
    const hasCycle = cycles.length > 0;

    // Graph reduction (exact necessary & sufficient detection for reusable single/multi-instance RAG)
    const finished = new Set<string>();
    const reductionOrder: string[] = [];
    const trace: string[] = [];

    let progressed = true;
    while (finished.size < input.processes.length && progressed) {
      progressed = false;
      for (const p of input.processes) {
        if (finished.has(p)) continue;
        const reqs = reqByProc.get(p)!;
        let canFinish = true;
        for (const [resId, needed] of reqs.entries()) {
          if (needed > (work.get(resId) ?? 0)) {
            canFinish = false;
            break;
          }
        }
        if (canFinish) {
          finished.add(p);
          reductionOrder.push(p);
          const held = allocByProc.get(p)!;
          const releasedParts: string[] = [];
          for (const [resId, units] of held.entries()) {
            work.set(resId, (work.get(resId) ?? 0) + units);
            releasedParts.push(`${units}×${resId}`);
          }
          trace.push(
            releasedParts.length > 0
              ? `${p} requests satisfied → finishes & releases ${releasedParts.join(', ')}`
              : `${p} has no blocking requests → finishes cleanly`
          );
          progressed = true;
        }
      }
    }

    const deadlockedProcesses = input.processes.filter((p) => !finished.has(p));
    const isDeadlocked = deadlockedProcesses.length > 0;

    let explanation: string;
    if (isDeadlocked) {
      explanation = `DEADLOCK DETECTED: Processes [${deadlockedProcesses.join(', ')}] cannot reduce because their requested units exceed available resources in a circular wait.`;
    } else if (hasCycle && isMultiInstance) {
      explanation = `CYCLE WITHOUT DEADLOCK: A directed cycle exists in the multi-instance RAG, but unblocked processes release extra instances so all processes reduce (${reductionOrder.join(' → ')}).`;
    } else {
      explanation = `SAFE / DEADLOCK-FREE: No deadlock detected. Reduction sequence: ${reductionOrder.join(' → ')}.`;
    }

    return {
      hasCycle,
      cycles,
      isDeadlocked,
      deadlockedProcesses,
      reductionOrder,
      available,
      isMultiInstance,
      trace,
      explanation
    };
  }
}
