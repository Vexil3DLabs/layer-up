import { IAP_PRODUCTS, type IapProductId } from '../data';

export interface StoreProduct {
  id: IapProductId;
  title: string;
  description: string;
  /** Display price, e.g. "$1.99". The real store returns the local-currency price. */
  priceLabel: string;
  owned: boolean;
}

export type PurchaseResult =
  | { ok: true; productId: IapProductId }
  | { ok: false; reason: 'alreadyOwned' | 'cancelled' | 'error' };

/**
 * In-app purchases. The game only ever talks to this interface, never to an SDK.
 * Milestone 5 adds a real RevenueCat implementation for native builds.
 */
export interface StoreService {
  getProducts(): Promise<StoreProduct[]>;
  purchase(productId: IapProductId): Promise<PurchaseResult>;
  /** Restore earlier one-time purchases (required by the stores). Returns what was restored. */
  restore(): Promise<IapProductId[]>;
}

/** Web/dev store: every purchase succeeds instantly and nothing is charged. */
export class FakeStoreService implements StoreService {
  private owned = new Set<IapProductId>();

  async getProducts(): Promise<StoreProduct[]> {
    return Object.values(IAP_PRODUCTS).map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      priceLabel: `$${p.usd.toFixed(2)}`,
      owned: this.owned.has(p.id),
    }));
  }

  async purchase(productId: IapProductId): Promise<PurchaseResult> {
    const product = IAP_PRODUCTS[productId];
    if (!product) return { ok: false, reason: 'error' };
    if (product.kind === 'oneTime' && this.owned.has(productId)) {
      return { ok: false, reason: 'alreadyOwned' };
    }
    if (product.kind === 'oneTime') this.owned.add(productId);
    return { ok: true, productId };
  }

  async restore(): Promise<IapProductId[]> {
    return [...this.owned];
  }
}
