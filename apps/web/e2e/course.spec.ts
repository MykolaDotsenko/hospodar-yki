import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openTile, tileSays } from "./fixtures";
import { throughSecondListen } from "./helpers";
import plan from "../../../learning/plans/course-v1.json" with { type: "json" };
import training from "../../../learning/exercises/b1/audio-training/index.json" with { type: "json" };
import library from "../../../learning/exercises/b1/reading-library/graded-reading-v1.json" with { type: "json" };
import near from "../../../learning/exercises/grammar/near/near-sets-v1.json" with { type: "json" };
import lessons from "../../../learning/exercises/b1/audio-long/course-lessons-v1.json" with { type: "json" };

/** LEARN-02, AC-03, MODE-05: «Курс за темами» — nine places at five stages, four skills in each unit, a new situation a week later. */
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const unitOf = (id: string) => plan.items.find(u => u.id === id)!;
const openCourse = async (page: Page) => {
  await page.goto("./");
  await expect(page.locator(".today")).toBeVisible();
  await openTile(page, "nav-course");
  await expect(page.getByRole("heading", { name: "Курс за темами", level: 1 })).toBeFocused();
};
const openUnit = async (page: Page, id: string) => {
  const stage = page.getByTestId(`course-stage-${unitOf(id).stage}`);
  if (!(await stage.evaluate(e => (e as HTMLDetailsElement).open))) await stage.locator("summary").click();
  await page.getByTestId(id).click();
  await expect(page.locator("h1")).toBeFocused();
};
/** Puts finished evidence of a unit's steps on the device, as those tasks save it, on the given day. */
const finish = (page: Page, unit: string, day: string, only?: readonly string[]) => page.evaluate(({ steps, day }) => new Promise<void>((done, fail) => {
  const req = indexedDB.open("hospodar-yki:web:v1");
  req.onerror = () => fail(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
    get.onsuccess = () => { try {
      const row = get.result, sample = row.state.diagnostics.at(-1), at = `${day}T09:00:00.000Z`, nextWeek = new Date(Date.parse(at) + 7 * 86400000).toISOString().slice(0, 10);
      const add = (taskId: string, skill: string) => row.state.diagnostics.push({ ...sample, taskId, skill, status: "ungraded", completedAt: at });
      for (const s of steps) for (const id of s.ids) {
        if (s.kind === "form" || id.startsWith("vx-") || id.startsWith("ta-") || id.startsWith("pc-") || id.startsWith("dl-")) {
          row.state.cards[id] = { stage: 1, due: nextWeek, reviews: 1, failures: 0, lastCorrect: true, lastReviewed: at };
          row.state.attempts.push({ taskId: id, firstAnswer: "x", firstCorrect: true, finalCorrect: true, transfer: "x", completedAt: at });
        } else if (s.kind === "listening") add(s.heard[id]!, "listening");
        else add(s.kind === "speaking" && id.startsWith("ctx-") ? `${id}-roleplay` : `${id}-transfer`, s.kind === "phrases" ? "writing" : s.kind);
      }
      if (store.keyPath === null) store.put(row, "current"); else store.put(row);
      } catch (e) { fail(e); }
    };
    tx.oncomplete = () => { req.result.close(); done(); };
    tx.onerror = () => fail(tx.error);
  };
}), { steps: unitOf(unit).steps.filter(s => !only || only.includes(s.kind)).map(s => ({ ...s, heard: Object.fromEntries(s.ids.map(i => [i, training.lessons.find(l => l.id === i)?.questions[0]?.id ?? `${i}-q1`])) as Record<string, string> })), day });
async function answerCard(page: Page, text: string, judgement = "Те саме за змістом") {
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: judgement }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("textbox").fill(`Uusi tilanne: ${text}`);
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Картку збережено/)).toBeVisible();
}

