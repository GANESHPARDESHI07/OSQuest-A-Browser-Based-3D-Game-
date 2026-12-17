import * as THREE from 'three';
import {
  LearningTopicGuide,
  MissionDef,
  NpcDefinition,
  SubjectModule,
  SubjectWorldContext,
  WorldLocationMeta
} from '../contracts/SubjectModule';
import { OS_MANIFEST } from './manifest';
import { OS_MISSIONS } from './missions/osMissions';
import { OS_LEARNING_GUIDES, OS_NPCS } from './learning/osLearningContent';
import { KernelValleyWorld } from './worlds/KernelValleyWorld';
import { CAMPUS_ZONES } from '../../world/campus/CampusBuilder';
import { ILabController } from '../../labs/common/LabController';

/**
 * Operating Systems Subject Plugin implementing SubjectModule.
 * Registered dynamically via ModuleRegistry without hardcoding OS logic inside core engine.
 */
export class OperatingSystemsSubjectModule implements SubjectModule {
  public readonly manifest = OS_MANIFEST;
  private world: KernelValleyWorld | null = null;

  registerWorlds(): WorldLocationMeta[] {
    return CAMPUS_ZONES;
  }

  registerMissions(): MissionDef[] {
    return OS_MISSIONS;
  }

  registerNpcs(): NpcDefinition[] {
    return OS_NPCS;
  }

  registerLearningContent(): LearningTopicGuide[] {
    return OS_LEARNING_GUIDES;
  }

  registerSimulations(): string[] {
    return ['cpu_scheduling', 'deadlock', 'memory_management', 'synchronization', 'file_system', 'disk_scheduling'];
  }

  async buildWorld(ctx: SubjectWorldContext): Promise<void> {
    this.world?.dispose();
    this.world = new KernelValleyWorld();
    await this.world.build(ctx);
  }

  updateWorld(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    this.world?.update(dt, elapsed, playerPos);
  }

  getLabController(labId: string): ILabController | undefined {
    return this.world?.getLabController(labId);
  }

  setProfessorDialogueActive(active: boolean): void {
    this.world?.setProfessorDialogueActive(active);
  }

  dispose(): void {
    this.world?.dispose();
    this.world = null;
  }
}
