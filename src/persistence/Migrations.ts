import { createDefaultSaveData, CURRENT_SAVE_SCHEMA_VERSION, SaveData } from './SaveSchema';
import { ZoneId } from '../types/common';

const VALID_ZONES = new Set<ZoneId>([
  'kernel_hub',
  'cpu_arena',
  'deadlock_dungeon',
  'memory_lab',
  'sync_factory',
  'filesystem_underground',
  'disk_facility'
]);

/**
 * Validates and migrates raw persisted data safely. Never crashes on malformed payloads.
 */
export function migrateAndValidateSave(raw: unknown): { data: SaveData; recovered: boolean; reason?: string } {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') {
    return { data: fallback, recovered: true, reason: 'Empty or non-object save payload.' };
  }

  const obj = raw as Record<string, unknown>;
  try {
    // Support legacy v0 localStorage shape { xp, completed } from OS_Game.html if imported
    if (!('schemaVersion' in obj)) {
      const migrated = createDefaultSaveData();
      if (typeof obj.xp === 'number' && Number.isFinite(obj.xp)) {
        migrated.xp = Math.max(0, Math.floor(obj.xp));
      }
      if (Array.isArray(obj.completed)) {
        migrated.completedMissions = obj.completed.filter((x): x is string => typeof x === 'string');
      }
      return { data: migrated, recovered: true, reason: 'Migrated legacy v0 save format to v1.' };
    }

    const pos = obj.playerPosition as Partial<{ x: number; y: number; z: number }> | undefined;
    const validPos =
      pos &&
      typeof pos.x === 'number' &&
      Number.isFinite(pos.x) &&
      typeof pos.y === 'number' &&
      Number.isFinite(pos.y) &&
      typeof pos.z === 'number' &&
      Number.isFinite(pos.z)
        ? {
            x: Math.max(-41.8, Math.min(41.8, pos.x)),
            y: Math.max(0.6, Math.min(20, pos.y)),
            z: Math.max(-41.8, Math.min(41.8, pos.z))
          }
        : fallback.playerPosition;

    const unlocked = Array.isArray(obj.unlockedZones)
      ? obj.unlockedZones.filter((z): z is ZoneId => typeof z === 'string' && VALID_ZONES.has(z as ZoneId))
      : fallback.unlockedZones;

    const zoneId =
      typeof obj.activeZoneId === 'string' && VALID_ZONES.has(obj.activeZoneId as ZoneId)
        ? (obj.activeZoneId as ZoneId)
        : 'kernel_hub';

    const validated: SaveData = {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
      playerPosition: validPos,
      activeWorldId: typeof obj.activeWorldId === 'string' ? obj.activeWorldId : 'kernel_valley',
      activeZoneId: zoneId,
      xp: typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.max(0, Math.floor(obj.xp)) : 0,
      playerHealth:
        typeof obj.playerHealth === 'number' && Number.isFinite(obj.playerHealth)
          ? Math.max(1, Math.min(100, Math.floor(obj.playerHealth)))
          : 100,
      weaponUnlocked: Boolean(obj.weaponUnlocked),
      monstersDefeated:
        typeof obj.monstersDefeated === 'number' && Number.isFinite(obj.monstersDefeated)
          ? Math.max(0, Math.floor(obj.monstersDefeated))
          : 0,
      questionRound:
        typeof obj.questionRound === 'number' && Number.isFinite(obj.questionRound)
          ? Math.max(0, Math.floor(obj.questionRound))
          : 0,
      completedMissions: Array.isArray(obj.completedMissions)
        ? obj.completedMissions.filter((m): m is string => typeof m === 'string')
        : [],
      activeMissionId: typeof obj.activeMissionId === 'string' || obj.activeMissionId === null
        ? obj.activeMissionId
        : fallback.activeMissionId,
      completedObjectives:
        obj.completedObjectives && typeof obj.completedObjectives === 'object'
          ? (obj.completedObjectives as Record<string, string[]>)
          : {},
      unlockedZones: unlocked.length > 0 ? unlocked : fallback.unlockedZones,
      inventory: Array.isArray(obj.inventory) ? obj.inventory : [],
      achievements: Array.isArray(obj.achievements)
        ? obj.achievements.filter((a): a is string => typeof a === 'string')
        : [],
      mastery: obj.mastery && typeof obj.mastery === 'object' ? (obj.mastery as SaveData['mastery']) : {},
      learningProgress:
        obj.learningProgress && typeof obj.learningProgress === 'object'
          ? (obj.learningProgress as SaveData['learningProgress'])
          : {},
      simulationHistory: Array.isArray(obj.simulationHistory) ? obj.simulationHistory.slice(0, 100) : [],
      checkpoints: Array.isArray(obj.checkpoints) ? obj.checkpoints.slice(0, 10) : []
    };

    return { data: validated, recovered: false };
  } catch {
    return { data: fallback, recovered: true, reason: 'Malformed save fields recovered to clean defaults.' };
  }
}
