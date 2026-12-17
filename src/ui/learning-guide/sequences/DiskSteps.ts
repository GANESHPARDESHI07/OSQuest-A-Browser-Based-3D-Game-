import {
  DiskAlgorithm,
  DiskSchedulingSimulation
} from '../../../simulations/disk/DiskSchedulingSimulation';
import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export interface DiskStepState {
  platterReady: boolean;
  tracksReady: boolean;
  head: number;
  requests: number[];
  serviced: number[];
  sequence: number[];
  totalMovement: number;
  algorithm: DiskAlgorithm;
  direction: 'up' | 'down';
}

const sim = new DiskSchedulingSimulation();

export function buildDiskSteps(
  algorithm: DiskAlgorithm,
  direction: 'up' | 'down' = 'up'
): Array<ProgressiveStep<DiskStepState, string>> {
  const requests = [98, 183, 37, 122, 14, 124, 65, 67];
  const initialHead = 53;
  const res = sim.run({ algorithm, initialHead, requests, direction });

  const s1: DiskStepState = { platterReady: false, tracksReady: false, head: initialHead, requests: [], serviced: [], sequence: [initialHead], totalMovement: 0, algorithm, direction };
  const s2: DiskStepState = { ...s1, platterReady: true };
  const s3: DiskStepState = { ...s2, tracksReady: true };
  const s4: DiskStepState = { ...s3, head: initialHead };
  const s5: DiskStepState = { ...s4, requests };

  const steps: Array<ProgressiveStep<DiskStepState, string>> = [
    { id: 'disk_1', stageKind: 'INTRODUCTION', title: `Step 1: Introduce Disk Scheduling (${algorithm})`, explanation: `Watch the disk actuator arm serve cylinder requests using ${algorithm} and measure total head movement.`, visualAction: 'Introduce Disk I/O Scheduling', initialState: s1, expectedState: s1, durationMs: 0, isComplete: () => true, nextStepId: 'disk_2' },
    { id: 'disk_2', stageKind: 'INITIAL_STATE', title: 'Step 2: Load Disk Platter', explanation: 'Initialize rotating magnetic platter surface.', visualAction: 'Render disk platter', initialState: s1, expectedState: s2, durationMs: 280, isComplete: (s) => s.platterReady, nextStepId: 'disk_3' },
    { id: 'disk_3', stageKind: 'SIMULATION_TASK', title: 'Step 3: Initialize Tracks 0..199', explanation: 'Calibrate concentric cylinders from track 0 (inner) to 199 (outer).', visualAction: 'Draw concentric cylinder rings', initialState: s2, expectedState: s3, durationMs: 280, isComplete: (s) => s.tracksReady, nextStepId: 'disk_4' },
    { id: 'disk_4', stageKind: 'SIMULATION_TASK', title: 'Step 4: Place Disk Head at Track 53', explanation: 'Position the actuator read/write head at starting cylinder 53.', visualAction: 'Move seek arm to cylinder 53', initialState: s3, expectedState: s4, durationMs: 300, isComplete: (s) => s.head === 53, nextStepId: 'disk_5' },
    { id: 'disk_5', stageKind: 'SIMULATION_TASK', title: 'Step 5: Load Pending I/O Requests', explanation: `Pending cylinder queue: [${requests.join(', ')}].`, visualAction: 'Spawn request pins on tracks', initialState: s4, expectedState: s5, durationMs: 320, isComplete: (s) => s.requests.length === requests.length, nextStepId: 'disk_6_action' },
    {
      id: 'disk_6_action',
      stageKind: 'PLAYER_ACTION',
      title: `Step 6: Confirm ${algorithm} Direction (Player Action)`,
      explanation: `Verify the starting head direction before ${algorithm} begins sweeping.`,
      visualAction: 'Player confirms sweep direction',
      requiresPlayerAction: true,
      actionPrompt: `Click "Start ${algorithm} (${direction.toUpperCase()})" to begin servicing requests.`,
      initialState: s5,
      expectedState: s5,
      durationMs: 0,
      validateAction: (act) => {
        if (act === 'confirm_dir') {
          return { valid: true, feedback: `${algorithm} (${direction}) initialized! Continue to watch each seek step.` };
        }
        return { valid: false, feedback: `Click "Start ${algorithm}" to begin.` };
      },
      isComplete: () => true,
      nextStepId: 'disk_ev_0'
    }
  ];

  let runningMove = 0;
  res.events.forEach((ev, idx) => {
    const stepMove = ev.state.steps[ev.state.steps.length - 1];
    const prevMove = runningMove;
    runningMove += stepMove?.distance ?? 0;

    const prevState: DiskStepState = {
      platterReady: true,
      tracksReady: true,
      head: idx === 0 ? initialHead : res.events[idx - 1].state.currentHead,
      requests,
      serviced: idx === 0 ? [] : res.events[idx - 1].state.sequence.slice(1),
      sequence: idx === 0 ? [initialHead] : res.events[idx - 1].state.sequence,
      totalMovement: prevMove,
      algorithm,
      direction
    };

    const nextState: DiskStepState = {
      platterReady: true,
      tracksReady: true,
      head: ev.state.currentHead,
      requests,
      serviced: ev.state.sequence.slice(1),
      sequence: ev.state.sequence,
      totalMovement: runningMove,
      algorithm,
      direction
    };

    const isBoundary =
      (algorithm === 'SCAN' || algorithm === 'C-SCAN') &&
      (ev.state.currentHead === 199 || ev.state.currentHead === 0);

    steps.push({
      id: `disk_ev_${idx}`,
      stageKind: 'SIMULATION_TASK',
      title: isBoundary
        ? `Boundary Reversal at Track ${ev.state.currentHead}`
        : `Seek Step ${idx + 1}: → Track ${ev.state.currentHead}`,
      explanation: isBoundary
        ? `${algorithm} reaches cylinder ${ev.state.currentHead} before reversing/wrapping (+${stepMove?.distance ?? 0} cyl).`
        : `${ev.description}. Running total = ${runningMove} cylinders.`,
      visualAction: `Move actuator arm to track ${ev.state.currentHead}`,
      initialState: prevState,
      expectedState: nextState,
      durationMs: 360,
      isComplete: (s) => s.head === ev.state.currentHead,
      nextStepId: idx < res.events.length - 1 ? `disk_ev_${idx + 1}` : 'disk_final'
    });
  });

  const finalState: DiskStepState = {
    platterReady: true,
    tracksReady: true,
    head: res.finalState.currentHead,
    requests,
    serviced: res.finalState.sequence.slice(1),
    sequence: res.finalState.sequence,
    totalMovement: res.metrics.totalHeadMovement,
    algorithm,
    direction
  };

  steps.push({
    id: 'disk_final',
    stageKind: 'RESULT',
    title: `Final ${algorithm} Seek Summary`,
    explanation: `${algorithm} completed with Total Head Movement = ${res.metrics.totalHeadMovement} cylinders (Average Seek = ${res.metrics.averageSeekLength} cyl).`,
    visualAction: 'Display full seek trajectory & total movement',
    initialState: finalState,
    expectedState: finalState,
    durationMs: 0,
    isComplete: () => true,
    nextStepId: null
  });

  return steps;
}
