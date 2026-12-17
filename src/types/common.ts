export type GraphicsQualityPreset = 'low' | 'medium' | 'high' | 'custom';
export type GpuPowerPreference = 'integrated' | 'high-performance' | 'auto';
export type EnvironmentMode = 'day' | 'night' | 'rain' | 'snow';

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  sprint: string;
  jump: string;
  interact: string;
  pickup: string;
  inventory: string;
  journal: string;
  map: string;
  guide: string;
}

export interface GameSettings {
  mouseSensitivity: number;
  moveSpeed: number;
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  graphicsQuality: GraphicsQualityPreset;
  gpuPreference: GpuPowerPreference;
  environmentMode: EnvironmentMode;
  maxFps: 30 | 60 | 0;
  resolutionScale: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  antialiasEnabled: boolean;
  textureQuality: 'low' | 'standard';
  viewDistance: 'near' | 'balanced' | 'far';
  particleDensity: 0 | 0.5 | 1;
  postProcessingEnabled: boolean;
  particlesEnabled: boolean;
  subtitlesEnabled: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  textScale: number;
  accessibleLookMode: boolean; // Non-pointer-lock fallback for accessibility
  keyBindings: KeyBindings;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type ZoneId =
  | 'kernel_hub'
  | 'cpu_arena'
  | 'deadlock_dungeon'
  | 'memory_lab'
  | 'sync_factory'
  | 'filesystem_underground'
  | 'disk_facility';

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: 'process_record' | 'keycard' | 'memory_page' | 'inode_token' | 'document';
  metadata?: Record<string, string | number>;
  collectedAt: number;
}

export interface MasteryMetrics {
  attempts: number;
  correctSubmissions: number;
  hintsUsed: number;
  repeatedMistakes: number;
  bestCompletionSeconds: number | null;
  mastered: boolean;
  score: number; // 0-100
}

export interface SimulationHistoryEntry {
  id: string;
  topic: string;
  algorithm: string;
  timestamp: number;
  summary: string;
  metrics: Record<string, number | string>;
}

export interface LearningModuleProgress {
  currentStage: number; // 0..6
  completedStages: number[]; // unique stage indices 0..6
  challengePassed: boolean;
  quizPassed: boolean;
  awardedStageXp: number[]; // prevents duplicate XP per stage
  taskStatuses?: Record<string, 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED'>;
  awardedTaskIds?: string[]; // prevents duplicate XP per progressive task
}

export interface GpuTelemetry {
  backend: string;
  gpuRenderer: string;
  gpuVendor: string;
  powerPreference: GpuPowerPreference;
  isSoftwareRenderer: boolean;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  fps: number;
  frameTimeMs: number;
  resolutionScale: number;
  webgl2: boolean;
}
