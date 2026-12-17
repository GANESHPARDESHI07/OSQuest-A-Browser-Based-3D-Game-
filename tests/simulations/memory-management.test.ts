import { describe, it, expect } from 'vitest';
import { MemoryManagementSimulation } from '../../src/simulations/memory/MemoryManagementSimulation';

describe('MemoryManagementSimulation', () => {
  const sim = new MemoryManagementSimulation();
  const textbookRefs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];

  it('computes exact FIFO page faults for textbook 20-reference string (3 frames)', () => {
    const res = sim.run({ algorithm: 'FIFO', frameCount: 3, referenceString: textbookRefs });
    expect(res.metrics.pageFaults).toBe(15);
    expect(res.metrics.pageHits).toBe(5);
  });

  it('computes exact LRU page faults and evicts Page 7 on [7,0,1] -> 2', () => {
    const stepCheck = sim.run({ algorithm: 'LRU', frameCount: 3, referenceString: [7, 0, 1, 2] });
    expect(stepCheck.finalState.timeline[3].evicted).toBe(7);
    expect(stepCheck.finalState.frames).toEqual([2, 0, 1]);

    const full = sim.run({ algorithm: 'LRU', frameCount: 3, referenceString: textbookRefs });
    expect(full.metrics.pageFaults).toBe(12);
    expect(full.metrics.pageHits).toBe(8);
  });

  it('computes exact Optimal page replacement (9 faults on textbook string)', () => {
    const res = sim.run({ algorithm: 'OPTIMAL', frameCount: 3, referenceString: textbookRefs });
    expect(res.metrics.pageFaults).toBe(9);
    expect(res.metrics.pageHits).toBe(11);
  });

  it('tracks TLB hits and virtual-to-physical address translation', () => {
    const res = sim.run({
      algorithm: 'LRU',
      frameCount: 3,
      tlbCapacity: 2,
      pageSizeBytes: 4096,
      referenceString: [1, 2, 1, 2],
      sampleVirtualAddress: 4096 * 2 + 512
    });
    expect(res.metrics.tlbHits).toBe(2);
    expect(res.finalState.addressTranslation.pageNumber).toBe(2);
    expect(res.finalState.addressTranslation.offset).toBe(512);
    expect(res.finalState.addressTranslation.physicalAddress).toBe(1 * 4096 + 512);
  });

  it('validates segmentation bounds checking', () => {
    const segTable = { 0: { base: 1400, limit: 1000 } };
    expect(sim.translateSegmentedAddress(0, 400, segTable)).toMatchObject({ valid: true, physicalAddress: 1800 });
    expect(sim.translateSegmentedAddress(0, 1200, segTable).valid).toBe(false);
  });
});
