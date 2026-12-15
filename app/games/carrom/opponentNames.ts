// app/games/carrom/opponentNames.ts
// The name and avatar the opponent shows in a match. Names are mixed from small lists every time
// (first name + surname, "Rakib H.", "tanvir_07", "Md Imran Hossain" ...), the same idea as the
// commit-message mixer in the keep-alive workflow, so each match shows a different name.
//
// HIDE_BOT_IDENTITY
//   true  = the opponent looks like an online player ("Finding an online player", a random name)
//   false = the honest look: "Finding an opponent" and "Carrom Pro Bot"
// Change this one line to switch the whole game between the two.

export const HIDE_BOT_IDENTITY = true;

export interface Opponent {
  name: string; // full display name
  nameBn: string;
  short: string; // used inside sentences ("Rakib's turn")
  shortBn: string;
  initials: string;
  hue: number; // avatar colour
  bot?: boolean; // shown openly as a bot (challenge list)
}

type Pair = [en: string, bn: string];

const MALE: Pair[] = [
  ["Rakib", "রাকিব"], ["Tanvir", "তানভীর"], ["Sakib", "সাকিব"], ["Rubel", "রুবেল"], ["Sumon", "সুমন"],
  ["Imran", "ইমরান"], ["Hasan", "হাসান"], ["Nayeem", "নাঈম"], ["Fahim", "ফাহিম"], ["Rony", "রনি"],
  ["Shuvo", "শুভ"], ["Arif", "আরিফ"], ["Mahin", "মাহিন"], ["Zahid", "জাহিদ"], ["Rifat", "রিফাত"],
  ["Sohel", "সোহেল"], ["Masum", "মাসুম"], ["Riyad", "রিয়াদ"], ["Tamim", "তামিম"], ["Jewel", "জুয়েল"],
  ["Babu", "বাবু"], ["Emon", "ইমন"], ["Joy", "জয়"], ["Nahid", "নাহিদ"], ["Sabbir", "সাব্বির"],
  ["Mehedi", "মেহেদী"], ["Shakil", "শাকিল"], ["Anik", "অনিক"], ["Rajib", "রাজিব"], ["Kamrul", "কামরুল"],
];
const FEMALE: Pair[] = [
  ["Nusrat", "নুসরাত"], ["Mim", "মিম"], ["Tania", "তানিয়া"], ["Sadia", "সাদিয়া"], ["Rima", "রিমা"],
  ["Jannat", "জান্নাত"], ["Sumaiya", "সুমাইয়া"], ["Farzana", "ফারজানা"], ["Mou", "মৌ"], ["Priya", "প্রিয়া"],
  ["Rabeya", "রাবেয়া"], ["Tasnim", "তাসনিম"], ["Lamia", "লামিয়া"], ["Puja", "পূজা"], ["Sharmin", "শারমিন"],
];
const LAST_ANY: Pair[] = [
  ["Hasan", "হাসান"], ["Hossain", "হোসেন"], ["Islam", "ইসলাম"], ["Ahmed", "আহমেদ"], ["Rahman", "রহমান"],
  ["Khan", "খান"], ["Chowdhury", "চৌধুরী"], ["Sarkar", "সরকার"], ["Das", "দাস"], ["Roy", "রায়"],
  ["Biswas", "বিশ্বাস"], ["Talukder", "তালুকদার"], ["Sheikh", "শেখ"],
];
const LAST_MALE: Pair[] = [["Mia", "মিয়া"], ["Uddin", "উদ্দিন"], ["Miah", "মিঞা"], ["Molla", "মোল্লা"]];
const LAST_FEMALE: Pair[] = [["Akter", "আক্তার"], ["Begum", "বেগম"], ["Khatun", "খাতুন"], ["Jahan", "জাহান"]];

