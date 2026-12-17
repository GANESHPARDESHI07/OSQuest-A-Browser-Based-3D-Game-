import { EventBus } from './EventBus';
import { SaveData, createDefaultSaveData } from '../persistence/SaveSchema';
import { InventoryItem, LearningModuleProgress, SimulationHistoryEntry, Vec3, ZoneId } from '../types/common';
import { MissionDef } from '../subjects/contracts/SubjectModule';
import { ACHIEVEMENTS } from '../gameplay/achievements/achievementsData';
import { AssessmentEngine } from '../learning/AssessmentEngine';

/**
 * Central reactive gameplay state store: XP, missions, objectives, inventory,
 * mastery metrics, unlocked zones, checkpoints, and achievements.
 */
export class GameState {
  private data: SaveData;
  private readonly eventBus: EventBus;
  private missionCatalog: MissionDef[] = [];
  private missionStartTimestamps = new Map<string, number>();
  private lastQuizIds = new Map<string, Set<string>>();

  constructor(eventBus: EventBus, initial?: SaveData) {
    this.eventBus = eventBus;
    this.data = initial ?? createDefaultSaveData();
  }

  setMissionCatalog(missions: MissionDef[]): void {
    this.missionCatalog = missions;
  }

  getMissions(): MissionDef[] {
    return this.missionCatalog;
  }

  getSnapshot(): SaveData {
    return structuredClone(this.data);
  }

  replaceAll(next: SaveData): void {
    this.data = structuredClone(next);
  }

  getPlayerPosition(): Vec3 {
    return { ...this.data.playerPosition };
  }

  setPlayerPosition(pos: Vec3): void {
    this.data.playerPosition = { ...pos };
  }

  getActiveZone(): ZoneId {
    return this.data.activeZoneId;
  }

  setActiveZone(zoneId: ZoneId, title: string): void {
    if (this.data.activeZoneId !== zoneId) {
      this.data.activeZoneId = zoneId;
      this.eventBus.emit('zone:entered', { zoneId, title });
    }
  }

  isZoneUnlocked(zoneId: ZoneId): boolean {
    return this.data.unlockedZones.includes(zoneId);
  }

  unlockZone(zoneId: ZoneId): void {
    if (!this.data.unlockedZones.includes(zoneId)) {
      this.data.unlockedZones.push(zoneId);
      this.eventBus.emit('zone:unlocked', { zoneId });
    }
  }

  getXp(): number {
    return this.data.xp;
  }

  addXp(amount: number, reason: string): void {
    if (amount <= 0) return;
    this.data.xp += amount;
    this.eventBus.emit('xp:gained', { amount, totalXp: this.data.xp, reason });
  }

  getActiveMissionId(): string | null {
    return this.data.activeMissionId;
  }

  setActiveMission(missionId: string): void {
    this.data.activeMissionId = missionId;
    if (!this.missionStartTimestamps.has(missionId)) {
      this.missionStartTimestamps.set(missionId, Date.now());
    }
    this.eventBus.emit('mission:started', { missionId });
  }

  isMissionCompleted(missionId: string): boolean {
    return this.data.completedMissions.includes(missionId);
  }

  isObjectiveCompleted(missionId: string, objectiveId: string): boolean {
    return (this.data.completedObjectives[missionId] ?? []).includes(objectiveId);
  }

  completeObjective(missionId: string, objectiveId: string): void {
    if (!this.data.completedObjectives[missionId]) {
      this.data.completedObjectives[missionId] = [];
    }
    if (!this.data.completedObjectives[missionId].includes(objectiveId)) {
      this.data.completedObjectives[missionId].push(objectiveId);
      this.eventBus.emit('mission:objective_updated', {
        missionId,
        objectiveId,
        completed: true
      });
    }
  }

  recordMissionAttempt(missionId: string, passed: boolean, hintsUsed: number): boolean {
    const startMs = this.missionStartTimestamps.get(missionId) ?? Date.now() - 45000;
    const durationSec = Math.max(1, (Date.now() - startMs) / 1000);
    this.data.mastery[missionId] = AssessmentEngine.recordAttempt(
      this.data.mastery[missionId],
      passed,
      hintsUsed,
      durationSec
    );

    if (!passed) return false;
    return this.completeMissionIfReady(missionId);
  }

