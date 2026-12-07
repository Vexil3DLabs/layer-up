/** Whole days since 1970 in the player's local time zone. Daily ad caps reset when this changes. */
export function localDay(nowMs: number): number {
  const offsetMs = new Date(nowMs).getTimezoneOffset() * 60000;
  return Math.floor((nowMs - offsetMs) / 86400000);
}
