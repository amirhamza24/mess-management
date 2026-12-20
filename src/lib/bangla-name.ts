/**
 * English → Bangla name transliteration (phonetic, Avro-style), used when a
 * member has no Bangla spelling saved. Common names/words come from a small
 * dictionary; everything else is spelled out letter by letter.
 */

const WORDS: Record<string, string> = {
  md: "মোঃ",
  mohammad: "মোহাম্মদ",
  mohammed: "মোহাম্মদ",
  muhammad: "মুহাম্মদ",
  mohd: "মোহাম্মদ",
  abdullah: "আব্দুল্লাহ",
  abdul: "আব্দুল",
  rahman: "রহমান",
  rahim: "রহিম",
  karim: "করিম",
  hossain: "হোসেন",
  hosen: "হোসেন",
  hussain: "হুসাইন",
  islam: "ইসলাম",
  ahmed: "আহমেদ",
  ahmad: "আহমদ",
  khan: "খান",
  uddin: "উদ্দিন",
  ullah: "উল্লাহ",
  alam: "আলম",
  miah: "মিয়া",
  mia: "মিয়া",
  sheikh: "শেখ",
  chowdhury: "চৌধুরী",
  chowdhuri: "চৌধুরী",
  talukder: "তালুকদার",
  sarkar: "সরকার",
  akter: "আক্তার",
  akhter: "আখতার",
  begum: "বেগম",
  khatun: "খাতুন",
  bhai: "ভাই",
  vai: "ভাই",
  bhaia: "ভাইয়া",
  bhaiya: "ভাইয়া",
  apu: "আপু",
  mama: "মামা",
  kaka: "কাকা",
  da: "দা",
  dada: "দাদা",
  hasan: "হাসান",
  hassan: "হাসান",
  hamza: "হামজা",
  amir: "আমির",
  ali: "আলী",
  omar: "ওমর",
  umar: "উমর",
  osman: "ওসমান",
  rony: "রনি",
  roni: "রনি",
  sabbir: "সাব্বির",
  sakib: "সাকিব",
  shakib: "সাকিব",
  ridoy: "হৃদয়",
  ridoi: "হৃদয়",
  ridy: "হৃদয়",
  hridoi: "হৃদয়",
  hriday: "হৃদয়",
  hridy: "হৃদয়",
  hridoy: "হৃদয়",
  joy: "জয়",
  shuvo: "শুভ",
  shuvro: "শুভ্র",
  rakib: "রাকিব",
  tanvir: "তানভীর",
  imran: "ইমরান",
  nayeem: "নাঈম",
  naim: "নাঈম",
  fahim: "ফাহিম",
  emon: "ইমন",
  sumon: "সুমন",
  rasel: "রাসেল",
  russell: "রাসেল",
  sohel: "সোহেল",
  shohel: "সোহেল",
  sohan: "সোহান",
  shohan: "সোহান",
  tauhid: "তাওহীদ",
  towhid: "তাওহীদ",
  tawhid: "তাওহীদ",
  touhid: "তৌহিদ",
  shahid: "শহীদ",
  shohid: "শহীদ",
  jewel: "জুয়েল",
  faisal: "ফয়সাল",
  rana: "রানা",
  mamun: "মামুন",
}

// Longest first so "chh" wins over "ch" over "c".
const CONSONANTS: [string, string][] = [
  ["chh", "ছ"],
  ["kh", "খ"],
  ["gh", "ঘ"],
  ["ng", "ং"],
  ["ch", "চ"],
  ["jh", "ঝ"],
  ["th", "থ"],
  ["dh", "ধ"],
  ["ph", "ফ"],
  ["bh", "ভ"],
  ["sh", "শ"],
  ["rh", "ঢ়"],
  ["k", "ক"],
  ["g", "গ"],
  ["c", "ক"],
  ["q", "ক"],
  ["j", "জ"],
  ["z", "জ"],
  ["t", "ত"],
  ["d", "দ"],
  ["n", "ন"],
  ["p", "প"],
  ["f", "ফ"],
  ["b", "ব"],
  ["v", "ভ"],
  ["m", "ম"],
  ["r", "র"],
  ["l", "ল"],
  ["s", "স"],
  ["h", "হ"],
  ["x", "ক্স"],
  ["w", "ও"],
]

