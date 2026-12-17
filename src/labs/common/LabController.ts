import { Active3DLabId, LabPlaybackSnapshot } from '../../ui/laboratory/InWorldLabControlBar';

/**
 * Shared contract for every interactive 3D OS laboratory controller.
 * Separates validated Simulation Engine calculation from smooth 3D playback.
 */
export interface ILabController {
  readonly labId: Active3DLabId;
  selectOption(option: string): LabPlaybackSnapshot;
  play(): LabPlaybackSnapshot;
  pause(): LabPlaybackSnapshot;
  togglePlay(): LabPlaybackSnapshot;
  stepForward(): LabPlaybackSnapshot;
  stepBackward(): LabPlaybackSnapshot;
  reset(): LabPlaybackSnapshot;
  cycleSpeed(): LabPlaybackSnapshot;
  getSnapshot(): LabPlaybackSnapshot;
  update(dt: number, onTickSnapshot?: (snap: LabPlaybackSnapshot) => void): void;
  dispose(): void;
}
