import { EventBus } from '../core/EventBus';
import { IndexedDBAdapter } from '../persistence/IndexedDBAdapter';
import { createDefaultSaveData, SaveData } from '../persistence/SaveSchema';
import { migrateAndValidateSave } from '../persistence/Migrations';

/**
 * Coordinates safe save/restore, checkpoints, reset, and JSON import/export.
 */
export class SaveManager {
  private readonly adapter = new IndexedDBAdapter();
  private readonly eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  async load(): Promise<{ data: SaveData; hasExisting: boolean; recovered: boolean }> {
    return this.adapter.load();
  }

  async save(data: SaveData): Promise<void> {
    await this.adapter.save(data);
    this.eventBus.emit('save:completed', { timestamp: Date.now() });
  }

  async reset(): Promise<SaveData> {
    await this.adapter.clear();
    const fresh = createDefaultSaveData();
    await this.adapter.save(fresh);
    return fresh;
  }

  exportJson(data: SaveData): string {
    return JSON.stringify(data, null, 2);
  }

  importJson(jsonText: string): { data: SaveData; recovered: boolean; reason?: string } {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { data: createDefaultSaveData(), recovered: true, reason: 'Invalid JSON syntax.' };
    }
    return migrateAndValidateSave(parsed);
  }
}
