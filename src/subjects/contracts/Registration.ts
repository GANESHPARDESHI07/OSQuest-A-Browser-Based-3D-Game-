import { SubjectModule } from './SubjectModule';
import { ModuleRegistry } from '../../core/ModuleRegistry';

export function registerSubject(registry: ModuleRegistry, module: SubjectModule): void {
  registry.register(module);
}
