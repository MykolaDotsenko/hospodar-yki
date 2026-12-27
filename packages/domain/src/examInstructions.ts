/**
 * The Finnish instructions the learner reads before a rehearsal starts (EXAM-05, EXAM-PILLAR-04), as data.
 *
 *  - Every sentence follows from what this attempt really does: its tasks, the rules of its pinned profile, the
 *    learner's practice choices and timers. A rule the simulator does not apply is never mentioned.
 *  - They are this simulator's own instructions, not a copy of the official ones, and the first sentence says so.
 *  - They say how the attempt works, never how to solve a task: no strategy, no hint about any item.
 *  - `uk` is the same sentence in Ukrainian. The exam screen shows Finnish only; the translation belongs to the results.
 *
 * Pure and framework-free. The same input always gives the same sentences, so the results can show what was read.
 */
import type { ExamItem, ExamSkill } from "./exam.ts";
import type { ExamRules } from "./examRules.ts";
import type { SpeakingWindows } from "./examSpeaking.ts";

export interface InstructionLine { id: string; fi: string; uk: string }
export interface InstructionPart { skill: ExamSkill; tasks: number; minutes: number | null; lines: InstructionLine[] }
export interface ExamInstructions { general: InstructionLine[]; parts: InstructionPart[] }

const NUMBER_FI = ["nolla", "yksi", "kaksi", "kolme", "neljä"], NUMBER_UK = ["нуль", "одна", "дві", "три", "чотири"];
const tasksFi = (n: number) => n === 1 ? "yksi tehtävä" : `${n} tehtävää`;
const minutesFi = (n: number) => n === 1 ? "yksi minuutti" : `${n} minuuttia`;
/** Ukrainian numeral agreement: 1 завдання, 2 завдання, 5 завдань. */
const pluralUk = (n: number, one: string, few: string, many: string) => {
  const d = n % 10, h = n % 100;
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
};
const tasksUk = (n: number) => pluralUk(n, "завдання", "завдання", "завдань");
const minutesUk = (n: number) => pluralUk(n, "хвилина", "хвилини", "хвилин");
const secondsUk = (n: number) => pluralUk(n, "секунду", "секунди", "секунд");
const timesFi = (n: number) => n === 1 ? "vain yhden kerran" : `${NUMBER_FI[n] ?? n} kertaa`;
const timesUk = (n: number) => n === 1 ? "лише один раз" : pluralUk(n, "раз", "рази", "разів");

type Item = Pick<ExamItem, "skill" | "kind" | "sourceId" | "taskKind" | "textKind" | "line" | "said" | "twoTopics">;

