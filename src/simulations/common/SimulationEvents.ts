export interface SimulationStepEvent<TState = unknown> {
  stepIndex: number;
  time: number;
  description: string;
  state: TState;
}

export interface SimulationValidationResult {
  passed: boolean;
  score: number;
  feedback: string;
  details: string[];
}

export interface SimulationEngineResult<TState = unknown, TMetrics = Record<string, number | string>> {
  simulationType: string;
  algorithm: string;
  initialState: TState;
  finalState: TState;
  metrics: TMetrics;
  events: SimulationStepEvent<TState>[];
  explanation: string;
  validation?: SimulationValidationResult;
}
