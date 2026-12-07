/** In-app products (GAME_DESIGN §13.3). Only the fake StoreService uses these until Milestone 5. */
export type IapProductId =
  | 'starterPack'
  | 'noAdsInstant'
  | 'investorDeal'
  | 'goldSmall'
  | 'goldLarge';

export interface IapProduct {
  id: IapProductId;
  title: string;
  description: string;
  /** USD reference price. Stores convert to local currency. */
  usd: number;
  /** One-time purchases can only be bought once; consumables can be bought repeatedly. */
  kind: 'oneTime' | 'consumable';
}

export const IAP_PRODUCTS: Record<IapProductId, IapProduct> = {
  starterPack: {
    id: 'starterPack',
    title: 'Starter Pack',
    description: 'A Kestrel K2, 5 kg filament and 200 Gold Filament',
    usd: 1.99,
    kind: 'oneTime',
  },
  noAdsInstant: {
    id: 'noAdsInstant',
    title: 'No Ads + Instant Rewards',
    description: 'No forced ads, and rewarded-ad rewards without watching',
    usd: 4.99,
    kind: 'oneTime',
  },
  investorDeal: {
    id: 'investorDeal',
    title: 'Investor Deal',
    description: 'Permanent 2× income',
    usd: 9.99,
    kind: 'oneTime',
  },
  goldSmall: {
    id: 'goldSmall',
    title: 'Gold Filament (small)',
    description: 'A handful of Gold Filament',
    usd: 0.99,
    kind: 'consumable',
  },
  goldLarge: {
    id: 'goldLarge',
    title: 'Gold Filament (large)',
    description: 'A big stack of Gold Filament',
    usd: 19.99,
    kind: 'consumable',
  },
};
