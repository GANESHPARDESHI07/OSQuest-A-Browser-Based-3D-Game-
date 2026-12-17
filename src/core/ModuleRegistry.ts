import { SubjectModule, MissionDef, LearningTopicGuide, NpcDefinition, WorldLocationMeta } from '../subjects/contracts/SubjectModule';
import { Logger } from './Logger';

const log = new Logger('ModuleRegistry');

/**
 * Plugin registry managing independent Computer Science subject modules
 * (Operating Systems active today; DSA, CN, COA, DBMS, Compilers pluggable via SubjectModule).
 */
export class ModuleRegistry {
  private readonly modules = new Map<string, SubjectModule>();

  register(module: SubjectModule): void {
    const id = module.manifest.id;
    if (this.modules.has(id)) {
      log.warn(`Replacing already-registered subject module: ${id}`);
    }
    this.modules.set(id, module);
    log.info(`Registered subject module: ${module.manifest.name} (${id} v${module.manifest.version})`);
  }

  get(id: string): SubjectModule | undefined {
    return this.modules.get(id);
  }

  getAll(): SubjectModule[] {
    return Array.from(this.modules.values());
  }

  getAllMissions(): MissionDef[] {
    return this.getAll().flatMap((m) => m.registerMissions());
  }

  getAllGuides(): LearningTopicGuide[] {
    return this.getAll().flatMap((m) => m.registerLearningContent());
  }

  getAllNpcs(): NpcDefinition[] {
    return this.getAll().flatMap((m) => m.registerNpcs());
  }

  getAllWorlds(): WorldLocationMeta[] {
    return this.getAll().flatMap((m) => m.registerWorlds());
  }

  disposeAll(): void {
    for (const mod of this.modules.values()) {
      mod.dispose();
    }
  }
}
