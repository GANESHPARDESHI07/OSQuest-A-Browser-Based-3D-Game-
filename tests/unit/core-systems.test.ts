import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../../src/core/EventBus';
import { GameLoop } from '../../src/core/GameLoop';
import { ModuleRegistry } from '../../src/core/ModuleRegistry';
import { GameState } from '../../src/core/GameState';
import { SceneManager } from '../../src/core/SceneManager';
import { SettingsManager } from '../../src/core/SettingsManager';
import { InputManager } from '../../src/core/InputManager';
import { NotificationManager } from '../../src/core/NotificationManager';
import { OperatingSystemsSubjectModule } from '../../src/subjects/operating-systems';
import { registerSubject } from '../../src/subjects/contracts/Registration';
import { migrateAndValidateSave } from '../../src/persistence/Migrations';
import { HintSystem } from '../../src/learning/HintSystem';
import { OS_LEARNING_GUIDES } from '../../src/subjects/operating-systems/learning/osLearningContent';

describe('Core Architecture, Persistence & Progression', () => {
  it('registers OperatingSystemsSubjectModule cleanly via SubjectModule contract', () => {
    const registry = new ModuleRegistry();
    const osMod = new OperatingSystemsSubjectModule();
    registerSubject(registry, osMod);

    expect(registry.get('operating-systems')).toBeDefined();
    expect(registry.getAllMissions()).toHaveLength(6);
    expect(registry.getAllWorlds()).toHaveLength(7);
    expect(registry.getAllNpcs()).toHaveLength(1);
    expect(registry.getAllGuides()).toHaveLength(6);
  });

  it('requires all mission objectives to complete before awarding XP and achievements', () => {
    const bus = new EventBus();
    const osMod = new OperatingSystemsSubjectModule();
    const state = new GameState(bus);
    state.setMissionCatalog(osMod.registerMissions());

    state.completeObjective('os_mission_cpu', 'cpu_talk_prof');
    expect(state.completeMissionIfReady('os_mission_cpu')).toBe(false);

    state.completeObjective('os_mission_cpu', 'cpu_collect_procs');
    state.completeObjective('os_mission_cpu', 'cpu_verify_sim');
    expect(state.completeMissionIfReady('os_mission_cpu')).toBe(true);

    expect(state.isMissionCompleted('os_mission_cpu')).toBe(true);
    // 250 mission XP + 100 achievement bonus = 350
    expect(state.getXp()).toBe(350);
  });

  it('recovers corrupted saves and migrates legacy v0 saves safely', () => {
    const corrupted = migrateAndValidateSave('not-valid-save-object');
    expect(corrupted.recovered).toBe(true);
    expect(corrupted.data.schemaVersion).toBe(1);

    const legacy = migrateAndValidateSave({ xp: 400, completed: ['os_scheduler'] });
    expect(legacy.recovered).toBe(true);
    expect(legacy.data.xp).toBe(400);
    expect(legacy.data.completedMissions).toContain('os_scheduler');
  });

  it('delivers 3 progressive hint tiers without repeating past tier 3', () => {
    const hints = new HintSystem();
    const guide = OS_LEARNING_GUIDES[0];
    const h1 = hints.getNextHint(guide);
    const h2 = hints.getNextHint(guide);
    const h3 = hints.getNextHint(guide);
    expect(h1.tier).toBe(1);
    expect(h2.tier).toBe(2);
    expect(h3.tier).toBe(3);
    expect(h3.hasMore).toBe(false);
  });

  it('ignores gameplay actions while user is typing in an input element', () => {
    const bus = new EventBus();
    const settings = new SettingsManager(bus);
    const input = new InputManager(settings);
    const handler = vi.fn();
    input.onAction('journal', handler);

    const field = document.createElement('input');
    document.body.appendChild(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }));
    expect(handler).not.toHaveBeenCalled();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', bubbles: true }));
    expect(handler).toHaveBeenCalledTimes(1);
    input.dispose();
    field.remove();
  });

  it('disposes Three.js geometries and materials on scene cleanup', () => {
    const sm = new SceneManager();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const geoSpy = vi.spyOn(geo, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');
    sm.scene.add(new THREE.Mesh(geo, mat));

    sm.clearScene();
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(sm.scene.children).toHaveLength(0);
  });

  it('defaults to integrated GPU (low-power) and cancels requestAnimationFrame when paused', () => {
    const bus = new EventBus();
    const settings = new SettingsManager(bus);
    expect(settings.get().gpuPreference).toBe('integrated');
    expect(settings.get().maxFps).toBe(60);

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 42);
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const loop = new GameLoop(() => {}, 60);
    loop.start();
    expect(rafSpy).toHaveBeenCalledTimes(1);

    loop.setPaused(true);
    expect(cancelSpy).toHaveBeenCalledWith(42);
    loop.stop();
    rafSpy.mockRestore();
    cancelSpy.mockRestore();
  });

  it('suppresses duplicate notifications and caps toast stack to 3', () => {
    const box = document.createElement('div');
    const nm = new NotificationManager(box);

    expect(nm.push({ title: 'Locked', message: 'Complete CPU first', tone: 'warning' })).toBe(true);
    expect(nm.push({ title: 'Locked', message: 'Complete CPU first', tone: 'warning' })).toBe(false);
    expect(nm.push({ title: 'A', message: '1' })).toBe(true);
    expect(nm.push({ title: 'B', message: '2' })).toBe(true);
    expect(nm.push({ title: 'C', message: '3' })).toBe(true);
    expect(box.children.length).toBe(3);
  });
});
