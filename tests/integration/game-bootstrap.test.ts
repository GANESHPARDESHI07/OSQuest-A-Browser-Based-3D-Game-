import { describe, it, expect } from 'vitest';
import { App } from '../../src/app/App';

describe('Application Bootstrap Integration', () => {
  it('mounts App into DOM, renders OSQUEST Main Menu, opens Unified Simulation Lab / Learning Guide & Roadmap, and disposes cleanly', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const app = new App();
    await app.mount(container);

    expect(container.querySelector('#osquest-main-menu')?.textContent).toContain('OSQUEST');
    expect(container.querySelector('#mm-new')).not.toBeNull();
    expect(container.querySelector('#mm-lab')).not.toBeNull();
    expect(container.querySelector('#mm-improve')).not.toBeNull();

    // Open Improvement Roadmap
    container.querySelector<HTMLButtonElement>('#mm-improve')?.click();
    expect(container.querySelector('#app-screen-overlay')?.textContent).toContain('Improvement Roadmap');

    // Open Simulation Laboratory -> launches unified Learning Guide on CPU Experiment stage
    container.querySelector<HTMLButtonElement>('#imp-close')?.click();
    container.querySelector<HTMLButtonElement>('#mm-lab')?.click();
    expect(container.querySelector('#learning-guide-shell')).not.toBeNull();
    expect(container.querySelector('#lg-main-workspace')?.textContent).toContain('3.00 ms');

    app.dispose();
    container.remove();
  });
});
