// app/games/carrom/strikers.ts
// The 5 strikers of the carrom game: how they look, what powers they have, and which ones the
// player owns. No React / DOM / engine imports, so the game, the shop and the API can all use it.
//
// HOW TO SELL THEM LATER
//   1. set LOCK_PAID_STRIKERS = true  (the paid strikers then show a lock and can not be picked)
//   2. after a successful payment save the id with unlockStriker("bronze") (or load the owned
//      list from your database inside readOwnedStrikers()).

/** false = every striker can be tried for free (testing). true = only the free striker + bought ones */
export const LOCK_PAID_STRIKERS = true;

export interface StrikerSkin {
  hi: string; // coin colours: highlight / middle / edge / rim (thickness)
  mid: string;
  lo: string;
  side: string;
  ring: string; // the thin rings and the outer gold ring
  star: string; // star in the middle
  centre: string; // small dot in the middle of the star
  points: number; // number of star points
}

export interface StrikerSpec {
  id: string;
  name: string;
  nameBn: string;
  tagBn: string; // one short line about it
  tag: string;
  /** price in BDT (0 = free). Placeholder prices - change them whenever you like */
  price: number;
  /** shot speed multiplier (1 = normal). More power = the coins fly further and faster */
  speed: number;
  /** striker weight (normal = 2.4). Heavier = pushes coins harder and does not slow down so much on a hit */
  mass: number;
  /** speed kept per frame (normal = 0.978). Higher = slides further before it stops */
  glide: number;
  /** length of the dotted aim guide (1 = normal) */
  guide: number;
  /** biggest aim correction in degrees when the shot would miss (see strikerAssist.ts) */
  assist: number;
  /** the pockets catch your own coins this many px earlier */
  pocket: number;
  skin: StrikerSkin;
}

/** every player gets this many free matches with EACH paid striker (Classic is free and has no limit).
 *  A match counts for a striker when the player first shoots with it in that match. When the free
 *  matches are used up it locks. A striker unlocked by the admin has no limit until it is locked again. */
export const STRIKER_MATCH_LIMIT = 5;

export const NORMAL_GLIDE = 0.978;
export const NORMAL_MASS = 2.4;

export const STRIKERS: StrikerSpec[] = [
  {
    id: "classic",
    name: "Classic",
    nameBn: "ক্লাসিক",
    tag: "Normal striker",
    tagBn: "সাধারণ স্ট্রাইকার",
    price: 0,
    speed: 1,
    mass: NORMAL_MASS,
    glide: NORMAL_GLIDE,
    guide: 1,
    assist: 0,
    pocket: 0,
    skin: { hi: "#FFFDF4", mid: "#EAD7A8", lo: "#B79A5F", side: "#8C6D34", ring: "#B8862B", star: "#B11F2C", centre: "#F0CF7A", points: 8 },
  },
  {
    id: "bronze",
    name: "Bronze",
    nameBn: "ব্রোঞ্জ",
    tag: "A bit more power",
    tagBn: "একটু বেশি শক্তি",
    price: 49,
    speed: 1.08,
    mass: 2.6,
    glide: 0.9792,
    guide: 1.2,
    assist: 1,
    pocket: 1.5,
    skin: { hi: "#FFD9A8", mid: "#D18A47", lo: "#8A4C1B", side: "#5B3010", ring: "#F2B26B", star: "#4A230A", centre: "#FFE2A8", points: 6 },
  },
  {
    id: "silver",
    name: "Silver",
    nameBn: "সিলভার",
    tag: "Strong and smooth",
    tagBn: "জোরালো ও মসৃণ",
    price: 99,
    speed: 1.16,
    mass: 2.9,
    glide: 0.9804,
    guide: 1.4,
    assist: 2,
    pocket: 2.5,
    skin: { hi: "#FFFFFF", mid: "#CBD5DF", lo: "#7A8794", side: "#4C5762", ring: "#E8EEF4", star: "#1F4FA8", centre: "#FFFFFF", points: 8 },
  },
  {
    id: "gold",
    name: "Gold",
    nameBn: "গোল্ড",
    tag: "Heavy hitter",
    tagBn: "ভারী ও শক্তিশালী",
    price: 199,
    speed: 1.26,
    mass: 3.3,
    glide: 0.9816,
    guide: 1.7,
    assist: 3,
    pocket: 3.5,
    skin: { hi: "#FFF6BE", mid: "#F5C842", lo: "#A8710F", side: "#6E4706", ring: "#FFE69A", star: "#A3141F", centre: "#FFFFFF", points: 10 },
  },
  {
    id: "diamond",
    name: "Diamond",
    nameBn: "ডায়মন্ড",
    tag: "The best of all",
    tagBn: "সবার সেরা",
    price: 299,
    speed: 1.36,
    mass: 3.8,
    glide: 0.983,
    guide: 2.1,
    assist: 4,
    pocket: 5,
    skin: { hi: "#F4FFFF", mid: "#79D6F2", lo: "#1B78A8", side: "#0E4668", ring: "#D2F6FF", star: "#6B2BD9", centre: "#FFFFFF", points: 12 },
  },
];

export const DEFAULT_STRIKER_ID = "classic";

export function getStriker(id: string | null | undefined): StrikerSpec {
  return STRIKERS.find((s) => s.id === id) ?? STRIKERS[0];
}

const OWNED_KEY = "carrom-strikers-owned";
const PICKED_KEY = "carrom-striker";

/** ids the player owns. The free striker is always there. */
export function readOwnedStrikers(): string[] {
  const owned = new Set<string>(STRIKERS.filter((s) => s.price === 0).map((s) => s.id));
  try {
    const raw = JSON.parse(localStorage.getItem(OWNED_KEY) || "[]") as unknown;
    if (Array.isArray(raw)) for (const id of raw) if (typeof id === "string") owned.add(id);
  } catch {
    /* nothing saved yet */
  }
  return [...owned];
}

/** call this after a successful payment */
export function unlockStriker(id: string) {
  try {
    const list = new Set(readOwnedStrikers());
    list.add(id);
    localStorage.setItem(OWNED_KEY, JSON.stringify([...list]));
  } catch {
    /* private mode etc. */
  }
}

export function canUseStriker(s: StrikerSpec, owned: string[]): boolean {
  return !LOCK_PAID_STRIKERS || s.price === 0 || owned.includes(s.id);
}

export function readPickedStriker(): string {
  try {
    return getStriker(localStorage.getItem(PICKED_KEY)).id;
  } catch {
    return DEFAULT_STRIKER_ID;
  }
}

export function savePickedStriker(id: string) {
  try {
    localStorage.setItem(PICKED_KEY, id);
  } catch {
    /* ignore */
  }
}
