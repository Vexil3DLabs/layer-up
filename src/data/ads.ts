/** Rewarded-ad placements (GAME_DESIGN §13.1). The player always chooses to watch; nothing is forced. */
export type AdPlacementId = 'offlineDouble' | 'failedRetry';

export interface AdPlacement {
  id: AdPlacementId;
  label: string;
  /** Max uses per local day, or null for no cap. */
  dailyCap: number | null;
}

export const AD_PLACEMENTS: Record<AdPlacementId, AdPlacement> = {
  offlineDouble: { id: 'offlineDouble', label: 'Double offline earnings', dailyCap: null },
  failedRetry: { id: 'failedRetry', label: 'Free retry', dailyCap: 5 },
};

/** The fake ad used on web/dev shows for this long before granting the reward. */
export const FAKE_AD_DELAY_MS = 2000;
