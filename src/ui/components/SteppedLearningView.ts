import { LearningTopicGuide } from '../../subjects/contracts/SubjectModule';
import { LabTopicTab } from '../laboratory/SimulationLabModal';

export interface SteppedLessonCallbacks {
  onOpenSimulation: (tab: LabTopicTab) => void;
  onRequestHint?: (guide: LearningTopicGuide) => string;
}

const GUIDE_TO_LAB: Record<string, LabTopicTab> = {
  guide_cpu_scheduling: 'cpu',
  guide_deadlock: 'deadlock',
  guide_memory: 'memory',
  guide_synchronization: 'sync',
  guide_filesystem: 'filesystem',
  guide_disk: 'disk'
};

interface QuizCheck {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const TOPIC_QUIZ: Record<string, QuizCheck> = {
  guide_cpu_scheduling: {
    question: 'For processes P1(8ms), P2(2ms), P3(5ms), P4(1ms) arriving at t=0, what is the optimal SJF average waiting time?',
    options: ['3.00 ms (P4 -> P2 -> P3 -> P1)', '3.25 ms', '6.50 ms'],
    correctIndex: 0,
    explanation: 'Waiting times are 0 + 1 + 3 + 8 = 12 ms divided by 4 processes = 3.00 ms.'
  },
  guide_deadlock: {
    question: 'Which condition is broken when every thread acquires locks in strictly ascending ID order?',
    options: ['Mutual Exclusion', 'Circular Wait', 'No Preemption'],
    correctIndex: 1,
    explanation: 'Total lock ordering prevents cycles in the resource acquisition order, breaking Circular Wait.'
  },
  guide_memory: {
    question: 'RAM frames hold [7, 0, 1] (7 is oldest / least recently used). Page 2 arrives. Which page does LRU evict?',
    options: ['Page 7', 'Page 0', 'Page 1'],
    correctIndex: 0,
    explanation: 'LRU evicts the page untouched for the longest time — Page 7.'
  },
  guide_synchronization: {
    question: 'Why do two unsynchronized threads incrementing a shared counter lose updates?',
    options: ['CPU cache turns off', 'Both read the same stale value before writing', 'The OS deletes threads'],
    correctIndex: 1,
    explanation: 'Without mutual exclusion around read-modify-write, interleaved reads overwrite each other.'
  },
  guide_filesystem: {
    question: 'Which allocation method eliminates external disk fragmentation while keeping O(1) direct block access?',
    options: ['Contiguous allocation', 'Indexed allocation', 'Unlinked raw blocks'],
    correctIndex: 1,
    explanation: 'Indexed allocation stores pointers to scattered data blocks inside an index block.'
  },
  guide_disk: {
    question: 'How does LOOK differ from SCAN (Elevator)?',
    options: ['LOOK serves FCFS', 'LOOK reverses at the last pending request instead of disk boundaries 0/199', 'LOOK ignores direction'],
    correctIndex: 1,
    explanation: 'LOOK avoids unnecessary arm travel to empty extreme cylinders 0 or 199.'
  }
};

/**
 * Renders an interactive 7-step visual lesson instead of dense textbook paragraphs.
 */
export class SteppedLearningView {
  private step = 0;
  private exampleIdx = 0;
  private tryOrder: string[] = [];
  private mistakesCount = 0;
  private feedback = '';

  constructor(
    private readonly container: HTMLElement,
    private readonly guide: LearningTopicGuide,
    private readonly callbacks: SteppedLessonCallbacks
  ) {
    this.resetInteractiveState();
    this.render();
  }

  private resetInteractiveState(): void {
    this.exampleIdx = 0;
    this.tryOrder = [];
    this.feedback = '';
  }

