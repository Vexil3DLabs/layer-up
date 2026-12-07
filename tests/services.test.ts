import { describe, expect, it } from 'vitest';
import { FAKE_AD_DELAY_MS, IAP_PRODUCTS } from '../src/data';
import { FakeAdService, FakeStoreService, services, setServices } from '../src/services';
import type { FakeAdState } from '../src/services';

describe('FakeAdService', () => {
  it('defaults to a 2-second pretend ad', () => {
    expect(FAKE_AD_DELAY_MS).toBe(2000);
  });

  it('plays, tells the UI, then grants the reward', async () => {
    const ads = new FakeAdService(5);
    const seen: FakeAdState[] = [];
    const off = ads.subscribe((s) => seen.push(s));
    const result = await ads.showRewarded('failedRetry');
    off();
    expect(result.rewarded).toBe(true);
    expect(seen).toEqual([{ placement: 'failedRetry', delayMs: 5 }, null]);
    expect(ads.isReady()).toBe(true);
  });
});

describe('FakeStoreService', () => {
  it('lists the products with price labels', async () => {
    const store = new FakeStoreService();
    const products = await store.getProducts();
    expect(products.map((p) => p.id).sort()).toEqual(Object.keys(IAP_PRODUCTS).sort());
    expect(products.find((p) => p.id === 'starterPack')!.priceLabel).toBe('$1.99');
  });

  it('one-time products can only be bought once; consumables repeat; restore returns owned', async () => {
    const store = new FakeStoreService();
    expect((await store.purchase('investorDeal')).ok).toBe(true);
    const again = await store.purchase('investorDeal');
    expect(again).toEqual({ ok: false, reason: 'alreadyOwned' });
    expect((await store.purchase('goldSmall')).ok).toBe(true);
    expect((await store.purchase('goldSmall')).ok).toBe(true);
    expect(await store.restore()).toEqual(['investorDeal']);
  });
});

describe('services registry', () => {
  it('lets native builds swap in real implementations', async () => {
    const original = services.ads;
    setServices({ ads: { isReady: () => false, showRewarded: async () => ({ rewarded: false }) } });
    expect(services.ads.isReady('failedRetry')).toBe(false);
    setServices({ ads: original });
    expect(services.ads).toBe(original);
  });
});
