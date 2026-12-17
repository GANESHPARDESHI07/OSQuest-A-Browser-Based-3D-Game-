import { MasteryMetrics } from '../types/common';

/**
 * Tracks multi-dimensional learning mastery beyond raw XP:
 * accuracy, attempts, hint penalties, completion duration, and repeated mistakes.
 */
export class AssessmentEngine {
  static createInitial(): MasteryMetrics {
    return {
      attempts: 0,
      correctSubmissions: 0,
      hintsUsed: 0,
      repeatedMistakes: 0,
      bestCompletionSeconds: null,
      mastered: false,
      score: 0
    };
  }

  static recordAttempt(
    current: MasteryMetrics | undefined,
    passed: boolean,
    hintsUsedNow: number,
    durationSeconds: number
  ): MasteryMetrics {
    const m: MasteryMetrics = current ? { ...current } : AssessmentEngine.createInitial();
    m.attempts += 1;
    m.hintsUsed = Math.max(m.hintsUsed, hintsUsedNow);

    if (passed) {
      m.correctSubmissions += 1;
      m.mastered = true;
      if (m.bestCompletionSeconds === null || durationSeconds < m.bestCompletionSeconds) {
        m.bestCompletionSeconds = Math.max(1, Math.round(durationSeconds));
      }
    } else {
      m.repeatedMistakes += 1;
    }

    const accuracy = m.attempts > 0 ? m.correctSubmissions / m.attempts : 0;
    const hintPenalty = Math.min(25, m.hintsUsed * 6);
    const mistakePenalty = Math.min(20, m.repeatedMistakes * 4);
    const base = m.mastered ? 75 + accuracy * 25 : accuracy * 60;
    m.score = Math.max(0, Math.min(100, Math.round(base - hintPenalty - mistakePenalty)));
    return m;
  }
}
