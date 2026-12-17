import { SettingsManager } from './SettingsManager';
import { KeyBindings } from '../types/common';

export type ActionName = keyof KeyBindings | 'pause' | 'rotateHeld';

/**
 * Centralized keyboard input manager.
 * Guards gameplay actions while typing inside UI inputs and avoids duplicate listeners.
 */
export class InputManager {
  private readonly downCodes = new Set<string>();
  private readonly settingsManager: SettingsManager;
  private readonly actionHandlers = new Map<ActionName, Set<() => void>>();
  private readonly rawKeyHandlers = new Set<(e: KeyboardEvent) => void>();

  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;

  constructor(settingsManager: SettingsManager) {
    this.settingsManager = settingsManager;

    this.onKeyDown = (e: KeyboardEvent) => {
      if (this.isTypingInField(e.target)) {
        return;
      }

      for (const cb of this.rawKeyHandlers) {
        cb(e);
      }

      const wasDown = this.downCodes.has(e.code);
      this.downCodes.add(e.code);

      if (wasDown) return;

      const bindings = this.settingsManager.get().keyBindings;
      if (e.code === bindings.inventory) {
        e.preventDefault();
        this.emitAction('inventory');
      } else if (e.code === bindings.journal) {
        this.emitAction('journal');
      } else if (e.code === bindings.map) {
        this.emitAction('map');
      } else if (e.code === bindings.guide) {
        this.emitAction('guide');
      } else if (e.code === bindings.interact) {
        this.emitAction('interact');
      } else if (e.code === bindings.pickup) {
        this.emitAction('pickup');
      } else if (e.code === 'KeyR') {
        this.emitAction('rotateHeld');
      } else if (e.code === 'Escape') {
        this.emitAction('pause');
      }
    };

    this.onKeyUp = (e: KeyboardEvent) => {
      this.downCodes.delete(e.code);
    };

    this.onBlur = () => {
      this.downCodes.clear();
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private isTypingInField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
  }

  isCodeDown(code: string): boolean {
    return this.downCodes.has(code);
  }

  onAction(action: ActionName, handler: () => void): () => void {
    let set = this.actionHandlers.get(action);
    if (!set) {
      set = new Set();
      this.actionHandlers.set(action, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  onRawKeyDown(handler: (e: KeyboardEvent) => void): () => void {
    this.rawKeyHandlers.add(handler);
    return () => this.rawKeyHandlers.delete(handler);
  }

  clearPressed(): void {
    this.downCodes.clear();
  }

  private emitAction(action: ActionName): void {
    const set = this.actionHandlers.get(action);
    if (!set) return;
    for (const handler of Array.from(set)) {
      handler();
    }
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.actionHandlers.clear();
    this.rawKeyHandlers.clear();
    this.downCodes.clear();
  }
}
