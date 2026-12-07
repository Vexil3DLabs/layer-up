# PRIVACY.md — what the game collects

Keep this up to date whenever an SDK or data flow is added. It is the basis for the store privacy labels and the privacy policy.

## Current build (web test build, Milestone 1)
- **Collected:** nothing. There are no accounts, analytics, ads SDKs, purchase SDKs or servers.
- **Stored on the device only:** the game save (cash, printers, jobs, stats, how many free-retry ads were used today) in the browser's `localStorage`, under the key `layerup.save`. It never leaves the device. "Reset game" in the Shop deletes it.
- **Ads:** the "TEST AD" screen is a fake built into the game. No ad network is contacted.
- **Purchases:** none are offered yet. The product list exists in code only.
- **Hosting:** the test link is served by GitHub Pages. GitHub may log standard web-server data (IP address, browser) under its own privacy policy. The game itself sends nothing.

## Planned (Milestone 5, native builds) — to be confirmed when added
- **Google AdMob** (rewarded ads): device advertising ID, IP-based coarse location, ad interaction data. Consent via Google's UMP tool (GDPR) and Apple's App Tracking Transparency prompt. Ad requests will be marked as not directed at children.
- **RevenueCat** (in-app purchases): an anonymous app user ID, purchase history and receipts.
- **Firebase Analytics and Crashlytics**: anonymous app-instance ID, gameplay events, device model and OS, crash reports.
- **Local notifications:** created on the device; no data sent. Permission is asked only after the first room upgrade.

No names, emails, contacts, photos or precise location will be collected.
