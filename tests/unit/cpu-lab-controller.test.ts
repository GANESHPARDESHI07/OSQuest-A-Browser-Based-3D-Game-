import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { CpuLabController, CpuLabRig } from '../../src/labs/cpu-scheduling/CpuLabController';

function makeMockRig(): CpuLabRig {
  const capsules = new Map();
  for (const id of ['P1', 'P2', 'P3', 'P4']) {
    capsules.set(id, {
      id,
      mesh: new THREE.Group(),
      targetPos: new THREE.Vector3(),
      readyPos: new THREE.Vector3(0, 1, 0),
      waitingPos: new THREE.Vector3(-5, 1, 0),
      cpuPos: new THREE.Vector3(0, 2, -3),
      donePos: new THREE.Vector3(4, 1, -2)
    });
  }
  return {
    fanRotor: new THREE.Group(),
    coreGlow: new THREE.MeshStandardMaterial(),
    contextFlashMat: new THREE.MeshStandardMaterial(),
    ganttWallMat: new THREE.MeshBasicMaterial(),
    capsules
  };
}

describe('CpuLabController (Reference 3D Lab Controller)', () => {
  it('connects CpuSchedulerSimulation directly to 3D capsule target positions and playback controls', () => {
    const onValidated = vi.fn();
    const rig = makeMockRig();
    const ctrl = new CpuLabController(rig, onValidated);

    // Default SJF: step 0 dispatches P4 -> P4 targetPos should be cpuPos
    const snap0 = ctrl.getSnapshot();
    expect(snap0.selectedOption).toBe('SJF');
    expect(snap0.totalSteps).toBe(4);
    expect(snap0.metricsSummary).toContain('3.00 ms');
    expect(rig.capsules.get('P4')!.targetPos.equals(rig.capsules.get('P4')!.cpuPos)).toBe(true);

    // Step forward to step 1 (P2 running, P4 done)
    const snap1 = ctrl.stepForward();
    expect(snap1.stepIndex).toBe(1);
    expect(rig.capsules.get('P4')!.targetPos.equals(rig.capsules.get('P4')!.donePos)).toBe(true);
    expect(rig.capsules.get('P2')!.targetPos.equals(rig.capsules.get('P2')!.cpuPos)).toBe(true);

    // Step backward returns to step 0
    const snapBack = ctrl.stepBackward();
    expect(snapBack.stepIndex).toBe(0);

    // Speed cycling
    expect(ctrl.cycleSpeed().speed).toBe(2);
    expect(ctrl.cycleSpeed().speed).toBe(0.5);

    // Play & update advances timeline and spins cooling fan
    ctrl.play();
    ctrl.update(1.0);
    expect(rig.fanRotor.rotation.y).toBeGreaterThan(0);

    // Switch to FCFS and validate callback
    const fcfs = ctrl.selectOption('FCFS');
    expect(fcfs.selectedOption).toBe('FCFS');
    expect(onValidated).toHaveBeenCalled();

    ctrl.dispose();
  });
});
