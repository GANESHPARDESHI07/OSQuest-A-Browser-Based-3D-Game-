import { describe, it, expect } from 'vitest';
import {
  PROFESSOR_PATROL_WAYPOINTS,
  ProfessorPatrolController
} from '../../src/world/campus/ProfessorPatrol';

describe('Walking Campus Professor Patrol (Goals 11–12)', () => {
  it('patrols continuously across all campus districts without getting stuck', () => {
    const patrol = new ProfessorPatrolController(PROFESSOR_PATROL_WAYPOINTS);
    const visitedZones = new Set<string>();
    const visitedModules = new Set<string>();

    // Simulate 180 seconds of campus patrol with player far away
    for (let i = 0; i < 180 * 20; i++) {
      patrol.update(0.05, 99, 99);
      const st = patrol.getState();
      visitedZones.add(st.currentWaypoint.zoneId);
      visitedModules.add(st.currentWaypoint.moduleId);
    }

    expect(visitedZones.size).toBe(7);
    expect(visitedModules.size).toBe(6);
  });

  it('pauses, turns toward approaching player, enters INTERACTING on dialogue, and resumes afterward', () => {
    const patrol = new ProfessorPatrolController(PROFESSOR_PATROL_WAYPOINTS);
    // Advance past initial idle pause so Professor is actively walking
    for (let i = 0; i < 60; i++) {
      patrol.update(0.05, 99, 99);
    }
    expect(patrol.getState().animState).toBe('WALKING');

    const pos = patrol.getState();
    // Place player 1.5m to the east of the Professor
    patrol.update(0.05, pos.x + 1.5, pos.z);
    expect(patrol.getState().animState).toBe('IDLE');
    expect(patrol.getState().yaw).toBeGreaterThan(0);

    patrol.setDialogueOpen(true);
    patrol.update(0.05, pos.x + 1.5, pos.z);
    expect(patrol.getState().animState).toBe('INTERACTING');

    // Close dialogue & walk player away -> Professor resumes patrol
    patrol.setDialogueOpen(false);
    patrol.update(0.05, 99, 99);
    expect(patrol.getState().animState).toBe('WALKING');
  });
});
