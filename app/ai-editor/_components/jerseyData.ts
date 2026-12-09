// Country jerseys (football + cricket) for the AI Editor clothing library.
//
// HOW TO ADD A COUNTRY: add one line to FOOTBALL_TEAMS or CRICKET_TEAMS below. That is all.
// The picker, the search box and the AI prompt all read from these lists.
//
// IMPORTANT: the jersey is drawn in the national team COLORS only. No federation crest, no brand
// logo, no sponsor mark (those are trademarks). Name, number and an optional small flag are added.
//
// "top" = best finishers of the FIFA World Cup 2026 (Spain champions, Argentina runner-up,
// England third, France fourth). Update `wc2026` when a new tournament is finished.

export type JerseySport = "football" | "cricket";
export type JerseyKitSide = "home" | "away";

export type JerseyKit = {
  /** English color description that goes into the AI prompt. */
  desc: string;
  /** Two swatch colors for the small preview dot in the picker. */
  swatch: [string, string];
};

export type JerseyTeam = {
  id: string;
  en: string;
  bn: string;
  /** 1 = champion, 2 = runner-up, 3 = third, 4 = fourth (FIFA World Cup 2026). Football only. */
  wc2026?: 1 | 2 | 3 | 4;
  /** true = shown in the "popular" group before the long alphabetical list. */
  popular?: boolean;
  home: JerseyKit;
  away: JerseyKit;
};

const k = (desc: string, a: string, b: string): JerseyKit => ({ desc, swatch: [a, b] });

