import { LearningTopicGuide, NpcDefinition } from '../subjects/contracts/SubjectModule';
import { HintSystem } from './HintSystem';

export interface ProfessorResponse {
  npc: NpcDefinition;
  guide: LearningTopicGuide;
  progressSummary: string;
  options: Array<{
    id: 'learn' | 'example' | 'simulate' | 'challenge' | 'hint';
    label: string;
  }>;
}

const STAGE_COACHING_NOTES: Record<string, string[]> = {
  deadlock: [
    'Two programs freeze when each holds what the other needs.',
    'Green arrows mean a resource is held. Orange arrows mean a program is waiting.',
    'Watch how the system checks if every program can finish safely.',
    'Drag nodes or test requests below to create and break a deadlock.',
    'Compare blocking rules against safe planning.',
    'Break one link so the waiting programs can finish.',
    'Pick the right answers to earn XP and unlock your blaster!'
  ],
  cpu: [
    'The CPU runs one task per core at a time. Good scheduling keeps everyone moving.',
    'Watch tasks wait in line, run on the CPU, and finish one by one.',
    'See how running shorter tasks first lowers the wait for everyone.',
    'Change times or switch rules, then hit Play or Step to watch.',
    'Compare all five rules to see which gives the shortest wait.',
    'Pick the shortest tasks first to hit the 3.00 ms goal.',
    'Answer these quick questions to earn XP and unlock your blaster!'
  ],
  memory: [
    'Virtual memory lets programs use big clean addresses even when RAM is split up.',
    'Watch pages load into RAM frames, hit the fast TLB cache, or swap out.',
    'Follow along as old pages get replaced when RAM fills up.',
    'Change the RAM frame count or rule and test how many misses happen.',
    'See how FIFO, LRU, and Optimal perform on the same page list.',
    'Pick a rule that keeps page misses at 8 or below.',
    'Answer these quick questions to earn XP and unlock your blaster!'
  ],
  sync: [
    'When two tasks edit the same number at once, updates get lost without a lock.',
    'Watch how a lock keeps threads from stepping on each other.',
    'Follow how a Producer adds items and a Consumer takes them safely.',
    'Turn locks on or off and watch what happens to the shared counter.',
    'Compare unsafe runs against locked runs.',
    'Turn on the Mutex lock so zero updates are lost.',
    'Answer these quick questions to earn XP and unlock your blaster!'
  ],
  filesystem: [
    'Files live inside numbered Inodes that point to blocks on disk.',
    'Watch how files claim free disk blocks and give them back when deleted.',
    'Follow each step from creating a file to freeing its space.',
    'Create, rename, move, or delete files and click any file to see its Inode.',
    'See why Indexed storage works even when free space is scattered.',
    'Pick a storage rule that saves the big patch with zero errors.',
    'Answer these quick questions to earn XP and unlock your blaster!'
  ],
  disk: [
    'Disk scheduling picks the best order to read tracks so the arm travels less.',
    'Watch the disk arm sweep across tracks 0 to 199.',
    'See how picking nearby tracks cuts total travel distance.',
    'Change the start track, direction, or rule and run the arm.',
    'Compare all six rules side by side.',
    'Choose a rule that keeps total travel under 240 tracks.',
    'Answer these quick questions to earn XP and unlock your blaster!'
  ]
};

/**
 * Orchestrates contextual educational NPC guidance, stage-aware coaching,
 * mistake feedback, and progressive 3-tier hints.
 */
export class ProfessorSystem {
  private readonly hintSystem = new HintSystem();

  buildDialogue(
    npc: NpcDefinition,
    guide: LearningTopicGuide,
    missionCompleted: boolean,
    completedObjectives: number,
    totalObjectives: number
  ): ProfessorResponse {
    const progressSummary = missionCompleted
      ? `You have mastered ${guide.title}! Feel free to run deeper experiments in the Simulation Laboratory.`
      : `Current Lab Progress: ${completedObjectives}/${totalObjectives} objectives completed.`;

    return {
      npc,
      guide,
      progressSummary,
      options: [
        { id: 'learn', label: '1. Learn the concept' },
        { id: 'example', label: '2. Observe an example' },
        { id: 'simulate', label: '3. Start the simulation' },
        { id: 'challenge', label: '4. Attempt the challenge' },
        { id: 'hint', label: `5. Request progressive hint (${this.hintSystem.getRevealedCount(guide.id)}/3 used)` }
      ]
    };
  }

  getStageGuidance(moduleId: string, stageIndex: number, customNote?: string): string {
    if (customNote && customNote.trim().length > 0) {
      return customNote;
    }
    const notes = STAGE_COACHING_NOTES[moduleId] ?? STAGE_COACHING_NOTES.deadlock;
    return notes[Math.max(0, Math.min(notes.length - 1, stageIndex))];
  }

  explainMistake(moduleId: string, reason: string): string {
    return `Professor Feedback (${moduleId.toUpperCase()}): ${reason}`;
  }

  requestHint(guide: LearningTopicGuide): { tier: 1 | 2 | 3; text: string; hasMore: boolean } {
    return this.hintSystem.getNextHint(guide);
  }

  getRevealedHintCount(guideId: string): number {
    return this.hintSystem.getRevealedCount(guideId);
  }
}
