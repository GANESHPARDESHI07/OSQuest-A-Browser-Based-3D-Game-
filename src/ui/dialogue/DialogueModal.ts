import { ProfessorSystem } from '../../learning/ProfessorSystem';
import { LearningTopicGuide, NpcDefinition, NpcDistrictContext } from '../../subjects/contracts/SubjectModule';
import { GameState } from '../../core/GameState';
import { EventBus } from '../../core/EventBus';
import { LabTopicTab } from '../laboratory/SimulationLabModal';
import { Active3DLabId } from '../laboratory/InWorldLabControlBar';
import { ZoneId } from '../../types/common';
import { LearningModuleId, LearningQuizQuestion } from '../learning-guide/LearningGuideTypes';
import { pickDistrictQuestion } from '../../subjects/operating-systems/learning/osQuestionBank';

/**
 * District-aware, action-first Professor & Instructor Dialogue Modal:
 * Introduces the active campus district/lab, launches Progressive Learning,
 * triggers live 3D demonstrations, evaluates quick questions, and gives 3-tier hints.
 */
export class DialogueModal {
  private readonly root: HTMLElement;
  private readonly profSystem = new ProfessorSystem();
  private quizFeedback = '';
  private openNonce = 0;
  private activeQuestion: LearningQuizQuestion | null = null;

  constructor(
    container: HTMLElement,
    private readonly gameState: GameState,
    private readonly eventBus: EventBus,
    private readonly onOpenLab: (tab: LabTopicTab, fromMission: boolean) => void,
    private readonly onDemonstrate3D: (labId: Active3DLabId, zoneId: ZoneId) => void,
    private readonly onStartProgressiveLearning: (moduleId: LearningModuleId) => void,
    private readonly onClose: () => void
  ) {
    this.root = document.createElement('div');
    this.root.className = 'overlay-screen';
    this.root.id = 'npc-dialogue-modal';
    container.appendChild(this.root);
  }

  open(npc: NpcDefinition, guide: LearningTopicGuide, districtContext?: NpcDistrictContext): void {
    this.quizFeedback = '';
    this.activeQuestion = null;
    this.openNonce += 1;
    this.root.classList.add('open');
    this.render(npc, guide, districtContext);
    const spoken = districtContext
      ? `Welcome near ${districtContext.districtTitle}! ${districtContext.labTeachings}`
      : npc.greeting;
    this.eventBus.emit('subtitle:show', { speaker: npc.name, text: spoken });
  }

  close(): void {
    this.root.classList.remove('open');
    this.onClose();
  }

  isOpen(): boolean {
    return this.root.classList.contains('open');
  }

