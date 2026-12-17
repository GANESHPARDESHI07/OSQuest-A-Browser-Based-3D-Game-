import { ZoneId } from '../../types/common';

export interface PatrolWaypoint {
  x: number;
  z: number;
  zoneId: ZoneId;
  districtTitle: string;
  moduleId: 'cpu' | 'deadlock' | 'memory' | 'sync' | 'filesystem' | 'disk';
  labTeachings: string;
  pauseSeconds: number;
}

export type ProfessorAnimState = 'WALKING' | 'IDLE' | 'INTERACTING';

/**
 * Obstacle-free campus road patrol route visiting Main Campus and all 6 OS Laboratories.
 */
export const PROFESSOR_PATROL_WAYPOINTS: PatrolWaypoint[] = [
  {
    x: 0,
    z: 10,
    zoneId: 'kernel_hub',
    districtTitle: 'Main Campus Plaza',
    moduleId: 'cpu',
    labTeachings: 'Central OS hub — choose any of the 6 surrounding Operating Systems labs to master.',
    pauseSeconds: 2.5
  },
  {
    x: 0,
    z: -10,
    zoneId: 'kernel_hub',
    districtTitle: 'North Lab Crossroad',
    moduleId: 'cpu',
    labTeachings: 'Crossroad connecting CPU Scheduling (west), Virtual Memory (north), and Deadlocks (east).',
    pauseSeconds: 0.4
  },
  {
    x: -13,
    z: -10,
    zoneId: 'cpu_arena',
    districtTitle: 'CPU Scheduling Lab',
    moduleId: 'cpu',
    labTeachings: 'Dispatches Ready processes onto the CPU core and evaluates FCFS, SJF, SRTF, Priority, and Round Robin.',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: -10,
    zoneId: 'memory_lab',
    districtTitle: 'Memory Management Corridor',
    moduleId: 'memory',
    labTeachings: 'Heading toward the Memory Management Lab to explore paging, TLBs, and page replacement.',
    pauseSeconds: 0.3
  },
  {
    x: 0,
    z: -16,
    zoneId: 'memory_lab',
    districtTitle: 'Memory Management Lab',
    moduleId: 'memory',
    labTeachings: 'Translates virtual addresses via TLB & Page Tables into physical RAM frames (FIFO, LRU, Optimal).',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: -10,
    zoneId: 'deadlock_dungeon',
    districtTitle: 'Deadlock Lab Approach',
    moduleId: 'deadlock',
    labTeachings: 'Walking east to the Deadlock Lab to inspect Resource Allocation Graphs and Banker’s Algorithm.',
    pauseSeconds: 0.3
  },
  {
    x: 13,
    z: -10,
    zoneId: 'deadlock_dungeon',
    districtTitle: 'Deadlock Lab',
    moduleId: 'deadlock',
    labTeachings: 'Analyzes Coffman conditions, RAG cycles vs deadlocks, and safe sequences via Banker’s Algorithm.',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: -10,
    zoneId: 'kernel_hub',
    districtTitle: 'North Lab Crossroad',
    moduleId: 'sync',
    labTeachings: 'Returning to the main avenue toward Synchronization, Disk, and File System labs.',
    pauseSeconds: 0.2
  },
  {
    x: 0,
    z: 12,
    zoneId: 'sync_factory',
    districtTitle: 'East-West Plaza Road',
    moduleId: 'sync',
    labTeachings: 'Heading east to Process Synchronization or west to Disk Scheduling.',
    pauseSeconds: 0.2
  },
  {
    x: 14,
    z: 12,
    zoneId: 'sync_factory',
    districtTitle: 'Process Synchronization Lab',
    moduleId: 'sync',
    labTeachings: 'Demonstrates race conditions, mutex locks, semaphores, and Producer-Consumer coordination.',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: 12,
    zoneId: 'disk_facility',
    districtTitle: 'Central Plaza Road',
    moduleId: 'disk',
    labTeachings: 'Crossing west toward the Disk Scheduling Facility.',
    pauseSeconds: 0.2
  },
  {
    x: -14,
    z: 12,
    zoneId: 'disk_facility',
    districtTitle: 'Disk Scheduling Lab',
    moduleId: 'disk',
    labTeachings: 'Visualizes disk platter tracks 0..199 and optimizes seek distance with SSTF, SCAN, C-SCAN, LOOK, and C-LOOK.',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: 12,
    zoneId: 'filesystem_underground',
    districtTitle: 'Central Plaza Road',
    moduleId: 'filesystem',
    labTeachings: 'Heading south toward the File System Lab.',
    pauseSeconds: 0.2
  },
  {
    x: 0,
    z: 30,
    zoneId: 'filesystem_underground',
    districtTitle: 'South Boulevard',
    moduleId: 'filesystem',
    labTeachings: 'Walking east to inspect Inodes and block allocation strategies.',
    pauseSeconds: 0.2
  },
  {
    x: 13,
    z: 30,
    zoneId: 'filesystem_underground',
    districtTitle: 'File System Lab',
    moduleId: 'filesystem',
    labTeachings: 'Explores directory trees, POSIX Inodes, and Contiguous, Linked, and Indexed disk block allocation.',
    pauseSeconds: 3.5
  },
  {
    x: 0,
    z: 30,
    zoneId: 'kernel_hub',
    districtTitle: 'South Boulevard',
    moduleId: 'cpu',
    labTeachings: 'Returning north to the Main Campus courtyard.',
    pauseSeconds: 0.2
  }
];