export const FOOTBALL_TEAMS: JerseyTeam[] = [
  { id: "es", en: "Spain", bn: "স্পেন", wc2026: 1, home: k("solid red with yellow and dark-red trim on the collar and sleeve cuffs", "#C8102E", "#F1BF00"), away: k("white with red and gold trim on the collar and sleeve cuffs", "#FFFFFF", "#C8102E") },
  { id: "ar", en: "Argentina", bn: "আর্জেন্টিনা", wc2026: 2, home: k("sky-blue and white vertical stripes with a black collar trim", "#75AADB", "#FFFFFF"), away: k("dark navy blue with sky-blue trim on the collar and cuffs", "#1B2A49", "#75AADB") },
  { id: "gb-eng", en: "England", bn: "ইংল্যান্ড", wc2026: 3, home: k("clean white with navy blue and red trim on the collar and cuffs", "#FFFFFF", "#1C2C5B"), away: k("navy blue with red and white trim on the collar and cuffs", "#1C2C5B", "#C8102E") },
  { id: "fr", en: "France", bn: "ফ্রান্স", wc2026: 4, home: k("deep navy blue with red and white trim on the collar and cuffs", "#1B2D6B", "#E63946"), away: k("white with navy blue and red trim on the collar and cuffs", "#FFFFFF", "#1B2D6B") },
  { id: "br", en: "Brazil", bn: "ব্রাজিল", popular: true, home: k("bright yellow with green trim on the collar and cuffs", "#FFDF00", "#009C3B"), away: k("royal blue with yellow and green trim", "#1D4FA3", "#FFDF00") },
  { id: "de", en: "Germany", bn: "জার্মানি", popular: true, home: k("white with black trim on the collar and cuffs and a thin red-and-gold accent", "#FFFFFF", "#111111"), away: k("black with red and gold trim", "#111111", "#DD0000") },
  { id: "pt", en: "Portugal", bn: "পর্তুগাল", popular: true, home: k("deep red with green trim on the collar and cuffs", "#C8102E", "#006600"), away: k("white with green and red trim on the collar and cuffs", "#FFFFFF", "#006600") },
  { id: "nl", en: "Netherlands", bn: "নেদারল্যান্ডস", popular: true, home: k("bright orange with black trim on the collar and cuffs", "#FF6B00", "#111111"), away: k("navy blue with orange trim", "#1B2A5C", "#FF6B00") },
  { id: "it", en: "Italy", bn: "ইতালি", popular: true, home: k("azure blue with white trim on the collar and cuffs", "#1F5FBF", "#FFFFFF"), away: k("white with azure blue trim on the collar and cuffs", "#FFFFFF", "#1F5FBF") },
  { id: "hr", en: "Croatia", bn: "ক্রোয়েশিয়া", popular: true, home: k("a red and white checkerboard pattern with navy blue trim on the collar and cuffs", "#E4002B", "#FFFFFF"), away: k("dark navy blue with red and white trim", "#14234B", "#E4002B") },
  { id: "be", en: "Belgium", bn: "বেলজিয়াম", popular: true, home: k("deep red with black and yellow trim on the collar and cuffs", "#C8102E", "#FFD100"), away: k("white with black and red trim", "#FFFFFF", "#111111") },
  { id: "ma", en: "Morocco", bn: "মরক্কো", popular: true, home: k("red with green trim on the collar and cuffs", "#C1272D", "#006233"), away: k("white with green and red trim", "#FFFFFF", "#006233") },
  { id: "jp", en: "Japan", bn: "জাপান", popular: true, home: k("deep samurai blue with white trim on the collar and cuffs", "#12327A", "#FFFFFF"), away: k("white with blue trim on the collar and cuffs", "#FFFFFF", "#12327A") },
  { id: "no", en: "Norway", bn: "নরওয়ে", popular: true, home: k("red with white and navy blue trim on the collar and cuffs", "#BA0C2F", "#00205B"), away: k("white with navy blue and red trim", "#FFFFFF", "#00205B") },
  { id: "uy", en: "Uruguay", bn: "উরুগুয়ে", popular: true, home: k("sky blue with black and white trim on the collar and cuffs", "#6CACE4", "#111111"), away: k("white with sky blue trim", "#FFFFFF", "#6CACE4") },
  { id: "co", en: "Colombia", bn: "কলম্বিয়া", popular: true, home: k("bright yellow with blue and red trim on the collar and cuffs", "#FCD116", "#003893"), away: k("navy blue with yellow and red trim", "#0F2A6B", "#FCD116") },
  { id: "mx", en: "Mexico", bn: "মেক্সিকো", popular: true, home: k("forest green with white and red trim on the collar and cuffs", "#006847", "#CE1126"), away: k("white with green and red trim", "#FFFFFF", "#006847") },
  { id: "us", en: "United States", bn: "যুক্তরাষ্ট্র", popular: true, home: k("white with navy blue and red trim on the collar and cuffs", "#FFFFFF", "#0A3161"), away: k("navy blue with red and white trim", "#0A3161", "#B31942") },
  { id: "bd", en: "Bangladesh", bn: "বাংলাদেশ", popular: true, home: k("bottle green with red trim on the collar and cuffs", "#006A4E", "#F42A41"), away: k("red with green trim on the collar and cuffs", "#F42A41", "#006A4E") },
  { id: "in", en: "India", bn: "ভারত", popular: true, home: k("royal blue with orange trim on the collar and cuffs", "#1D4FA3", "#FF9933"), away: k("saffron orange with royal blue trim", "#FF9933", "#1D4FA3") },
  { id: "pk", en: "Pakistan", bn: "পাকিস্তান", popular: true, home: k("deep green with white trim on the collar and cuffs", "#01411C", "#FFFFFF"), away: k("white with green trim", "#FFFFFF", "#01411C") },
  { id: "sa", en: "Saudi Arabia", bn: "সৌদি আরব", home: k("green with white trim on the collar and cuffs", "#006C35", "#FFFFFF"), away: k("white with green trim", "#FFFFFF", "#006C35") },
  { id: "tr", en: "Turkey", bn: "তুরস্ক", home: k("red with white trim on the collar and cuffs", "#E30A17", "#FFFFFF"), away: k("white with red trim", "#FFFFFF", "#E30A17") },
  { id: "sn", en: "Senegal", bn: "সেনেগাল", home: k("white with green, yellow and red trim on the collar and cuffs", "#FFFFFF", "#00853F"), away: k("green with yellow and red trim", "#00853F", "#FDEF42") },
  { id: "kr", en: "South Korea", bn: "দক্ষিণ কোরিয়া", home: k("red with navy blue and white trim on the collar and cuffs", "#CD2E3A", "#0C1F5C"), away: k("white with red and navy trim", "#FFFFFF", "#CD2E3A") },
  { id: "eg", en: "Egypt", bn: "মিশর", home: k("red with white and black trim on the collar and cuffs", "#CE1126", "#111111"), away: k("white with red and black trim", "#FFFFFF", "#CE1126") },
  { id: "ng", en: "Nigeria", bn: "নাইজেরিয়া", home: k("green with white trim on the collar and cuffs", "#008751", "#FFFFFF"), away: k("white with green trim", "#FFFFFF", "#008751") },
  { id: "gh", en: "Ghana", bn: "ঘানা", home: k("white with red, yellow and green trim on the collar and cuffs", "#FFFFFF", "#CE1126"), away: k("yellow with green and red trim", "#FCD116", "#006B3F") },
  { id: "ch", en: "Switzerland", bn: "সুইজারল্যান্ড", home: k("red with white trim on the collar and cuffs", "#D52B1E", "#FFFFFF"), away: k("white with red trim", "#FFFFFF", "#D52B1E") },
  { id: "dk", en: "Denmark", bn: "ডেনমার্ক", home: k("red with white trim on the collar and cuffs", "#C8102E", "#FFFFFF"), away: k("white with red trim", "#FFFFFF", "#C8102E") },
  { id: "pl", en: "Poland", bn: "পোল্যান্ড", home: k("white with red trim on the collar and cuffs", "#FFFFFF", "#DC143C"), away: k("red with white trim", "#DC143C", "#FFFFFF") },
  { id: "se", en: "Sweden", bn: "সুইডেন", home: k("yellow with blue trim on the collar and cuffs", "#FECB00", "#006AA7"), away: k("blue with yellow trim", "#006AA7", "#FECB00") },
  { id: "ua", en: "Ukraine", bn: "ইউক্রেন", home: k("yellow with blue trim on the collar and cuffs", "#FFD500", "#005BBB"), away: k("blue with yellow trim", "#005BBB", "#FFD500") },
  { id: "ca", en: "Canada", bn: "কানাডা", home: k("red with white trim on the collar and cuffs", "#D80621", "#FFFFFF"), away: k("white with red trim", "#FFFFFF", "#D80621") },
  { id: "qa", en: "Qatar", bn: "কাতার", home: k("maroon with white trim on the collar and cuffs", "#8A1538", "#FFFFFF"), away: k("white with maroon trim", "#FFFFFF", "#8A1538") },
  { id: "ir", en: "Iran", bn: "ইরান", home: k("white with green and red trim on the collar and cuffs", "#FFFFFF", "#239F40"), away: k("red with green and white trim", "#DA0000", "#239F40") },
  { id: "au", en: "Australia", bn: "অস্ট্রেলিয়া", home: k("golden yellow with dark green trim on the collar and cuffs", "#FFCD00", "#00843D"), away: k("dark green with golden yellow trim", "#00843D", "#FFCD00") },
  { id: "za", en: "South Africa", bn: "দক্ষিণ আফ্রিকা", home: k("golden yellow with green trim on the collar and cuffs", "#FFB81C", "#007749"), away: k("green with golden yellow trim", "#007749", "#FFB81C") },
];

