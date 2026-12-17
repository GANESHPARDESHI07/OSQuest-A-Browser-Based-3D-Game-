import { App } from './App';
import { Logger } from '../core/Logger';

const log = new Logger('Bootstrap');

export async function bootstrapApplication(rootElement: HTMLElement): Promise<App> {
  const app = new App();
  await app.mount(rootElement);
  log.info('CS Universe bootstrapped cleanly');
  return app;
}
