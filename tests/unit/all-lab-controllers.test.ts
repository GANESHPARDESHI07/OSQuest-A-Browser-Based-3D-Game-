import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { DeadlockLabController } from '../../src/labs/deadlock/DeadlockLabController';
import { MemoryLabController, MemoryStickBinding } from '../../src/labs/memory-management/MemoryLabController';
import { SyncLabController } from '../../src/labs/synchronization/SyncLabController';
import { FileSystemLabController } from '../../src/labs/filesystem/FileSystemLabController';
import { DiskLabController } from '../../src/labs/disk-scheduling/DiskLabController';

describe('M4-M6 3D Lab Controllers', () => {
  it('DeadlockLabController validates Banker safe sequence and deadlock cycle visualization', () => {
    const onSafe = vi.fn();
    const beams = [0, 1, 2].map(() => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    const ctrl = new DeadlockLabController(
      {
        beams,
        valveWheel: new THREE.Group(),
        valveIndicator: new THREE.MeshStandardMaterial(),
        wallMat: new THREE.MeshBasicMaterial()
      },
      onSafe
    );

    const safeSnap = ctrl.getSnapshot();
    expect(safeSnap.selectedOption).toBe('bankers_safe');
    expect(safeSnap.metricsSummary).toContain('SAFE');
    expect(safeSnap.totalSteps).toBeGreaterThan(0);

    const unsafeSnap = ctrl.selectOption('circular_deadlock');
    expect(unsafeSnap.metricsSummary).toContain('DEADLOCK');

    ctrl.selectOption('bankers_safe');
    ctrl.play();
    for (let i = 0; i < 6; i++) ctrl.update(1.5);
    expect(onSafe).toHaveBeenCalled();

    ctrl.dispose();
  });

  it('MemoryLabController animates RAM sticks across 3 frame slots for LRU and FIFO', () => {
    const onRun = vi.fn();
    const sticks = new Map<number, MemoryStickBinding>();
    for (const p of [0, 1, 2, 3, 4, 7]) {
      sticks.set(p, {
        page: p,
        mesh: new THREE.Group(),
        targetPos: new THREE.Vector3(),
        parkPos: new THREE.Vector3(p, 0.7, 2)
      });
    }
    const slotPositions = [0, 1, 2].map((i) => new THREE.Vector3(i * 2, 1.0, -1.5));
    const ctrl = new MemoryLabController(
      {
        slotPositions,
        sticks,
        faultBeacon: new THREE.MeshStandardMaterial(),
        wallMat: new THREE.MeshBasicMaterial()
      },
      onRun
    );

    const lruSnap = ctrl.getSnapshot();
    expect(lruSnap.selectedOption).toBe('LRU');
    expect(lruSnap.totalSteps).toBe(10);
    // Page 7 is referenced first -> moved toward frame slot 0
    expect(sticks.get(7)!.targetPos.equals(slotPositions[0])).toBe(true);

    const fifoSnap = ctrl.selectOption('FIFO');
    expect(fifoSnap.selectedOption).toBe('FIFO');

    ctrl.play();
    for (let i = 0; i < 12; i++) ctrl.update(1.2);
    expect(onRun).toHaveBeenCalled();

    ctrl.dispose();
  });

  it('SyncLabController simulates mutex protection vs race conditions deterministically', () => {
    const onSafe = vi.fn();
    const ctrl = new SyncLabController(
      {
        threadA: new THREE.Group(),
        threadB: new THREE.Group(),
        mutexGate: new THREE.Group(),
        gateIndicator: new THREE.MeshStandardMaterial(),
        wallMat: new THREE.MeshBasicMaterial(),
        centerPos: new THREE.Vector3(24, 0.7, 12)
      },
      onSafe
    );

    expect(ctrl.getSnapshot().selectedOption).toBe('mutex_protected');
    expect(ctrl.getSnapshot().metricsSummary).toContain('Race Errors: 0');

    const raceSnap = ctrl.selectOption('race_condition');
    expect(raceSnap.selectedOption).toBe('race_condition');
    expect(raceSnap.metricsSummary).not.toContain('Race Errors: 0');

    ctrl.selectOption('mutex_protected');
    ctrl.play();
    for (let i = 0; i < 20; i++) ctrl.update(1.2);
    expect(onSafe).toHaveBeenCalled();

    ctrl.dispose();
  });

  it('FileSystemLabController colors block cartridges across contiguous, linked, and indexed modes', () => {
    const onRun = vi.fn();
    const blockMeshes = Array.from(
      { length: 16 },
      () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
    );
    const ctrl = new FileSystemLabController(
      {
        blockMeshes,
        wallMat: new THREE.MeshBasicMaterial()
      },
      onRun
    );

    expect(ctrl.getSnapshot().selectedOption).toBe('indexed');
    ctrl.selectOption('contiguous');
    expect(ctrl.getSnapshot().selectedOption).toBe('contiguous');
    ctrl.stepForward();
    expect(ctrl.getSnapshot().stepIndex).toBe(1);
    expect(ctrl.stepBackward().stepIndex).toBe(0);

    ctrl.play();
    for (let i = 0; i < 12; i++) ctrl.update(1.2);
    expect(onRun).toHaveBeenCalled();

    ctrl.dispose();
  });

  it('DiskLabController calculates SSTF 236 cylinders and rotates platter/arm cleanly', () => {
    const onOptimal = vi.fn();
    const requestPins = [14, 37, 65, 67, 98, 122, 124, 183].map((cylinder) => ({
      cylinder,
      mat: new THREE.MeshStandardMaterial()
    }));
    const platter = new THREE.Group();
    const armPivot = new THREE.Group();
    const ctrl = new DiskLabController(
      {
        platter,
        armPivot,
        requestPins,
        wallMat: new THREE.MeshBasicMaterial()
      },
      onOptimal
    );

    const sstf = ctrl.getSnapshot();
    expect(sstf.selectedOption).toBe('SSTF');
    expect(sstf.metricsSummary).toContain('236 cyl');

    const fcfs = ctrl.selectOption('FCFS');
    expect(fcfs.metricsSummary).toContain('640 cyl');

    ctrl.selectOption('SSTF');
    ctrl.play();
    for (let i = 0; i < 12; i++) ctrl.update(1.2);
    expect(platter.rotation.y).toBeGreaterThan(0);
    expect(onOptimal).toHaveBeenCalled();

    ctrl.dispose();
  });
});
