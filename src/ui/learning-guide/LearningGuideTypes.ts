import { ZoneId } from '../../types/common';

export type LearningModuleId = 'cpu' | 'deadlock' | 'memory' | 'sync' | 'filesystem' | 'disk';

export const LEARNING_STAGES = [
  '1. Introduction',
  '2. Visual Explanation',
  '3. Worked Example',
  '4. Experiment',
  '5. Comparison',
  '6. Practical Challenge',
  '7. Knowledge Check'
] as const;

export interface LearningConceptCard {
  icon: string;
  title: string;
  summary: string;
  example: string;
  badge?: string;
  badgeTone?: 'ok' | 'warn' | 'danger' | 'info';
}

export interface LearningQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LearningModuleDescriptor {
  id: LearningModuleId;
  moduleNumber: number;
  name: string;
  icon: string;
  shortDescription: string;
  guideId: string;
  zoneId: ZoneId;
  professorName: string;
  quiz: LearningQuizQuestion[];
}

export interface LearningModuleContext {
  stageIndex: number;
  setProfessorNote: (note: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  markChallengePassed: (summary: string) => void;
  recordTaskStatus: (taskId: string, status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED', xpAward?: number) => void;
  startProgressiveSim: () => void;
  refreshConceptPanel: () => void;
}

export interface LearningModuleAdapter {
  readonly descriptor: LearningModuleDescriptor;
  getConceptCards(stageIndex: number): LearningConceptCard[];
  renderWorkspace(container: HTMLElement, stageIndex: number, ctx: LearningModuleContext): void;
  reset(stageIndex: number, ctx: LearningModuleContext): void;
  dispose(): void;
}
