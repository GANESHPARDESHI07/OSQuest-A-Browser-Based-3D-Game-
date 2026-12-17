import { ISimulationEngine } from '../common/SimulationEngine';
import { SimulationEngineResult, SimulationStepEvent } from '../common/SimulationEvents';

export type PageReplacementAlgorithm = 'FIFO' | 'LRU' | 'OPTIMAL';

export interface MemoryInput {
  algorithm: PageReplacementAlgorithm;
  frameCount: number;
  referenceString: number[];
  tlbCapacity?: number;
  pageSizeBytes?: number;
  sampleVirtualAddress?: number;
}

export interface MemoryFrameStep {
  reference: number;
  frames: Array<number | null>;
  hit: boolean;
  tlbHit: boolean;
  evicted: number | null;
}

export interface MemoryState {
  frames: Array<number | null>;
  tlb: number[];
  pageTable: Record<number, number | null>;
  timeline: MemoryFrameStep[];
  addressTranslation: {
    virtualAddress: number;
    pageSizeBytes: number;
    pageNumber: number;
    offset: number;
    frameNumber: number | null;
    physicalAddress: number | null;
  };
}

export interface MemoryMetrics {
  totalReferences: number;
  pageHits: number;
  pageFaults: number;
  evictions: number;
  tlbHits: number;
  hitRatioPercent: number;
  faultRatioPercent: number;
  tlbHitRatioPercent: number;
  memoryUtilizationPercent: number;
  [key: string]: number | string;
}

/**
 * Deterministic Virtual Memory, Paging, TLB, and Page Replacement Engine (FIFO, LRU, Optimal).
 */
