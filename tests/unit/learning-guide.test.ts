// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import { GameState } from '../../src/core/GameState';
import { ModuleRegistry } from '../../src/core/ModuleRegistry';
import { AudioManager } from '../../src/core/AudioManager';
import { SettingsManager } from '../../src/core/SettingsManager';
import { OperatingSystemsSubjectModule } from '../../src/subjects/operating-systems';
import { LearningGuideView } from '../../src/ui/learning-guide/LearningGuideView';
import { migrateAndValidateSave } from '../../src/persistence/Migrations';
import { OS_QUESTION_BANK, selectModuleQuestions } from '../../src/subjects/operating-systems/learning/osQuestionBank';

describe('Unified Learning Guide Framework (Goals 02–13)', () => {
  function setupGuide(initialModule = 0) {
    const bus = new EventBus();
    const state = new GameState(bus);
    const settings = new SettingsManager(bus);
    const audio = new AudioManager(settings);
    const registry = new ModuleRegistry();
    registry.register(new OperatingSystemsSubjectModule());
    const root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(root);

    let closed = false;
    const view = new LearningGuideView(
      root,
      state,
      registry,
      audio,
      { onClose: () => { closed = true; } },
      initialModule
    );
    return { root, state, view, isClosed: () => closed };
  }

  it('renders 70/30 layout, all 6 modules, all 7 stages, and footer actions', () => {
    const { root, view } = setupGuide(0);

    expect(root.querySelectorAll('[data-lg-mod]').length).toBe(6);
    expect(root.querySelectorAll('[data-lg-stage]').length).toBe(7);
    expect(root.querySelector('#lg-main-workspace')).not.toBeNull();
    expect(root.querySelector('#lg-concept-panel')).not.toBeNull();
    expect(root.querySelector('#lg-prof-note')).not.toBeNull();
    expect(root.querySelector('#lg-back')).not.toBeNull();
    expect(root.querySelector('#lg-continue')).not.toBeNull();
    expect(root.querySelector('#lg-hint')).not.toBeNull();
    expect(root.querySelector('#lg-start-exp')).not.toBeNull();
    expect(root.querySelector('#lg-reset')).not.toBeNull();
    expect(root.querySelector('#lg-attempt-challenge')).not.toBeNull();

    // Navigate through all 6 modules and verify Stage 1..7 renders cleanly
    for (let m = 0; m < 6; m++) {
      root.querySelector<HTMLButtonElement>(`[data-lg-mod="${m}"]`)!.click();
      for (let s = 0; s < 7; s++) {
        root.querySelector<HTMLButtonElement>(`[data-lg-stage="${s}"]`)!.click();
        expect(root.querySelector('#lg-progress-strip')?.textContent).toContain(`Section ${s + 1} / 7`);
        expect(root.querySelectorAll('.lg-concept-card').length).toBeGreaterThanOrEqual(3);
      }
    }

    view.dispose();
  });

  it('verifies Deadlocks reference module challenge, 4 Coffman cards, and duplicate-XP prevention', () => {
    const { root, state, view } = setupGuide(1); // Deadlocks
    const conceptText = root.querySelector('#lg-concept-panel')?.textContent ?? '';
    expect(conceptText).toContain('Mutual Exclusion');
    expect(conceptText).toContain('Hold and Wait');
    expect(conceptText).toContain('No Preemption');
    expect(conceptText).toContain('Circular Wait');

    // Jump to Practical Challenge
    root.querySelector<HTMLButtonElement>('#lg-attempt-challenge')!.click();
    expect(root.querySelector('#lg-ch-svg-host') || root.querySelector('#dl-ch-svg-host')).not.toBeNull();

    // Break circular wait & verify
    root.querySelector<HTMLButtonElement>('#dl-ch-drop-req')!.click();
    root.querySelector<HTMLButtonElement>('#dl-ch-verify')!.click();
    const xpAfterFirst = state.getXp();
    expect(xpAfterFirst).toBe(60);
    expect(root.querySelector('#lg-prof-note')?.textContent).toContain('+60 XP');

    // Re-verifying must NOT duplicate XP
    root.querySelector<HTMLButtonElement>('#dl-ch-verify')!.click();
    expect(state.getXp()).toBe(60);

    // Save/Restore migration preserves learningProgress
    const migrated = migrateAndValidateSave(state.getSnapshot());
    expect(migrated.recovered).toBe(false);
    expect(migrated.data.learningProgress.deadlock.challengePassed).toBe(true);

    view.dispose();
  });

  it('verifies File Systems interactive create/delete/rename & Knowledge Check XP', () => {
    const { root, state, view } = setupGuide(4); // File Systems
    root.querySelector<HTMLButtonElement>('#lg-start-exp')!.click();
    root.querySelector<HTMLButtonElement>('#fs-btn-create')!.click();
    expect(root.querySelector('#lg-main-workspace')?.textContent).toContain('/kernel/app.dat');

    // Knowledge check stage
    root.querySelector<HTMLButtonElement>('[data-lg-stage="6"]')!.click();
    // Correct answers for fs_q1 (1), fs_q2 (0), fs_q3 (0)
    root.querySelector<HTMLButtonElement>('[data-lg-quiz="fs_q1"][data-opt="1"]')!.click();
    root.querySelector<HTMLButtonElement>('[data-lg-quiz="fs_q2"][data-opt="0"]')!.click();
    root.querySelector<HTMLButtonElement>('[data-lg-quiz="fs_q3"][data-opt="0"]')!.click();
    root.querySelector<HTMLButtonElement>('#lg-quiz-submit')!.click();

    expect(state.getXp()).toBe(40);
    // Resubmitting does not award duplicate XP
    root.querySelector<HTMLButtonElement>('#lg-quiz-submit')!.click();
    expect(state.getXp()).toBe(40);

    view.dispose();
  });

  it('launches Progressive Step-by-Step Simulation from Introduction and prevents duplicate task XP', () => {
    const { root, state, view } = setupGuide(1); // Deadlocks
    const startBtn = root.querySelector<HTMLButtonElement>('#dl-intro-start')!;
    expect(startBtn).not.toBeNull();
    startBtn.click();

    // Now on Stage 1 (Progressive Simulation)
    expect(root.querySelector('#prog-step-banner')).not.toBeNull();
    expect(root.querySelector('#prog-start')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('#prog-start')!.click();
    expect(root.querySelector('#prog-step-banner')?.textContent).toContain('Load Process P1');

    // Duplicate task completion never awards duplicate XP
    const beforeXp = state.getXp();
    state.recordLearningTaskStatus('deadlock', 'test_task_1', 'COMPLETED', 5);
    expect(state.getXp()).toBe(beforeXp + 5);
    state.recordLearningTaskStatus('deadlock', 'test_task_1', 'COMPLETED', 5);
    expect(state.getXp()).toBe(beforeXp + 5);

    view.dispose();
  });

  it('provides a large foundational question bank and serves different random questions across restarts', () => {
    const modules = ['cpu', 'deadlock', 'memory', 'sync', 'filesystem', 'disk'] as const;
    for (const mod of modules) {
      expect(OS_QUESTION_BANK[mod].length).toBeGreaterThanOrEqual(16);
      const r1 = selectModuleQuestions(mod, 1, 5);
      const prevIds = new Set(r1.map((q) => q.id));
      const r2 = selectModuleQuestions(mod, 2, 5, prevIds);
      expect(r1.length).toBe(5);
      expect(r2.length).toBe(5);
      const overlap = r2.filter((q) => prevIds.has(q.id));
      expect(overlap.length).toBe(0);
    }
  });
});
