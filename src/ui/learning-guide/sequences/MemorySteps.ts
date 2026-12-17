import {
  MemoryManagementSimulation,
  PageReplacementAlgorithm
} from '../../../simulations/memory/MemoryManagementSimulation';
import { ProgressiveStep } from '../../../simulations/common/StepExecutionEngine';

export interface MemoryStepState {
  referenceString: number[];
  stepCursor: number;
  frames: Array<number | null>;
  tlb: number[];
  pageTable: Record<number, number | null>;
  activePage: number | null;
  lastOutcome: 'NONE' | 'HIT' | 'TLB_HIT' | 'FAULT';
  evictedPage: number | null;
  pageHits: number;
  pageFaults: number;
  hitRatioPercent: number;
}

const sim = new MemoryManagementSimulation();

export function buildMemorySteps(
  algorithm: PageReplacementAlgorithm
): Array<ProgressiveStep<MemoryStepState, number>> {
  const refs = [7, 0, 1, 2, 0, 3, 0, 4];
  const res = sim.run({
    algorithm,
    frameCount: 3,
    referenceString: refs,
    tlbCapacity: 2
  });

  const empty: MemoryStepState = {
    referenceString: [],
    stepCursor: -1,
    frames: [],
    tlb: [],
    pageTable: {},
    activePage: null,
    lastOutcome: 'NONE',
    evictedPage: null,
    pageHits: 0,
    pageFaults: 0,
    hitRatioPercent: 0
  };
  const withRefs: MemoryStepState = { ...empty, referenceString: refs };
  const withFrames: MemoryStepState = { ...withRefs, frames: [null, null, null] };

  // Find the first eviction step (usually ref index 3 = Page 2) for Player Action!
  const firstEvictIdx = res.finalState.timeline.findIndex((t) => t.evicted !== null);
  const evictStep = firstEvictIdx >= 0 ? res.finalState.timeline[firstEvictIdx] : null;
  const expectedVictim = evictStep?.evicted ?? 7;

  const steps: Array<ProgressiveStep<MemoryStepState, number>> = [
    {
      id: 'mem_1_intro',
      stageKind: 'INTRODUCTION',
      title: `Step 1: Introduce Virtual Memory (${algorithm})`,
      explanation: `Watch how the MMU maps virtual pages through the TLB and Page Table into 3 physical RAM frames using ${algorithm}.`,
      visualAction: 'Introduce Virtual Memory & Paging',
      initialState: empty,
      expectedState: empty,
      durationMs: 0,
      isComplete: () => true,
      nextStepId: 'mem_2_refs'
    },
    {
      id: 'mem_2_refs',
      stageKind: 'INITIAL_STATE',
      title: 'Step 2: Load Page Reference String',
      explanation: `Load CPU page request stream: [${refs.join(', ')}].`,
      visualAction: 'Load reference queue',
      initialState: empty,
      expectedState: withRefs,
      durationMs: 320,
      isComplete: (s) => s.referenceString.length > 0,
      nextStepId: 'mem_3_frames'
    },
    {
      id: 'mem_3_frames',
      stageKind: 'SIMULATION_TASK',
      title: 'Step 3: Initialize 3 Physical RAM Frames',
      explanation: 'Initialize Frame 0, Frame 1, Frame 2 and an empty 2-entry TLB cache.',
      visualAction: 'Initialize RAM frame slots & TLB',
      initialState: withRefs,
      expectedState: withFrames,
      durationMs: 320,
      isComplete: (s) => s.frames.length === 3,
      nextStepId: 'mem_ref_0'
    }
  ];

  let hits = 0;
  let faults = 0;
  res.events.forEach((ev, idx) => {
    const row = res.finalState.timeline[idx];
    const prevFrames = idx === 0 ? [null, null, null] : res.finalState.timeline[idx - 1].frames;
    const prevTlb = idx === 0 ? [] : res.events[idx - 1].state.tlb;
    const prevPt = idx === 0 ? {} : res.events[idx - 1].state.pageTable;

    const prevState: MemoryStepState = {
      referenceString: refs,
      stepCursor: idx - 1,
      frames: [...prevFrames],
      tlb: [...prevTlb],
      pageTable: { ...prevPt },
      activePage: row.reference,
      lastOutcome: 'NONE',
      evictedPage: null,
      pageHits: hits,
      pageFaults: faults,
      hitRatioPercent: idx > 0 ? Math.round((hits / idx) * 100) : 0
    };

    if (row.hit) hits++;
    else faults++;

    const nextState: MemoryStepState = {
      referenceString: refs,
      stepCursor: idx,
      frames: [...row.frames],
      tlb: [...ev.state.tlb],
      pageTable: { ...ev.state.pageTable },
      activePage: row.reference,
      lastOutcome: row.hit ? (row.tlbHit ? 'TLB_HIT' : 'HIT') : 'FAULT',
      evictedPage: row.evicted,
      pageHits: hits,
      pageFaults: faults,
      hitRatioPercent: Math.round((hits / (idx + 1)) * 100)
    };

    // Before the first eviction, insert a Player Action asking which page to evict!
    if (idx === firstEvictIdx && evictStep) {
      steps.push({
        id: `mem_evict_action`,
        stageKind: 'PLAYER_ACTION',
        title: `Player Action: Identify ${algorithm} Victim Page`,
        explanation: `RAM is full [${prevFrames.join(', ')}] and Page ${row.reference} causes a Page Fault. Which page must ${algorithm} evict?`,
        visualAction: 'Player picks victim page to evict',
        requiresPlayerAction: true,
        actionPrompt: `Select the victim page in [${prevFrames.join(', ')}] that ${algorithm} should evict when Page ${row.reference} arrives.`,
        initialState: prevState,
        expectedState: nextState,
        durationMs: 0,
        validateAction: (chosenPage) => {
          if (chosenPage === expectedVictim) {
            return {
              valid: true,
              feedback: `Correct! ${algorithm} evicts Page ${expectedVictim} and loads Page ${row.reference} into its frame.`,
              nextState
            };
          }
          return {
            valid: false,
            feedback: `Not Page ${chosenPage} — under ${algorithm}, check which resident page is oldest/LRU/farthest.`
          };
        },
        isComplete: (s) => s.stepCursor >= idx,
        nextStepId: idx < res.events.length - 1 ? `mem_ref_${idx + 1}` : 'mem_final'
      });
      return;
    }

    steps.push({
      id: `mem_ref_${idx}`,
      stageKind: 'SIMULATION_TASK',
      title: `Ref ${idx + 1}: Page ${row.reference} (${row.hit ? 'HIT' : 'FAULT'})`,
      explanation: ev.description,
      visualAction: row.hit
        ? `Hit Page ${row.reference} (${row.tlbHit ? 'TLB Hit' : 'Page Table Hit'})`
        : `Page Fault: load Page ${row.reference}${row.evicted !== null ? `, evict Page ${row.evicted}` : ''} & update Page Table/TLB`,
      initialState: prevState,
      expectedState: nextState,
      durationMs: 360,
      isComplete: (s) => s.stepCursor >= idx,
      nextStepId: idx < res.events.length - 1 ? `mem_ref_${idx + 1}` : 'mem_final'
    });
  });

  const finalState: MemoryStepState = {
    referenceString: refs,
    stepCursor: refs.length - 1,
    frames: res.finalState.frames,
    tlb: res.finalState.tlb,
    pageTable: res.finalState.pageTable,
    activePage: null,
    lastOutcome: 'NONE',
    evictedPage: null,
    pageHits: res.metrics.pageHits,
    pageFaults: res.metrics.pageFaults,
    hitRatioPercent: res.metrics.hitRatioPercent
  };

  steps.push({
    id: 'mem_final',
    stageKind: 'RESULT',
    title: `Final ${algorithm} Paging Summary`,
    explanation: `${algorithm} completed ${refs.length} references: ${res.metrics.pageHits} hits (${res.metrics.hitRatioPercent}%), ${res.metrics.pageFaults} faults, ${res.metrics.tlbHits} TLB hits.`,
    visualAction: 'Display final Page Table, TLB & Hit Ratio',
    initialState: finalState,
    expectedState: finalState,
    durationMs: 0,
    isComplete: () => true,
    nextStepId: null
  });

  return steps;
}
