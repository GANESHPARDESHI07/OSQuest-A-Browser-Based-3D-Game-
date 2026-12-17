import { MissionDef } from '../../contracts/SubjectModule';

export const OS_MISSIONS: MissionDef[] = [
  {
    id: 'os_mission_cpu',
    subjectId: 'operating-systems',
    title: 'Restore the CPU Scheduler',
    story:
      'The CPU execution chamber in Kernel Valley has halted. Four processes (P1–P4) sit scattered in the Process Factory while the Ready Queue sits empty. Collect the process records, inspect their burst times, load them onto the Ready Queue, and validate the optimal SJF schedule.',
    difficulty: 'Beginner',
    zoneId: 'cpu_arena',
    learningObjectives: [
      'Inspect process control attributes (arrival time, burst time, priority)',
      'Understand why Shortest Job First minimizes average waiting time',
      'Compute exact waiting and turnaround metrics (3.00 ms optimal average wait)'
    ],
    prerequisites: [],
    objectives: [
      { id: 'cpu_talk_prof', description: 'Talk to the OS Professor or open the CPU Scheduling Lab door' },
      { id: 'cpu_collect_procs', description: 'Pick up and place at least 2 Process Cubes (P4 & P2) onto Ready Queue slots' },
      { id: 'cpu_verify_sim', description: 'Validate optimal SJF schedule (3.00 ms avg wait) in CPU Scheduling Lab' }
    ],
    xpReward: 250,
    achievementId: 'first_process_scheduled',
    unlocksZones: ['sync_factory'],
    explanation:
      'Ordering P4(1ms) -> P2(2ms) -> P3(5ms) -> P1(8ms) yields waiting times 0, 1, 3, 8 ms — an average of 3.00 ms.',
    evaluationCriteria: 'Process cubes placed on 3D pedestals AND CPU Scheduler Simulation achieves avgWaitingTime = 3.00 ms.'
  },
  {
    id: 'os_mission_deadlock',
    subjectId: 'operating-systems',
    title: 'Break the Deadlock Cycle',
    story:
      'Inside the Deadlock Dungeon, threads T1, T2, and T3 have locked resources A, B, and C in a circular wait. Inspect the dependency graph, break the cycle with the Lock-Breaker switch, and prove a safe sequence using Banker’s Algorithm.',
    difficulty: 'Intermediate',
    zoneId: 'deadlock_dungeon',
    learningObjectives: [
      'Identify all four Coffman conditions',
      'Detect cycles in a Wait-For Graph',
      'Verify safe vs unsafe states with Banker’s Algorithm and understand victim rollback trade-offs'
    ],
    prerequisites: [],
    objectives: [
      { id: 'dl_inspect_pillars', description: 'Inspect the resource pillars in the Deadlock Lab' },
      { id: 'dl_flip_breaker', description: 'Activate the Lock-Breaker Switch [E] to resolve circular wait' },
      { id: 'dl_verify_banker', description: "Verify a Safe Sequence on the Deadlock & Banker's Terminal" }
    ],
    xpReward: 300,
    achievementId: 'deadlock_detective',
    unlocksZones: ['filesystem_underground'],
    explanation:
      'Breaking circular wait (or verifying Need <= Available via Banker’s Algorithm) guarantees all threads can complete without indefinite blocking.',
    evaluationCriteria: 'Lock-Breaker switch toggled AND DeadlockSimulation confirms safe state / resolved cycle.'
  },
  {
    id: 'os_mission_memory',
    subjectId: 'operating-systems',
    title: 'Restore Virtual Memory & Paging',
    story:
      'The Virtual Memory Laboratory is experiencing thrashing and TLB misses. Load physical Page Cubes into the RAM frame slots, inspect virtual-to-physical translation, and validate LRU page replacement.',
    difficulty: 'Intermediate',
    zoneId: 'memory_lab',
    learningObjectives: [
      'Translate virtual addresses (page number + offset) into physical frame addresses',
      'Observe TLB hits vs page faults',
      'Compare FIFO, LRU, and Optimal page replacement algorithms'
    ],
    prerequisites: [],
    objectives: [
      { id: 'mem_load_frame', description: 'Pick up [F] a Page Cube and place [E] it into a RAM Frame Slot' },
      { id: 'mem_verify_lru', description: 'Execute & pass the LRU Page Replacement verification on the MMU Terminal' }
    ],
    xpReward: 300,
    achievementId: 'memory_master',
    unlocksZones: ['disk_facility'],
    explanation:
      'LRU replaces the page unused for the longest duration, preserving active working-set locality without suffering Belady’s anomaly.',
    evaluationCriteria: '3D Page Cube loaded into RAM frame slot AND MemoryManagementSimulation verified.'
  },
  {
    id: 'os_mission_sync',
    subjectId: 'operating-systems',
    title: 'Synchronize the Concurrent Factory',
    story:
      'The Synchronization Factory unlocked! Unprotected worker threads are corrupting the shared counter through race conditions, and philosophers at the circular table are deadlocking.',
    difficulty: 'Intermediate',
    zoneId: 'sync_factory',
    learningObjectives: [
      'Diagnose lost-update race conditions in critical sections',
      'Protect shared state with mutex locks and bounded-buffer semaphores',
      'Resolve Dining Philosophers via resource hierarchy'
    ],
    prerequisites: ['os_mission_cpu'],
    objectives: [
      { id: 'sync_engage_mutex', description: 'Pull the Mutex Gate Switch [E] in Process Synchronization Lab' },
      { id: 'sync_verify_sim', description: 'Verify zero race errors in the Synchronization Simulation' }
    ],
    xpReward: 320,
    achievementId: 'synchronization_expert',
    unlocksZones: [],
    explanation:
      'Mutual exclusion serializes critical-section updates so finalCounter === expectedCounter with 0 race errors.',
    evaluationCriteria: 'Mutex Gate Switch activated AND SynchronizationSimulation verifies raceErrors === 0.'
  },
  {
    id: 'os_mission_filesystem',
    subjectId: 'operating-systems',
    title: 'Rebuild the File System Underground',
    story:
      'The subterranean storage vault suffered fragmentation. Inspect the glowing disk block pillars, allocate new files using Indexed Allocation, and set proper POSIX permissions.',
    difficulty: 'Advanced',
    zoneId: 'filesystem_underground',
    learningObjectives: [
      'Compare Contiguous, Linked, and Indexed block allocation',
      'Understand inode metadata and directory entries',
      'Perform create, move, chmod, and delete operations'
    ],
    prerequisites: ['os_mission_deadlock'],
    objectives: [
      { id: 'fs_inspect_inode', description: 'Inspect the Inode Rack in the File System Lab' },
      { id: 'fs_verify_alloc', description: 'Run a zero-failure Indexed Allocation plan in the File System Lab' }
    ],
    xpReward: 340,
    achievementId: 'file_system_architect',
    unlocksZones: [],
    explanation:
      'Indexed allocation eliminates external fragmentation while preserving O(1) direct block lookup via the file’s index block.',
    evaluationCriteria: 'Inode rack inspected AND FileSystemSimulation verifies failedOperations === 0.'
  },
  {
    id: 'os_mission_disk',
    subjectId: 'operating-systems',
    title: 'Optimize the Disk Scheduling Facility',
    story:
      'The giant storage platter’s actuator arm is thrashing under FCFS order. Calibrate the disk arm switch and compare SSTF / LOOK to slash seek movement.',
    difficulty: 'Advanced',
    zoneId: 'disk_facility',
    learningObjectives: [
      'Compute total disk head movement across tracks 0..199',
      'Compare FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK',
      'Analyze seek efficiency vs starvation risk'
    ],
    prerequisites: ['os_mission_memory'],
    objectives: [
      { id: 'disk_calibrate', description: 'Activate the Disk Head Calibration Switch [E] in Disk Scheduling Lab' },
      { id: 'disk_verify_sim', description: 'Achieve < 260 cylinders total movement in Disk Scheduling Lab' }
    ],
    xpReward: 350,
    achievementId: 'disk_arm_virtuoso',
    unlocksZones: [],
    explanation:
      'SSTF and elevator-based LOOK/SCAN drastically reduce arm travel compared to arrival-order FCFS.',
    evaluationCriteria: 'Calibration switch activated AND DiskSchedulingSimulation achieves < 260 cylinders.'
  }
];
