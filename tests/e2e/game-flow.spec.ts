import { test, expect } from '@playwright/test';

const SCRATCH_DIR = process.env.PLAYWRIGHT_SCREENSHOT_DIR ?? 'test-results/screenshots';

test.describe('OSQUEST — Full Campus & 6-Lab End-to-End Verification', () => {
  test('verifies Main Menu, Stepped Guide, Full Sim Analyzer, all 6 3D Labs, Graphics Presets, and Save/Continue', async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1366, height: 768 });
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.locator('#osquest-main-menu')).toContainText('OSQUEST');
    await expect(page.locator('#mm-new')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SCRATCH_DIR}/01_main_menu.png` });

    // 1. Credits & local Nano Banana emblem
    await page.click('#mm-credits');
    await expect(page.locator('text=Credits & Licensing')).toBeVisible();
    await page.click('#cred-close');

    // 2. Unified 70/30 Learning Guide + Progressive Step-by-Step Simulation across all 6 OS modules
    await page.click('#mm-guide');
    await expect(page.locator('#learning-guide-shell')).toBeVisible();
    await expect(page.locator('#lg-main-workspace')).toBeVisible();
    await expect(page.locator('#lg-concept-panel')).toBeVisible();
    await expect(page.locator('#lg-progress-strip')).toContainText('Section 1 / 7');
    await page.click('#cpu-intro-start');
    await expect(page.locator('#lg-progress-strip')).toContainText('Section 2 / 7');
    await expect(page.locator('#prog-step-banner')).toBeVisible();
    await page.click('#prog-start');
    await expect(page.locator('#prog-step-banner')).toContainText('Load Processes P1, P2, and P3');
    await page.waitForTimeout(450);
    await expect(page.locator('#prog-continue')).toBeEnabled();
    await page.click('#prog-continue');
    await expect(page.locator('#prog-step-banner')).toContainText('Arrival Time & Burst Time');
    await page.screenshot({ path: `${SCRATCH_DIR}/02a_progressive_cpu_steps.png` });

    // Switch to Deadlocks Reference Module -> Progressive Circular Wait + Interactive RAG Experiment & Challenge
    await page.click('button[data-lg-mod="1"]');
    await page.click('#dl-intro-start');
    await expect(page.locator('#prog-step-banner')).toContainText('Introduce Deadlock');
    await page.click('#lg-start-exp');
    await expect(page.locator('#rag-svg-canvas')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/02_learning_guide_deadlocks.png` });
    await page.click('#lg-attempt-challenge');
    await page.click('#dl-ch-drop-req');
    await page.click('#dl-ch-verify');
    await expect(page.locator('#lg-prof-note')).toContainText('+60 XP');

    // Verify all remaining module progressive sequences & experiment views render cleanly
    for (const idx of [2, 3, 4, 5]) {
      await page.click(`button[data-lg-mod="${idx}"]`);
      await page.click('[data-lg-stage="1"]');
      await expect(page.locator('#prog-step-banner')).toBeVisible();
      await page.click('#lg-start-exp');
      await expect(page.locator('#lg-main-workspace')).toBeVisible();
    }
    await page.screenshot({ path: `${SCRATCH_DIR}/02b_learning_guide_disk.png` });
    await page.click('#lg-close');

    // 3. Improvement Roadmap & filter
    await page.click('#mm-improve');
    await expect(page.getByRole('heading', { name: 'Improvement Roadmap' })).toBeVisible();
    await page.click('button[data-filter="EXPERIMENTAL"]');
    await expect(page.locator('text=#24 VR support')).toBeVisible();
    await page.click('#imp-close');

    // 4. Simulation Laboratory button opens Unified Learning Guide on Experiment stage
    await page.click('#mm-lab');
    await expect(page.locator('#learning-guide-shell')).toBeVisible();
    await expect(page.locator('#lg-main-workspace')).toContainText('3.00 ms');
    await page.click('button[data-lg-mod="1"]');
    await expect(page.locator('#lg-main-workspace')).toContainText('Drag any P or R node');
    await page.click('button[data-lg-mod="4"]');
    await expect(page.locator('#lg-main-workspace')).toContainText('/kernel/system.log');
    await page.click('button[data-lg-mod="5"]');
    await expect(page.locator('#lg-main-workspace')).toContainText('236 cyl');
    await page.screenshot({ path: `${SCRATCH_DIR}/03_simulation_lab.png` });
    await page.click('#lg-close');

    // 5. Enter 3D Campus (PLAY) -> HUD Health, Weapon Lock, Day/Night/Rain/Snow, F3 & Campus Map
    await page.click('#mm-new');
    await expect(page.locator('#hud-layer')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#hud-zone-title')).toHaveText('Main Campus');
    await expect(page.locator('#hud-health-text')).toHaveText('HP: 100 / 100');
    await expect(page.locator('#hud-weather-badge')).toContainText('Day');
    await expect(page.locator('#hud-weapon-status')).toContainText('Blaster Locked');
    await expect(page.locator('#click-to-start-overlay')).toBeVisible();

    // Test environment cycle: Day -> Night (stars) -> Rain -> Snow -> Day
    await page.keyboard.press('KeyV');
    await expect(page.locator('#hud-weather-badge')).toContainText('Night');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCRATCH_DIR}/04a_campus_night_stars.png` });
    await page.keyboard.press('KeyV');
    await expect(page.locator('#hud-weather-badge')).toContainText('Rain');
    await page.keyboard.press('KeyV');
    await expect(page.locator('#hud-weather-badge')).toContainText('Snow');
    await page.keyboard.press('KeyV');
    await expect(page.locator('#hud-weather-badge')).toContainText('Day');

    // Complete Deadlocks module in Learning Guide -> equips OS Blaster!
    await page.keyboard.press('KeyI');
    await expect(page.locator('#learning-guide-shell')).toBeVisible();
    await page.click('button[data-lg-mod="1"]');
    await page.click('#lg-attempt-challenge');
    await page.click('#dl-ch-drop-req');
    await page.click('#dl-ch-verify');
    await page.click('#lg-close');
    await expect(page.locator('#hud-weapon-status')).toContainText('OS Blaster Equipped');

    await page.keyboard.press('F3');
    await expect(page.locator('#hud-diagnostics')).toHaveClass(/open/);
    await expect(page.locator('#hud-diagnostics')).toContainText('WebGL2');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCRATCH_DIR}/04_campus_hud_f3.png` });

    await page.keyboard.press('KeyM');
    await expect(page.getByRole('heading', { name: 'Campus Map' })).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/05_campus_map.png` });
    await page.click('#map-close');

    // 6. Visit & test ALL 6 Live 3D Laboratories via Mission Center -> Enter 3D Lab
    const labs: Array<{
      zone: string;
      expectTitle: string;
      altOption: string;
      screenshot: string;
    }> = [
      { zone: 'cpu_arena', expectTitle: 'CPU Scheduling Workstation', altOption: 'FCFS', screenshot: '06_cpu_lab_3d.png' },
      { zone: 'memory_lab', expectTitle: 'Memory Management & Paging Rack', altOption: 'FIFO', screenshot: '07_memory_lab_3d.png' },
      { zone: 'deadlock_dungeon', expectTitle: 'Deadlock & Resource Lab', altOption: 'circular_deadlock', screenshot: '08_deadlock_lab_3d.png' },
      { zone: 'sync_factory', expectTitle: 'Synchronization Automation Machine', altOption: 'race_condition', screenshot: '09_sync_lab_3d.png' },
      { zone: 'filesystem_underground', expectTitle: 'File System Block Storage Array', altOption: 'contiguous', screenshot: '10_filesystem_lab_3d.png' },
      { zone: 'disk_facility', expectTitle: 'Disk Scheduling Platter & Actuator', altOption: 'LOOK', screenshot: '11_disk_lab_3d.png' }
    ];

    for (const lab of labs) {
      await page.keyboard.press('KeyJ');
      await expect(page.locator('text=Mission Center — Operating Systems')).toBeVisible();
      await page.click(`button[data-enter-lab][data-zone="${lab.zone}"]`);
      await expect(page.locator('#inworld-lab-bar')).toBeVisible();
      await expect(page.locator('#inworld-lab-bar')).toContainText(lab.expectTitle);
      await page.waitForTimeout(550);
      await page.screenshot({ path: `${SCRATCH_DIR}/${lab.screenshot}` });
      await page.selectOption('#iw-algo-select', lab.altOption);
      const stepFwd = page.locator('#iw-step-fwd');
      if (await stepFwd.isEnabled()) {
        await stepFwd.click();
      }
      await page.waitForTimeout(200);
      await page.click('#iw-close');
    }

    // 7. Test Low and High Graphics Presets + Save & Reload Persistence (CONTINUE)
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Game Paused' })).toBeVisible();
    await page.click('#pm-settings');
    await expect(page.getByRole('heading', { name: 'Settings & Accessibility' })).toBeVisible();
    await page.selectOption('#set-gfx', 'low');
    await expect(page.locator('#set-gfx')).toHaveValue('low');
    await page.selectOption('#set-gfx', 'high');
    await expect(page.locator('#set-gfx')).toHaveValue('high');
    await page.click('#set-close');

    // Return to pause -> Save & Exit -> Reload -> Continue
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Game Paused' })).toBeVisible();
    await page.click('#pm-save');
    await page.click('#pm-main');
    await expect(page.locator('#osquest-main-menu')).toBeVisible();
    await page.reload();
    await expect(page.locator('#mm-continue')).toBeEnabled({ timeout: 10000 });
    await page.click('#mm-continue');
    await expect(page.locator('#hud-layer')).toBeVisible({ timeout: 15000 });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
