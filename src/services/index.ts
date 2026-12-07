import { FakeAdService, type AdService } from './ads';
import { FakeStoreService, type StoreService } from './store';

export * from './ads';
export * from './store';

export interface Services {
  ads: AdService;
  store: StoreService;
}

/** The fake ad service is kept separately so the UI can subscribe to it for the pretend-ad overlay. */
export const fakeAds = new FakeAdService();

/**
 * The services the game uses. Web/dev builds use the fakes; Milestone 5 swaps in the real
 * AdMob/RevenueCat implementations for native builds by calling `setServices` at startup.
 */
export const services: Services = {
  ads: fakeAds,
  store: new FakeStoreService(),
};

export function setServices(next: Partial<Services>): void {
  Object.assign(services, next);
}