export function examInstructions({ items, rules, minutes, windows }: {
  items: readonly Item[]; rules: ExamRules; minutes: number; windows: SpeakingWindows;
}): ExamInstructions {
  if (items.length === 0) throw new Error("Instructions need at least one task");
  const skills = items.map(i => i.skill).filter((k, i, all) => all.indexOf(k) === i);
  const ownTime = skills.filter(k => rules.partMinutes[k]);
  const run = rules.likeExam, flowing = run ? skills.filter(k => k === "speaking") : [], paged = run ? skills.filter(k => k !== "speaking") : [];
  const several = skills.length > 1;
  const general: InstructionLine[] = [];
  const say = (id: string, fi: string, uk: string) => general.push({ id, fi, uk });

  say("unofficial", "Tämä on epävirallinen harjoituskoe. Virallisessa kokeessa ohjeet ja säännöt voivat olla erilaisia.",
    "Це неофіційна симуляція іспиту. На офіційному іспиті інструкції та правила можуть бути іншими.");
  say("size", several ? `Kokeessa on ${NUMBER_FI[skills.length]} osaa ja yhteensä ${tasksFi(items.length)}.` : `Kokeessa on yksi osa ja ${tasksFi(items.length)}.`,
    several ? `У симуляції ${NUMBER_UK[skills.length]} частини, разом ${tasksUk(items.length)}.` : `У симуляції одна частина, у ній ${tasksUk(items.length)}.`);

  if (minutes > 0) {
    say("time", `Aikaa on ${minutesFi(minutes)}. Aika alkaa, kun valitset Aloita.`, `Маєш ${minutesUk(minutes)}. Час піде, щойно почнеш.`);
    say("time-end", "Kun aika päättyy, vastauksia ei voi enää muuttaa.", "Коли час вийде, змінити відповіді вже не можна буде.");
  }
  if (run) {
    if (several) say("parts", "Aloitat jokaisen osan itse. Osien välissä voit pitää tauon.", "Кожну частину починаєш ти. Між частинами можна зробити перерву.");
    const clocked = paged.filter(k => rules.partMinutes[k]), listed = (names: string[], and: string) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;
    const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    if (clocked.length) say("part-time", !several ? "Aika alkaa, kun aloitat osan. Kun aika päättyy, vastauksia ei voi enää muuttaa."
        : clocked.length === skills.length ? "Jokaisen osan aika alkaa, kun aloitat osan. Kun aika päättyy, osa sulkeutuu."
        : `${capital(listed(clocked.map(k => PAGED_FI[k]!), "ja"))} aika alkaa, kun aloitat osan. Kun aika päättyy, osa sulkeutuu.`,
      !several ? "Час іде від початку частини. Коли він вийде, змінити відповіді вже не можна буде."
        : clocked.length === skills.length ? "Час кожної частини йде від її початку. Коли він вийде, частина закриється."
        : `${capital(listed(clocked.map(k => PAGED_UK[k]!), "й"))} час іде від початку частини. Коли він вийде, частина закриється.`);
    if (flowing.length) say("flow", `${several ? "Puhumisen osa" : "Osa"} etenee itsestään, mutta sivua vaihdat itse. Siirry seuraavalle sivulle, kun kuulet kaksi merkkiääntä.`,
      `${several ? "Частина «Говоріння»" : "Частина"} йде сама, але сторінки гортаєш ти. Переходь на наступну, коли почуєш два сигнали.`);
    say("back", !flowing.length ? "Voit palata osan edellisille sivuille ja muuttaa vastauksiasi." : !paged.length ? "Et voi palata edellisiin tehtäviin."
        : "Puhumisessa et voi palata edelliseen tehtävään. Muissa osissa voit palata saman osan edellisille sivuille. Suljettuun osaan ei voi palata.",
      !flowing.length ? "Можна повертатися до попередніх сторінок частини й змінювати відповіді." : !paged.length ? "Повернутися до попередніх завдань не можна."
        : "У говорінні повернутися до попереднього завдання не можна. В інших частинах можна повертатися до попередніх сторінок тієї самої частини. До закритої частини повернутися не можна.");
  }
  if (!run && ownTime.length) say("part-time", rules.onExpiry === "submit"
      ? "Osan aika alkaa, kun osa alkaa. Kun osan aika päättyy, koko koe päättyy."
      : several ? "Osan aika alkaa, kun osa alkaa. Kun osan aika päättyy, osa sulkeutuu ja seuraava osa alkaa."
      : "Osan aika alkaa, kun osa alkaa. Kun osan aika päättyy, vastauksia ei voi enää muuttaa.",
    rules.onExpiry === "submit"
      ? "Час на частину йде від її початку. Коли він вийде, закінчиться вся симуляція."
      : several ? "Час на частину йде від її початку. Коли він вийде, частина закриється й почнеться наступна."
      : "Час на частину йде від її початку. Коли він вийде, змінити відповіді вже не можна буде.");
  if (!run && minutes === 0 && ownTime.length === 0) say("no-time", "Kokeessa ei ole aikarajaa.", "Часового обмеження немає.");

  const onlySpeaking = !several && skills[0] === "speaking";
  if (run) { /* said above */ }
  else if (!rules.backAllowed || (rules.speakingForward && onlySpeaking)) say("back", "Et voi palata edellisiin tehtäviin.", "Повернутися до попередніх завдань не можна.");
  else if (rules.sectionLock && several) say("back", "Voit palata saman osan edellisiin tehtäviin. Kun siirryt seuraavaan osaan, et voi enää palata edelliseen osaan.",
    "Можна повертатися до попередніх завдань тієї самої частини. Коли перейдеш до наступної частини, повернутися до попередньої вже не можна буде.");
  else say("back", "Voit palata edellisiin tehtäviin ja muuttaa vastauksiasi.", "Можна повертатися до попередніх завдань і змінювати відповіді.");

  if (!run || paged.length) say("empty", "Voit siirtyä seuraavaan tehtävään, vaikka et olisi vastannut.", "До наступного завдання можна перейти, навіть якщо відповіді немає.");
  say("save", "Vastauksesi tallentuvat automaattisesti. Voit keskeyttää kokeen ja jatkaa myöhemmin.",
    "Твої відповіді зберігаються самі. Можна перервати симуляцію й продовжити пізніше.");
  if (minutes > 0 || ownTime.length) say("pause", "Aika kuluu myös silloin, kun koe on keskeytetty.", "Поки симуляцію перервано, час теж іде.");
  if (run) say("options", "Tekstin kokoa ja värejä voit muuttaa kohdasta Asetukset.", "Розмір тексту й кольори можна змінити в меню налаштувань угорі.");
  if (run && skills.some(spoken)) say("voice-off", "Ohjeiden äänen voit kytkeä pois päältä kohdasta Asetukset.", "Голос, який читає інструкції, можна вимкнути в меню налаштувань угорі.");
  if (rules.reviewScreen && (!run || paged.length)) say("review", "Ennen lopettamista näet, mihin tehtäviin et ole vastannut.", "Перед завершенням побачиш, на які завдання ще немає відповіді.");

  const open = skills.filter(k => k === "writing" || k === "speaking"), keyed = skills.length > open.length;
  const openFi = open.map(k => k === "writing" ? "kirjoittamista" : "puhumista").join(" eikä ");
  const openUk = open.map(k => k === "writing" ? "Письмо" : "Говоріння").join(" й ").replace(" й Г", " й г");
  say("results", ["Oikeat vastaukset näet vasta kokeen jälkeen.", "Ohjelma ei arvioi " + openFi + "."].filter((_, i) => i === 0 ? keyed : open.length > 0).join(" "),
    ["Правильні відповіді побачиш лише після симуляції.", `${openUk} програма не оцінює.`].filter((_, i) => i === 0 ? keyed : open.length > 0).join(" "));

  const parts = skills.map((skill): InstructionPart => {
    const own = items.filter(i => i.skill === skill), sources = new Set(own.map(i => i.sourceId)).size, kinds = new Set(own.map(i => i.kind));
    const lines: InstructionLine[] = [];
    const add = (id: string, fi: string, uk: string) => lines.push({ id: `${skill}-${id}`, fi, uk });
    const howToAnswer = () => {
      if (kinds.has("choice")) add("choice", "Valitse monivalintatehtävässä oikea vaihtoehto.", "У завданні з вибором обери правильний варіант.");
      if (kinds.has("boolean")) add("boolean", "Valitse väittämätehtävässä, onko väittämä oikein vai väärin.", "У завданні з твердженням обери, правильне воно чи ні.");
      if (kinds.has("choice") || kinds.has("boolean")) add("clear", "Valinnan voi poistaa painikkeella Tyhjennä valinta.", "Вибір можна прибрати кнопкою під варіантами.");
      if (kinds.has("text")) add("open", "Kirjoita avoimeen kysymykseen lyhyt vastaus.", "На відкрите запитання напиши коротку відповідь.");
    };
    if (skill === "reading") {
      add("what", sources === 1 ? "Lue teksti ja vastaa kysymyksiin." : "Lue tekstit ja vastaa kysymyksiin.", sources === 1 ? "Прочитай текст і дай відповіді на запитання." : "Прочитай тексти й дай відповіді на запитання.");
      if (run) add("page", "Tekstin kaikki kysymykset ovat samalla sivulla.", "Усі запитання до тексту — на одній сторінці з ним.");
      howToAnswer();
    } else if (skill === "listening" && run) {
      add("what", sources === 1 ? "Kuuntele äänite ja vastaa kysymyksiin." : "Kuuntele äänitteet ja vastaa kysymyksiin.", sources === 1 ? "Прослухай запис і дай відповіді на запитання." : "Прослухай записи й дай відповіді на запитання.");
      add("start", sources === 1 ? "Käynnistä äänite itse. Sen voi käynnistää vain kerran." : "Käynnistä jokainen äänite itse. Äänitteen voi käynnistää vain kerran.",
        sources === 1 ? "Запис вмикаєш ти. Увімкнути його можна лише один раз." : "Кожен запис вмикаєш ти. Увімкнути запис можна лише один раз.");
      add("plays", "Kuulet äänitteen kaksi kertaa: ensin kokonaan ja sitten useimmiten osissa. Jokaisen osan jälkeen on vastausaikaa.",
        "Запис звучить двічі: спершу повністю, а потім найчастіше частинами. Після кожної частини є час на відповідь.");
      add("voice", "Ääni kertoo, milloin on aika lukea kysymykset, kuunnella ja vastata.", "Голос каже, коли читати запитання, слухати й відповідати.");
      add("pause", "Voit pysäyttää äänitteen, mutta et voi kelata sitä.", "Запис можна зупинити, але не можна перемотати.");
      if (sources > 1) add("move", "Voit siirtyä tehtävästä toiseen ja muuttaa vastauksiasi, kunnes osan aika loppuu.", "Можна переходити між завданнями й змінювати відповіді, поки не вийшов час частини.");
      howToAnswer();
    } else if (skill === "listening") {
      add("what", sources === 1 ? "Kuuntele äänite ja vastaa kysymyksiin. Käynnistä äänite itse." : "Kuuntele äänitteet ja vastaa kysymyksiin. Käynnistä äänitteet itse.",
        sources === 1 ? "Прослухай запис і дай відповіді на запитання. Запис вмикаєш ти." : "Прослухай записи й дай відповіді на запитання. Записи вмикаєш ти.");
      const plays = rules.playsAllowed;
      if (plays === "unlimited") add("plays", "Voit kuunnella äänitteen niin monta kertaa kuin haluat.", "Запис можна слухати скільки завгодно разів.");
      else add("plays", sources === 1 ? `Voit kuunnella äänitteen ${timesFi(plays)}.` : `Voit kuunnella jokaisen äänitteen ${timesFi(plays)}.`,
        `${sources === 1 ? "Запис" : "Кожен запис"} можна прослухати ${timesUk(plays)}.`);
      if (!rules.pauseSeek) add("pause", "Äänitettä ei voi pysäyttää eikä kelata.", "Запис не можна зупинити чи перемотати.");
      else if (plays !== "unlimited") add("pause", "Voit pysäyttää äänitteen, mutta et voi kelata sitä.", "Запис можна зупинити, але не можна перемотати.");
      howToAnswer();
    } else if (skill === "writing") {
      add("what", own.length === 1 ? "Kirjoita teksti suomeksi. Lue tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin." : "Kirjoita tekstit suomeksi. Lue jokainen tehtävänanto tarkasti ja vastaa sen kaikkiin kohtiin.",
        `${own.length === 1 ? "Напиши текст фінською. Уважно прочитай формулювання завдання" : "Напиши тексти фінською. Уважно прочитай формулювання кожного завдання"} й дай відповідь на всі його пункти.`);
      if (!rules.spellcheck) add("spellcheck", "Ohjelma ei tarkista oikeinkirjoitusta.", "Програма не перевіряє правопис.");
      if (rules.counter !== "none") add("counter", rules.counter === "words" ? "Kun kirjoitat, näet, montako sanaa tekstissä on." : "Kun kirjoitat, näet, montako merkkiä tekstissä on.",
        rules.counter === "words" ? "Під час письма видно, скільки в тексті слів." : "Під час письма видно, скільки в тексті знаків.");
      if (!rules.pasteAllowed) add("paste", "Kopioitua tekstiä ei voi liittää vastaukseen.", "Вставити скопійований текст не можна.");
      if (run && own.some(i => i.textKind)) add("least", "Jokaisessa tehtävässä kerrotaan, montako sanaa tekstissä pitää vähintään olla.", "У кожному завданні сказано, скільки щонайменше слів має бути в тексті.");
      if (own.some(i => i.twoTopics)) add("topics", "Mielipidetehtävässä on kaksi aihetta. Valitse niistä yksi.", "У завданні на власну думку є дві теми. Обери одну з них.");
    } else if (run) {
      add("what", "Puhu suomeksi ja vastaa jokaiseen tehtävään.", "Говори фінською й дай відповідь у кожному завданні.");
      add("timed", "Jokaisessa tehtävässä näet, kuinka paljon aikaa on jäljellä. Nauhoitus alkaa merkkiäänestä ja päättyy itsestään, kun vastausaika loppuu.",
        "У кожному завданні видно, скільки часу лишилося. Запис починається із сигналу й завершується сам, коли час на відповідь вийшов.");
      add("page", "Kun siirryt seuraavalle sivulle, et voi enää palata. Aika kuluu, vaikka et vaihtaisi sivua. Kun lukuaika päättyy, seuraava sivu avautuu itsestään.",
        "Коли перейдеш на наступну сторінку, повернутися вже не можна. Час іде, навіть якщо ти не перегорнеш сторінку. Коли час на читання вийде, наступна сторінка відкриється сама.");
      if (own.some(i => !i.line && !i.said)) add("read", "Ennen valmisteluaikaa saat hetken aikaa lukea tehtävän.", "Перед підготовкою матимеш трохи часу, щоб прочитати завдання.");
      add("voice", "Ääni kertoo, milloin on aika valmistautua, kuunnella ja puhua.", "Голос каже, коли готуватися, слухати й говорити.");
      if (own.some(i => i.line)) add("heard", "Ennen keskustelua saat hetken aikaa lukea tilanteen. Keskustelussa kuulet toisen ihmisen puheenvuorot. Vastaa heti merkkiäänen jälkeen.",
        "Перед розмовою є трохи часу прочитати ситуацію. У розмові ти чуєш репліки співрозмовника. Відповідай одразу після сигналу.");
      if (own.some(i => i.said)) add("said", "Tilanteet näet ruudulla. Saat ensin lukea tilanteen, sitten kuulet sen. Vastaa merkkiäänen jälkeen.",
        "Ситуації показано на екрані. Спершу ти читаєш ситуацію, потім чуєш її. Відповідай після сигналу.");
      if (own.some(i => i.twoTopics)) add("topics", "Mielipidetehtävässä on kaksi aihetta. Valitse niistä yksi.", "У завданні на власну думку є дві теми. Обери одну з них.");
      add("once", "Vastausta ei voi nauhoittaa uudelleen.", "Записати відповідь ще раз не можна.");
      add("typed", "Jos et voi nauhoittaa, kirjoita, mitä sanoisit.", "Якщо записати не вдається, напиши свою відповідь текстом.");
      add("name", "Osan alussa ja lopussa sanot nimesi, kuten Opetushallituksen harjoitustestissä. Nimeä ei nauhoiteta.",
        "На початку й наприкінці частини ти називаєш своє ім'я, як у тренувальному тесті Управління освіти Фінляндії. Ім'я не записується.");
    } else {
      add("what", "Puhu suomeksi ja nauhoita vastauksesi. Käynnistä nauhoitus itse. Voit nauhoittaa vastauksen uudelleen.",
        "Говори фінською й запиши свою відповідь. Запис вмикаєш ти. Відповідь можна записати ще раз.");
      // Tasks of different kinds have their own practice times; each task says them before it starts.
      if (own.some(i => i.taskKind) && windows.source === "practice") add("timed", "Voit valita myös ajastetun tehtävän. Näet tehtävässä, kuinka kauan voit valmistautua ja puhua.",
        "Можна обрати й завдання з таймером. У самому завданні видно, скільки часу на підготовку й на відповідь.");
      else add("timed", `Voit valita myös ajastetun tehtävän: sinulla on ${windows.prepSeconds} sekuntia aikaa valmistautua, ja merkkiäänen jälkeen voit puhua enintään ${windows.responseSeconds} sekuntia.`,
        `Можна обрати й завдання з таймером: ${secondsUk(windows.prepSeconds)} на підготовку, а після сигналу можна говорити щонайбільше ${secondsUk(windows.responseSeconds)}.`);
      if (own.some(i => i.line)) add("heard", "Keskustelussa kuulet toisen ihmisen puheenvuorot. Kun aloitat keskustelun, nauhoitus alkaa jokaisen puheenvuoron jälkeen itsestään.",
        "У розмові ти чуєш репліки співрозмовника. Коли почнеш розмову, запис після кожної репліки вмикається сам.");
      if (rules.backAllowed && rules.speakingForward && several) add("forward", "Puhumisen osassa et voi palata edelliseen tehtävään.", "У частині говоріння повернутися до попереднього завдання не можна.");
      add("typed", "Jos et voi nauhoittaa, kirjoita, mitä sanoisit.", "Якщо записати не вдається, напиши свою відповідь текстом.");
    }
    return { skill, tasks: own.length, minutes: rules.partMinutes[skill] ?? null, lines };
  });
  return { general, parts };
}

