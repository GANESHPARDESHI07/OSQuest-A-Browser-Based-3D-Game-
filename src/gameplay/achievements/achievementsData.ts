export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  icon: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_process_scheduled',
    title: 'First Process Scheduled',
    description: 'Restore the CPU Scheduler with optimal Shortest Job First execution (3.00 ms avg wait).',
    xpBonus: 100,
    icon: 'CPU'
  },
  {
    id: 'deadlock_detective',
    title: 'Deadlock Detective',
    description: 'Diagnose circular wait, verify Banker safety, and resolve the Deadlock Dungeon.',
    xpBonus: 120,
    icon: 'LOCK'
  },
  {
    id: 'memory_master',
    title: 'Memory Master',
    description: 'Translate virtual addresses, populate RAM frames, and verify LRU page replacement.',
    xpBonus: 120,
    icon: 'RAM'
  },
  {
    id: 'synchronization_expert',
    title: 'Synchronization Expert',
    description: 'Eliminate race conditions using mutexes and solve Producer-Consumer coordination.',
    xpBonus: 140,
    icon: 'SYNC'
  },
  {
    id: 'file_system_architect',
    title: 'File System Architect',
    description: 'Organize inodes, directories, and disk blocks inside the File System Underground.',
    xpBonus: 140,
    icon: 'FS'
  },
  {
    id: 'disk_arm_virtuoso',
    title: 'Disk Arm Virtuoso',
    description: 'Minimize disk actuator seek movement in the Disk Scheduling Facility.',
    xpBonus: 150,
    icon: 'DISK'
  },
  {
    id: 'kernel_explorer',
    title: 'Kernel Explorer',
    description: 'Master all 6 Operating Systems laboratories in Kernel Valley.',
    xpBonus: 300,
    icon: 'OS'
  }
];
