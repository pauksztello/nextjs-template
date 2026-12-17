import {
  DataSet,
  englishDataset,
  englishRecommendedTransformers,
  parseRawPattern,
  RegExpMatcher,
} from "obscenity";
import { HANDLE_PATTERN } from "@/lib/handle-rules";

// Handles are public and how people find each other, so the username plugin runs this on every save and
// availability check, in place of its own rule. Names aren't checked: real names would trip a word list.
// DOCS: https://github.com/jo3-l/obscenity/tree/main/docs/guide

/** Polish words obscenity's English list lacks, as handles spell them: no diacritics.
 * `|` keeps a short word from matching inside longer, innocent ones */
const polish = [
  "kurw",
  "chuj",
  "huj|",
  "|huja",
  "pierdol",
  "pierdal",
  "jeban",
  "jebac",
  "jebie",
  "jebn",
  "pizd",
  "|cipa",
  "cipk",
  "dziwk",
  "szmat",
  "kutas",
  "|fiut",
  "cwel",
  "ciota",
  "|suka|",
  "sukinsyn",
  "spermiar",
];

const words = new DataSet().addAll(englishDataset);
for (const word of polish) {
  words.addPhrase((phrase) => phrase.addPattern(parseRawPattern(word)));
}
const matcher = new RegExpMatcher({
  ...words.build(),
  ...englishRecommendedTransformers,
});

/** Titles that would pass for the site's staff or the Church, blocked as any part of a handle,
 * between `_`, `.` and digits: `admin_2` and `the_pope` are out, `badminton` is fine */
const titles = new Set([
  "admin",
  "administrator",
  "mod",
  "moderator",
  "staff",
  "support",
  "official",
  "pope",
  "papiez",
  "pontifex",
  "vatican",
  "watykan",
  "bishop",
  "biskup",
  "archbishop",
  "arcybiskup",
  "cardinal",
  "kardynal",
  "priest",
  "ksiadz",
]);

/** Everyday words blocked only as the whole handle, digits and separators aside:
 * `god` and `god_1` are out, `god_is_love` and `help_me_pls` are fine */
const reserved = new Set([
  "help",
  "team",
  "system",
  "security",
  "owner",
  "root",
  "api",
  "www",
  "null",
  "undefined",
  "god",
  "bog",
  "jesus",
  "jezus",
  "christ",
  "chrystus",
]);

/** Our own name, blocked anywhere in a handle */
const brand = "cathoclesia";

/** Whether a handle may be used. Characters as the username plugin allows by default; length it checks itself */
export function isAllowedHandle(handle: string) {
  if (!HANDLE_PATTERN.test(handle)) return false;
  if (handle.includes(brand)) return false;

  const parts = handle.split(/[_.\d]+/).filter(Boolean);
  if (parts.some((part) => titles.has(part))) return false;
  if (reserved.has(parts.join(""))) return false;

  // Separators as spaces, so words read as words (`marta_fuck`). Digits stay: obscenity reads `sh1t` as `shit`
  return !matcher.hasMatch(handle.replace(/[_.]+/g, " "));
}
