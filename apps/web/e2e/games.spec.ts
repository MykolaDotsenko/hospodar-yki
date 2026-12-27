import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { cafeLine, kitchenModel, puzzleSolutions, type CafeTask, type CourierTrip, type Puzzle, type Riddle, type RoomTask, type ToldWord } from "../../../packages/domain/src/index.ts";
import { expect, openTile, test, tileSays, type Page } from "./fixtures";

/**
 * «Ігри» (gamification, task-based, evidence-guided-listening, productive-paraphrasing; SENS-09, IV2-06, UIO-09, GAM-01): the
 * Finnish is the move itself. A courier walks where the words lead, things stand where they are asked to, clues and own
 * explanations are understood or not. No points, no timer, no streak, nothing locked, and all of it works without a picture.
 */
const read = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../learning/exercises/games/${f}`, import.meta.url), "utf8")) as T;
const { trips } = read<{ trips: CourierTrip[] }>("courier-v1.json"), { rooms } = read<{ rooms: RoomTask[] }>("room-v1.json"), { puzzles } = read<{ puzzles: Puzzle[] }>("who-is-who-v1.json");
interface FaceRow { id: string; kind: "find" | "ask"; title_uk: string; target: string; lines_fi?: string[]; model_fi?: string[] }
const { tasks: faces } = read<{ tasks: FaceRow[] }>("faces-v1.json"), { tasks: cafes } = read<{ tasks: CafeTask[] }>("cafe-v1.json");
const { riddles, words } = read<{ riddles: Riddle[]; words: ToldWord[] }>("words-told-v1.json");
const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const main = (page: Page) => page.locator("main");
type Kind = "find" | "ask" | "order" | "follow" | "guide" | "put" | "tell" | "puzzle" | "riddle" | "told";
async function openGames(page: Page) { await openTile(page, "nav-games"); await expect(heading(page, "Ігри")).toBeVisible(); }
async function openGame(page: Page, kind: Kind, id: string) {
  const group = page.getByTestId(`games-${kind}`);
  if (!await group.evaluate(d => (d as HTMLDetailsElement).open)) await group.locator("summary").first().click();
  await group.locator(`[data-opens="${id}"]`).click();
}
const row = (page: Page, id: string) => page.locator(`[data-opens="${id}"]`);
/** Both by keyboard: an SVG button must work without a pointer. */
async function take(page: Page, thing: string, spot: string) {
  await expect(page.locator("h1")).toBeFocused();                                          // a new step starts at its heading
  await page.locator(`[data-thing="${thing}"]`).focus();
  await page.keyboard.press("Enter");
  await page.locator(`[data-spot="${spot}"]`).focus();
  await page.keyboard.press(" ");
}
test.beforeEach(async ({ page }) => { await page.goto("./"); });

test("games: the list has everything open, no points and no timer; a window lights up for a task really done, and it is said in words (IV2-06, GAM-01)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await openGames(page);
  const all = trips.length + rooms.length + faces.length + cafes.length + puzzles.length + riddles.length + words.length;
  await expect(main(page)).toContainText(`Світяться вікна зроблених завдань: 0 з ${all}`);
  await expect(page.locator(".game-windows [data-lit]")).toHaveCount(0);
  for (const s of await page.locator("main details > summary").all()) await s.click();
  await expect(page.locator("main button.choice")).toHaveCount(all + 1);                                   // and the crossword
  await expect(page.locator("main button.choice:disabled")).toHaveCount(0);
  await expect(main(page)).not.toContainText(/очк|серія|рекорд|заблоковано/i);
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  const p = puzzles[0]!, key = puzzleSolutions(p)[0]!;
  await row(page, p.id).click();
  await expect(heading(page, p.title_uk)).toBeFocused();
  const people = p.groups[0]!.values_fi;
  for (const [who, name] of people.entries()) for (const [k, group] of p.groups.slice(1).entries()) await page.getByRole("group", { name }).getByRole("combobox", { name: group.name_fi, exact: true }).selectOption(String(key[k]![who]));
  await press(page, "Перевірити");
  await expect(heading(page, "Усе сходиться")).toBeFocused();
  await press(page, "До ігор");
  await expect(main(page)).toContainText(`Світяться вікна зроблених завдань: 1 з ${all}`);
  await expect(page.locator(".game-windows [data-lit]")).toHaveCount(1);
  await expect(row(page, p.id)).toContainText("зроблено");
});

test("games: the courier — the first house chosen is kept, a wrong one shows the text, the second try leads to the road and the key (evidence-guided-listening, prompted-self-repair)", async ({ page }) => {
  const t = trips.find(x => x.kind === "follow")!, wrong = t.town.places.find(p => p !== t.goal)!;
  await openGames(page);
  await openGame(page, "follow", t.id);
  await expect(heading(page, t.title_uk)).toBeFocused();
  await expect(main(page)).not.toContainText(t.lines_fi![0]!);                               // to be heard first
  await expect(page.getByRole("button", { name: "Це тут" })).toBeDisabled();
  await page.locator(`[data-place="${wrong}"]`).focus();
  await page.waitForTimeout(400);                                                            // the heading's late focus must not take a house from the keyboard
  await expect(page.locator(`[data-place="${wrong}"]`)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(`[data-place="${wrong}"]`)).toHaveAttribute("aria-pressed", "true");
  await press(page, "Це тут");
  await expect(main(page)).toContainText("Ні, не там");
  await expect(main(page)).toContainText(t.lines_fi![0]!);
  await expect(main(page)).not.toContainText(t.lines_uk![0]!);
  await page.reload();
  await openGames(page);
  await expect(page.getByTestId("games-lead")).toContainText("Не завершено");
  await press(page, "Продовжити");
  await expect(main(page)).toContainText("Незавершену гру відновлено");
  await expect(main(page)).toContainText("Ні, не там");
  await page.locator(`[data-place="${t.goal}"]`).click();
  await press(page, "Це тут");
  await expect(heading(page, "Ось куди вела дорога")).toBeFocused();
  await expect(main(page)).toContainText("З другого разу");
  await expect(main(page)).toContainText(t.lines_uk![0]!);
  await expect(page.locator(`[data-place="${t.goal}"]`)).toHaveAttribute("data-state", "goal");
  expect(await serious(page)).toEqual([]);
  await press(page, "До ігор");
  await expect(row(page, t.id)).toBeFocused();
  await row(page, t.id).click();                                                            // a second time is practice: the first answer stands
  await page.locator(`[data-place="${t.goal}"]`).click();
  await press(page, "Це тут");
  await expect(page.getByTestId("game-kept")).toContainText("у поступ пішла перша відповідь");
});

test("games: the courier walks by the learner's own words, asks back in Finnish, and what was not done stays in the field to be mended (task-based, prompted-self-repair)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const t = trips.find(x => x.kind === "guide")!, message = page.getByLabel("Поясни дорогу фінською");
  await openGames(page);
  await openGame(page, "guide", t.id);
  await expect(page.getByTestId("town")).toHaveAttribute("data-at", `${t.from.x},${t.from.y},${t.from.h}`);
  await press(page, "Надіслати");
  await expect(page.getByRole("alert")).toContainText("Спершу напиши повідомлення");
  await message.fill("Kävele yksi kortteli. Mene höpönlöpö!");
  await press(page, "Надіслати");
  await expect(page.getByTestId("game-reply")).toContainText("Anteeksi, mitä ”höpönlöpö” tarkoittaa?");
  await expect(page.getByTestId("town")).toHaveAttribute("data-at", `${t.from.x},${t.from.y - 1},${t.from.h}`);
  await expect(message).toHaveValue("Mene höpönlöpö!");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await press(page, "Почати спочатку");
  await expect(page.getByTestId("town")).toHaveAttribute("data-at", `${t.from.x},${t.from.y},${t.from.h}`);
  await message.fill(t.model_fi!.join(" "));
  await press(page, "Надіслати");
  await expect(heading(page, "Кур'єр на місці")).toBeFocused();
  await expect(page.getByTestId("game-result")).toContainText("Пройдено:");
  await expect(main(page)).toContainText("Можна й так");
  await expect(main(page)).toContainText("Збережено на цьому пристрої");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
});

test("games: the room — what is asked by ear is done by keyboard; a wrong place shows the words, then the place itself (evidence-guided-listening, contrast-uk-fi)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const t = rooms.find(x => x.kind === "put")!, steps = t.steps!, first = steps[0]!, taken = new Set([...Object.values(t.start), first.to]);
  const wrong = ["window-on", "door-front", "closet-on", "bed-under", "sofa-front"].find(s => !taken.has(s))!;
  await openGames(page);
  await openGame(page, "put", t.id);
  await expect(main(page)).not.toContainText(first.fi);
  for (const box of await page.locator(".thing").all()) { const b = (await box.boundingBox())!; expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(24); }
  await take(page, first.thing, wrong);
  await press(page, "Поставити");
  await expect(main(page)).toContainText("це інше");
  await expect(main(page)).toContainText(first.fi);
  await take(page, first.thing, wrong);
  await press(page, "Поставити");
  await expect(heading(page, "Ось як мало бути")).toBeFocused();
  await expect(page.locator(`[data-thing="${first.thing}"]`)).toHaveAttribute("data-at", first.to);
  await expect(main(page)).toContainText(first.uk);
  await press(page, "Далі");
  for (const s of steps.slice(1)) { await take(page, s.thing, s.to); await press(page, "Поставити"); }
  await expect(heading(page, "Усе на місці")).toBeFocused();
  await expect(main(page)).toContainText(`З першого разу: ${steps.length - 1} з ${steps.length}`);
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
});

test("games: the helper puts a thing exactly where the words say; what is left is told in words, and a new room is another one (task-based, contrast-uk-fi)", async ({ page }) => {
  const t = rooms.find(x => x.kind === "tell")!, target = t.target!, off = Object.keys(target).filter(k => t.start[k] !== target[k]);
  await openGames(page);
  await openGame(page, "tell", t.id);
  await expect(page.locator(".goal-way")).toHaveCount(off.length);
  await page.getByText("Що куди, словами").click();
  await expect(main(page).getByRole("listitem")).toHaveCount(off.length);
  await page.getByLabel("Напиши прохання фінською").fill("Laita kirja sängyn alle.");
  await press(page, "Попросити");
  await expect(page.locator('[data-thing="kirja"]')).toHaveAttribute("data-at", "bed-under");
  await expect(page.getByTestId("game-reply")).toContainText("Зроблено: книжка");
  await page.getByLabel("Напиши прохання фінською").fill(t.model_fi!.join(" "));
  await press(page, "Попросити");
  await expect(heading(page, "Усе на місці")).toBeFocused();
  await expect(page.getByTestId("game-result")).toContainText("не перепитував");
  expect(await serious(page)).toEqual([]);
  await press(page, "До ігор");
  const group = page.getByTestId("games-tell");
  await group.getByLabel("Нова кімната").selectOption({ label: "три речі" });
  const rooms_: string[] = [];
  for (let i = 0; i < 3; i++) {
    await group.getByRole("button", { name: "Почати нову" }).click();
    await expect(page.getByTestId("room")).toBeVisible();
    rooms_.push(await page.locator(".thing").evaluateAll(els => els.map(e => `${e.getAttribute("data-thing")}@${e.getAttribute("data-at")}`).join()));
    await page.reload();
    await openGames(page);
    await group.locator("summary").first().click();
  }
  expect(new Set(rooms_).size).toBeGreaterThan(1);
});

test("games: who is who — the check names the clue that does not fit, never the answer; an unfinished table comes back (task-based)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const p = puzzles.find(x => x.level === "B1") ?? puzzles.at(-1)!, key = puzzleSolutions(p)[0]!, people = p.groups[0]!.values_fi;
  const fill = async (rows: readonly (readonly number[])[]) => { for (const [who, name] of people.entries()) for (const [k, g] of p.groups.slice(1).entries()) await page.getByRole("group", { name }).getByRole("combobox", { name: g.name_fi, exact: true }).selectOption(String(rows[k]![who])); };
  await openGames(page);
  await openGame(page, "puzzle", p.id);
  await press(page, "Перевірити");
  await expect(page.getByRole("alert")).toContainText("Заповни всі поля");
  await fill(key.map((r, k) => k === 0 ? [r[1]!, r[0]!, ...r.slice(2)] : [...r]));
  await page.reload();
  await openGames(page);
  await press(page, "Продовжити");
  await press(page, "Перевірити");
  await expect(page.getByTestId("broken-clue")).toContainText("Не сходиться з підказкою");
  await expect(page.locator('[data-broken="yes"]')).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Перевірити" })).toBeDisabled();
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await fill(key);
  await press(page, "Перевірити");
  await expect(heading(page, "Усе сходиться")).toBeFocused();
  await expect(main(page)).toContainText(p.clues[0]!.uk);
  expect(await serious(page)).toEqual([]);
});

test("games: a riddle gives one clue at a time, and the word is shown only after the last (evidence-guided-listening)", async ({ page }) => {
  const r = riddles[0]!;
  await openGames(page);
  await openGame(page, "riddle", r.id);
  await expect(heading(page, "Підказка 1 з 3")).toBeFocused();
  await expect(main(page)).not.toContainText(r.clues[0]!.fi);
  await page.getByLabel(/Яке це слово/).fill("talo");
  await press(page, "Відповісти");
  await expect(heading(page, "Підказка 2 з 3")).toBeFocused();
  await press(page, "Показати текст");
  await expect(main(page)).toContainText(r.clues[1]!.fi);
  await expect(main(page)).not.toContainText(r.clues[2]!.fi);
  await press(page, "Ще підказка");
  await page.getByLabel(/Яке це слово/).fill(r.word_fi);
  await press(page, "Відповісти");
  await expect(page.locator("h1")).toHaveText(r.word_fi);
  await expect(main(page)).toContainText("Відгадано з третьої підказки");
  expect(await serious(page)).toEqual([]);
});

test("games: a word is explained without itself in any form, and three days later the own explanation is guessed without its word (productive-paraphrasing, spaced-retrieval)", async ({ page }) => {
  const w = words[0]!, own = page.getByLabel("Твоє пояснення");
  await openGames(page);
  await openGame(page, "told", w.id);
  await own.fill("Se on hyvä.");
  await press(page, "Готово");
  await expect(page.getByTestId("told-bad")).toContainText("Ще закоротко: слів 3");
  await own.fill(`${w.model_fi} Se on ${w.word_fi}.`);
  await press(page, "Готово");
  await expect(page.getByTestId("told-bad")).toContainText(w.word_fi);
  await own.fill(w.model_fi);
  await press(page, "Готово");
  await expect(main(page)).toContainText("За три дні покажемо твоє пояснення без слова");
  expect(await serious(page)).toEqual([]);
  await press(page, "До ігор");
  await expect(row(page, `${w.id}-back`)).toBeDisabled();
  await page.clock.setFixedTime(new Date(Date.now() + 3 * 86_400_000));
  await page.goto("./");
  await tileSays(page, "nav-games", "на сьогодні: 1");
  await openGames(page);
  await expect(page.getByTestId("games-lead")).toContainText("Відгадай власне пояснення");
  await press(page, "Грати");
  await expect(heading(page, "Що це було за слово?")).toBeFocused();
  await expect(main(page)).toContainText(w.model_fi);
  await page.getByLabel("Яке слово тут пояснено?").fill(w.word_fi);
  await press(page, "Відповісти");
  await expect(main(page)).toContainText("Відгадано: пояснення працює");
  await press(page, "До ігор");
  await expect(row(page, `${w.id}-back`)).toHaveCount(0);
});

test("games: find the person — the first choice is kept, a wrong one brings the words, the second try ends with everybody visible again (evidence-guided-listening, prompted-self-repair)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const t = faces.find(x => x.kind === "find")!, face = (name: string) => page.locator(`[data-face="${name}"]`);
  await openGames(page);
  await openGame(page, "find", t.id);
  await expect(heading(page, t.title_uk)).toBeFocused();
  await expect(main(page)).not.toContainText(t.lines_fi![0]!);
  await expect(page.getByRole("button", { name: "Це ця людина" })).toBeDisabled();
  const wrong = (await page.locator("[data-face]").evaluateAll(a => a.map(x => x.getAttribute("data-face")!))).find(n => n !== t.target)!;
  await face(wrong).getByRole("button").focus();
  await page.keyboard.press("Enter");
  await press(page, "Це ця людина");
  await expect(heading(page, t.title_uk)).toBeVisible();
  for (const fi of t.lines_fi!) await expect(main(page)).toContainText(fi);
  await expect(main(page)).not.toContainText(t.target + ".");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await face(t.target).getByRole("button").focus();
  await page.keyboard.press(" ");
  await press(page, "Це ця людина");
  await expect(heading(page, "Ось про кого мова")).toBeFocused();
  await expect(main(page)).toContainText("З другого разу");
  await expect(main(page)).toContainText("Збережено на цьому пристрої");
  expect(await serious(page)).toEqual([]);
});

test("games: whom do I mean — the learner's own questions take people away, an unclear one takes nobody and is asked back in Finnish, and a reload keeps it (information-gap-decisions, task-based)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const t = faces.find(x => x.kind === "ask")!, field = page.getByLabel(/Постав питання|Назви людину/), out = page.locator('[data-face][data-state="out"]');
  await openGames(page);
  await openGame(page, "ask", t.id);
  await field.fill("Onko hänellä sininen hattu?");
  await press(page, "Запитати");
  await expect(page.getByTestId("game-reply")).toContainText("Sitä en näe kuvasta.");
  await expect(out).toHaveCount(0);
  await expect(field).toHaveValue("Onko hänellä sininen hattu?");
  await field.fill(t.model_fi![0]!);
  await press(page, "Запитати");
  await expect(page.getByTestId("game-reply")).toContainText(/Kyllä\.|Ei\./);
  await expect(field).toHaveValue("");
  const gone = await out.count();
  expect(gone).toBeGreaterThan(0);
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await page.reload();
  await openGames(page);
  await openGame(page, "ask", t.id);
  await expect(out).toHaveCount(gone);
  for (const q of t.model_fi!.slice(1)) { await field.fill(q); await press(page, "Запитати"); await expect(field).toHaveValue(""); }
  await field.fill(`Onko se ${t.target}?`);
  await press(page, "Запитати");
  await expect(heading(page, `Це ${t.target}`)).toBeFocused();
  await expect(main(page)).toContainText("Збережено на цьому пристрої");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
});

test("games: the café — the order is not on the kitchen screen, the tray holds exactly what was said, and guests whose order is missing say it again (task-based, evidence-guided-listening, contrast-uk-fi)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const t = cafes[0]!, said = t.orders.map(o => cafeLine(o).fi), field = page.getByLabel("Скажи кухні, що і скільки");
  await openGames(page);
  await openGame(page, "order", t.id);
  await expect(heading(page, t.title_uk)).toBeFocused();
  await press(page, "На кухню");
  await expect(heading(page, "На кухні")).toBeFocused();
  for (const fi of said) await expect(main(page)).not.toContainText(fi);
  await expect(page.getByRole("button", { name: "Віднести гостям" })).toBeDisabled();
  await field.fill("kolme kahvi ja yksi höpönlöpö");
  await press(page, "Сказати");
  await expect(page.locator('[data-item="kahvi"]')).toHaveAttribute("data-count", "3");
  await expect(page.getByTestId("game-reply")).toContainText("Anteeksi, mitä ”höpönlöpö” tarkoittaa?");
  await expect(page.getByTestId("game-reply")).toContainText("kahvia");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
  await press(page, "Віднести гостям");
  await expect(heading(page, "Не все на місці")).toBeFocused();
  await expect(page.getByTestId("cafe-missed")).toContainText(said[0]!);
  await press(page, "Порожня таця");
  await field.fill(kitchenModel(t));
  await press(page, "Сказати");
  await press(page, "Віднести гостям");
  await expect(heading(page, "Тепер усе є")).toBeFocused();
  await expect(main(page)).toContainText("Збережено на цьому пристрої");
  expect(await fits(page)).toBe(true);
  expect(await serious(page)).toEqual([]);
});