test("LEARN-02 the learner starts the course at a stage: Home, the plan and the course lead to the same next step, a step's task names its unit and returns to it, and stopping keeps the place", async ({ page }) => {
  await openCourse(page);
  await expect(page).toHaveTitle("Курс за темами — Hospodar YKI");
  const start = page.getByTestId("course-start");
  await expect(start).toContainText("Це складність матеріалів, а не твій рівень.");
  await expect(page.locator("details.part-rest[open]")).toHaveCount(0);                          // one question first: where to begin
  expect(await serious(page)).toEqual([]);
  await start.getByRole("radio", { name: /^B1 —/ }).check();
  await start.getByRole("button", { name: "Почати курс" }).click();

  const unit = unitOf("course-b1-identity");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Я і моє життя");
  await expect(page.locator(".eyebrow")).toHaveText("Курс за темами · B1 · блок 1 з 9");
  await expect(page.locator("main")).toContainText(unit.goal_uk);
  await expect(page.locator(".course-steps li")).toHaveCount(6);
  await expect(page.getByTestId("course-return")).toContainText("Відкриється через 7 днів після останнього кроку");
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|бал/);
  expect(await serious(page)).toEqual([]);

  // Home and the plan offer the course's next step; the reason says why; nothing else of the four-in-turn rule leads.
  await page.getByRole("button", { name: "На головну" }).click();
  const today = page.locator(".today");
  await expect(today).toContainText("Курс · Я і моє життя · B1. Прочитай: Tyttäreni opettaa minulle suomea");
  await expect(today).toContainText("Чому це: наступний крок твого курсу, 1 з 6 у цьому блоці.");
  await expect(today).not.toContainText("Потренуй");
  await tileSays(page, "nav-course", "Ти тут: Я і моє життя · B1 · кроків зроблено: 0 з 6");
  await expect(page.getByTestId("learn-focus")).toHaveText("Фокус навчання: курс за темами (Я і моє життя · B1).");
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "30 хв" }).click();
  const blocks = page.locator("[data-testid=plan-block]");
  await expect(blocks).toHaveCount(3);
  await expect(blocks.nth(0)).toContainText("Tyttäreni opettaa minulle suomea · Я і моє життя · B1");
  await expect(blocks.nth(2)).toContainText("Фрази теми: 4 картки");
  await expect(page.getByTestId("plan-course")).toBeVisible();

  // A card step runs its four cards one after another and leads back to the unit; after a reload the step goes on where it was.
  await blocks.nth(2).getByRole("button", { name: "Почати" }).click();
  const banner = page.getByTestId("course-banner");
  await expect(banner).toContainText("Курс · Я і моє життя · B1. Крок 3 з 6: фрази теми.");
  await expect(page.locator(".eyebrow")).toContainText("1 з 4");
  await answerCard(page, "vietän vapaa-aikaa metsässä");
  await page.getByRole("button", { name: "Наступна картка" }).click();
  await expect(page.locator(".eyebrow")).toContainText("2 з 4");
  await banner.getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.locator("h1")).toBeFocused();
  await openCourse(page);
  await page.getByRole("button", { name: "Продовжити курс" }).click();
  await expect(page.getByTestId("course-step-phrases")).toContainText("зроблено 1 з 4");
  await expect(page.getByTestId("course-go")).toContainText("Далі: прочитай");                  // one card is not a finished step
  await page.getByTestId("course-step-phrases").click();
  await expect(page.locator(".eyebrow")).toContainText("2 з 4");
  await page.goBack();                                                                            // the phone's Back: to the unit too
  await expect(page.getByTestId("course-step-phrases")).toBeVisible();

  // Stopping keeps the place; the four skills lead Home again; continuing goes on from there.
  await page.getByRole("button", { name: "До курсу" }).click();
  await expect(page.getByTestId("course-next")).toContainText("зроблено кроків: 0 з 6");
  await page.getByRole("button", { name: "Зупинити курс" }).click();
  await expect(page.getByTestId("course-start")).toContainText("Твоє місце збережено: Я і моє життя · B1.");
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(today).toContainText("Потренуй");
  await page.getByRole("button", { name: "Змінити мету" }).click();
  await page.getByRole("radio", { name: /^Курс за темами/ }).check();
  await page.getByRole("button", { name: "Зберегти" }).click();
  await expect(today).toContainText("Курс · Я і моє життя · B1.");
});