/**
 * Deterministic, collision-aware campus patrol controller for the Walking OS Professor NPC.
 * Supports smooth road navigation, waypoint idle pauses, player approach yielding/facing, and district awareness.
 */
export class ProfessorPatrolController {
  private waypointIndex = 0;
  private x: number;
  private z: number;
  private yaw = 0;
  private pauseRemaining = 1.0;
  private animState: ProfessorAnimState = 'IDLE';
  private dialogueOpen = false;
  private readonly speedMps = 2.6;
  private readonly playerAvoidRadius = 2.6;

  constructor(private readonly waypoints: PatrolWaypoint[] = PROFESSOR_PATROL_WAYPOINTS) {
    const start = waypoints[0];
    this.x = start.x;
    this.z = start.z;
    this.pauseRemaining = start.pauseSeconds;
  }

  setDialogueOpen(open: boolean): void {
    this.dialogueOpen = open;
    if (open) {
      this.animState = 'INTERACTING';
    }
  }

  getState(): {
    x: number;
    z: number;
    yaw: number;
    animState: ProfessorAnimState;
    waypointIndex: number;
    currentWaypoint: PatrolWaypoint;
  } {
    return {
      x: this.x,
      z: this.z,
      yaw: this.yaw,
      animState: this.animState,
      waypointIndex: this.waypointIndex,
      currentWaypoint: this.waypoints[this.waypointIndex]
    };
  }

  update(dt: number, playerX: number, playerZ: number): void {
    const clampedDt = Math.max(0, Math.min(0.05, dt));
    const dxPlayer = playerX - this.x;
    const dzPlayer = playerZ - this.z;
    const distToPlayer = Math.hypot(dxPlayer, dzPlayer);

    // Pause & turn toward player when interacting or within approach/avoidance radius
    if (this.dialogueOpen || distToPlayer < this.playerAvoidRadius) {
      this.animState = this.dialogueOpen ? 'INTERACTING' : 'IDLE';
      if (distToPlayer > 0.05) {
        this.yaw = Math.atan2(dxPlayer, dzPlayer);
      }
      return;
    }

    if (this.pauseRemaining > 0) {
      this.pauseRemaining = Math.max(0, this.pauseRemaining - clampedDt);
      this.animState = 'IDLE';
      return;
    }

    const nextIdx = (this.waypointIndex + 1) % this.waypoints.length;
    const target = this.waypoints[nextIdx];
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.2) {
      this.x = target.x;
      this.z = target.z;
      this.waypointIndex = nextIdx;
      this.pauseRemaining = target.pauseSeconds;
      this.animState = target.pauseSeconds > 0.5 ? 'IDLE' : 'WALKING';
      return;
    }

    this.animState = 'WALKING';
    this.yaw = Math.atan2(dx, dz);
    const step = Math.min(dist, this.speedMps * clampedDt);
    this.x += (dx / dist) * step;
    this.z += (dz / dist) * step;
  }
}
