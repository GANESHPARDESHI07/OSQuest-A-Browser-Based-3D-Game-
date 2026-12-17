import { SimulationEngineResult } from './SimulationEvents';

export interface ISimulationEngine<TInput, TState, TMetrics> {
  readonly id: string;
  readonly name: string;
  run(input: TInput): SimulationEngineResult<TState, TMetrics>;
}