test("AC-03 every step of a unit opens its own task, names the step and comes back to the unit — at each of the five stages", async ({ page }) => {
  await openCourse(page);
  const kinds = { reading: "прочитай", listening: "послухай", phrases: "фрази теми", form: "граматика", speaking: "скажи", writing: "напиши" } as const;
  for (const id of ["course-a13-housing", "course-a22-services", "course-b1-housing", "course-b1plus-work", "course-b21-health"]) {
    await openUnit(page, id);
    for (const [i, s] of unitOf(id).steps.entries()) {
      await page.getByTestId(`course-step-${s.kind}`).click();
      await expect(page.getByTestId("course-banner")).toContainText(`Крок ${i + 1} з 6: ${kinds[s.kind as keyof typeof kinds]}.`);
      await expect(page.locator("main h1")).toBeVisible();
      await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
      await expect(page.getByTestId(`course-step-${s.kind}`)).toBeVisible();
    }
    await page.getByRole("button", { name: "До курсу" }).click();
  }
  await expect(page.getByTestId("course-stage-b1plus")).toHaveAttribute("open", "");              // the list is left as it was
});

test("LEARN-02 regular return: a finished unit comes back seven days later with a new situation of the same place, first on Home; done, it leaves the way to the next unit", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-01T10:00:00") });
  await openCourse(page);
  await page.getByRole("radio", { name: /^B1 —/ }).check();
  await page.getByRole("button", { name: "Почати курс" }).click();
  await page.getByTestId("course-step-phrases").click();
  await answerCard(page, "vietän vapaa-aikaa metsässä");                                         // a first real save creates the record
  await finish(page, "course-b1-identity", "2026-12-01");
  await page.goto("./");
  await expect(page.locator(".today")).toContainText("Курс · Житло та побут · B1.");               // the unit is finished: the next one leads
  await openTile(page, "nav-course");
  await expect(page.getByTestId("course-b1-identity")).toContainText("пройдено · нова ситуація — через 7 днів");
  await page.getByTestId("course-b1-identity").click();
  await expect(page.getByTestId("course-unit-done")).toContainText("Блок пройдено. Тема повернеться новою ситуацією через 7 днів (08.12.2026).");
  await expect(page.getByTestId("course-go")).toHaveText("Наступний блок: Житло та побут · B1");
  expect(await serious(page)).toEqual([]);
  // A finished form set opens its examples and rule again, and still leads back to the unit.
  await page.getByTestId("course-step-form").click();
  await page.locator(".panel").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-unit-done")).toBeVisible();
  await expect(page.getByTestId("course-step-form")).toContainText("зроблено");

  await page.clock.setFixedTime(new Date("2026-12-08T09:00:00"));
  await page.goto("./");
  // The week-old checks come first (a delayed check, the unit's form on new sentences), then the unit's new situation.
  const rest = page.locator(".today-rest li");
  await expect(rest).toHaveCount(2);
  await expect(rest.nth(0)).toContainText("Перевір на нових реченнях, без правила");
  await expect(rest.nth(1)).toContainText("Курс · Я і моє життя · B1: нова ситуація.");
  await rest.nth(1).getByRole("button").click();
  await expect(page.getByTestId("course-banner")).toContainText("Нова ситуація після блоку.");
  await answerCard(page, "Anteeksi, en ymmärtänyt. Voitko toistaa?");
  await page.locator(".panel").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-return")).toContainText("зроблено");
  await expect(page.getByTestId("course-go")).toHaveText("Наступний блок: Житло та побут · B1");
});

test("Home names the recording the button opens, also when the step has a second one (a story read aloud)", async ({ page }) => {
  await openCourse(page);
  await page.getByRole("radio", { name: /^B1 —/ }).check();
  await page.getByRole("button", { name: "Почати курс" }).click();
  await page.getByTestId("course-step-phrases").click();
  await answerCard(page, "vietän vapaa-aikaa metsässä");
  await finish(page, "course-b1-identity", "2026-12-01", ["reading"]);
  await page.goto("./");
  await expect(page.locator(".today")).toContainText("Курс · Я і моє життя · B1. Послухай:");
  const title = (await page.locator(".today [lang=fi]").first().innerText()).trim();
  await page.locator(".today").getByRole("button", { name: /^Курс · Я і моє життя/ }).click();        // opens the recording itself
  await expect(page.getByRole("heading", { level: 1, name: "Про що, на твою думку, буде запис?" })).toBeVisible();
  await expect(page.locator("main").getByText(title, { exact: true }).first()).toBeVisible();   // Home and the task call it the same
});

