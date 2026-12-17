import { describe, it, expect } from 'vitest';
import { SynchronizationSimulation } from '../../src/simulations/synchronization/SynchronizationSimulation';
import { FileSystemSimulation } from '../../src/simulations/filesystem/FileSystemSimulation';
import { DiskSchedulingSimulation } from '../../src/simulations/disk/DiskSchedulingSimulation';

describe('OS Subsystems Simulations (Sync, File System, Disk)', () => {
  it('models lost updates in race_condition and prevents them with mutex_protected', () => {
    const sync = new SynchronizationSimulation();
    const unsafe = sync.run({ scenario: 'race_condition', steps: 8 });
    expect(unsafe.metrics.raceErrors).toBe(8);
    expect(unsafe.metrics.finalCounter).toBeLessThan(unsafe.metrics.expectedCounter);

    const safe = sync.run({ scenario: 'mutex_protected', steps: 8 });
    expect(safe.metrics.raceErrors).toBe(0);
    expect(safe.metrics.finalCounter).toBe(safe.metrics.expectedCounter);

    const philDeadlock = sync.run({ scenario: 'dining_philosophers', philosopherStrategy: 'naive_deadlock' });
    expect(philDeadlock.metrics.deadlocked).toBe(1);
  });

  it('demonstrates contiguous external fragmentation vs indexed allocation success', () => {
    const fsSim = new FileSystemSimulation();
    // 9 blocks contiguous: a=[0,1,2], b=[3,4,5], c=[6,7,8]. Delete a & c -> 6 free (3 + 3), max run 3 < 5!
    const contigOps = [
      { op: 'create' as const, path: '/a.bin', sizeBlocks: 3 },
      { op: 'create' as const, path: '/b.bin', sizeBlocks: 3 },
      { op: 'create' as const, path: '/c.bin', sizeBlocks: 3 },
      { op: 'delete' as const, path: '/a.bin' },
      { op: 'delete' as const, path: '/c.bin' },
      { op: 'create' as const, path: '/big.bin', sizeBlocks: 5 }
    ];
    const contig = fsSim.run({ strategy: 'contiguous', totalBlocks: 9, operations: contigOps });
    expect(contig.metrics.failedOperations).toBe(1);

    // 12 blocks indexed: a(2+1), b(2+1), c(2+1), d(2+1) = 12; delete a & c -> 6 scattered free blocks -> /big(5+1) succeeds!
    const indexedOps = [
      { op: 'create' as const, path: '/a.bin', sizeBlocks: 2 },
      { op: 'create' as const, path: '/b.bin', sizeBlocks: 2 },
      { op: 'create' as const, path: '/c.bin', sizeBlocks: 2 },
      { op: 'create' as const, path: '/d.bin', sizeBlocks: 2 },
      { op: 'delete' as const, path: '/a.bin' },
      { op: 'delete' as const, path: '/c.bin' },
      { op: 'create' as const, path: '/big.bin', sizeBlocks: 5 }
    ];
    const indexed = fsSim.run({ strategy: 'indexed', totalBlocks: 12, operations: indexedOps });
    expect(indexed.metrics.failedOperations).toBe(0);
  });

  it('computes exact textbook disk head movement across FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK', () => {
    const disk = new DiskSchedulingSimulation();
    const requests = [98, 183, 37, 122, 14, 124, 65, 67];

    expect(disk.run({ algorithm: 'FCFS', initialHead: 53, requests }).metrics.totalHeadMovement).toBe(640);
    expect(disk.run({ algorithm: 'SSTF', initialHead: 53, requests }).metrics.totalHeadMovement).toBe(236);
    expect(disk.run({ algorithm: 'SCAN', initialHead: 53, requests, direction: 'down' }).metrics.totalHeadMovement).toBe(236);
    expect(disk.run({ algorithm: 'C-SCAN', initialHead: 53, requests, direction: 'up' }).metrics.totalHeadMovement).toBe(382);
    expect(disk.run({ algorithm: 'LOOK', initialHead: 53, requests, direction: 'up' }).metrics.totalHeadMovement).toBe(299);
    expect(disk.run({ algorithm: 'C-LOOK', initialHead: 53, requests, direction: 'up' }).metrics.totalHeadMovement).toBe(322);
  });
});
