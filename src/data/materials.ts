export type MaterialId = 'pla';

export interface FilamentColour {
  id: string;
  name: string;
  /** Used for the spool and the printed part in the room scene (0xRRGGBB). */
  hex: number;
}

export interface MaterialDef {
  id: MaterialId;
  name: string;
  /** Cost per kg. */
  costPerKg: number;
  /** Added to the failure chance (fraction, 0.01 = +1%). */
  failMod: number;
  /** Multiplier on print speed (TPU is slower). */
  speedMult: number;
  tier: number;
  /** Colours this material comes in. Each job asks for one. */
  colours: FilamentColour[];
}

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  pla: {
    id: 'pla',
    name: 'PLA',
    costPerKg: 18,
    failMod: 0,
    speedMult: 1,
    tier: 1,
    colours: [
      { id: 'orange', name: 'Signal orange', hex: 0xff8a3d },
      { id: 'mint', name: 'Mint', hex: 0x3ecf8e },
      { id: 'sky', name: 'Sky blue', hex: 0x4ea8ff },
    ],
  },
};

export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];

/** Look up a colour for a material, falling back to the first colour. */
export function colourOf(material: MaterialId, colourId: string): FilamentColour {
  const list = MATERIALS[material].colours;
  return list.find((c) => c.id === colourId) ?? list[0]!;
}