test("a B1+ course recording plays, asks its four questions before the text and is counted when the result is saved; the step then goes on to the story read aloud", async ({ page }) => {
  await openCourse(page);
  await openUnit(page, "course-b1plus-identity");
  await page.getByTestId("course-step-listening").click();
  const lesson = lessons.lessons.find(l => l.id === "b1plus-nimi")!;
  await expect(page.locator("main")).not.toContainText(lesson.segments_fi[0]!);                    // sound first
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  const audio = page.locator("audio").first();
  await audio.evaluate((a: HTMLAudioElement) => { a.muted = true; return a.play(); });
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.duration)).toBeCloseTo(lesson.duration_seconds, 0);
  await page.getByRole("button", { name: "До питань" }).click();
  for (const [i, q] of lesson.questions.entries()) {
    await expect(page.getByText(`Питання ${i + 1} з 4`)).toBeVisible();
    await page.getByLabel(q.options_fi[q.correct_index]!, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.getByRole("button", { name: "Назад до блоку" }).last().click();
  await expect(page.getByTestId("course-step-listening")).toContainText("зроблено 1 з 3");
  await page.getByTestId("course-step-listening").click();
  await expect(page.locator("main").getByText("Hyrisen kuin moottori").first()).toBeVisible();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await expect(page.getByText(/живий голос, повільне читання/)).toBeVisible();
});

test("RANGE-02 a unit adapts to the first answers: after a text that went badly it offers one more of the same kind, an easier one, beside the way on; Home and the plan say why; the extra done or passed by, the unit goes on, and after a good text it goes straight on", async ({ page }) => {
  const text = (id: string) => (library as unknown as { items: { id: string; title_fi: string; questions: { options_fi?: string[]; correct_index?: number }[] }[] }).items.find(t => t.id === id)!;
  /** Reads the open text to its saved end; every choice right, or every choice wrong. */
  const read = async (id: string, right: boolean) => {
    await page.getByRole("textbox").fill("Teksti kertoo arjesta.");
    await page.getByRole("button", { name: "Відповісти" }).click();
    for (const q of text(id).questions.filter(x => x.options_fi)) {
      await page.getByLabel(q.options_fi![(q.correct_index! + (right ? 0 : 1)) % 3]!, { exact: true }).check();
      await page.getByRole("button", { name: "Відповісти" }).click();
    }
    await page.getByRole("button", { name: "Те саме за змістом" }).click();
    await page.getByRole("button", { name: "Далі: написати" }).click();
    await page.getByRole("textbox").fill("Hei! Kerron sinulle, miten meillä menee tällä viikolla.");
    await page.getByRole("button", { name: "Зберегти й завершити" }).click();
    await expect(page.getByText(/Збережено на цьому пристрої/)).toBeVisible();
    await page.getByRole("button", { name: "Назад до блоку" }).last().click();
    await expect(page.locator("h1")).toBeFocused();
  };
  await openCourse(page);
  await page.getByTestId("course-start").getByRole("radio", { name: /^B1 —/ }).check();
  await page.getByTestId("course-start").getByRole("button", { name: "Почати курс" }).click();
  await expect(page.getByTestId("course-more")).toHaveCount(0);
  await page.getByTestId("course-go").click();
  await read("lib-b11-kaksi-kielta", false);

  const offer = page.getByTestId("course-more");
  await expect(offer).toHaveText("Читання: з першого разу правильно 0 з 2. Візьми ще одне на те саме, трохи легше, або одразу йди далі.");
  await expect(page.getByTestId("course-step-reading")).toContainText("зроблено · з першого разу правильно 0 з 2 · можна ще раз");
  await expect(page.getByTestId("course-go")).toContainText("Ще одне на те саме:");
  await expect(page.getByTestId("course-on")).toContainText("Далі: послухай");
  const extra = (await page.getByTestId("course-go").innerText()).split(": ")[1]!.trim();
  expect(await page.locator("main").innerText()).not.toMatch(/\d\s*%|бал/);
  expect(await serious(page)).toEqual([]);

  // Home and the plan lead to the same extra task and say why.
  await page.getByRole("button", { name: "На головну" }).click();
  await expect(page.locator(".today")).toContainText(`Ще одне на те саме: ${extra}`);
  await expect(page.locator(".today")).toContainText("Чому це: у попередньому завданні цієї теми з першого разу правильно 0 з 2.");
  await page.getByRole("group", { name: "Або склади план заняття:" }).getByRole("button", { name: "20 хв" }).click();
  await expect(page.locator("[data-testid=plan-block]").first()).toContainText(extra);
  await expect(page.locator("[data-testid=plan-block]").first()).toContainText("Чому: ще одне на те саме");

  // The way on is never closed: it opens the next step. Then the extra itself, which names what it is.
  await openCourse(page);
  await page.getByRole("button", { name: "Продовжити курс" }).click();
  await page.getByTestId("course-on").click();
  await expect(page.getByTestId("course-banner")).toContainText("Крок 2 з 6: послухай.");
  await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
  await page.getByTestId("course-go").click();
  await expect(page.getByTestId("course-banner")).toContainText("Ще одне на те саме.");
  const id = (library as unknown as { items: { id: string; title_fi: string }[] }).items.find(t => t.title_fi === extra)!.id;
  await read(id, false);                                                                          // one extra, not a second
  await expect(page.getByTestId("course-more")).toHaveCount(0);
  await expect(page.getByTestId("course-go")).toContainText("Далі: послухай");

  // A text that went well: straight on.
  await page.getByRole("button", { name: "До курсу" }).click();
  await expect(page.getByTestId("course-next")).toContainText("зроблено кроків: 1 з 6");          // the extra is no step of the unit
  await openUnit(page, "course-b1-housing");
  await page.getByTestId("course-step-reading").click();
  await read("lib-b11-muuttaessa", true);
  await expect(page.getByTestId("course-more")).toHaveCount(0);
  await expect(page.getByTestId("course-step-reading")).toContainText("з першого разу правильно 2 з 2");
});

