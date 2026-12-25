/**
 * Context-specific guided self-repair for the B1 cloze bank (contextual-cloze.json).
 * R03 / COG-05 / PSY-02: do NOT misdiagnose a tense, negation or valency task
 * as a motion/location exercise. These are original provisional teaching
 * questions, NOT reviewed Finnish answer keys or an automatic error classifier.
 *
 * The prompt depends ONLY on the task's editorial grammar tag, not on an
 * invented diagnosis of the user's actual mistake. It is shown only in the
 * mission "repair" phase, after a frozen independent first attempt.
 */
const REPAIR_QUESTIONS: Readonly<Record<string, string>> = Object.freeze({
  illatiivi: "Речення описує рух. Подумай, куди саме спрямована дія, і перевір форму назви місця.",
  elatiivi: "Дія йде звідкись. Звідки людина приходить, повертається чи щось забирає? Перевір форму місця.",
  inessiivi: "Тут не рух, а перебування. Де саме відбувається дія? Перевір форму місця.",
  allatiivi: "Що називає пропуск: адресата (кому щось дають, телефонують чи пишуть) чи місце — куди щось кладуть, куди йдуть або когось ведуть? Перевір закінчення і те, чи змінюється основа.",
  ablatiivi: "Дія йде від місця або з поверхні. Звідки щось беруть чи приносять, звідки хтось або щось вирушає? Перевір закінчення і те, чи змінюється основа.",
  rektio_partitiivi: "Якого відмінка вимагає дієслово від свого додатка? Перевір керування цілої конструкції.",
  partitiivi: "Зверни увагу на заперечення та значення кількості. Яку форму іменника потребує це речення?",
  imperfekti: "Подія вже відбулася. Перевір минулий час, особу підмета й зміну основи дієслова.",
  perfekti: "Подія пов'язана з теперішнім. Чи потрібні допоміжне дієслово й відповідна форма основного?",
  negation: "Частка заперечення вже стоїть у реченні. Перевір, яка форма основного дієслова йде після неї.",
  konditionaali: "Йдеться про уявну ситуацію або м'яко висловлене бажання. Перевір умовний спосіб і форму дієслова для цього підмета.",
  politeness: "Це ввічливе запитання. Перевір особу, умовний спосіб і питальну форму дієслова.",
  rektio_elatiivi: "Визнач словосполучення цілком: якого відмінка вимагає слово, від якого залежить пропуск, — дієслово, прикметник чи вираз? Це не питання про рух.",
  adessiivi: "Що описує пропуск: на чому щось лежить, де хтось перебуває чи щось робить (надворі, на зупинці) або яким засобом щось роблять? Перевір закінчення і те, чи змінюється основа.",
  object: "Подумай, чи завершена і конкретна дія над об'єктом. Значення речення впливає на форму додатка.",
  numerals: "Поглянь на числівник: яку форму й число має іменник після позначення кількості?",
  plural: "Підмет — це кілька людей або предметів. Перевір форму множини іменника, а якщо є прикметник, узгодь і його.",
  necessity: "У реченні є вираз необхідності. Чого бракує: того, хто мусить, чи дії, яку треба виконати? Кожне з них має в цій конструкції свою форму.",
  passive_past: "Подію виконали раніше, виконавець не названий. Перевір минулий час безособової форми.",
  past_negation: "Речення заперечне й стосується минулого. Яку форму має дієслово після заперечної частки? Вона не така, як у стверджувальному минулому.",
  genetiivi: "Знайди післяйменник. Яку форму він вимагає від іменника перед собою?",
  verb_type_4: "Перевір тип відмінювання дієслова, зміну основи та особове закінчення для підмета.",
  verb_type_1: "Перевір особу підмета, голосний основи та потрібну особову форму дієслова.",
  kpt: "Перевір чергування приголосних у дієслівній основі й закінчення відповідної особи.",
  plural_verb: "Підмет у множині. Перевір особу та число дієслова, не лише його початкову форму.",
  perfect_plural: "Перевір узгодження допоміжного дієслова й основного дієслова у перфекті множини.",
});

/**
 * The tasks each cue was last read against. A cue is shown for every task of its tag, so it must fit all of them
 * (Codex P2 on PR #214: the transport-only adessiivi cue was shown for «Kirjat ovat ___ (pöytä)»). Adding a task to a
 * tag fails repairCues.test.ts until the cue is read again against the new task and the id is listed here.
 */
export const CUE_READ_AGAINST: Readonly<Record<string, readonly string[]>> = Object.freeze({
  illatiivi: ["b1-g-001", "b1-g-031", "b1-g-035"],
  elatiivi: ["b1-g-002", "b1-g-021", "b1-g-030"],
  inessiivi: ["b1-g-003", "b1-g-029", "b1-g-034"],
  allatiivi: ["b1-g-004", "b1-g-033", "b1-g-069", "b1-g-070", "b1-g-071"],
  ablatiivi: ["b1-g-066", "b1-g-067", "b1-g-068"],
  rektio_partitiivi: ["b1-g-005", "b1-g-036", "b1-g-038", "b1-g-040"],
  partitiivi: ["b1-g-006", "b1-g-057", "b1-g-063"],
  imperfekti: ["b1-g-007", "b1-g-008", "b1-g-042", "b1-g-043"],
  perfekti: ["b1-g-009", "b1-g-044"],
  negation: ["b1-g-010", "b1-g-051"],
  konditionaali: ["b1-g-011", "b1-g-052"],
  politeness: ["b1-g-012", "b1-g-055"],
  rektio_elatiivi: ["b1-g-013", "b1-g-027", "b1-g-037", "b1-g-039", "b1-g-041"],
  adessiivi: ["b1-g-014", "b1-g-032", "b1-g-064", "b1-g-065"],
  object: ["b1-g-015", "b1-g-058", "b1-g-059"],
  numerals: ["b1-g-016", "b1-g-061"],
  plural: ["b1-g-017", "b1-g-062"],
  necessity: ["b1-g-018", "b1-g-053"],
  passive_past: ["b1-g-019", "b1-g-046"],
  past_negation: ["b1-g-020", "b1-g-045", "b1-g-048"],
  genetiivi: ["b1-g-022", "b1-g-060"],
  verb_type_4: ["b1-g-023", "b1-g-050"],
  verb_type_1: ["b1-g-024", "b1-g-056"],
  kpt: ["b1-g-025", "b1-g-049"],
  plural_verb: ["b1-g-026", "b1-g-054"],
  perfect_plural: ["b1-g-028", "b1-g-047"],
});

