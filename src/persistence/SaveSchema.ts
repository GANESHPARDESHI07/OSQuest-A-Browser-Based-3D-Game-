import { InventoryItem, LearningModuleProgress, MasteryMetrics, SimulationHistoryEntry, Vec3, ZoneId } from '../types/common';

export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export interface SaveDataV1 {
  schemaVersion: 1;
  savedAt: number;
  playerPosition: Vec3;
  activeWorldId: string;
  activeZoneId: ZoneId;
  xp: number;
  playerHealth: number;
  weaponUnlocked: boolean;
  monstersDefeated: number;
  questionRound?: number;
  completedMissions: string[];
  activeMissionId: string | null;
  completedObjectives: Record<string, string[]>;
  unlockedZones: ZoneId[];
  inventory: InventoryItem[];
  achievements: string[];
  mastery: Record<string, MasteryMetrics>;
  learningProgress: Record<string, LearningModuleProgress>;
  simulationHistory: SimulationHistoryEntry[];
  checkpoints: Array<{
    id: string;
    label: string;
    savedAt: number;
    position: Vec3;
    zoneId: ZoneId;
    completedObjectives: Record<string, string[]>;
  }>;
}

export type SaveData = SaveDataV1;

export function createDefaultSaveData(): SaveData {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    savedAt: Date.now(),
    playerPosition: { x: 0, y: 1.2, z: 34 },
    activeWorldId: 'kernel_valley',
    activeZoneId: 'kernel_hub',
    xp: 0,
    playerHealth: 100,
    weaponUnlocked: false,
    monstersDefeated: 0,
    questionRound: 0,
    completedMissions: [],
    activeMissionId: 'os_mission_cpu',
    completedObjectives: {},
    unlockedZones: [
      'kernel_hub',
      'cpu_arena',
      'deadlock_dungeon',
      'memory_lab',
      'sync_factory',
      'filesystem_underground',
      'disk_facility'
    ],
    inventory: [],
    achievements: [],
    mastery: {},
    learningProgress: {},
    simulationHistory: [],
    checkpoints: []
  };
}
