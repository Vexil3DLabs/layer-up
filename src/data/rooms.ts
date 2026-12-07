export type RoomId = 'bedroom';

export interface Room {
  id: RoomId;
  tier: number;
  name: string;
  /** Printer slots (desks) the player starts with, and the most this room can hold. */
  slotsStart: number;
  slotsMax: number;
  /** Cost of the next slot = slotBaseCost × SLOT_COST_GROWTH ^ (slots already bought beyond the start). */
  slotBaseCost: number;
  rentPerDay: number;
}

export const SLOT_COST_GROWTH = 1.6;

/** Milestone 1 has the Bedroom only. The Garage and later rooms are added in Milestones 2–3. */
export const ROOMS: Record<RoomId, Room> = {
  bedroom: {
    id: 'bedroom',
    tier: 1,
    name: 'Bedroom',
    slotsStart: 1,
    slotsMax: 2,
    slotBaseCost: 180,
    rentPerDay: 0,
  },
};

export const STARTING_ROOM: RoomId = 'bedroom';

/**
 * The next room is not built yet, but the sim measures how long the player takes to meet its unlock
 * requirement (GAME_DESIGN §5: Garage = $1,500 + 40 jobs done, target ~20 min of active play).
 */
export const NEXT_ROOM_PREVIEW = {
  name: 'Garage',
  requirement: { cash: 1500, jobsDone: 40 },
  targetMinutes: 20,
} as const;

/** Pacing target: the 2nd printer (desk + machine) within ~3 minutes of active play. */
export const SECOND_PRINTER_TARGET_MINUTES = 3;
