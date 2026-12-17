import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export type SyncProgressiveMode =
  | 'producer_consumer'
  | 'mutex'
  | 'semaphores'
  | 'race_condition'
  | 'critical_section';

export interface SyncStepState {
  producerReady: boolean;
  consumerReady: boolean;
  buffer: string[];
  bufferCapacity: number;
  emptySem: number;
  fullSem: number;
  mutexOwner: string | null;
  mutexProtected: boolean;
  sharedCounter: number;
  expectedCounter: number;
  raceErrors: number;
  conditionNote: string;
}

export function buildSyncSteps(
  mode: SyncProgressiveMode
): Array<ProgressiveStep<SyncStepState, string>> {
  if (mode !== 'producer_consumer') {
    const start: SyncStepState = {
      producerReady: true,
      consumerReady: true,
      buffer: [],
      bufferCapacity: 3,
      emptySem: mode === 'semaphores' ? 2 : 1,
      fullSem: 0,
      mutexOwner: null,
      mutexProtected: mode === 'mutex' || mode === 'critical_section',
      sharedCounter: 0,
      expectedCounter: 0,
      raceErrors: 0,
      conditionNote: `Mode: ${mode.replace('_', ' ')}`
    };
    const raceStale: SyncStepState = {
      ...start,
      mutexProtected: false,
      sharedCounter: 1,
      expectedCounter: 2,
      raceErrors: 1,
      conditionNote: 'Thread-A and Thread-B both read counter=0 and wrote 1 → Lost Update!'
    };
    const protectedRun: SyncStepState = {
      ...start,
      mutexProtected: true,
      mutexOwner: 'Thread-B',
      emptySem: 0,
      sharedCounter: 2,
      expectedCounter: 2,
      raceErrors: 0,
      conditionNote: 'Mutex serialized Thread-A then Thread-B → counter=2 (0 race errors)'
    };

    return [
      {
        id: `${mode}_intro`,
        stageKind: 'INTRODUCTION',
        title: `Step 1: Introduce ${mode.replace('_', ' ').toUpperCase()}`,
        explanation: 'Observe how concurrent threads interact with shared variables and why mutual exclusion prevents data corruption.',
        visualAction: 'Initialize shared memory & threads',
        initialState: start,
        expectedState: start,
        durationMs: 0,
        isComplete: () => true,
        nextStepId: `${mode}_step1`
      },
      {
        id: `${mode}_step1`,
        stageKind: 'SIMULATION_TASK',
        title: 'Step 2: Concurrent Interleaving Without Protection',
        explanation: 'Without a lock, Thread-A and Thread-B enter the critical section simultaneously and overwrite each other.',
        visualAction: 'Demonstrate lost-update race condition',
        initialState: start,
        expectedState: raceStale,
        durationMs: 420,
        isComplete: (s) => s.raceErrors === 1,
        nextStepId: `${mode}_action`
      },
      {
        id: `${mode}_action`,
        stageKind: 'PLAYER_ACTION',
        title: 'Step 3: Engage Synchronization (Player Action)',
        explanation: 'Protect the critical section so only one thread updates the shared variable at a time.',
        visualAction: 'Player engages Mutex / Semaphore lock',
        requiresPlayerAction: true,
        actionPrompt: 'Click "Engage Mutex / Semaphore Protection" to serialize the threads.',
        initialState: raceStale,
        expectedState: protectedRun,
        durationMs: 0,
        validateAction: (act) => {
          if (act === 'enable_mutex') {
            return {
              valid: true,
              feedback: 'Mutex engaged! Thread-A and Thread-B execute sequentially with 0 race errors.',
              nextState: protectedRun
            };
          }
          return { valid: false, feedback: 'Click "Engage Mutex / Semaphore Protection" to protect the critical section.' };
        },
        isComplete: (s) => s.mutexProtected && s.raceErrors === 0,
        nextStepId: `${mode}_result`
      },
      {
        id: `${mode}_result`,
        stageKind: 'RESULT',
        title: 'Step 4: Synchronized Execution Complete',
        explanation: 'Counter reached 2/2 with zero race errors and safe lock release.',
        visualAction: 'Display synchronized final state',
        initialState: { ...protectedRun, mutexOwner: null, emptySem: 1 },
        expectedState: { ...protectedRun, mutexOwner: null, emptySem: 1 },
        durationMs: 0,
        isComplete: () => true,
        nextStepId: null
      }
    ];
  }

  // GOAL 08: Full 14-step Producer-Consumer sequence
  const s1: SyncStepState = {
    producerReady: false,
    consumerReady: false,
    buffer: [],
    bufferCapacity: 3,
    emptySem: 3,
    fullSem: 0,
    mutexOwner: null,
    mutexProtected: true,
    sharedCounter: 0,
    expectedCounter: 0,
    raceErrors: 0,
    conditionNote: 'Shared bounded buffer (capacity = 3)'
  };
  const s2: SyncStepState = { ...s1, producerReady: true };
  const s3: SyncStepState = { ...s2, consumerReady: true };
  const s4: SyncStepState = { ...s3, conditionNote: 'Initialized buffer[3], empty=3, full=0, mutex=1' };
  const s5: SyncStepState = { ...s4, mutexOwner: 'Producer', conditionNote: 'Producer creates Item-1 and waits(empty)' };
  const s6: SyncStepState = { ...s5, buffer: ['Item-1'], conditionNote: 'Inserted Item-1 into buffer[0]' };
  const s7: SyncStepState = { ...s6, emptySem: 2, fullSem: 1, mutexOwner: null, conditionNote: 'Semaphores updated: empty=2, full=1' };
  const s8: SyncStepState = { ...s7, mutexOwner: 'Consumer', conditionNote: 'Consumer requests item: wait(full) & acquire mutex' };
  const s9: SyncStepState = { ...s8, buffer: [], emptySem: 3, fullSem: 0, mutexOwner: null, conditionNote: 'Removed Item-1; empty=3, full=0' };
  const s10: SyncStepState = { ...s9, conditionNote: 'Empty-buffer condition: Consumer blocks on wait(full=0) instead of busy-waiting!' };
  const s11: SyncStepState = { ...s10, mutexProtected: false, buffer: ['Item-2', 'CORRUPT'], raceErrors: 1, sharedCounter: 1, expectedCounter: 2, conditionNote: 'Without mutex: simultaneous writes corrupt buffer slot & lose updates!' };
  const s12: SyncStepState = { ...s11, mutexProtected: true, mutexOwner: 'Producer', conditionNote: 'Introduce Mutex lock around critical section' };
  const s13: SyncStepState = { ...s12, buffer: ['Item-2', 'Item-3'], emptySem: 1, fullSem: 2, mutexOwner: null, raceErrors: 0, sharedCounter: 2, expectedCounter: 2, conditionNote: 'Mutex-protected insert succeeded cleanly!' };

  return [
    { id: 'pc_1', stageKind: 'INTRODUCTION', title: 'Step 1: Introduce Shared Resources', explanation: 'Producer-Consumer coordinates threads sharing a finite buffer using semaphores and a mutex.', visualAction: 'Introduce shared buffer', initialState: s1, expectedState: s1, durationMs: 0, isComplete: () => true, nextStepId: 'pc_2' },
    { id: 'pc_2', stageKind: 'INITIAL_STATE', title: 'Step 2: Load Producer Thread', explanation: 'Producer generates data items for the shared queue.', visualAction: 'Spawn Producer', initialState: s1, expectedState: s2, durationMs: 280, isComplete: (s) => s.producerReady, nextStepId: 'pc_3' },
    { id: 'pc_3', stageKind: 'SIMULATION_TASK', title: 'Step 3: Load Consumer Thread', explanation: 'Consumer reads and removes items from the shared queue.', visualAction: 'Spawn Consumer', initialState: s2, expectedState: s3, durationMs: 280, isComplete: (s) => s.consumerReady, nextStepId: 'pc_4' },
    { id: 'pc_4', stageKind: 'SIMULATION_TASK', title: 'Step 4: Initialize Bounded Buffer', explanation: 'Buffer size = 3 slots, empty = 3, full = 0, mutex = 1.', visualAction: 'Allocate 3-slot buffer', initialState: s3, expectedState: s4, durationMs: 320, isComplete: () => true, nextStepId: 'pc_5' },
    { id: 'pc_5', stageKind: 'SIMULATION_TASK', title: 'Step 5: Producer Creates Item-1', explanation: 'Producer executes wait(empty) and locks mutex before writing.', visualAction: 'Producer acquires mutex', initialState: s4, expectedState: s5, durationMs: 340, isComplete: (s) => s.mutexOwner === 'Producer', nextStepId: 'pc_6' },
    { id: 'pc_6', stageKind: 'SIMULATION_TASK', title: 'Step 6: Animate Insertion into Buffer', explanation: 'Producer places Item-1 into buffer slot 0.', visualAction: 'Insert Item-1 into slot 0', initialState: s5, expectedState: s6, durationMs: 380, isComplete: (s) => s.buffer.length === 1, nextStepId: 'pc_7' },
    { id: 'pc_7', stageKind: 'SIMULATION_TASK', title: 'Step 7: Update Semaphore Values', explanation: 'Producer unlocks mutex and calls signal(full): empty=2, full=1.', visualAction: 'empty: 3→2, full: 0→1', initialState: s6, expectedState: s7, durationMs: 320, isComplete: (s) => s.fullSem === 1, nextStepId: 'pc_8' },
    { id: 'pc_8', stageKind: 'SIMULATION_TASK', title: 'Step 8: Consumer Requests an Item', explanation: 'Consumer calls wait(full) and acquires mutex.', visualAction: 'Consumer acquires mutex', initialState: s7, expectedState: s8, durationMs: 340, isComplete: (s) => s.mutexOwner === 'Consumer', nextStepId: 'pc_9' },
    { id: 'pc_9', stageKind: 'SIMULATION_TASK', title: 'Step 9: Animate Item Removal', explanation: 'Consumer removes Item-1 and calls signal(empty): empty=3, full=0.', visualAction: 'Remove Item-1 & update semaphores', initialState: s8, expectedState: s9, durationMs: 380, isComplete: (s) => s.buffer.length === 0, nextStepId: 'pc_10' },
    { id: 'pc_10', stageKind: 'SIMULATION_TASK', title: 'Step 10: Empty-Buffer Condition', explanation: 'With full=0, Consumer cleanly blocks until Producer signals a new item.', visualAction: 'Highlight Consumer blocked on empty buffer', initialState: s9, expectedState: s10, durationMs: 340, isComplete: () => true, nextStepId: 'pc_11' },
    { id: 'pc_11', stageKind: 'SIMULATION_TASK', title: 'Step 11: Unsynchronized Race Condition', explanation: 'Without mutex protection, concurrent access corrupts shared buffer indices!', visualAction: 'Demonstrate buffer race corruption', initialState: s10, expectedState: s11, durationMs: 420, isComplete: (s) => s.raceErrors > 0, nextStepId: 'pc_12' },
    {
      id: 'pc_12',
      stageKind: 'PLAYER_ACTION',
      title: 'Step 12: Introduce Mutex Protection (Player Action)',
      explanation: 'Engage the Mutex lock so Producer and Consumer never touch the buffer simultaneously.',
      visualAction: 'Player engages Mutex guard',
      requiresPlayerAction: true,
      actionPrompt: 'Click "Engage Mutex / Semaphore Protection" to fix the race condition.',
      initialState: s11,
      expectedState: s12,
      durationMs: 0,
      validateAction: (act) => {
        if (act === 'enable_mutex') {
          return { valid: true, feedback: 'Mutex protection enabled! Critical section is now mutually exclusive.', nextState: s12 };
        }
        return { valid: false, feedback: 'Click "Engage Mutex / Semaphore Protection" to serialize buffer access.' };
      },
      isComplete: (s) => s.mutexProtected,
      nextStepId: 'pc_13'
    },
    { id: 'pc_13', stageKind: 'SIMULATION_TASK', title: 'Step 13: Demonstrate Correct Synchronization', explanation: 'Producer safely inserts Item-2 and Item-3 with zero race errors.', visualAction: 'Safely insert Item-2 & Item-3', initialState: s12, expectedState: s13, durationMs: 380, isComplete: (s) => s.raceErrors === 0 && s.buffer.length === 2, nextStepId: 'pc_14' },
    { id: 'pc_14', stageKind: 'RESULT', title: 'Step 14: Final Execution State', explanation: 'Buffer contains [Item-2, Item-3], empty=1, full=2, 0 race errors.', visualAction: 'Display synchronized summary', initialState: s13, expectedState: s13, durationMs: 0, isComplete: () => true, nextStepId: null }
  ];
}
