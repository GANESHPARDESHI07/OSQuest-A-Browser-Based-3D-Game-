import { ZoneId } from '../types/common';

export interface GameEventMap {
  'game:started': { mode: 'new' | 'continue' };
  'game:paused': { reason: string };
  'game:resumed': {};
  'pointer:locked': {};
  'pointer:unlocked': {};
  'pointer:error': { message: string };
  'zone:entered': { zoneId: ZoneId; title: string };
  'zone:unlocked': { zoneId: ZoneId };
  'interaction:target_changed': {
    targetId: string | null;
    label: string | null;
    actionKey: 'E' | 'F' | null;
    secondaryAction?: string | null;
  };
  'interaction:triggered': { objectId: string; type: string };
  'object:picked': { objectId: string; itemId?: string };
  'object:dropped': { objectId: string; targetSlot?: string };
  'npc:talk': { npcId: string };
  'mission:started': { missionId: string };
  'mission:objective_updated': { missionId: string; objectiveId: string; completed: boolean };
  'mission:completed': { missionId: string; xpReward: number };
  'simulation:completed': {
    simulationType: string;
    algorithm: string;
    passed: boolean;
    metrics: Record<string, number | string>;
  };
  'achievement:unlocked': { achievementId: string; title: string };
  'xp:gained': { amount: number; totalXp: number; reason: string };
  'notification:show': { title: string; message: string; tone?: 'info' | 'success' | 'warning' | 'error' };
  'subtitle:show': { speaker: string; text: string; durationMs?: number };
  'settings:changed': {};
  'save:completed': { timestamp: number };
}

type Handler<T> = (payload: T) => void;

/**
 * Strongly-typed pub/sub EventBus enabling dependency inversion across modules.
 */
export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Handler<never>>>();

  on<K extends keyof GameEventMap>(event: K, handler: Handler<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => this.off(event, handler);
  }

  off<K extends keyof GameEventMap>(event: K, handler: Handler<GameEventMap[K]>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(handler as Handler<never>);
    }
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      (handler as Handler<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
