import {
  CpuSchedulerSimulation,
  GanttSegment,
  ProcessMetrics,
  ProcessSpec,
  SchedulingAlgorithm
} from '../../../simulations/scheduling/CpuSchedulerSimulation';
import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export interface CpuStepState {
  processes: ProcessSpec[];
  readyQueue: string[];
  runningProcess: string | null;
  completed: string[];
  gantt: GanttSegment[];
  time: number;
  highlightBurstCompare: boolean;
  avgWaitingTime: number | null;
  perProcess: ProcessMetrics[];
}

const sim = new CpuSchedulerSimulation();

export function buildCpuSteps(
  algorithm: SchedulingAlgorithm,
  quantum = 2
): Array<ProgressiveStep<CpuStepState, string>> {
  const workload: ProcessSpec[] = [
    { id: 'P1', arrivalTime: 0, burstTime: 8, priority: 3 },
    { id: 'P2', arrivalTime: 0, burstTime: 2, priority: 1 },
    { id: 'P3', arrivalTime: 0, burstTime: 5, priority: 2 }
  ];
  const simResult = sim.run({ algorithm, processes: workload, timeQuantum: quantum });
  const empty: CpuStepState = {
    processes: [],
    readyQueue: [],
    runningProcess: null,
    completed: [],
    gantt: [],
    time: 0,
    highlightBurstCompare: false,
    avgWaitingTime: null,
    perProcess: []
  };
  const loaded: CpuStepState = { ...empty, processes: workload };
  const queued: CpuStepState = { ...loaded, readyQueue: ['P1', 'P2', 'P3'] };
  const compared: CpuStepState = { ...queued, highlightBurstCompare: true };

  // Determine the expected first process for this algorithm
  const firstPid = simResult.events[0]?.state.runningProcess ?? 'P2';

  const steps: Array<ProgressiveStep<CpuStepState, string>> = [
    {
      id: 'cpu_1_intro',
      stageKind: 'INTRODUCTION',
      title: `Step 1: Introduce CPU Scheduling (${algorithm})`,
      explanation: `Learn how ${algorithm} selects Ready processes for the CPU core, updates the Gantt chart, and affects Waiting Time.`,
      visualAction: 'Prepare CPU Core & Ready Queue',
      initialState: empty,
      expectedState: empty,
      durationMs: 0,
      isComplete: () => true,
      nextStepId: 'cpu_2_load'
    },
    {
      id: 'cpu_2_load',
      stageKind: 'INITIAL_STATE',
      title: 'Step 2: Load Processes P1, P2, and P3',
      explanation: 'Three processes enter the system at t=0: P1 (8 ms), P2 (2 ms), and P3 (5 ms).',
      visualAction: 'Spawn P1, P2, P3 process records',
      initialState: empty,
      expectedState: loaded,
      durationMs: 360,
      isComplete: (s) => s.processes.length === 3,
      nextStepId: 'cpu_3_times'
    },
    {
      id: 'cpu_3_times',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 3: Arrival Time & Burst Time',
      explanation: 'Arrival Time is when a job becomes ready; Burst Time is the CPU execution duration it requires.',
      visualAction: 'Highlight Arrival=0 and Burst=8,2,5 ms',
      initialState: loaded,
      expectedState: loaded,
      durationMs: 320,
      isComplete: () => true,
      nextStepId: 'cpu_4_ready'
    },
    {
      id: 'cpu_4_ready',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 4: Load Processes into Ready Queue',
      explanation: 'All arrived processes are placed into the Ready Queue awaiting CPU dispatch.',
      visualAction: 'Enqueue P1, P2, P3 into Ready Queue',
      initialState: loaded,
      expectedState: queued,
      durationMs: 360,
      isComplete: (s) => s.readyQueue.length === 3,
      nextStepId: 'cpu_5_compare'
    },
    {
      id: 'cpu_5_compare',
      stageKind: 'SIMULATION_TASK',
      title: `Step 5: Evaluate ${algorithm} Criteria`,
      explanation:
        algorithm === 'SJF' || algorithm === 'SRTF'
          ? 'Compare burst times: P2 (2 ms) < P3 (5 ms) < P1 (8 ms).'
          : algorithm === 'PRIORITY'
          ? 'Compare priorities (1=highest): P2 (1) < P3 (2) < P1 (3).'
          : `Under ${algorithm}, inspect Ready Queue head and arrival order.`,
      visualAction: 'Compare Ready Queue candidates',
      initialState: queued,
      expectedState: compared,
      durationMs: 360,
      isComplete: (s) => s.highlightBurstCompare,
      nextStepId: 'cpu_6_player_pick'
    },
    {
      id: 'cpu_6_player_pick',
      stageKind: 'PLAYER_ACTION',
      title: `Step 6: Select Next Process (${algorithm})`,
      explanation: `Choose which Ready process ${algorithm} dispatches to the CPU core first.`,
      visualAction: 'Player clicks the next process to dispatch',
      requiresPlayerAction: true,
      actionPrompt: `Click the process that ${algorithm} should dispatch first from [P1(8ms,prio 3), P2(2ms,prio 1), P3(5ms,prio 2)].`,
      initialState: compared,
      expectedState: { ...compared, runningProcess: firstPid },
      durationMs: 0,
      validateAction: (pid) => {
        if (pid === firstPid) {
          return {
            valid: true,
            feedback: `Correct! ${algorithm} dispatches ${firstPid} first.`,
            nextState: { ...compared, runningProcess: firstPid }
          };
        }
        return {
          valid: false,
          feedback: `Not quite — check ${algorithm} rules! ${firstPid} should be dispatched first here.`
        };
      },
      isComplete: (s) => s.runningProcess === firstPid,
      nextStepId: 'cpu_ev_0'
    }
  ];

  // Add synchronized simulation events from CpuSchedulerSimulation
  simResult.events.forEach((ev, idx) => {
    const prevEv = idx > 0 ? simResult.events[idx - 1] : null;
    const prevState: CpuStepState = prevEv
      ? {
          processes: workload,
          readyQueue: prevEv.state.readyQueue,
          runningProcess: prevEv.state.runningProcess,
          completed: prevEv.state.completed,
          gantt: prevEv.state.gantt,
          time: prevEv.state.time,
          highlightBurstCompare: false,
          avgWaitingTime: null,
          perProcess: []
        }
      : { ...compared, runningProcess: firstPid };

    const nextState: CpuStepState = {
      processes: workload,
      readyQueue: ev.state.readyQueue,
      runningProcess: ev.state.runningProcess,
      completed: ev.state.completed,
      gantt: ev.state.gantt,
      time: ev.state.time,
      highlightBurstCompare: false,
      avgWaitingTime: null,
      perProcess: []
    };

    steps.push({
      id: `cpu_ev_${idx}`,
      stageKind: 'SIMULATION_TASK',
      title: `Step ${7 + idx}: Dispatch & Gantt Update (${ev.state.runningProcess ?? 'CPU'})`,
      explanation: ev.description,
      visualAction: `Move ${ev.state.runningProcess ?? 'process'} on CPU & extend Gantt to t=${ev.state.time}ms`,
      initialState: prevState,
      expectedState: nextState,
      durationMs: 380,
      isComplete: () => true,
      nextStepId: idx < simResult.events.length - 1 ? `cpu_ev_${idx + 1}` : 'cpu_final_result'
    });
  });

  const lastEv = simResult.events[simResult.events.length - 1];
  const finalState: CpuStepState = {
    processes: workload,
    readyQueue: [],
    runningProcess: null,
    completed: lastEv?.state.completed ?? ['P1', 'P2', 'P3'],
    gantt: simResult.finalState.gantt,
    time: simResult.metrics.totalTime,
    highlightBurstCompare: false,
    avgWaitingTime: simResult.metrics.avgWaitingTime,
    perProcess: simResult.metrics.perProcess
  };

  steps.push({
    id: 'cpu_final_result',
    stageKind: 'RESULT',
    title: 'Final Results & Waiting Time Summary',
    explanation: `${algorithm} finished all 3 processes in ${simResult.metrics.totalTime} ms with Average Waiting Time = ${simResult.metrics.avgWaitingTime.toFixed(2)} ms and CPU Utilization = ${simResult.metrics.cpuUtilizationPercent}%.`,
    visualAction: 'Display final Gantt chart and per-process metrics',
    initialState: finalState,
    expectedState: finalState,
    durationMs: 0,
    isComplete: () => true,
    nextStepId: null
  });

  return steps;
}