export const CRICKET_TEAMS: JerseyTeam[] = [
  { id: "bd", en: "Bangladesh", bn: "বাংলাদেশ", popular: true, home: k("bottle green with red accents on the collar and sleeve cuffs", "#006A4E", "#F42A41"), away: k("red with bottle green accents on the collar and sleeve cuffs", "#F42A41", "#006A4E") },
  { id: "in", en: "India", bn: "ভারত", popular: true, home: k("bright blue with orange accents on the collar and side panels", "#1D6FD8", "#FF9933"), away: k("orange with royal blue accents on the collar and side panels", "#FF9933", "#1D4FA3") },
  { id: "pk", en: "Pakistan", bn: "পাকিস্তান", popular: true, home: k("deep green with light green accents on the collar and side panels", "#01411C", "#7BC043"), away: k("white with deep green accents", "#FFFFFF", "#01411C") },
  { id: "au", en: "Australia", bn: "অস্ট্রেলিয়া", popular: true, home: k("golden yellow with dark green accents on the collar and cuffs", "#FFCD00", "#00843D"), away: k("dark green with golden yellow accents", "#00843D", "#FFCD00") },
  { id: "gb-eng", en: "England", bn: "ইংল্যান্ড", popular: true, home: k("navy blue with light blue and red accents on the collar and cuffs", "#1C2C5B", "#5BB0E8"), away: k("white with navy blue accents on the collar and cuffs", "#FFFFFF", "#1C2C5B") },
  { id: "za", en: "South Africa", bn: "দক্ষিণ আফ্রিকা", popular: true, home: k("dark green with golden yellow accents on the collar and cuffs", "#007749", "#FFB81C"), away: k("golden yellow with dark green accents", "#FFB81C", "#007749") },
  { id: "nz", en: "New Zealand", bn: "নিউজিল্যান্ড", popular: true, home: k("black with silver-white accents on the collar and cuffs", "#111111", "#D9D9D9"), away: k("white with black accents", "#FFFFFF", "#111111") },
  { id: "lk", en: "Sri Lanka", bn: "শ্রীলঙ্কা", popular: true, home: k("navy blue with gold and light blue accents on the collar and cuffs", "#10265E", "#F2B705"), away: k("white with navy blue and gold accents", "#FFFFFF", "#10265E") },
  { id: "wi", en: "West Indies", bn: "ওয়েস্ট ইন্ডিজ", popular: true, home: k("maroon with light blue and gold accents on the collar and cuffs", "#7B1E3A", "#F2C94C"), away: k("white with maroon and gold accents", "#FFFFFF", "#7B1E3A") },
  { id: "af", en: "Afghanistan", bn: "আফগানিস্তান", popular: true, home: k("royal blue with red and white accents on the collar and cuffs", "#1D4FA3", "#D32011"), away: k("white with royal blue and red accents", "#FFFFFF", "#1D4FA3") },
  { id: "np", en: "Nepal", bn: "নেপাল", home: k("crimson red with blue accents on the collar and cuffs", "#DC143C", "#003893"), away: k("white with crimson red and blue accents", "#FFFFFF", "#DC143C") },
  { id: "ie", en: "Ireland", bn: "আয়ারল্যান্ড", home: k("emerald green with white accents on the collar and cuffs", "#169B62", "#FFFFFF"), away: k("white with emerald green accents", "#FFFFFF", "#169B62") },
  { id: "nl", en: "Netherlands", bn: "নেদারল্যান্ডস", home: k("bright orange with navy blue accents on the collar and cuffs", "#FF6B00", "#1B2A5C"), away: k("navy blue with orange accents", "#1B2A5C", "#FF6B00") },
  { id: "sco", en: "Scotland", bn: "স্কটল্যান্ড", home: k("navy blue with white accents on the collar and cuffs", "#10265E", "#FFFFFF"), away: k("white with navy blue accents", "#FFFFFF", "#10265E") },
  { id: "zw", en: "Zimbabwe", bn: "জিম্বাবুয়ে", home: k("red with yellow and green accents on the collar and cuffs", "#D40000", "#FFD200"), away: k("white with red and green accents", "#FFFFFF", "#D40000") },
  { id: "ae", en: "United Arab Emirates", bn: "সংযুক্ত আরব আমিরাত", home: k("white with red and green accents on the collar and cuffs", "#FFFFFF", "#CE1126"), away: k("red with white and green accents", "#CE1126", "#00732F") },
];