const PAGED_FI: Record<string, string> = { reading: "tekstin ymmärtämisessä", writing: "kirjoittamisessa", listening: "puheen ymmärtämisessä" };
const PAGED_UK: Record<string, string> = { reading: "у читанні", writing: "у письмі", listening: "в аудіюванні" };
/** What is only news before the start: that it is unofficial, how long it is, when the clock begins. */
const BEFORE_START = new Set(["unofficial", "size", "time", "no-time", "parts"]);
/** The instructions still worth reading inside a part: its own first, then how the attempt works. */
export const instructionsDuring = (i: ExamInstructions, skill: ExamSkill): InstructionLine[] =>
  [...(i.parts.find(p => p.skill === skill)?.lines ?? []), ...i.general.filter(l => !BEFORE_START.has(l.id))];

/** Listening and speaking are led by a voice in a run like the test day (examVoice.ts). */
const spoken = (skill: ExamSkill) => skill === "listening" || skill === "speaking";

/** The size of a part as its instructions say it aloud. */
export const partSizeSaid = (p: InstructionPart): string[] => [p.tasks === 1 ? "Osassa on yksi tehtävä." : `Osassa on ${tasksFi(p.tasks)}.`, ...(p.minutes ? [`Aikaa on ${minutesFi(p.minutes)}.`] : [])];
/** «12 tehtävää · 20 minuuttia»: the size of a part beside its name, in the language of the screen. */
export const partSizeFi = (p: InstructionPart) => [tasksFi(p.tasks), ...(p.minutes ? [minutesFi(p.minutes)] : [])].join(" · ");
export const partSizeUk = (p: InstructionPart) => [tasksUk(p.tasks), ...(p.minutes ? [minutesUk(p.minutes)] : [])].join(" · ");