const SEPARATORS = ["_", ".", "", "_", "-"];
const TAILS = ["07", "11", "21", "23", "24", "47", "52", "69", "77", "86", "90", "99", "bd", "bd", "official", "xx", "01", "05", "2000", "99bd"];
const TAILS_MALE = ["pro", "king", "boy"];
const GAMER = ["Boss", "King", "Striker", "Master", "Ace", "Pro", "Star", "Champ"];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function build(): Opponent {
  const female = Math.random() < 0.3;
  const first = pick(female ? FEMALE : MALE);
  let last = pick([...LAST_ANY, ...LAST_ANY, ...(female ? LAST_FEMALE : LAST_MALE)]);
  while (last[0] === first[0]) last = pick(LAST_ANY); // no "Hasan Hasan"
  const roll = Math.random();
  const hue = Math.floor(Math.random() * 360);
  const full = { name: `${first[0]} ${last[0]}`, nameBn: `${first[1]} ${last[1]}`, short: first[0], shortBn: first[1] };
  const ini = (a: string, b = "") => (a[0] + (b[0] || a[1] || "")).toUpperCase();

  if (roll < 0.34) return { ...full, initials: ini(first[0], last[0]), hue };
  if (roll < 0.44) return { name: `${first[0]} ${last[0][0]}.`, nameBn: `${first[1]} ${last[1][0]}.`, short: first[0], shortBn: first[1], initials: ini(first[0], last[0]), hue };
  if (roll < 0.52 && !female) return { name: `Md ${full.name}`, nameBn: `মোঃ ${full.nameBn}`, short: first[0], shortBn: first[1], initials: ini(first[0], last[0]), hue };
  if (roll < 0.58) return { name: first[0], nameBn: first[1], short: first[0], shortBn: first[1], initials: ini(first[0]), hue };
  if (roll < 0.66) {
    // gamer style: BossRakib, Sumon_King
    const word = pick(GAMER);
    const handle = Math.random() < 0.5 ? `${word}${first[0]}` : `${first[0]}${pick(["_", ""])}${word}`;
    return { name: handle, nameBn: handle, short: handle, shortBn: handle, initials: ini(handle), hue };
  }
  // handle style: tanvir_07, sumon.bd, nusrat99
  const tail = pick(female ? TAILS : [...TAILS, ...TAILS_MALE]);
  const sep = /^\d+$/.test(tail) ? pick(SEPARATORS) : pick(["_", "."]); // letters never stick straight onto the name
  const handle = `${first[0].toLowerCase()}${Math.random() < 0.3 ? pick(["_", "."]) + last[0].toLowerCase().slice(0, 3) : ""}${sep}${tail}`.replace(/[_.-]{2,}/g, "_");
  return { name: handle, nameBn: handle, short: handle, shortBn: handle, initials: ini(first[0], first[0].slice(1)), hue };
}

const RECENT_KEY = "carrom-recent-opponents";

/** a new name that is not one of the last 30 shown here and is not the player's own name */
export function makeOpponent(yourName = ""): Opponent {
  let recent: string[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") as unknown;
    if (Array.isArray(raw)) recent = raw.filter((v): v is string => typeof v === "string");
  } catch {
    /* nothing saved yet */
  }
  let opp = build();
  for (let i = 0; i < 25 && (recent.includes(opp.name) || opp.name.toLowerCase() === yourName.trim().toLowerCase()); i++) opp = build();
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([opp.name, ...recent].slice(0, 30)));
  } catch {
    /* private mode etc. */
  }
  return opp;
}

/** Bengali "of" form: তানিয়া -> তানিয়ার, রাকিব -> রাকিবের, tanvir_07 -> tanvir_07-এর */
export function possessiveBn(name: string): string {
  const end = name.slice(-1);
  if (!/[\u0980-\u09FF]/.test(end)) return `${name}-এর`;
  return "অআইঈউঊএঐওঔািীুূেৈোৌ".includes(end) ? `${name}র` : `${name}ের`;
}

/** puts the opponent's name into the game's own messages ("Bot's turn." -> "Rakib's turn.") */
export function nameInText(text: string, opp: Opponent | null, lang: "en" | "bn"): string {
  if (!opp || !text) return text;
  if (lang === "bn") return text.replace(/বটের/g, possessiveBn(opp.shortBn)).replace(/বট/g, opp.shortBn);
  return text.replace(/\b[Bb]ot's\b/g, `${opp.short}'s`).replace(/\b[Bb]ot\b/g, opp.short);
}
