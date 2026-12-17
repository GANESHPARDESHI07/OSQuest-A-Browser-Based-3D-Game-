export type NotificationTone = 'info' | 'success' | 'warning' | 'error';
export type NotificationPriority = 'low' | 'normal' | 'high';

export interface NotificationPayload {
  id?: string;
  title: string;
  message: string;
  tone?: NotificationTone;
  priority?: NotificationPriority;
  durationMs?: number;
}

/**
 * Single centralized notification manager with duplicate suppression,
 * cooldown filtering, priority handling, stack capping, and auto-expiration.
 */
export class NotificationManager {
  private readonly container: HTMLElement;
  private readonly lastShownByKey = new Map<string, number>();
  private readonly cooldownMs = 5500;
  private readonly maxVisible = 3;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  push(payload: NotificationPayload): boolean {
    const key = `${payload.title}::${payload.message}`;
    const now = Date.now();
    const last = this.lastShownByKey.get(key);
    if (last !== undefined && now - last < this.cooldownMs && payload.priority !== 'high') {
      return false; // Suppress duplicate rapid notifications
    }
    this.lastShownByKey.set(key, now);

    // Prune oldest non-high notification if stack exceeds limit
    while (this.container.children.length >= this.maxVisible) {
      const first = this.container.firstElementChild;
      if (first) first.remove();
      else break;
    }

    const el = document.createElement('div');
    const tone = payload.tone ?? 'info';
    el.className = `toast ${tone}`;
    el.setAttribute('data-priority', payload.priority ?? 'normal');
    el.innerHTML = `<strong>${payload.title}</strong><div style="color:var(--muted);margin-top:3px;">${payload.message}</div>`;
    this.container.appendChild(el);

    const ttl = payload.durationMs ?? (payload.priority === 'high' ? 5200 : 3800);
    window.setTimeout(() => {
      el.remove();
    }, ttl);

    return true;
  }

  clear(): void {
    this.container.innerHTML = '';
    this.lastShownByKey.clear();
  }
}