// [latin, independent vowel, vowel sign after a consonant]
const VOWELS: [string, string, string][] = [
  ["aa", "আ", "া"],
  ["ai", "আই", "াই"],
  ["au", "আও", "াও"],
  ["ee", "ঈ", "ী"],
  ["ii", "ঈ", "ী"],
  ["oo", "উ", "ু"],
  ["oi", "ওই", "ৈ"],
  ["ou", "ঔ", "ৌ"],
  ["ow", "ও", "ৌ"],
  ["a", "আ", "া"],
  ["i", "ই", "ি"],
  ["u", "উ", "ু"],
  ["e", "এ", "ে"],
  // After a consonant "o" is the inherent vowel (no sign): "sobuj" → সবুজ.
  ["o", "ও", ""],
]

const HASANTA = "্"
const isVowelStart = (s: string) => /^[aeiou]/.test(s)

function word(w: string): string {
  const lower = w.toLowerCase()
  if (WORDS[lower]) return WORDS[lower]
  let out = ""
  let prev: "start" | "consonant" | "vowel" = "start"
  let prevVowel = ""
  let i = 0
  while (i < lower.length) {
    const rest = lower.slice(i)

    // "y": a vowel at the end after a consonant ("rony" → রনি), else য় / য.
    if (rest[0] === "y") {
      if (prev === "consonant" && (rest.length === 1 || !isVowelStart(rest.slice(1)))) {
        out += "ি"
        prev = "vowel"
        prevVowel = "i"
      } else {
        out += prev === "start" ? "ই" : "য়"
        prev = prev === "start" ? "vowel" : "consonant"
      }
      i += 1
      continue
    }

    const v = VOWELS.find(([l]) => rest.startsWith(l))
    if (v) {
      const [latin, independent, sign] = v
      // "o" before "h" is a full ো: "rohan" → রোহান, "mohsin" → মোহসিন.
      if (prev === "consonant" && latin === "o" && rest[1] === "h") out += "ো"
      else if (prev === "consonant") out += sign
      else if (prev === "vowel" && /[ie]$/.test(prevVowel)) out += "য়" + sign // "ria" → রিয়া
      else out += independent
      prev = "vowel"
      prevVowel = latin
      i += latin.length
      continue
    }

    // "w" before a vowel sounds like ওয়: "jewel" → জেওয়েল.
    if (rest[0] === "w" && isVowelStart(rest.slice(1))) {
      out += "ওয়"
      prev = "consonant"
      i += 1
      continue
    }

    const c = CONSONANTS.find(([l]) => rest.startsWith(l))
    if (c) {
      const [latin, bn0] = c
      // In names "sho" is usually সো: "shohag" → সোহাগ, "shopon" → সপন.
      const bn = latin === "sh" && rest[2] === "o" ? "স" : bn0
      // Doubled consonant → conjunct: "abdullah" → ল্ল, "sabbir" → ব্ব.
      if (latin.length === 1 && rest[1] === latin) {
        out += bn + HASANTA + bn
        i += 2
      } else {
        out += bn
        i += latin.length
      }
      prev = "consonant"
      continue
    }

    // Anything else (digits, punctuation, Bangla text) is kept as is.
    out += rest[0]
    prev = "start"
    i += 1
  }
  return out
}

const HAS_BANGLA = /[ঀ-৿]/

/** Bangla spelling of an English name; text that is already Bangla is returned unchanged. */
export function toBanglaName(name: string): string {
  if (!name || HAS_BANGLA.test(name)) return name
  return name.replace(/[A-Za-z]+/g, word).replace(/ঃ\./g, "ঃ")
}
