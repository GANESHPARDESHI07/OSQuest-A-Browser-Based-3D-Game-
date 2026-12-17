import {
  DeadlockSimulation,
  RagAllocationEdge,
  RagRequestEdge,
  RagResourceNode
} from '../../../simulations/deadlock/DeadlockSimulation';
import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export interface DeadlockStepState {
  processes: string[];
  resources: RagResourceNode[];
  allocations: RagAllocationEdge[];
  requests: RagRequestEdge[];
  activeNodeId: string | null;
  blockedProcesses: string[];
  cycleHighlight: boolean;
  bankerNote?: string;
}

const sim = new DeadlockSimulation();

export function buildDeadlockSteps(
  mode: 'circular_wait' | 'coffman' | 'bankers'
): Array<ProgressiveStep<DeadlockStepState, string>> {
  if (mode === 'coffman') {
    const baseRes: RagResourceNode[] = [
      { id: 'R1', instances: 1 },
      { id: 'R2', instances: 1 }
    ];
    return [
      {
        id: 'coffman_intro',
        stageKind: 'INTRODUCTION',
        title: 'Coffman Conditions Overview',
        explanation: 'Deadlock happens only when all 4 Coffman conditions hold at once. Breaking any one condition prevents deadlock.',
        visualAction: 'Overview of 4 deadlock conditions',
        initialState: { processes: [], resources: [], allocations: [], requests: [], activeNodeId: null, blockedProcesses: [], cycleHighlight: false },
        expectedState: { processes: [], resources: [], allocations: [], requests: [], activeNodeId: null, blockedProcesses: [], cycleHighlight: false },
        durationMs: 0,
        isComplete: () => true,
        nextStepId: 'coffman_1'
      },
      {
        id: 'coffman_1',
        stageKind: 'SIMULATION_TASK',
        title: '1. Mutual Exclusion',
        explanation: 'R1 has 1 non-shareable instance, so only one process can hold it at a time.',
        visualAction: 'Load R1 (1 instance) and allocate to P1',
        initialState: { processes: ['P1'], resources: [baseRes[0]], allocations: [], requests: [], activeNodeId: 'R1', blockedProcesses: [], cycleHighlight: false },
        expectedState: { processes: ['P1'], resources: [baseRes[0]], allocations: [{ resource: 'R1', process: 'P1', units: 1 }], requests: [], activeNodeId: 'R1', blockedProcesses: [], cycleHighlight: false },
        durationMs: 380,
        isComplete: (s) => s.allocations.length === 1,
        nextStepId: 'coffman_2'
      },
      {
        id: 'coffman_2',
        stageKind: 'SIMULATION_TASK',
        title: '2. Hold and Wait',
        explanation: 'P1 keeps holding R1 while requesting R2 (which P2 already holds).',
        visualAction: 'Add P2 holding R2 and P1 requesting R2',
        initialState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [], activeNodeId: 'P1', blockedProcesses: [], cycleHighlight: false },
        expectedState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [{ process: 'P1', resource: 'R2', units: 1 }], activeNodeId: 'P1', blockedProcesses: ['P1'], cycleHighlight: false },
        durationMs: 420,
        isComplete: (s) => s.requests.length === 1,
        nextStepId: 'coffman_3'
      },
      {
        id: 'coffman_3',
        stageKind: 'SIMULATION_TASK',
        title: '3. No Preemption & 4. Circular Wait',
        explanation: 'Neither lock can be forcibly taken away, and P2 requests R1, closing the cycle P1 → R2 → P2 → R1 → P1.',
        visualAction: 'Complete circular wait cycle',
        initialState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [{ process: 'P1', resource: 'R2', units: 1 }], activeNodeId: 'P2', blockedProcesses: ['P1'], cycleHighlight: false },
        expectedState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [{ process: 'P1', resource: 'R2', units: 1 }, { process: 'P2', resource: 'R1', units: 1 }], activeNodeId: null, blockedProcesses: ['P1', 'P2'], cycleHighlight: true },
        durationMs: 450,
        isComplete: (s) => s.cycleHighlight,
        nextStepId: 'coffman_action'
      },
      {
        id: 'coffman_action',
        stageKind: 'PLAYER_ACTION',
        title: 'Player Action: Break One Coffman Condition',
        explanation: 'Choose how to break the deadlock by releasing Hold-and-Wait or removing Circular Wait.',
        visualAction: 'Select condition to break',
        requiresPlayerAction: true,
        actionPrompt: 'Click "Break Circular Wait (Cancel P2 → R1)" to resolve the stall.',
        initialState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [{ process: 'P1', resource: 'R2', units: 1 }, { process: 'P2', resource: 'R1', units: 1 }], activeNodeId: null, blockedProcesses: ['P1', 'P2'], cycleHighlight: true },
        expectedState: { processes: ['P1', 'P2'], resources: baseRes, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P2', units: 1 }], requests: [{ process: 'P1', resource: 'R2', units: 1 }], activeNodeId: 'P2', blockedProcesses: [], cycleHighlight: false },
        durationMs: 0,
        validateAction: (action) => {
          if (action === 'break_p2_r1' || action === 'preempt_r1') {
            return { valid: true, feedback: 'Condition broken! P2 completes and releases R2 so P1 can run.' };
          }
          return { valid: false, feedback: 'That action leaves the cycle intact. Cancel P2 → R1 or preempt R1.' };
        },
        isComplete: (s) => !s.cycleHighlight,
        nextStepId: null
      }
    ];
  }

  if (mode === 'bankers') {
    const bankerRes = sim.run({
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
    const baseState: DeadlockStepState = {
      processes: ['P0', 'P1', 'P2', 'P3', 'P4'],
      resources: [
        { id: 'A', instances: 10 },
        { id: 'B', instances: 5 },
        { id: 'C', instances: 7 }
      ],
      allocations: [],
      requests: [],
      activeNodeId: null,
      blockedProcesses: [],
      cycleHighlight: false,
      bankerNote: 'Initial Available = [3, 3, 2]'
    };

    const steps: Array<ProgressiveStep<DeadlockStepState, string>> = [
      {
        id: 'banker_intro',
        stageKind: 'INTRODUCTION',
        title: "Banker's Safety Avoidance",
        explanation: "Banker's Algorithm simulates granting requests to guarantee a Safe Sequence exists where every process can finish.",
        visualAction: 'Introduce Banker safety matrix',
        initialState: baseState,
        expectedState: baseState,
        durationMs: 0,
        isComplete: () => true,
        nextStepId: 'banker_step_0'
      }
    ];

    bankerRes.events.forEach((ev, idx) => {
      const pid = bankerRes.finalState.safeSequence[idx] ?? null;
      steps.push({
        id: `banker_step_${idx}`,
        stageKind: 'SIMULATION_TASK',
        title: `Safety Check Step ${idx + 1}: ${pid ?? 'Check'}`,
        explanation: ev.description,
        visualAction: `Run ${pid ?? 'process'} and reclaim its allocated units`,
        initialState: { ...baseState, activeNodeId: pid, bankerNote: ev.description },
        expectedState: { ...baseState, activeNodeId: pid, bankerNote: ev.description },
        durationMs: 360,
        isComplete: () => true,
        nextStepId: idx < bankerRes.events.length - 1 ? `banker_step_${idx + 1}` : 'banker_result'
      });
    });

    steps.push({
      id: 'banker_result',
      stageKind: 'RESULT',
      title: 'Safe Sequence Verified',
      explanation: `Final Safe Sequence: ${bankerRes.finalState.safeSequence.join(' → ')}. No deadlock can occur.`,
      visualAction: 'Display full safe sequence',
      initialState: { ...baseState, bankerNote: `Safe Sequence: ${bankerRes.finalState.safeSequence.join(' → ')}` },
      expectedState: { ...baseState, bankerNote: `Safe Sequence: ${bankerRes.finalState.safeSequence.join(' → ')}` },
      durationMs: 0,
      isComplete: () => true,
      nextStepId: null
    });
    return steps;
  }

  // Default: GOAL 06 — 15-Step Circular Wait Sequence
  const r1: RagResourceNode = { id: 'R1', instances: 1 };
  const r2: RagResourceNode = { id: 'R2', instances: 1 };

  const s1: DeadlockStepState = { processes: [], resources: [], allocations: [], requests: [], activeNodeId: null, blockedProcesses: [], cycleHighlight: false };
  const s2: DeadlockStepState = { ...s1, processes: ['P1'], activeNodeId: 'P1' };
  const s3: DeadlockStepState = { ...s2, processes: ['P1', 'P2'], activeNodeId: 'P2' };
  const s4: DeadlockStepState = { ...s3, resources: [r1], activeNodeId: 'R1' };
  const s5: DeadlockStepState = { ...s4, allocations: [{ resource: 'R1', process: 'P1', units: 1 }], activeNodeId: 'P1' };
  const s6: DeadlockStepState = { ...s5, resources: [r1, r2], activeNodeId: 'R2' };
  const s7: DeadlockStepState = { ...s6, allocations: [...s5.allocations, { resource: 'R2', process: 'P2', units: 1 }], activeNodeId: 'P2' };
  const s8: DeadlockStepState = { ...s7, requests: [{ process: 'P1', resource: 'R2', units: 1 }], activeNodeId: 'P1' };
  const s9: DeadlockStepState = { ...s8, requests: [...s8.requests, { process: 'P2', resource: 'R1', units: 1 }], activeNodeId: 'P2' };
  const s10: DeadlockStepState = { ...s9, blockedProcesses: ['P1', 'P2'], activeNodeId: null };
  const s11: DeadlockStepState = { ...s10, cycleHighlight: true };
  const s13Broken: DeadlockStepState = { ...s11, requests: [{ process: 'P1', resource: 'R2', units: 1 }], blockedProcesses: ['P1'], cycleHighlight: false, activeNodeId: 'P2' };
  const s14Recovered: DeadlockStepState = { ...s13Broken, allocations: [{ resource: 'R1', process: 'P1', units: 1 }, { resource: 'R2', process: 'P1', units: 1 }], requests: [], blockedProcesses: [], activeNodeId: 'P1' };

  return [
    {
      id: 'dl_1_intro',
      stageKind: 'INTRODUCTION',
      title: 'Step 1: Introduce Deadlock',
      explanation: 'Learn how two processes holding resources and waiting for each other form a Circular Wait deadlock — and how breaking one edge restores execution.',
      visualAction: 'Prepare Resource Allocation Graph',
      initialState: s1,
      expectedState: s1,
      durationMs: 0,
      isComplete: () => true,
      nextStepId: 'dl_2_p1'
    },
    {
      id: 'dl_2_p1',
      stageKind: 'INITIAL_STATE',
      title: 'Step 2: Load Process P1',
      explanation: 'Process P1 enters the system needing both R1 and R2 to complete its task.',
      visualAction: 'Spawn Process node P1',
      initialState: s1,
      expectedState: s2,
      durationMs: 320,
      isComplete: (s) => s.processes.includes('P1'),
      nextStepId: 'dl_3_p2'
    },
    {
      id: 'dl_3_p2',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 3: Load Process P2',
      explanation: 'Concurrent Process P2 also starts running and needs both R2 and R1.',
      visualAction: 'Spawn Process node P2',
      initialState: s2,
      expectedState: s3,
      durationMs: 320,
      isComplete: (s) => s.processes.includes('P2'),
      nextStepId: 'dl_4_r1'
    },
    {
      id: 'dl_4_r1',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 4: Load Resource R1',
      explanation: 'Resource R1 (1 instance) is registered in the Resource Allocation Graph.',
      visualAction: 'Spawn Resource node R1 (1 instance)',
      initialState: s3,
      expectedState: s4,
      durationMs: 320,
      isComplete: (s) => s.resources.some((r) => r.id === 'R1'),
      nextStepId: 'dl_5_alloc_r1'
    },
    {
      id: 'dl_5_alloc_r1',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 5: Allocate R1 to P1 (R1 → P1)',
      explanation: 'P1 acquires R1. The allocation edge points from Resource R1 to Process P1.',
      visualAction: 'Draw Allocation edge R1 → P1',
      initialState: s4,
      expectedState: s5,
      durationMs: 380,
      isComplete: (s) => s.allocations.some((a) => a.resource === 'R1' && a.process === 'P1'),
      nextStepId: 'dl_6_r2'
    },
    {
      id: 'dl_6_r2',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 6: Load Resource R2',
      explanation: 'Resource R2 (1 instance) enters the system as a second exclusive resource.',
      visualAction: 'Spawn Resource node R2 (1 instance)',
      initialState: s5,
      expectedState: s6,
      durationMs: 320,
      isComplete: (s) => s.resources.some((r) => r.id === 'R2'),
      nextStepId: 'dl_7_alloc_r2'
    },
    {
      id: 'dl_7_alloc_r2',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 7: Allocate R2 to P2 (R2 → P2)',
      explanation: 'P2 acquires R2. Now both P1 and P2 hold one resource each (Hold and Wait begins).',
      visualAction: 'Draw Allocation edge R2 → P2',
      initialState: s6,
      expectedState: s7,
      durationMs: 380,
      isComplete: (s) => s.allocations.some((a) => a.resource === 'R2' && a.process === 'P2'),
      nextStepId: 'dl_8_req_p1'
    },
    {
      id: 'dl_8_req_p1',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 8: P1 Requests R2 (P1 → R2)',
      explanation: 'P1 asks for R2 while still holding R1. Because P2 owns R2, P1 must wait.',
      visualAction: 'Draw Request edge P1 → R2',
      initialState: s7,
      expectedState: s8,
      durationMs: 380,
      isComplete: (s) => s.requests.some((r) => r.process === 'P1' && r.resource === 'R2'),
      nextStepId: 'dl_9_req_p2'
    },
    {
      id: 'dl_9_req_p2',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 9: P2 Requests R1 (P2 → R1)',
      explanation: 'P2 asks for R1 while still holding R2, completing the cycle P1 → R2 → P2 → R1 → P1.',
      visualAction: 'Draw Request edge P2 → R1',
      initialState: s8,
      expectedState: s9,
      durationMs: 380,
      isComplete: (s) => s.requests.some((r) => r.process === 'P2' && r.resource === 'R1'),
      nextStepId: 'dl_10_wait'
    },
    {
      id: 'dl_10_wait',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 10: Both Processes Waiting',
      explanation: 'P1 and P2 both enter the blocked state — neither can finish to release its held resource.',
      visualAction: 'Animate P1 & P2 waiting',
      initialState: s9,
      expectedState: s10,
      durationMs: 420,
      isComplete: (s) => s.blockedProcesses.length === 2,
      nextStepId: 'dl_11_cycle'
    },
    {
      id: 'dl_11_cycle',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 11: Highlight Circular Dependency',
      explanation: 'Deadlock detection finds the closed single-instance cycle: P1 → R2 → P2 → R1 → P1.',
      visualAction: 'Highlight circular wait cycle',
      initialState: s10,
      expectedState: s11,
      durationMs: 420,
      isComplete: (s) => s.cycleHighlight,
      nextStepId: 'dl_12_blocked'
    },
    {
      id: 'dl_12_blocked',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 12: Why Execution Is Blocked',
      explanation: 'Because R1 and R2 have only 1 instance each, zero unblocked processes remain to reduce the graph.',
      visualAction: 'Confirm RAG reduction fails (0 reducible)',
      initialState: s11,
      expectedState: s11,
      durationMs: 340,
      isComplete: () => true,
      nextStepId: 'dl_13_break'
    },
    {
      id: 'dl_13_break',
      stageKind: 'PLAYER_ACTION',
      title: 'Step 13: Break the Cycle (Player Action)',
      explanation: 'Break Circular Wait by releasing or cancelling one dependency so a process can finish.',
      visualAction: 'Player selects recovery action',
      requiresPlayerAction: true,
      actionPrompt: 'Click "Break Circular Wait (Cancel P2 → R1)" or "Preempt R1" below to recover from deadlock.',
      initialState: s11,
      expectedState: s13Broken,
      durationMs: 0,
      validateAction: (action) => {
        if (action === 'break_p2_r1' || action === 'preempt_r1') {
          return {
            valid: true,
            feedback: 'Cycle broken! P2 can finish and release R2.',
            nextState: s13Broken
          };
        }
        return { valid: false, feedback: 'Choose "Break Circular Wait (Cancel P2 → R1)" to break the cycle.' };
      },
      isComplete: (s) => !s.cycleHighlight,
      nextStepId: 'dl_14_recovery'
    },
    {
      id: 'dl_14_recovery',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 14: Demonstrate Recovery',
      explanation: 'P2 releases R2, allowing P1 to acquire R2, finish execution, and restore system throughput.',
      visualAction: 'Animate P1 acquiring R2 & clearing requests',
      initialState: s13Broken,
      expectedState: s14Recovered,
      durationMs: 420,
      isComplete: (s) => s.blockedProcesses.length === 0,
      nextStepId: 'dl_15_final'
    },
    {
      id: 'dl_15_final',
      stageKind: 'RESULT',
      title: 'Step 15: Final Resource Allocation Graph',
      explanation: 'Deadlock resolved! Graph reduction succeeds with zero blocked processes.',
      visualAction: 'Display deadlock-free final RAG',
      initialState: s14Recovered,
      expectedState: s14Recovered,
      durationMs: 0,
      isComplete: () => true,
      nextStepId: null
    }
  ];
}