  render(): void {
    const totalSteps = 7;
    const stepTitles = [
      '1. Introduction',
      '2. Core Visual',
      '3. Worked Example',
      '4. Try It Yourself',
      '5. Check Understanding',
      '6. Simulation Lab',
      '7. Explore More'
    ];

    const pips = Array.from({ length: totalSteps }, (_, i) => {
      const cls = i < this.step ? 'done' : i === this.step ? 'current' : '';
      return `<div class="step-pip ${cls}"></div>`;
    }).join('');

    let bodyHtml = '';
    if (this.step === 0) {
      bodyHtml = `
        <div class="card">
          <h4>${this.guide.title}</h4>
          <p style="margin:10px 0;">${this.guide.definition}</p>
          <p style="color:var(--accent);"><strong>Why it matters:</strong> ${this.guide.whyItMatters}</p>
        </div>
      `;
    } else if (this.step === 1) {
      bodyHtml = `
        <div class="card">
          <h4>System Flow & Visual Diagram</h4>
          <div class="gantt-bar" style="justify-content:center;margin:14px 0;">
            ${this.guide.visualDiagramText
              .split('-->')
              .map((part) => `<div class="visual-slot active">${part.trim()}</div>`)
              .join('<span style="color:var(--accent);font-weight:bold;">→</span>')}
          </div>
          <p style="color:var(--muted);"><strong>How it works:</strong> ${this.guide.workingMechanism}</p>
        </div>
      `;
    } else if (this.step === 2) {
      const steps = this.guide.stepByStepExample;
      bodyHtml = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h4>Step-by-Step Demonstration (${this.exampleIdx + 1}/${steps.length})</h4>
            <div style="display:flex;gap:8px;">
              <button class="btn" id="ex-prev" ${this.exampleIdx === 0 ? 'disabled' : ''}>Prev</button>
              <button class="btn btn-primary" id="ex-next">${this.exampleIdx >= steps.length - 1 ? 'Repeat' : 'Next Step'}</button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${steps
              .map(
                (s, i) => `
              <div class="visual-slot ${i === this.exampleIdx ? 'active' : i < this.exampleIdx ? 'hit' : ''}" style="text-align:left;opacity:${i <= this.exampleIdx ? 1 : 0.4};">
                <strong>Step ${i + 1}:</strong> ${s}
              </div>`
              )
              .join('')}
          </div>
        </div>
      `;
    } else if (this.step === 3) {
      if (this.guide.id === 'guide_cpu_scheduling') {
        const pool = [
          { id: 'P1', burst: 8 },
          { id: 'P2', burst: 2 },
          { id: 'P3', burst: 5 },
          { id: 'P4', burst: 1 }
        ].filter((p) => !this.tryOrder.includes(p.id));
        bodyHtml = `
          <div class="card">
            <h4>Mini Exercise: Click Processes in Optimal SJF Order</h4>
            <div class="visual-row" style="margin:12px 0;">
              ${pool.map((p) => `<button class="btn btn-primary" data-pick-proc="${p.id}">${p.id} (${p.burst}ms)</button>`).join('') || '<span class="tag ok">All queued!</span>'}
            </div>
            <div class="gantt-bar">
              ${this.tryOrder.map((id) => `<div class="gantt-seg">${id}</div>`).join('') || '<span style="color:var(--muted);">Ready Queue empty — click shortest job first</span>'}
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn" id="try-reset">Reset</button>
              <button class="btn btn-success" id="try-check">Check Order</button>
            </div>
            ${this.feedback ? `<p style="margin-top:10px;">${this.feedback}</p>` : ''}
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="card">
            <h4>Interactive Challenge Preview</h4>
            <p style="margin:10px 0;">${this.guide.practiceChallenge}</p>
            <button class="btn btn-primary" id="try-launch-lab">Launch Interactive Simulator Now</button>
          </div>
        `;
      }
    } else if (this.step === 4) {
      const q = TOPIC_QUIZ[this.guide.id];
      bodyHtml = `
        <div class="card">
          <h4>Quick Knowledge Check ${this.mistakesCount > 0 ? `<span class="tag warn">Mistakes: ${this.mistakesCount}</span>` : ''}</h4>
          <p style="margin:10px 0;font-weight:600;">${q.question}</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${q.options.map((opt, idx) => `<button class="btn" style="text-align:left;" data-quiz-idx="${idx}">${opt}</button>`).join('')}
          </div>
          ${this.feedback ? `<div class="toast ${this.feedback.startsWith('Correct') ? 'success' : 'error'}" style="margin-top:12px;">${this.feedback}</div>` : ''}
        </div>
      `;
    } else if (this.step === 5) {
      bodyHtml = `
        <div class="card" style="text-align:center;">
          <h4>Experiment in the Visual Simulation Laboratory</h4>
          <p style="color:var(--muted);margin:10px 0 16px;">Manipulate parameters, watch live queue/memory/graph visualizations, and compare policies side by side.</p>
          <button class="btn btn-primary" id="open-topic-sim">Open ${this.guide.title.split('(')[0].trim()} Lab</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="card">
          <h4>Advanced Architecture & Reference Details</h4>
          <details open style="margin-top:10px;">
            <summary style="cursor:pointer;color:var(--accent);font-weight:600;">System Architecture & Real-World Implementation</summary>
            <p style="margin:8px 0;"><strong>Architecture:</strong> ${this.guide.architecture}</p>
            <p style="margin:8px 0;"><strong>Real-World Systems:</strong> ${this.guide.realWorldApplication}</p>
          </details>
          <details style="margin-top:10px;">
            <summary style="cursor:pointer;color:var(--warning);font-weight:600;">Common Pitfalls & Further Reading</summary>
            <ul style="margin:8px 0 8px 20px;">
              ${this.guide.commonMistakes.map((m) => `<li>${m}</li>`).join('')}
            </ul>
            <p style="color:var(--muted);font-size:14px;">${this.guide.furtherReading.join(' | ')}</p>
          </details>
        </div>
      `;
    }

    this.container.innerHTML = `
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="tag">${stepTitles[this.step]}</span>
          <span style="font-family:var(--font-mono);font-size:14px;color:var(--muted);">Section ${this.step + 1} / ${totalSteps}</span>
        </div>
        <div class="step-progress-bar">${pips}</div>
        ${bodyHtml}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:8px;flex-wrap:wrap;">
          <button class="btn" id="step-back" ${this.step === 0 ? 'disabled' : ''}>← Back</button>
          <div style="display:flex;gap:8px;">
            ${this.callbacks.onRequestHint ? `<button class="btn" id="step-hint">Request Hint</button>` : ''}
            <button class="btn btn-primary" id="step-next" ${this.step >= totalSteps - 1 ? 'disabled' : ''}>Continue →</button>
          </div>
        </div>
      </div>
    `;

    this.container.querySelector('#step-back')?.addEventListener('click', () => {
      if (this.step > 0) {
        this.step--;
        this.feedback = '';
        this.render();
      }
    });
    this.container.querySelector('#step-next')?.addEventListener('click', () => {
      if (this.step < totalSteps - 1) {
        this.step++;
        this.feedback = '';
        this.render();
      }
    });
    this.container.querySelector('#step-hint')?.addEventListener('click', () => {
      if (this.callbacks.onRequestHint) {
        this.feedback = this.callbacks.onRequestHint(this.guide);
        this.step = 4;
        this.render();
      }
    });

    this.container.querySelector('#ex-prev')?.addEventListener('click', () => {
      if (this.exampleIdx > 0) {
        this.exampleIdx--;
        this.render();
      }
    });
    this.container.querySelector('#ex-next')?.addEventListener('click', () => {
      this.exampleIdx = this.exampleIdx >= this.guide.stepByStepExample.length - 1 ? 0 : this.exampleIdx + 1;
      this.render();
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-pick-proc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tryOrder.push(btn.dataset.pickProc!);
        this.feedback = '';
        this.render();
      });
    });
    this.container.querySelector('#try-reset')?.addEventListener('click', () => {
      this.tryOrder = [];
      this.feedback = '';
      this.render();
    });
    this.container.querySelector('#try-check')?.addEventListener('click', () => {
      if (this.tryOrder.join(',') === 'P4,P2,P3,P1') {
        this.feedback = 'Correct! P4(1) -> P2(2) -> P3(5) -> P1(8) achieves optimal 3.00 ms average wait.';
      } else {
        this.mistakesCount++;
        this.feedback = 'Not optimal yet — choose the shortest burst first (1ms -> 2ms -> 5ms -> 8ms).';
      }
      this.render();
    });

    this.container.querySelector('#try-launch-lab')?.addEventListener('click', () => {
      this.callbacks.onOpenSimulation(GUIDE_TO_LAB[this.guide.id] ?? 'cpu');
    });
    this.container.querySelector('#open-topic-sim')?.addEventListener('click', () => {
      this.callbacks.onOpenSimulation(GUIDE_TO_LAB[this.guide.id] ?? 'cpu');
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-quiz-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = TOPIC_QUIZ[this.guide.id];
        const chosen = Number(btn.dataset.quizIdx);
        if (chosen === q.correctIndex) {
          this.feedback = `Correct! ${q.explanation}`;
        } else {
          this.mistakesCount++;
          this.feedback = `Try again — review Steps 2 and 3 to see how this mechanism behaves.`;
        }
        this.render();
      });
    });
  }
}