export const JERSEY_CLOTHING_SPORT: Record<string, JerseySport> = {
  "Football Jersey": "football",
  "Cricket Jersey": "cricket",
};

export type JerseyOptions = {
  teamId: string;
  kit: JerseyKitSide;
  name: string;
  number: string;
  flag: boolean;
};

export const EMPTY_JERSEY: JerseyOptions = { teamId: "", kit: "home", name: "", number: "", flag: false };

export const jerseySportOf = (clothingName: string): JerseySport | null => JERSEY_CLOTHING_SPORT[clothingName] ?? null;

export const teamsFor = (sport: JerseySport): JerseyTeam[] => (sport === "cricket" ? CRICKET_TEAMS : FOOTBALL_TEAMS);

export const findTeam = (sport: JerseySport, teamId: string): JerseyTeam | undefined => teamsFor(sport).find((team) => team.id === teamId);

/** Keeps only safe jersey text: letters, spaces, dot and hyphen, upper-case, max 14 characters. */
export const cleanJerseyName = (value: string): string =>
  value.replace(/[^\p{L}\s.\-]/gu, "").replace(/\s{2,}/g, " ").toUpperCase().slice(0, 14);

/** Keeps only 1-2 digits (0-99). */
export const cleanJerseyNumber = (value: string): string => value.replace(/\D/g, "").slice(0, 2);

/** The AI prompt for a country jersey. Returns "" when no country is chosen (the normal color-picker jersey is used). */
export function buildJerseyPrompt(clothingName: string, options: Partial<JerseyOptions> | null | undefined): string {
  const sport = jerseySportOf(clothingName);
  if (!sport || !options?.teamId) return "";
  const team = findTeam(sport, options.teamId);
  if (!team) return "";
  const kit = options.kit === "away" ? team.away : team.home;
  const name = cleanJerseyName(String(options.name || "")).trim();
  const number = cleanJerseyNumber(String(options.number || ""));
  const parts = [
    `a ${sport} jersey with a collar in the national team colors of ${team.en}: ${kit.desc}`,
    "a clean, generic, well-fitted athletic design with realistic breathable fabric texture",
    "it must have NO federation crest, NO manufacturer logo, NO sponsor logo and NO brand mark anywhere",
  ];
  if (number) parts.push(`the number "${number}" printed large and centered on the chest of the jersey in a clearly contrasting color, perfectly legible`);
  if (name) parts.push(`the player name "${name}" printed in clean capital letters in a smaller size just above the number (or centered on the chest if there is no number), spelled exactly as written`);
  if (options.flag) parts.push(`one small, simple, accurate ${team.en} flag patch on the left chest`);
  return parts.join(", ");
}