  completeMissionIfReady(missionId: string): boolean {
    const mission = this.missionCatalog.find((m) => m.id === missionId);
    if (!mission) return false;
    if (this.isMissionCompleted(missionId)) return false;

    const doneIds = this.data.completedObjectives[missionId] ?? [];
    const allDone = mission.objectives.every((o) => doneIds.includes(o.id));
    if (!allDone) return false;

    this.data.completedMissions.push(missionId);
    this.unlockWeapon();
    this.addXp(mission.xpReward, `Completed mission: ${mission.title}`);
    if (mission.achievementId) {
      this.unlockAchievement(mission.achievementId);
    }
    for (const z of mission.unlocksZones ?? []) {
      this.unlockZone(z);
    }

    // Check Kernel Explorer meta-achievement
    const osMissions = this.missionCatalog.filter((m) => m.subjectId === 'operating-systems');
    if (osMissions.length > 0 && osMissions.every((m) => this.isMissionCompleted(m.id))) {
      this.unlockAchievement('kernel_explorer');
    }

    // Advance activeMissionId to next uncompleted mission whose prerequisites are satisfied
    const next = this.missionCatalog.find(
      (m) =>
        !this.isMissionCompleted(m.id) &&
        m.prerequisites.every((pre) => this.isMissionCompleted(pre))
    );
    this.data.activeMissionId = next ? next.id : null;
    if (next) {
      this.missionStartTimestamps.set(next.id, Date.now());
    }

    this.createCheckpoint(`Completed: ${mission.title}`);
    this.eventBus.emit('mission:completed', { missionId, xpReward: mission.xpReward });
    return true;
  }

  unlockAchievement(achievementId: string): void {
    if (this.data.achievements.includes(achievementId)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!def) return;
    this.data.achievements.push(achievementId);
    this.addXp(def.xpBonus, `Achievement: ${def.title}`);
    this.eventBus.emit('achievement:unlocked', { achievementId: def.id, title: def.title });
  }

  addInventoryItem(item: Omit<InventoryItem, 'collectedAt'>): void {
    if (this.data.inventory.some((i) => i.id === item.id)) return;
    this.data.inventory.push({ ...item, collectedAt: Date.now() });
  }

  getInventory(): InventoryItem[] {
    return [...this.data.inventory];
  }

  addSimulationHistory(entry: Omit<SimulationHistoryEntry, 'id' | 'timestamp'>): void {
    this.data.simulationHistory.unshift({
      ...entry,
      id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now()
    });
    if (this.data.simulationHistory.length > 50) {
      this.data.simulationHistory.length = 50;
    }
  }

  createCheckpoint(label: string): void {
    this.data.checkpoints.unshift({
      id: `cp_${Date.now()}`,
      label,
      savedAt: Date.now(),
      position: { ...this.data.playerPosition },
      zoneId: this.data.activeZoneId,
      completedObjectives: structuredClone(this.data.completedObjectives)
    });
    if (this.data.checkpoints.length > 8) {
      this.data.checkpoints.length = 8;
    }
  }

  restoreCheckpoint(checkpointId: string): boolean {
    const cp = this.data.checkpoints.find((c) => c.id === checkpointId);
    if (!cp) return false;
    this.data.playerPosition = { ...cp.position };
    this.data.activeZoneId = cp.zoneId;
    this.data.completedObjectives = structuredClone(cp.completedObjectives);
    return true;
  }

  private ensureLearningProgress(moduleId: string): LearningModuleProgress {
    if (!this.data.learningProgress) {
      this.data.learningProgress = {};
    }
    if (!this.data.learningProgress[moduleId]) {
      this.data.learningProgress[moduleId] = {
        currentStage: 0,
        completedStages: [],
        challengePassed: false,
        quizPassed: false,
        awardedStageXp: [],
        taskStatuses: {},
        awardedTaskIds: []
      };
    }
    if (!this.data.learningProgress[moduleId].taskStatuses) {
      this.data.learningProgress[moduleId].taskStatuses = {};
    }
    if (!this.data.learningProgress[moduleId].awardedTaskIds) {
      this.data.learningProgress[moduleId].awardedTaskIds = [];
    }
    return this.data.learningProgress[moduleId];
  }

  getLearningProgress(moduleId: string): LearningModuleProgress {
    const p = this.ensureLearningProgress(moduleId);
    return {
      currentStage: p.currentStage,
      completedStages: [...p.completedStages],
      challengePassed: p.challengePassed,
      quizPassed: p.quizPassed,
      awardedStageXp: [...p.awardedStageXp],
      taskStatuses: { ...(p.taskStatuses ?? {}) },
      awardedTaskIds: [...(p.awardedTaskIds ?? [])]
    };
  }

