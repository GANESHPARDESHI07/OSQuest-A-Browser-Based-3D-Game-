import { describe, it, expect } from 'vitest';
import { StepExecutionEngine } from '../../src/simulations/common/StepExecutionEngine';
import { buildDeadlockSteps } from '../../src/ui/learning-guide/sequences/DeadlockSteps';
import { buildCpuSteps } from '../../src/ui/learning-guide/sequences/CpuSteps';
import { buildMemorySteps } from '../../src/ui/learning-guide/sequences/MemorySteps';
import { buildSyncSteps } from '../../src/ui/learning-guide/sequences/SyncSteps';
import { buildFileSystemSteps } from '../../src/ui/learning-guide/sequences/FileSystemSteps';
import { buildDiskSteps } from '../../src/ui/learning-guide/sequences/DiskSteps';

describe('StepExecutionEngine & Progressive Module Sequences (Goals 01–14)', () => {
  it('enforces Intro -> Start Learning -> Player Action gating -> Previous -> Reset -> non-blocking animation', () => {
    const snapshots: string[] = [];
    const steps = buildDeadlockSteps('coffman');
    const engine = new StepExecutionEngine(steps, (s) => snapshots.push(`${s.step.id}:${s.status}`));

    expect(engine.getSnapshot().status).toBe('INTRO');
    expect(engine.getSnapshot().stepIndex).toBe(0);

    // Start Learning enters step 1 (ANIMATING if rAF exists, or completes when advanced)
    engine.startLearning();
    expect(engine.getSnapshot().stepIndex).toBe(1);

    // Overlapping Continue while animating is safely blocked (or advances if already complete)
    if (engine.getSnapshot().status === 'ANIMATING') {
      expect(engine.continueStep()).toBe(false);
      engine.pause();
      expect(engine.getSnapshot().status).toBe('PAUSED');
      engine.resume();
      expect(engine.getSnapshot().status).toBe('ANIMATING');
      engine.advanceAnimation(1000);
    }

    expect(engine.getSnapshot().taskStatus).toBe('COMPLETED');
    // Step 2 -> Step 3 -> Step 4 (Player Action)
    expect(engine.continueStep()).toBe(true);
    engine.advanceAnimation(1000);
    expect(engine.continueStep()).toBe(true);
    engine.advanceAnimation(1000);
    expect(engine.continueStep()).toBe(true);
    expect(engine.getSnapshot().step.requiresPlayerAction).toBe(true);
    expect(engine.getSnapshot().status).toBe('AWAITING_ACTION');

    // Continue blocked until valid player action
    expect(engine.continueStep()).toBe(false);

    // Wrong action marks FAILED
    const bad = engine.submitPlayerAction('wrong_action');
    expect(bad.valid).toBe(false);
    expect(engine.getSnapshot().taskStatus).toBe('FAILED');

    // Valid action marks COMPLETED
    const good = engine.submitPlayerAction('break_p2_r1');
    expect(good.valid).toBe(true);
    expect(engine.getSnapshot().taskStatus).toBe('COMPLETED');

    // Previous restores previous step cleanly
    expect(engine.previousStep()).toBe(true);
    expect(engine.getSnapshot().stepIndex).toBe(3);

    // Reset restores step 0 INTRO cleanly
    engine.reset();
    expect(engine.getSnapshot().stepIndex).toBe(0);
    expect(engine.getSnapshot().status).toBe('INTRO');
    engine.dispose();
  });

  it('builds complete progressive sequences for all 6 modules', () => {
    expect(buildDeadlockSteps('circular_wait').length).toBe(15);
    expect(buildDeadlockSteps('bankers').length).toBeGreaterThanOrEqual(6);
    expect(buildCpuSteps('SJF').length).toBeGreaterThanOrEqual(10);
    expect(buildCpuSteps('RR', 2).length).toBeGreaterThanOrEqual(10);
    expect(buildMemorySteps('LRU').length).toBeGreaterThanOrEqual(11);
    expect(buildSyncSteps('producer_consumer').length).toBe(14);
    expect(buildFileSystemSteps('indexed').length).toBe(13);
    expect(buildDiskSteps('SCAN', 'up').length).toBeGreaterThanOrEqual(13);
  });
});