/**
 * One worked example of each form on another word (LE-03: example → question → own): shown only while no task of the form has
 * come out at the first try. `base` is the dictionary form, the brackets mark what became of it. No word of an example is asked
 * for in the bank, so it never gives a key away.
 */
export interface RepairExample { base: string; fi: string; uk: string }
const EXAMPLES: Readonly<Record<string, RepairExample>> = Object.freeze({
  illatiivi: { base: "puisto", fi: "Lähdemme [puistoon].", uk: "Ми йдемо в парк." },
  elatiivi: { base: "hotelli", fi: "Lähdemme [hotellista] aamulla.", uk: "Ми виїжджаємо з готелю вранці." },
  inessiivi: { base: "kahvila", fi: "Istumme [kahvilassa].", uk: "Ми сидимо в кафе." },
  allatiivi: { base: "sisko", fi: "Lähetän [siskolle] viestin.", uk: "Я надсилаю сестрі повідомлення." },
  ablatiivi: { base: "tuoli", fi: "Nouse [tuolilta]!", uk: "Встань зі стільця!" },
  rektio_partitiivi: { base: "koira", fi: "Etsimme [koiraa].", uk: "Ми шукаємо собаку." },
  partitiivi: { base: "leipä", fi: "Meillä ei ole [leipää].", uk: "У нас немає хліба." },
  imperfekti: { base: "odottaa", fi: "Eilen me [odotimme] junaa.", uk: "Учора ми чекали на поїзд." },
  perfekti: { base: "oppia", fi: "Anna [on oppinut] paljon.", uk: "Анна багато чого навчилася." },
  negation: { base: "muistaa", fi: "En [muista] nimeä.", uk: "Я не пам'ятаю імені." },
  konditionaali: { base: "auttaa", fi: "Me [auttaisimme] sinua mielellämme.", uk: "Ми б охоче тобі допомогли." },
  politeness: { base: "lainata", fi: "[Lainaisitko] minulle kynää?", uk: "Чи не позичиш мені ручку?" },
  rektio_elatiivi: { base: "matka", fi: "Kerro [matkasta]!", uk: "Розкажи про подорож!" },
  adessiivi: { base: "sohva", fi: "Kissa nukkuu [sohvalla].", uk: "Кіт спить на дивані." },
  object: { base: "lippu", fi: "Ostan huomenna [lipun].", uk: "Завтра я куплю квиток." },
  numerals: { base: "tuoli", fi: "Tarvitsemme neljä [tuolia].", uk: "Нам потрібні чотири стільці." },
  plural: { base: "auto", fi: "Nämä [autot] ovat vanhoja.", uk: "Ці машини старі." },
  necessity: { base: "Anna, levätä", fi: "[Annan] täytyy [levätä].", uk: "Анні треба відпочити." },
  passive_past: { base: "rakentaa", fi: "Talo [rakennettiin] vuonna 1990.", uk: "Дім збудували 1990 року." },
  past_negation: { base: "soittaa", fi: "He eivät [soittaneet] eilen.", uk: "Вони вчора не дзвонили." },
  genetiivi: { base: "talo", fi: "Auto on [talon] takana.", uk: "Машина за будинком." },
  verb_type_4: { base: "siivota", fi: "Me [siivoamme] lauantaisin.", uk: "Ми прибираємо щосуботи." },
  verb_type_1: { base: "istua", fi: "Me [istumme] puistossa.", uk: "Ми сидимо в парку." },
  kpt: { base: "odottaa", fi: "Minä [odotan] junaa.", uk: "Я чекаю на поїзд." },
  plural_verb: { base: "odottaa", fi: "Vieraat [odottavat] taksia.", uk: "Гості чекають на таксі." },
  perfect_plural: { base: "saapua", fi: "Vieraat ovat jo [saapuneet].", uk: "Гості вже приїхали." },
});
export const repairExampleFor = (grammarTag: string | null | undefined): RepairExample | null =>
  grammarTag && Object.hasOwn(EXAMPLES, grammarTag) ? EXAMPLES[grammarTag]! : null;

const FALLBACK = "Перечитай зміст усього речення: яку роль має пропуск? Перевір правило для цієї конструкції, потім спробуй ще раз.";

export function repairQuestionFor(grammarTag: string | null | undefined): string {
  return grammarTag && Object.hasOwn(REPAIR_QUESTIONS, grammarTag)
    ? REPAIR_QUESTIONS[grammarTag]!
    : FALLBACK;
}
export function coveredRepairTags(): string[] { return Object.keys(REPAIR_QUESTIONS); }