  recordLearningTaskStatus(
    moduleId: string,
    taskId: string,
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED',
    xpAward = 0
  ): boolean {
    const p = this.ensureLearningProgress(moduleId);
    p.taskStatuses![taskId] = status;
    if (status === 'COMPLETED' && xpAward > 0 && !p.awardedTaskIds!.includes(taskId)) {
      p.awardedTaskIds!.push(taskId);
      this.addXp(xpAward, `Completed task ${moduleId}:${taskId}`);
      return true;
    }
    return false;
  }

  setLearningStage(moduleId: string, stageIndex: number): void {
    const p = this.ensureLearningProgress(moduleId);
    p.currentStage = Math.max(0, Math.min(6, stageIndex));
  }

  completeLearningStage(moduleId: string, stageIndex: number, xpAward = 10): boolean {
    const p = this.ensureLearningProgress(moduleId);
    const idx = Math.max(0, Math.min(6, stageIndex));
    if (!p.completedStages.includes(idx)) {
      p.completedStages.push(idx);
      p.completedStages.sort((a, b) => a - b);
    }
    if (xpAward > 0 && !p.awardedStageXp.includes(idx)) {
      p.awardedStageXp.push(idx);
      this.addXp(xpAward, `Learning Guide ${moduleId} stage ${idx + 1}`);
      return true;
    }
    return false;
  }

  recordLearningChallenge(
    moduleId: string,
    passed: boolean,
    hintsUsed: number,
    xpAward = 60
  ): { firstPass: boolean; score: number } {
    const p = this.ensureLearningProgress(moduleId);
    const key = `lg_${moduleId}`;
    this.data.mastery[key] = AssessmentEngine.recordAttempt(
      this.data.mastery[key],
      passed,
      hintsUsed,
      30
    );
    let firstPass = false;
    if (passed) {
      this.unlockWeapon();
      if (!p.challengePassed) {
        p.challengePassed = true;
        firstPass = true;
      }
      this.completeLearningStage(moduleId, 5, firstPass ? xpAward : 0);
    }
    return { firstPass, score: this.data.mastery[key].score };
  }

  recordLearningQuiz(
    moduleId: string,
    passed: boolean,
    hintsUsed: number,
    xpAward = 40
  ): { firstPass: boolean; score: number } {
    const p = this.ensureLearningProgress(moduleId);
    const key = `lg_${moduleId}`;
    this.data.mastery[key] = AssessmentEngine.recordAttempt(
      this.data.mastery[key],
      passed,
      hintsUsed,
      20
    );
    let firstPass = false;
    if (passed) {
      this.unlockWeapon();
      if (!p.quizPassed) {
        p.quizPassed = true;
        firstPass = true;
      }
      this.completeLearningStage(moduleId, 6, firstPass ? xpAward : 0);
    }
    return { firstPass, score: this.data.mastery[key].score };
  }

  getHealth(): number {
    return this.data.playerHealth ?? 100;
  }

  damagePlayer(amount: number): number {
    const next = Math.max(0, (this.data.playerHealth ?? 100) - Math.max(0, amount));
    this.data.playerHealth = next;
    return next;
  }

  resetHealth(): void {
    this.data.playerHealth = 100;
  }

  hasWeapon(): boolean {
    return Boolean(this.data.weaponUnlocked);
  }

  unlockWeapon(): boolean {
    if (this.data.weaponUnlocked) return false;
    this.data.weaponUnlocked = true;
    return true;
  }

  lockWeapon(): void {
    this.data.weaponUnlocked = false;
  }

  getQuestionRound(): number {
    return this.data.questionRound ?? 0;
  }

  advanceQuestionRound(): number {
    const prev = this.data.questionRound ?? 0;
    const step = 1 + Math.floor(Math.random() * 997);
    const next = prev + step;
    this.data.questionRound = next;
    return next;
  }

  getLastQuizIds(moduleId: string): Set<string> | undefined {
    return this.lastQuizIds.get(moduleId);
  }

  setLastQuizIds(moduleId: string, ids: string[]): void {
    this.lastQuizIds.set(moduleId, new Set(ids));
  }

  recordMonsterDefeat(): void {
    this.data.monstersDefeated = (this.data.monstersDefeated ?? 0) + 1;
    this.addXp(25, 'Eliminated Kernel Glitch Monster');
  }
}
