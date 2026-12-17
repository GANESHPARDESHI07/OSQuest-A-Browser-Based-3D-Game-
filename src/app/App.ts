import { EventBus } from '../core/EventBus';
import { Game } from '../core/Game';
import { GameState } from '../core/GameState';
import { InputManager } from '../core/InputManager';
import { ModuleRegistry } from '../core/ModuleRegistry';
import { SaveManager } from '../core/SaveManager';
import { SettingsManager } from '../core/SettingsManager';
import { AudioManager } from '../core/AudioManager';
import { registerSubject } from '../subjects/contracts/Registration';
import { OperatingSystemsSubjectModule } from '../subjects/operating-systems';

/**
 * Top-level application shell owning dependency wiring and lifecycle teardown.
 */
export class App {
  private readonly eventBus = new EventBus();
  private readonly settingsManager = new SettingsManager(this.eventBus);
  private readonly input = new InputManager(this.settingsManager);
  private readonly audio = new AudioManager(this.settingsManager);
  private readonly saveManager = new SaveManager(this.eventBus);
  private readonly registry = new ModuleRegistry();
  private readonly gameState = new GameState(this.eventBus);
  private game: Game | null = null;

  async mount(container: HTMLElement): Promise<void> {
    container.innerHTML = `
      <div id="viewport-3d"></div>
      <div id="ui-root"></div>
    `;
    const viewport = container.querySelector<HTMLElement>('#viewport-3d')!;
    const uiRoot = container.querySelector<HTMLElement>('#ui-root')!;

    registerSubject(this.registry, new OperatingSystemsSubjectModule());

    this.game = new Game(
      viewport,
      uiRoot,
      this.eventBus,
      this.gameState,
      this.settingsManager,
      this.input,
      this.audio,
      this.saveManager,
      this.registry
    );

    await this.game.init();
  }

  dispose(): void {
    this.game?.dispose();
    this.game = null;
  }
}
