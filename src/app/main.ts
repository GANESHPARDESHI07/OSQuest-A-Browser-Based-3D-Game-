import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '../ui/styles/main.css';
import { bootstrapApplication } from './bootstrap';
import { attachAppLifecycle } from './lifecycle';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Root #app element not found in index.html');
}

bootstrapApplication(root)
  .then((app) => {
    attachAppLifecycle(app);
  })
  .catch((err) => {
    console.error('Fatal startup error:', err);
    root.innerHTML = `<div style="padding:32px;color:#fca5a5;">Failed to initialize OSQUEST: ${String(err)}</div>`;
  });
