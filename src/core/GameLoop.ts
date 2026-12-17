/**
 * Frame-rate independent animation loop with FPS cap, visibility pause, and zero-CPU idle sleep.
 * Stops scheduling requestAnimationFrame completely while paused or hidden.
 */
export class GameLoop {
  private rafId: number | null = null;
  private running = false;
  private paused = false;
  private hidden = false;
  private lastTime = 0;
  private lastRenderTime = 0;
  private maxFps: number;
  private readonly maxDelta = 0.05;
  private readonly onTick: (dt: number, elapsed: number) => void;
  private elapsed = 0;
  private readonly onVisibilityChangeBound: () => void;

  constructor(onTick: (dt: number, elapsed: number) => void, maxFps = 60) {
    this.onTick = onTick;
    this.maxFps = maxFps;
    this.hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    this.onVisibilityChangeBound = () => {
      this.hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (this.hidden) {
        this.cancelFrame();
      } else if (this.running && !this.paused) {
        this.lastTime = performance.now();
        this.lastRenderTime = 0;
        this.scheduleNext();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    }
  }

  setMaxFps(maxFps: number): void {
    this.maxFps = maxFps;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.lastRenderTime = 0;
    if (!this.paused && !this.hidden) {
      this.scheduleNext();
    }
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.cancelFrame();
    } else if (this.running && !this.hidden) {
      this.lastTime = performance.now();
      this.lastRenderTime = 0;
      this.scheduleNext();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  isRunning(): boolean {
    return this.running;
  }

  stop(): void {
    this.running = false;
    this.cancelFrame();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    }
  }

  private cancelFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private scheduleNext(): void {
    if (!this.running || this.paused || this.hidden || this.rafId !== null) return;
    this.rafId = requestAnimationFrame((now) => {
      this.rafId = null;
      if (!this.running || this.paused || this.hidden) return;

      if (this.maxFps > 0) {
        const minIntervalMs = 1000 / this.maxFps;
        if (this.lastRenderTime > 0 && now - this.lastRenderTime < minIntervalMs - 1.5) {
          this.scheduleNext();
          return;
        }
        this.lastRenderTime = now;
      }

      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), this.maxDelta);
      this.elapsed += dt;
      this.onTick(dt, this.elapsed);
      this.scheduleNext();
    });
  }
}