export class MemoryManagementSimulation
  implements ISimulationEngine<MemoryInput, MemoryState, MemoryMetrics>
{
  public readonly id = 'memory_management';
  public readonly name = 'Virtual Memory & Paging Simulator';

  run(input: MemoryInput): SimulationEngineResult<MemoryState, MemoryMetrics> {
    const frameCount = Math.max(1, Math.min(12, Math.floor(input.frameCount)));
    const tlbCapacity = Math.max(0, Math.floor(input.tlbCapacity ?? 2));
    const pageSizeBytes = Math.max(64, Math.floor(input.pageSizeBytes ?? 4096));
    const refs = input.referenceString.map((p) => Math.max(0, Math.floor(p)));

    const frames: Array<number | null> = Array(frameCount).fill(null);
    const fifoQueue: number[] = [];
    const lruLastUsed = new Map<number, number>();
    const tlb: number[] = [];
    const pageTable: Record<number, number | null> = {};
    const timeline: MemoryFrameStep[] = [];
    const events: SimulationStepEvent<MemoryState>[] = [];

    let pageHits = 0;
    let pageFaults = 0;
    let evictions = 0;
    let tlbHits = 0;

    refs.forEach((page, stepIdx) => {
      let tlbHit = false;
      if (tlbCapacity > 0 && tlb.includes(page)) {
        tlbHit = true;
        tlbHits++;
        // Refresh TLB LRU order
        tlb.splice(tlb.indexOf(page), 1);
        tlb.push(page);
      }

      const frameIdx = frames.indexOf(page);
      let hit = false;
      let evicted: number | null = null;

      if (frameIdx !== -1) {
        hit = true;
        pageHits++;
        lruLastUsed.set(page, stepIdx);
        if (!tlbHit && tlbCapacity > 0) {
          if (tlb.length >= tlbCapacity) tlb.shift();
          tlb.push(page);
        }
      } else {
        pageFaults++;
        const emptyIdx = frames.indexOf(null);
        if (emptyIdx !== -1) {
          frames[emptyIdx] = page;
          fifoQueue.push(page);
          pageTable[page] = emptyIdx;
        } else {
          let victimPage = frames[0]!;
          if (input.algorithm === 'FIFO') {
            victimPage = fifoQueue.shift()!;
            fifoQueue.push(page);
          } else if (input.algorithm === 'LRU') {
            let oldestUse = Infinity;
            for (const candidate of frames) {
              if (candidate === null) continue;
              const usedAt = lruLastUsed.get(candidate) ?? -1;
              if (usedAt < oldestUse) {
                oldestUse = usedAt;
                victimPage = candidate;
              }
            }
          } else {
            // OPTIMAL: evict page used farthest in future (or never used again)
            let farthest = -1;
            for (const candidate of frames) {
              if (candidate === null) continue;
              const nextUse = refs.indexOf(candidate, stepIdx + 1);
              if (nextUse === -1) {
                victimPage = candidate;
                break;
              }
              if (nextUse > farthest) {
                farthest = nextUse;
                victimPage = candidate;
              }
            }
          }

          const victimSlot = frames.indexOf(victimPage);
          evicted = victimPage;
          evictions++;
          pageTable[victimPage] = null;
          frames[victimSlot] = page;
          pageTable[page] = victimSlot;

          // Evict invalidated translation from TLB too
          const tlbIdx = tlb.indexOf(victimPage);
          if (tlbIdx !== -1) tlb.splice(tlbIdx, 1);
        }

        lruLastUsed.set(page, stepIdx);
        if (tlbCapacity > 0) {
          if (tlb.length >= tlbCapacity) tlb.shift();
          tlb.push(page);
        }
      }

      const stepRow: MemoryFrameStep = {
        reference: page,
        frames: [...frames],
        hit,
        tlbHit,
        evicted
      };
      timeline.push(stepRow);

      events.push({
        stepIndex: stepIdx,
        time: stepIdx,
        description: hit
          ? `Ref Page ${page}: HIT (${tlbHit ? 'TLB Hit' : 'Page Table Hit'})`
          : `Ref Page ${page}: PAGE FAULT${evicted !== null ? ` (evicted Page ${evicted})` : ''}`,
        state: {
          frames: [...frames],
          tlb: [...tlb],
          pageTable: { ...pageTable },
          timeline: timeline.map((t) => ({ ...t, frames: [...t.frames] })),
          addressTranslation: this.translateAddress(
            input.sampleVirtualAddress ?? (refs[refs.length - 1] ?? 0) * pageSizeBytes + 256,
            pageSizeBytes,
            pageTable
          )
        }
      });
    });

    const total = refs.length;
    const occupiedFrames = frames.filter((f) => f !== null).length;
    const sampleVa = input.sampleVirtualAddress ?? (refs[refs.length - 1] ?? 0) * pageSizeBytes + 256;
    const finalTranslation = this.translateAddress(sampleVa, pageSizeBytes, pageTable);

    const finalState: MemoryState = {
      frames: [...frames],
      tlb: [...tlb],
      pageTable,
      timeline,
      addressTranslation: finalTranslation
    };

    const hitRatioPercent = total > 0 ? Number(((pageHits / total) * 100).toFixed(2)) : 0;
    const faultRatioPercent = total > 0 ? Number(((pageFaults / total) * 100).toFixed(2)) : 0;
    const tlbHitRatioPercent = total > 0 ? Number(((tlbHits / total) * 100).toFixed(2)) : 0;
    const memoryUtilizationPercent = Number(((occupiedFrames / frameCount) * 100).toFixed(2));

    return {
      simulationType: this.id,
      algorithm: input.algorithm,
      initialState: {
        frames: Array(frameCount).fill(null),
        tlb: [],
        pageTable: {},
        timeline: [],
        addressTranslation: finalTranslation
      },
      finalState,
      metrics: {
        totalReferences: total,
        pageHits,
        pageFaults,
        evictions,
        tlbHits,
        hitRatioPercent,
        faultRatioPercent,
        tlbHitRatioPercent,
        memoryUtilizationPercent
      },
      events,
      explanation: `${input.algorithm} with ${frameCount} physical frames processed ${total} references: ${pageHits} hits (${hitRatioPercent}%), ${pageFaults} page faults, ${evictions} evictions.`
    };
  }

  translateAddress(
    virtualAddress: number,
    pageSizeBytes: number,
    pageTable: Record<number, number | null>
  ): MemoryState['addressTranslation'] {
    const va = Math.max(0, Math.floor(virtualAddress));
    const pageNumber = Math.floor(va / pageSizeBytes);
    const offset = va % pageSizeBytes;
    const frameNumber = pageTable[pageNumber] ?? null;
    const physicalAddress = frameNumber !== null ? frameNumber * pageSizeBytes + offset : null;
    return {
      virtualAddress: va,
      pageSizeBytes,
      pageNumber,
      offset,
      frameNumber,
      physicalAddress
    };
  }

  /**
   * Segmentation translation helper: Segment ID + Offset -> Physical Address with bounds checking.
   */
  translateSegmentedAddress(
    segmentId: number,
    offset: number,
    segmentTable: Record<number, { base: number; limit: number }>
  ): { valid: boolean; physicalAddress: number | null; reason: string } {
    const seg = segmentTable[segmentId];
    if (!seg) {
      return { valid: false, physicalAddress: null, reason: `Segment ${segmentId} does not exist.` };
    }
    if (offset < 0 || offset >= seg.limit) {
      return {
        valid: false,
        physicalAddress: null,
        reason: `Segmentation fault: offset ${offset} exceeds limit ${seg.limit}.`
      };
    }
    return {
      valid: true,
      physicalAddress: seg.base + offset,
      reason: `Translated Seg ${segmentId} + ${offset} -> Physical ${seg.base + offset}`
    };
  }
}
