/**
 * What the first page says about the product (R12, MVP). Every number is a floor that `aboutFacts.test.ts` compares with the
 * real content, and the task it shows is a real one of the writing clinic: the test compares the texts with the bank and
 * runs the app's own text check on the draft. The page therefore cannot promise what the app does not hold.
 */
export const ABOUT = {
  /** «понад N»: the content may grow, the page never says more than there is. */
  words: 4000, talks: 150, courseUnits: 45,
  fullSets: 10, readingQuestions: 33, listeningQuestions: 35, writingTasks: 3, speakingTasks: 5,
} as const;

/** The real task of the presentation: `writing-repair-clinic.json`, b1-clinic-001. */
export const SHOWN = {
  id: "b1-clinic-001",
  photo: "kerava-kerrostalo",
  /** The instruction piece by piece. */
  prompt: ["Kirjoita isännöitsijälle.", "Kerro, missä huomasit kosteutta,", "milloin ongelma alkoi", "ja mitä toivot seuraavaksi."],
  draft: "Hei. Minulla on huono seinä kylpyhuone. Se on jo monta päivä. Tulkaa nopeasti. Kiitos.",
  wrong: "monta päivä", fragment: "päivä", fix: "päivää",
  again: "Kirjoita uusi viesti, jossa kerrot, että keittiön ikkunasta vetää.",
  days: [1, 3, 7, 14, 30],
} as const;

/** The recording of «Послухай»: a teaching dialogue spoken by people, its text and its source are in the audio register. */
export const HEARD = {
  recording: "julkiset-2",
  lines: [
    { fi: "Hei, mahtuuko vielä yhdet vaunut?", uk: "Вітаю, чи влізе ще один візочок?" },
    { fi: "Joo, jos me tiivistetään vähän.", uk: "Так, якщо ми трохи потіснимося." },
  ],
  question: "Чого хоче людина, яка говорить першою?",
  options: ["Дізнатися, на якій зупинці виходити з візочком", "Дізнатися, чи є місце ще для одного візочка", "Попросити, щоб хтось допоміг винести візочок"],
  answer: 1,
} as const;

/** Where another product may suit better: public descriptions only (research/benchmark/r12-competitor-evidence-snapshot-2026-10.json). */
export interface Alternative { need: string; what: string; links: readonly { name: string; href: string }[] }
const KIELIBUUSTI = "https://www.kielibuusti.fi/en/learn-finnish/learning-materials-and-courses/find-online-learning-materials";
export const ALTERNATIVES: readonly Alternative[] = [
  { need: "Розмовляти з ШІ й одразу отримувати виправлення", what: "за їхніми описами, ШІ відповідає на письмо й мовлення; Finnish it! має й український інтерфейс",
    links: [{ name: "Finnish it!", href: "https://apps.apple.com/fi/app/finnish-it-yki-test-practice/id6742380858" }, { name: "YKI Trainer", href: "https://ykitrainer.fi/en" },
      { name: "Lukla", href: `${KIELIBUUSTI}/lukla` }, { name: "Finnly", href: "https://play.google.com/store/apps/details?id=com.havilahworks.finn" }] },
  { need: "Працювати саме з матеріалами Yle", what: "безкоштовні завдання суспільного мовника за дев'ятьма темами; наш розділ «Справжня фінська» має свої тексти й записи",
    links: [{ name: "Yle YKItreenit", href: `${KIELIBUUSTI}/ykitreenit` }] },
  { need: "Почати з нуля або вчити найперші слова", what: "короткі уроки й корисні фрази для початківців",
    links: [{ name: "Duolingo", href: "https://www.kielibuusti.fi/en/front-page/learn-finnish/self-study/duolingo" }, { name: "WordDive", href: "https://www.worddive.com/fi/opi-suomea/" }, { name: "Speakly", href: KIELIBUUSTI }] },
];
export const ALTERNATIVES_CHECKED = "28.10.2026";

/** The visitor has already passed the first page: a convenience of this device, never progress. Written only by their own step on. */
const SEEN = "hospodar-yki:web:about-seen";
export function aboutSeen(): boolean { try { return localStorage.getItem(SEEN) === "yes"; } catch { return false; } }
export function markAboutSeen() { try { localStorage.setItem(SEEN, "yes"); } catch { /* the page is shown once more */ } }
