import * as THREE from 'three';
import { SubjectManifest } from './SubjectManifest';
import { EventBus } from '../../core/EventBus';
import { AssetManager } from '../../core/AssetManager';
import { PhysicsWorld } from '../../engine/physics/PhysicsWorld';
import { InteractableRegistry } from '../../engine/interaction/Interactable';
import { AnimationManager } from '../../engine/animation/AnimationManager';
import { ZoneId } from '../../types/common';
import { ILabController } from '../../labs/common/LabController';

export interface MissionObjectiveDef {
  id: string;
  description: string;
  hint?: string;
}

export interface MissionDef {
  id: string;
  subjectId: string;
  title: string;
  story: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  zoneId: ZoneId;
  learningObjectives: string[];
  prerequisites: string[];
  objectives: MissionObjectiveDef[];
  xpReward: number;
  achievementId?: string;
  unlocksZones?: ZoneId[];
  explanation: string;
  evaluationCriteria: string;
}

export interface LearningTopicGuide {
  id: string;
  subjectId: string;
  title: string;
  definition: string;
  whyItMatters: string;
  realWorldApplication: string;
  architecture: string;
  workingMechanism: string;
  stepByStepExample: string[];
  visualDiagramText: string;
  commonMistakes: string[];
  practiceChallenge: string;
  furtherReading: string[];
  hints: [string, string, string]; // Level 1 (direction), Level 2 (concept), Level 3 (partial)
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  zoneId: ZoneId;
  position: { x: number; y: number; z: number };
  knowledgeDomain: string;
  greeting: string;
  missionId?: string;
  guideId: string;
  tintHex: number;
}

export interface WorldLocationMeta {
  zoneId: ZoneId;
  title: string;
  subtitle: string;
  coordinates: { x: number; z: number };
  spawnPoint: { x: number; y: number; z: number };
  lockedByDefault: boolean;
}

export interface NpcDistrictContext {
  districtTitle: string;
  moduleId: 'cpu' | 'deadlock' | 'memory' | 'sync' | 'filesystem' | 'disk';
  labTeachings: string;
}

export interface SubjectWorldContext {
  scene: THREE.Scene;
  physics: PhysicsWorld;
  assets: AssetManager;
  interactables: InteractableRegistry;
  animations: AnimationManager;
  eventBus: EventBus;
  openTerminal: (terminalType: string) => void;
  openInWorldLab: (controller: ILabController) => void;
  openNpcDialogue: (npcId: string, districtContext?: NpcDistrictContext) => void;
  openLaboratory: (initialTab?: string) => void;
  completeObjective: (missionId: string, objectiveId: string) => void;
  isZoneUnlocked: (zoneId: ZoneId) => boolean;
  isMissionCompleted: (missionId: string) => boolean;
  teleportPlayer: (pos: { x: number; y: number; z: number }) => void;
  showNotification: (title: string, message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export interface SubjectModule {
  readonly manifest: SubjectManifest;
  registerWorlds(): WorldLocationMeta[];
  registerMissions(): MissionDef[];
  registerNpcs(): NpcDefinition[];
  registerLearningContent(): LearningTopicGuide[];
  registerSimulations(): string[];
  buildWorld(ctx: SubjectWorldContext): Promise<void>;
  updateWorld?(dt: number, elapsed: number, playerPos: THREE.Vector3): void;
  getLabController?(labId: string): ILabController | undefined;
  setProfessorDialogueActive?(active: boolean): void;
  dispose(): void;
}
