import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export type SynchronizationScenario =
  | 'race_condition'
  | 'mutex_protected'
  | 'producer_consumer'
  | 'readers_writers'
  | 'dining_philosophers';

export interface SynchronizationInput {
  scenario: SynchronizationScenario;
  steps?: number;
  bufferCapacity?: number;
  mutexEnabled?: boolean;
  philosopherStrategy?: 'naive_deadlock' | 'resource_hierarchy';
}

export interface SynchronizationState {
  sharedCounter: number;
  expectedCounter: number;
  mutexOwner: string | null;
  semaphoreValue: number;
  bufferItems: number;
  bufferCapacity: number;
  activeReaders: number;
  activeWriter: boolean;
  philosophersEating: number[];
  deadlocked: boolean;
  raceErrors: number;
}

export interface SynchronizationMetrics {
  finalCounter: number;
  expectedCounter: number;
  raceErrors: number;
  deadlocked: number; // 1 or 0
  throughputOps: number;
  [key: string]: number | string;
}

/**
 * Deterministic Concurrency & Synchronization Simulation Engine.
 * Covers race conditions, mutexes, semaphores, Producer-Consumer, Readers-Writers,
 * and Dining Philosophers (naive deadlock vs resource-hierarchy prevention).
 */
export class SynchronizationSimulation
  implements ISimulationEngine<SynchronizationInput, SynchronizationState, SynchronizationMetrics>
{
  public readonly id = 'synchronization';
  public readonly name = 'Process Synchronization Simulator';

  run(input: SynchronizationInput): SimulationEngineResult<SynchronizationState, SynchronizationMetrics> {
    const steps = Math.max(4, Math.min(32, Math.floor(input.steps ?? 12)));
    const bufferCapacity = Math.max(2, Math.min(8, Math.floor(input.bufferCapacity ?? 4)));
    const events: SimulationStepEvent<SynchronizationState>[] = [];

    const initialState: SynchronizationState = {
      sharedCounter: 0,
      expectedCounter: 0,
      mutexOwner: null,
      semaphoreValue: 1,
      bufferItems: 0,
      bufferCapacity,
      activeReaders: 0,
      activeWriter: false,
      philosophersEating: [],
      deadlocked: false,
      raceErrors: 0
    };

    const state: SynchronizationState = { ...initialState };
    let throughputOps = 0;

    if (input.scenario === 'race_condition' || input.scenario === 'mutex_protected') {
      const protectedByMutex = input.scenario === 'mutex_protected' || Boolean(input.mutexEnabled);
      for (let i = 0; i < steps; i++) {
        state.expectedCounter += 2;
        if (protectedByMutex) {
          state.mutexOwner = 'Thread-A';
          state.semaphoreValue = 0;
          state.sharedCounter += 1;
          state.mutexOwner = 'Thread-B';
          state.sharedCounter += 1;
          state.mutexOwner = null;
          state.semaphoreValue = 1;
          throughputOps += 2;
          events.push({
            stepIndex: i,
            time: i,
            description: `Step ${i + 1}: Mutex serialized Thread-A & Thread-B increments -> counter=${state.sharedCounter}`,
            state: { ...state }
          });
        } else {
          // Deterministic lost-update interleaving: both read stale value
          const staleRead = state.sharedCounter;
          state.sharedCounter = staleRead + 1;
          state.raceErrors += 1;
          throughputOps += 1;
          events.push({
            stepIndex: i,
            time: i,
            description: `Step ${i + 1}: RACE CONDITION! Thread-A & Thread-B both read ${staleRead} -> lost update (counter=${state.sharedCounter}, expected=${state.expectedCounter})`,
            state: { ...state }
          });
        }
      }
    } else if (input.scenario === 'producer_consumer') {
      for (let i = 0; i < steps; i++) {
        const isProduce = i % 3 !== 2;
        if (isProduce && state.bufferItems < bufferCapacity) {
          state.bufferItems += 1;
          throughputOps += 1;
          events.push({
            stepIndex: i,
            time: i,
            description: `Producer acquired mutex, produced item -> buffer=${state.bufferItems}/${bufferCapacity}`,
            state: { ...state }
          });
        } else if (state.bufferItems > 0) {
          state.bufferItems -= 1;
          throughputOps += 1;
          events.push({
            stepIndex: i,
            time: i,
            description: `Consumer acquired mutex, consumed item -> buffer=${state.bufferItems}/${bufferCapacity}`,
            state: { ...state }
          });
        } else {
          events.push({
            stepIndex: i,
            time: i,
            description: `Consumer blocked on empty semaphore (buffer=0)`,
            state: { ...state }
          });
        }
      }
    } else if (input.scenario === 'readers_writers') {
      for (let i = 0; i < steps; i++) {
        if (i % 4 === 3) {
          state.activeReaders = 0;
          state.activeWriter = true;
          state.semaphoreValue = 0;
          state.sharedCounter += 1;
          state.expectedCounter += 1;
          throughputOps += 1;
          events.push({
            stepIndex: i,
            time: i,
            description: `Writer acquired exclusive rw_mutex -> updated record v${state.sharedCounter}`,
            state: { ...state }
          });
          state.activeWriter = false;
          state.semaphoreValue = 1;
        } else {
          state.activeReaders = (i % 3) + 1;
          throughputOps += state.activeReaders;
          events.push({
            stepIndex: i,
            time: i,
            description: `${state.activeReaders} concurrent Reader(s) reading record v${state.sharedCounter} safely`,
            state: { ...state }
          });
        }
      }
    } else {
      // dining_philosophers
      const strategy = input.philosopherStrategy ?? 'resource_hierarchy';
      if (strategy === 'naive_deadlock') {
        state.deadlocked = true;
        state.philosophersEating = [];
        events.push({
          stepIndex: 0,
          time: 0,
          description: 'All 5 philosophers simultaneously picked up their left chopstick -> circular wait DEADLOCK!',
          state: { ...state }
        });
      } else {
        for (let i = 0; i < steps; i++) {
          const p1 = i % 5;
          const p2 = (i + 2) % 5;
          state.philosophersEating = [p1, p2];
          throughputOps += 2;
          events.push({
            stepIndex: i,
            time: i,
            description: `Resource hierarchy (lowest-numbered fork first): Philosophers P${p1} & P${p2} eating concurrently`,
            state: { ...state, philosophersEating: [...state.philosophersEating] }
          });
        }
      }
    }

    return {
      simulationType: this.id,
      algorithm: input.scenario,
      initialState,
      finalState: state,
      metrics: {
        finalCounter: state.sharedCounter,
        expectedCounter: state.expectedCounter,
        raceErrors: state.raceErrors,
        deadlocked: state.deadlocked ? 1 : 0,
        throughputOps
      },
      events,
      explanation: state.deadlocked
        ? 'Naive left-first acquisition caused circular wait among all 5 philosophers.'
        : state.raceErrors > 0
        ? `Without a mutex protecting the read-modify-write critical section, ${state.raceErrors} updates were lost.`
        : `Synchronization completed cleanly with ${throughputOps} conflict-free operations.`
    };
  }
}