test("RANGE-02 after a grammar set that went badly the unit offers a sentence of the same form; it opens as the course's own task and leads back to the unit", async ({ page }) => {
  await openCourse(page);
  await page.getByTestId("course-start").getByRole("radio", { name: /^A1\.3/ }).check();
  await page.getByTestId("course-start").getByRole("button", { name: "Почати курс" }).click();
  await page.getByTestId("course-step-phrases").click();                                           // a first saved task: the learner's record exists
  await answerCard(page, "asun kerrostalossa");
  await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-more")).toHaveCount(0);                                    // phrases have no key: nothing to add
  await page.evaluate(() => new Promise<void>((done, fail) => {                                    // the record that set saves: two meanings of six, the own form wrong
    const req = indexedDB.open("hospodar-yki:web:v1");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
      get.onsuccess = () => { try {
        const row = get.result, at = new Date().toISOString(), id = "si-kuka-puhuu";
        row.state.cards[id] = { stage: 1, due: "2099-01-01", reviews: 1, failures: 1, lastCorrect: false, lastReviewed: at };
        row.state.attempts.unshift({ taskId: id, grammarTag: "si run c:2/6 ear:1", firstAnswer: "x", firstCorrect: false, finalCorrect: false, transfer: "x", completedAt: at });
        if (store.keyPath === null) store.put(row, "current"); else store.put(row);
        } catch (e) { fail(e); }
      };
      tx.oncomplete = () => { req.result.close(); done(); };
      tx.onerror = () => fail(tx.error);
    };
  }));
  await page.goto("./");
  await expect(page.locator(".today")).toContainText("Ще одне на те саме: дієслова 1-го типу");
  await openCourse(page);
  await page.getByRole("button", { name: "Продовжити курс" }).click();
  await expect(page.getByTestId("course-more")).toHaveText("Граматика: з першого разу правильно 2 з 7. Візьми ще одне на те саме або одразу йди далі.");
  await page.getByTestId("course-go").click();
  await expect(page.getByTestId("course-banner")).toContainText("Ще одне на те саме.");
  await expect(page.locator(".eyebrow")).toContainText("Курс за темами · граматика");
  await expect(page.locator("main")).toContainText("asua");
  await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-on")).toBeVisible();
});

test("RANGE-02 after a recording that went badly the unit offers one more recording: its answers are saved one by one and are still one first go", async ({ page }) => {
  const lesson = lessons.lessons.find(l => l.id === "a21-tarja")!;
  await openCourse(page);
  await page.getByTestId("course-start").getByRole("radio", { name: /^A1\.3/ }).check();
  await page.getByTestId("course-start").getByRole("button", { name: "Почати курс" }).click();
  await page.getByTestId("course-step-listening").click();
  await page.getByRole("button", { name: "Пропустити й слухати" }).click();
  await page.locator("audio").evaluate(a => a.dispatchEvent(new Event("playing")));
  await page.getByRole("button", { name: "До питань" }).click();
  for (const [i, q] of lesson.questions.entries()) {
    await expect(page.getByText(`Питання ${i + 1} з ${lesson.questions.length}`)).toBeVisible();
    await page.getByLabel(q.options_fi[(q.correct_index + 1) % q.options_fi.length]!, { exact: true }).check();
    await page.getByRole("button", { name: "Відповісти" }).click();
  }
  await throughSecondListen(page);
  await page.getByRole("button", { name: "Зберегти результат" }).click();
  await expect(page.getByText(/Самостійні відповіді записано окремо/)).toBeVisible();
  await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-more")).toContainText(`Аудіювання: з першого разу правильно 0 з ${lesson.questions.length}.`);
  await page.getByTestId("course-go").click();
  await expect(page.getByTestId("course-banner")).toContainText("Ще одне на те саме.");
});

