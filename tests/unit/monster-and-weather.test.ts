import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { MonsterSystem } from '../../src/world/entities/MonsterSystem';
import { EventBus } from '../../src/core/EventBus';
import { GameState } from '../../src/core/GameState';
import { SettingsManager } from '../../src/core/SettingsManager';
import { LightingSystem } from '../../src/engine/renderer/Lighting';

describe('Monsters, Blaster Unlock, Death Reset & Weather Environments', () => {
  it('attracts monsters in range, attacks player, unlocks weapon on OS module completion, and resets on death', () => {
    const bus = new EventBus();
    const state = new GameState(bus);
    const monsters = new MonsterSystem();

    expect(state.getHealth()).toBe(100);
    expect(state.hasWeapon()).toBe(false);
    expect(monsters.getAliveCount()).toBe(4);

    // Move player near glitch_1 (14, -2) -> monster chases & attacks
    const target = monsters.monsters[0];
    for (let i = 0; i < 60; i++) {
      const res = monsters.update(0.05, i * 0.05, target.x + 1.4, target.z);
      if (res.damageDealt > 0) {
        state.damagePlayer(res.damageDealt);
      }
    }
    expect(target.chasing).toBe(true);
    expect(state.getHealth()).toBeLessThan(100);

    // Completing an OS concept module equips the OS Blaster
    state.recordLearningChallenge('deadlock', true, 0, 60);
    expect(state.hasWeapon()).toBe(true);

    // Two blaster hits (50 dmg each) eliminate a monster
    const hit1 = monsters.damageMonster(target.id, 50);
    expect(hit1.hit).toBe(true);
    expect(hit1.killed).toBe(false);
    const hit2 = monsters.damageMonster(target.id, 50);
    expect(hit2.killed).toBe(true);
    expect(monsters.getAliveCount()).toBe(3);

    // Player death -> clean restart resets health, locks blaster & resets all monsters
    state.damagePlayer(100);
    expect(state.getHealth()).toBe(0);
    state.resetHealth();
    state.lockWeapon();
    monsters.resetAll();
    expect(state.getHealth()).toBe(100);
    expect(state.hasWeapon()).toBe(false);
    expect(monsters.getAliveCount()).toBe(4);
  });

  it('builds articulated monster legs & face meshes and continuously respawns killed monsters when player has the gun', () => {
    const scene = new THREE.Scene();
    const monsters = new MonsterSystem();
    monsters.attachToScene(scene);

    const first = monsters.monsters[0];
    expect(first.leftLeg).toBeDefined();
    expect(first.rightLeg).toBeDefined();
    expect(first.head).toBeDefined();
    expect(first.jaw).toBeDefined();
    expect(first.hpBarFill).toBeDefined();
    expect(scene.children.length).toBe(4);

    // Kill first monster
    monsters.damageMonster(first.id, 100);
    expect(first.alive).toBe(false);
    expect(monsters.getAliveCount()).toBe(3);

    // Without gun (allowRespawn = false), monster stays defeated
    for (let i = 0; i < 130; i++) {
      monsters.update(0.05, i * 0.05, 0, 34, false);
    }
    expect(monsters.getAliveCount()).toBe(3);

    // With gun equipped (allowRespawn = true), killed monster respawns after delay
    let respawnObserved = false;
    for (let i = 0; i < 130; i++) {
      const res = monsters.update(0.05, i * 0.05, 0, 34, true);
      if (res.respawned.length > 0) respawnObserved = true;
    }
    expect(respawnObserved).toBe(true);
    expect(first.alive).toBe(true);
    expect(monsters.getAliveCount()).toBe(4);
  });

  it('defaults to Day environment and toggles Night (stars), Rain, and Snow cleanly', () => {
    const bus = new EventBus();
    const settings = new SettingsManager(bus);
    expect(settings.get().environmentMode).toBe('day');

    const scene = new THREE.Scene();
    const lighting = new LightingSystem(scene, settings.get());

    // Find stars, rain, snow objects in scene
    const pointsObjs = scene.children.filter((c): c is THREE.Points => c instanceof THREE.Points);
    const lineObjs = scene.children.filter((c): c is THREE.LineSegments => c instanceof THREE.LineSegments);
    expect(pointsObjs.length).toBe(2); // stars + snow
    expect(lineObjs.length).toBe(1); // rain

    // Day default: stars, rain, snow hidden
    expect(pointsObjs.every((p) => !p.visible)).toBe(true);
    expect(lineObjs[0].visible).toBe(false);

    // Switch to Night -> stars visible
    settings.update({ environmentMode: 'night' });
    lighting.applySettings(settings.get(), scene);
    lighting.update(0.016, new THREE.Vector3(0, 1.2, 0), scene);
    expect(pointsObjs.some((p) => p.visible)).toBe(true);
    expect(lineObjs[0].visible).toBe(false);

    // Switch to Rain -> rain streaks visible
    settings.update({ environmentMode: 'rain' });
    lighting.applySettings(settings.get(), scene);
    lighting.update(0.016, new THREE.Vector3(0, 1.2, 0), scene);
    expect(lineObjs[0].visible).toBe(true);

    // Switch to Snow -> snow particles visible
    settings.update({ environmentMode: 'snow' });
    lighting.applySettings(settings.get(), scene);
    lighting.update(0.016, new THREE.Vector3(0, 1.2, 0), scene);
    expect(pointsObjs.some((p) => p.visible)).toBe(true);
    expect(lineObjs[0].visible).toBe(false);
  });
});