  private render(npc: NpcDefinition, guide: LearningTopicGuide, districtContext?: NpcDistrictContext): void {
    const mission = npc.missionId
      ? this.gameState.getMissions().find((m) => m.id === npc.missionId)
      : undefined;
    const completed = mission ? this.gameState.isMissionCompleted(mission.id) : false;
    const doneCount = mission
      ? mission.objectives.filter((o) => this.gameState.isObjectiveCompleted(mission.id, o.id)).length
      : 0;

    const dlg = this.profSystem.buildDialogue(
      npc,
      guide,
      completed,
      doneCount,
      mission?.objectives.length ?? 0
    );

    const labMap: Record<string, LabTopicTab> = {
      guide_cpu_scheduling: 'cpu',
      guide_deadlock: 'deadlock',
      guide_memory: 'memory',
      guide_synchronization: 'sync',
      guide_filesystem: 'filesystem',
      guide_disk: 'disk'
    };
    const zoneMap: Record<LabTopicTab, ZoneId> = {
      cpu: 'cpu_arena',
      deadlock: 'deadlock_dungeon',
      memory: 'memory_lab',
      sync: 'sync_factory',
      filesystem: 'filesystem_underground',
      disk: 'disk_facility'
    };
    const targetLab: LearningModuleId = districtContext?.moduleId ?? labMap[guide.id] ?? 'cpu';
    const targetZone: ZoneId = zoneMap[targetLab] ?? 'cpu_arena';
    const nextObj = mission?.objectives.find((o) => !this.gameState.isObjectiveCompleted(mission.id, o.id));
    if (!this.activeQuestion) {
      this.activeQuestion = pickDistrictQuestion(targetLab, this.gameState.getQuestionRound(), this.openNonce);
    }
    const q = this.activeQuestion;

    this.root.innerHTML = `
      <div class="panel-window" style="max-width:840px;">
        <div class="panel-header">
          <div>
            <h2>${npc.name}</h2>
            <small style="color:var(--accent);font-family:var(--font-mono);">
              ${districtContext ? `Current Campus Stop: ${districtContext.districtTitle}` : npc.role}
            </small>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="dlg-start-learning">Start Learning ▶</button>
            <button class="btn btn-success" id="dlg-demo-3d">Watch 3D Demo</button>
            <button class="btn" id="dlg-attempt-challenge">Open Full Analyzer</button>
            <button class="btn" id="dlg-close-btn">Leave [ESC]</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="card" style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
              <strong>"${districtContext ? districtContext.labTeachings : npc.greeting}"</strong>
              <span class="tag ok">${dlg.progressSummary}</span>
            </div>
            <p style="margin:0 0 8px 0;font-size:16px;">${guide.definition}</p>
            <div style="font-size:15px;color:var(--accent-warm);">
              <strong>Assigned Practical Task:</strong> ${nextObj ? nextObj.description : guide.practiceChallenge}
            </div>
          </div>

          <div class="card" style="margin-bottom:12px;">
            <strong style="color:var(--accent);">Quick Check Question:</strong>
            <p style="margin:6px 0 10px;font-weight:600;font-size:16px;">${q.question}</p>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${q.options
                .map((opt, idx) => `<button class="btn" style="text-align:left;" data-dlg-q="${idx}">${opt}</button>`)
                .join('')}
            </div>
            ${
              this.quizFeedback
                ? `<div class="toast ${this.quizFeedback.startsWith('Correct') ? 'success' : 'error'}" style="margin-top:10px;">${this.quizFeedback}</div>`
                : ''
            }
          </div>

          <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div id="dlg-hint-box" style="flex:1;color:var(--muted);font-size:15px;">
              Need guidance? Request progressive hints without spoiling the experiment.
            </div>
            <button class="btn" id="dlg-hint-btn">Request Hint (1/3)</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#dlg-close-btn')?.addEventListener('click', () => this.close());
    this.root.querySelector('#dlg-start-learning')?.addEventListener('click', () => {
      this.close();
      this.onStartProgressiveLearning(targetLab);
    });
    this.root.querySelector('#dlg-demo-3d')?.addEventListener('click', () => {
      this.close();
      this.onDemonstrate3D(targetLab, targetZone);
    });
    this.root.querySelector('#dlg-attempt-challenge')?.addEventListener('click', () => {
      this.close();
      this.onOpenLab(targetLab, true);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-dlg-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = Number(btn.dataset.dlgQ);
        if (chosen === q.correctIndex) {
          this.quizFeedback = `Correct! ${q.explanation}`;
        } else {
          this.quizFeedback = `Not quite — ${q.explanation}`;
        }
        this.render(npc, guide, districtContext);
      });
    });

    const hintBtn = this.root.querySelector<HTMLButtonElement>('#dlg-hint-btn');
    const hintBox = this.root.querySelector<HTMLElement>('#dlg-hint-box');
    hintBtn?.addEventListener('click', () => {
      const hint = this.profSystem.requestHint(guide);
      if (hintBox) hintBox.innerHTML = `<strong style="color:var(--accent);">Hint ${hint.tier}/3:</strong> ${hint.text}`;
      if (hintBtn) hintBtn.textContent = hint.tier < 3 ? `Next Hint (${hint.tier + 1}/3)` : 'Show Hint Again';
    });
  }
}