test("RANGE-02 a set about speaking in general that went badly is followed by six sentences on the same thing: own repair before the key, then the course goes on", async ({ page }) => {
  const unit = plan.items.find(u => u.steps.some(s => s.kind === "form" && s.ids.includes("ge-voi")))!, set = near.sets.find(s => s.after === "ge-voi")!;
  await openCourse(page);
  await page.getByTestId("course-start").getByRole("radio", { name: /^B2\.1/ }).check();
  await page.getByTestId("course-start").getByRole("button", { name: "Почати курс" }).click();
  await page.getByTestId("course-step-phrases").click();                                           // a first saved task: the learner's record exists
  await answerCard(page, "minun mielestäni");
  await page.evaluate(() => new Promise<void>((done, fail) => {
    const req = indexedDB.open("hospodar-yki:web:v1");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("learner", "readwrite"), store = tx.objectStore("learner"), get = store.get("current");
      get.onsuccess = () => { try {
        const row = get.result, at = new Date().toISOString(), id = "ge-voi";
        row.state.cards[id] = { stage: 1, due: "2099-01-01", reviews: 1, failures: 1, lastCorrect: false, lastReviewed: at };
        row.state.attempts.push({ taskId: id, grammarTag: "ge run w:2/6 o:1 n:2/3", firstAnswer: "x", firstCorrect: false, finalCorrect: false, transfer: "x", completedAt: at });
        if (store.keyPath === null) store.put(row, "current"); else store.put(row);
        } catch (e) { fail(e); }
      };
      tx.oncomplete = () => { req.result.close(); done(); };
      tx.onerror = () => fail(tx.error);
    };
  }));
  await openCourse(page);
  await openUnit(page, unit.id);
  await expect(page.getByTestId("course-more")).toContainText("з першого разу правильно 2 з 5");
  await page.getByTestId("course-go").click();
  await expect(page.getByTestId("course-banner")).toContainText("Ще одне на те саме.");
  await expect(page.locator("main")).toContainText("6 речень на те саме");
  expect(await serious(page)).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/near-start.png`, fullPage: true });
  for (const [n, item] of set.items.entries()) {
    await expect(page.getByRole("heading", { level: 1, name: `Речення ${n + 1} з 6` })).toBeVisible();
    const say = async (form: string) => { if (item.kind === "choose") await page.getByRole("radio", { name: form, exact: true }).check(); else await page.getByLabel(/Впиши потрібну форму/).fill(form); };
    if (n === 0) {
      await say(item.slips[0]!.fi);
      await page.getByRole("button", { name: "Перевірити", exact: true }).click();
      await expect(page.getByTestId("path-slip")).toHaveText(item.slips[0]!.uk);
      await expect(page.locator("main")).not.toContainText(item.why_uk);
      await say(item.answer_fi);
      await page.getByRole("button", { name: "Перевірити ще раз" }).click();
    } else {
      await say(item.answer_fi);
      await page.getByRole("button", { name: "Перевірити", exact: true }).click();
    }
    await expect(page.locator("main")).toContainText(item.why_uk);
    if (n < 5) await page.getByRole("button", { name: "Наступне речення" }).click();
  }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/near-last.png`, fullPage: true });
  await page.locator("main .actions .btn").first().click();
  await expect(page.getByTestId("path-done")).toContainText("Правильно з першої спроби: 5 з 6");
  expect(await serious(page)).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/near-done.png`, fullPage: true });
  await page.getByTestId("course-banner").getByRole("button", { name: "Назад до блоку" }).click();
  await expect(page.getByTestId("course-more")).toHaveCount(0);                                    // done once: not offered again
});
