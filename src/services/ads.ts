import { FAKE_AD_DELAY_MS, type AdPlacementId } from '../data';

export interface AdResult {
  /** True only if the player watched the ad to the end and earned the reward. */
  rewarded: boolean;
}

/**
 * Rewarded ads. The game only ever talks to this interface, never to an SDK.
 * Milestone 5 adds a real AdMob implementation for native builds.
 */
export interface AdService {
  isReady(placement: AdPlacementId): boolean;
  showRewarded(placement: AdPlacementId): Promise<AdResult>;
}

/** What the UI needs to draw the pretend ad. `null` means no ad is showing. */
export type FakeAdState = { placement: AdPlacementId; delayMs: number } | null;

/** Web/dev ad: "plays" for a couple of seconds, then always grants the reward. */
export class FakeAdService implements AdService {
  private listeners = new Set<(state: FakeAdState) => void>();

  constructor(private readonly delayMs: number = FAKE_AD_DELAY_MS) {}

  isReady(): boolean {
    return true;
  }

  /** The UI subscribes so it can show an "Ad playing…" overlay while the fake ad runs. */
  subscribe(listener: (state: FakeAdState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(state: FakeAdState): void {
    for (const l of this.listeners) l(state);
  }

  async showRewarded(placement: AdPlacementId): Promise<AdResult> {
    this.emit({ placement, delayMs: this.delayMs });
    await new Promise<void>((resolve) => setTimeout(resolve, this.delayMs));
    this.emit(null);
    return { rewarded: true };
  }
}
