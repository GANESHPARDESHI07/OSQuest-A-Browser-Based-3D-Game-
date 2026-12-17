import { App } from './App';

/**
 * Registers clean page-unload disposal so WebGL contexts, Physics worlds,
 * audio nodes, and event listeners are freed cleanly.
 */
export function attachAppLifecycle(app: App): () => void {
  const onBeforeUnload = () => {
    app.dispose();
  };
  window.addEventListener('beforeunload', onBeforeUnload);
  return () => window.removeEventListener('beforeunload', onBeforeUnload);
}
