import { LearningTopicGuide } from '../subjects/contracts/SubjectModule';

/**
 * Progressive 3-tier hint system:
 * Tier 1: General direction
 * Tier 2: Important concept
 * Tier 3: Partial solution (never spoils full solution unless explicitly requested)
 */
export class HintSystem {
  private readonly revealedLevelByTopic = new Map<string, number>();

  getNextHint(guide: LearningTopicGuide): { tier: 1 | 2 | 3; text: string; hasMore: boolean } {
    const current = this.revealedLevelByTopic.get(guide.id) ?? 0;
    const nextTier = Math.min(3, current + 1) as 1 | 2 | 3;
    this.revealedLevelByTopic.set(guide.id, nextTier);
    return {
      tier: nextTier,
      text: guide.hints[nextTier - 1],
      hasMore: nextTier < 3
    };
  }

  getRevealedCount(topicId: string): number {
    return this.revealedLevelByTopic.get(topicId) ?? 0;
  }

  resetTopic(topicId: string): void {
    this.revealedLevelByTopic.delete(topicId);
  }
}
