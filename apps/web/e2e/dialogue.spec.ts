import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, openList, goOn, openTile } from "./fixtures";

const serious = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze())
  .violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")).map(v => v.id);
const A1 = "Hei! Onko tässä kielikahvila?";

test("IV-REQ-07 dialogue: learner replies first as speaker A; script line only after; answer before model; evidence cue after attempt; saved ungraded; the question stays beside the model while the learner compares", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await expect(page.getByText(A1)).toHaveCount(0);
  await expect(page.getByText("Kyllä on, tervetuloa!")).toHaveCount(0);
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Olen uusi täällä.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByText("Olen uusi täällä.")).toBeVisible();
  await expect(page.getByText(A1)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await expect(page.getByRole("button", { name: "Текстом" })).toHaveCount(0);       // the mode is chosen on the list, not inside a dialogue
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Далі" }).click();                       // to the interlocutor line
    await expect(page.locator("audio")).toHaveCount(0);                             // default «Текстом»: no recording, the line is text
    await page.getByRole("button", { name: "Далі" }).click();                       // to the learner's turn
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByText("Tavallisista asioista")).toBeVisible();
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Що ти зрозумів(ла)?" })).toBeVisible();
  await expect(page.locator(".learning-cue")).toHaveCount(0);
  await expect(page.getByText("Hän haluaa harjoitella puhumista.")).toHaveCount(0);
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await expect(page.getByText("Hän haluaa harjoitella puhumista.")).toBeVisible();
  // «means the same?» is judged against the question, so it stays above the learner's answer and the model
  await expect(page.getByTestId("dlg-q-compare")).toContainText("Питання 1 з 2 · Miksi Oksana tuli kielikahvilaan?");
  await expect(page.locator(".learning-cue")).toContainText("Haluaisin harjoitella puhumista");
  await expect(page.getByText("← тут це сказано")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await expect(page.getByRole("heading", { name: "Твоя ситуація" })).toBeVisible();
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Умова змінилася" })).toBeVisible();
  await page.getByLabel(/Що ти скажеш тепер/).fill("Anteeksi, minulla on kiire. Voimmeko jatkaa myöhemmin?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("2 без оцінки");
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) })).toContainText("2 без оцінки");
});

test("graduated task sequencing in a dialogue: after the dialogue is saved, the own role-play again with one more move per step; ungraded self-check, stoppable; stopping says exactly what was and was not saved", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  for (let i = 0; i < 4; i++) {
    if (i > 0) { await page.getByRole("button", { name: "Далі" }).click(); await page.getByRole("button", { name: "Далі" }).click(); }
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("button", { name: /Ускладнити/ })).toHaveCount(0);          // only after the dialogue is saved
  await page.getByLabel(/Що ти скажеш тепер/).fill("Anteeksi, minulla on kiire. Voimmeko jatkaa myöhemmin?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();

  await page.getByRole("button", { name: "Ускладнити (за бажанням)" }).click();
  const constraints = page.getByTestId("stepup-constraints").locator("li");
  await expect(constraints.first()).toContainText("причину");
  await page.getByLabel(/Твоя відповідь фінською/).fill("Hei, olen Oksana. Puhuisitko hitaammin, koska olen vasta aloittanut suomen.");
  await page.getByLabel("Частково").check();
  await page.getByRole("button", { name: "Зберегти крок" }).click();
  await expect(page.getByRole("heading", { name: "Ускладнення 2 з 3" })).toBeVisible();
  await expect(constraints.nth(1)).toContainText("Запитай партнера");
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твоя відповідь фінською/).fill("Hei! Mikä sinun nimesi on?");          // typed, never saved
  await page.getByRole("button", { name: "Досить на сьогодні" }).click();
  await expect(page.getByTestId("stepup-done")).toHaveText("Ускладнень пройдено: 1 з 3. Текст збережено без оцінки; перевіряв(ла) ти сам(а). Текст останнього кроку не збережено: «Зберегти крок» не натиснуто.");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("3 без оцінки");
});

test("Negotiation: partner asks to clarify → second wording before the script → confirm; reload keeps it; condition changes only after own role-play", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Soitto huoltoyhtiöön/ }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei, ikkunasta tulee kylmää ilmaa.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByText(/Співрозмовник не зрозумів/)).toHaveCount(0);                 // no clarification at the first turn
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Viime viikolla.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByText("Anteeksi, en saanut selvää. Voisitko toistaa hitaammin ja lyhyemmin?")).toBeVisible();
  await expect(page.getByText("Huomasin sen viime viikolla, kun ulkona kylmeni.")).toHaveCount(0);   // script hidden until the second wording
  await expect(page.getByRole("button", { name: "Далі" })).toHaveCount(0);
  await page.getByRole("button", { name: "Сказати інакше" }).click();
  await expect(page.getByRole("alert")).toContainText("Спершу напиши");
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/іншими словами або простіше/).fill("Huomasin ongelman seitsemän päivää sitten.");
  await page.getByRole("button", { name: "Сказати інакше" }).click();
  await expect(page.getByText("Huomasin sen viime viikolla, kun ulkona kylmeni.")).toBeVisible();
  await expect(page.getByText(/Твій другий варіант передає той самий зміст/)).toBeVisible();

  await page.getByRole("button", { name: "Зберегти та вийти" }).click();                     // durable: reload cannot skip the confirmation
  await expect(page.getByRole("heading", { name: "Що сьогодні робимо?" })).toBeVisible();
  await page.reload();
  await openTile(page, "nav-speaking"); await goOn(page);
  await expect(page.getByText(/Незавершений діалог відновлено/)).toBeVisible();
  await expect(page.getByText("Huomasin ongelman seitsemän päivää sitten.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Далі" })).toHaveCount(0);
  await page.getByRole("button", { name: "Частково" }).click();

  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  for (const q of [/Mikä asunnossa on vialla/, /Milloin huoltomies lopulta tulee/]) {
    await page.getByLabel(q).fill("Vastaus.");
    await page.getByRole("button", { name: "Відповісти" }).click();
    await page.getByRole("button", { name: "Те саме за змістом" }).click();
  }
  await expect(page.getByRole("heading", { name: "Твоя ситуація" })).toBeVisible();
  await expect(page.getByText(/Tilanne muuttuu/)).toHaveCount(0);                             // change is hidden before own role-play
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, korjaaja ei tullut eilen. Milloin hän tulee?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Умова змінилася" })).toBeVisible();
  await expect(page.getByText(/Tilanne muuttuu: toinen ehdottaa aikaa tai ratkaisua, joka ei sovi sinulle/)).toBeVisible();
  await expect(page.getByText("Hei, korjaaja ei tullut eilen. Milloin hän tulee?")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Що ти скажеш тепер/).fill("Valitettavasti se ei sovi, olen töissä. Kävisikö perjantai?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/повторення іншими словами, твої репліки у своїй ситуації і відповідь на змінену умову/)).toBeVisible();
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("3 без оцінки");
});

test("pre-task planning before the role-play: optional own plan with a repair move, hidden while replying, back after the reply", async ({ page }) => {
  const PLAN = "tavoite: esittäytyä; sanat: uusi, harjoitella; jos ei ymmärrä: puhu hitaammin";
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Olen uusi täällä.");
  await page.getByRole("button", { name: "Сказати" }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Далі" }).click();
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await expect(page.getByRole("heading", { name: "Твоя ситуація" })).toBeVisible();

  await page.getByRole("button", { name: "Спершу скласти план (за бажанням)" }).click();
  await expect(page.locator(".plan-frame li")).toHaveCount(3);
  await expect(page.locator(".plan-frame")).toContainText("якщо тебе не зрозуміють");
  await expect(page.getByLabel(/Твої репліки фінською/)).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твій план/).fill(PLAN);
  await page.getByRole("button", { name: "План готовий — говорити" }).click();
  await expect(page.getByTestId("dialogue-plan-hidden")).toBeVisible();                      // speak from memory
  await expect(page.getByText(PLAN)).toHaveCount(0);
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("heading", { name: "Умова змінилася" })).toBeVisible();
  await expect(page.getByTestId("dialogue-plan")).toContainText(PLAN);                       // back for self-comparison
  await expect(page.getByRole("button", { name: /скласти план/ })).toHaveCount(0);          // offered once, before the first reply
});

test("interlocutor ladder after a dialogue (pragmatic-speech-acts): the own role-play for a friend, a neighbour and an official; separate self-checks; replies side by side; ungraded; the note names the conversation, not a card", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  for (let i = 0; i < 4; i++) {
    if (i > 0) { await page.getByRole("button", { name: "Далі" }).click(); await page.getByRole("button", { name: "Далі" }).click(); }
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.getByRole("button", { name: /Різні співрозмовники/ })).toHaveCount(0);   // only after the dialogue is saved
  await page.getByLabel(/Що ти скажеш тепер/).fill("Anteeksi, minulla on kiire. Voimmeko jatkaa myöhemmin?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();

  await page.getByRole("button", { name: "Різні співрозмовники (за бажанням)" }).click();
  await expect(page.getByRole("heading", { name: "Співрозмовник 1 з 3: Друг або подруга" })).toBeVisible();
  await expect(page.getByText(/Ситуація та сама, що у твоїй розмові/)).toBeVisible();       // a dialogue has no «картка»
  await expect(page.getByText(/що в картці/)).toHaveCount(0);
  const reply = page.getByLabel(/Твоя відповідь фінською для цієї людини/);
  await reply.fill("Moi! Puhutko vähän hitaammin?");
  await page.getByLabel("Звертаєшся на «sinä»?").check();
  await page.getByRole("button", { name: "Зберегти й далі" }).click();
  await reply.fill("Hei! Anteeksi, voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Зберегти й далі" }).click();
  await reply.fill("Hyvää päivää. Voisitteko puhua hieman hitaammin? Kiitos.");
  await page.getByLabel(/Ввічлива форма/).check();
  expect(await serious(page)).toEqual([]);
  await page.getByRole("button", { name: "Зберегти й далі" }).click();
  const compare = page.getByTestId("register-compare");
  await expect(compare.locator("dd[lang=fi]")).toHaveCount(3);
  await expect(compare.getByRole("status")).toContainText("Збережено без оцінки: 3 з 3");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Говоріння$/ }) })).toContainText("5 без оцінки");
});

/** Finishes «Ensimmäinen kerta kielikahvilassa» through to the saved summary (skip-to-script path). */
async function finishCafeDialogue(page: import("@playwright/test").Page) {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  for (let i = 0; i < 4; i++) {
    if (i > 0) { await page.getByRole("button", { name: "Далі" }).click(); await page.getByRole("button", { name: "Далі" }).click(); }
    await page.getByRole("button", { name: "Пропустити й подивитися сценарій" }).click();
  }
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Miksi Oksana tuli/).fill("Hän haluaa puhua suomea.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Частково" }).click();
  await page.getByLabel(/Pitääkö ryhmään/).fill("Ei tarvitse.");
  await page.getByRole("button", { name: "Відповісти" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByLabel(/Твої репліки фінською/).fill("Hei, olen Oksana. Voisitko puhua vähän hitaammin?");
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByLabel(/Що ти скажеш тепер/).fill("Anteeksi, minulla on kiire. Voimmeko jatkaa myöhemmin?");
  await page.getByRole("button", { name: "Зберегти й завершити" }).click();
  await expect(page.getByText(/Збережено на цьому пристрої без оцінки/)).toBeVisible();
}

test("mediation after a dialogue (cefr-mediation-paraphrase): tell a friend who was not there, in Ukrainian, what was agreed; dialogue checks; the conversation on request; ungraded reading; the field names the listener and switching listeners keeps each text", async ({ page }) => {
  await finishCafeDialogue(page);
  const med = page.locator("section", { has: page.getByRole("heading", { name: "Розкажи комусь, про що була розмова" }) });
  await med.getByRole("button", { name: "Українською — другові, якого там не було" }).click();
  await expect(med.getByLabel("Хто з ким говорив і навіщо?")).toBeVisible();
  await expect(med.getByLabel("Про що домовилися?")).toBeVisible();
  await expect(med.locator("legend")).toContainText("Чи є це у твоїй розповіді?");          // one word for it: a story, not an «пояснення»
  await expect(med.locator(".transcript")).toBeHidden();                                 // the conversation only on request
  await med.locator("summary").click();
  await expect(med.locator(".transcript")).toContainText("Oksana");
  await med.getByRole("button", { name: "Зберегти розповідь" }).click();
  await expect(med.getByRole("alert")).toContainText("Спершу напиши");
  await med.getByLabel("Твоя розповідь українською — другові, якого там не було").fill("Оксана вперше прийшла в мовне кафе і попросила говорити повільніше.");
  await med.getByLabel("Хто з ким говорив і навіщо?").check();
  // choosing the other listener and coming back loses nothing; each listener has its own field
  await med.getByRole("button", { name: "Розповісти іншій людині" }).click();
  await med.getByRole("button", { name: "Простішою фінською — сусідові" }).click();
  await expect(med.getByLabel("Твоя розповідь фінською — сусідові, простіше, ніж у розмові")).toHaveValue("");
  await expect(med.getByLabel("Хто з ким говорив і навіщо?")).not.toBeChecked();
  await med.getByRole("button", { name: "Розповісти іншій людині" }).click();
  await med.getByRole("button", { name: "Українською — другові, якого там не було" }).click();
  await expect(med.getByLabel("Твоя розповідь українською — другові, якого там не було")).toHaveValue(/^Оксана вперше прийшла/);
  await expect(med.getByLabel("Хто з ким говорив і навіщо?")).toBeChecked();
  expect(await serious(page)).toEqual([]);
  await med.getByRole("button", { name: "Зберегти розповідь" }).click();
  await expect(page.getByTestId("mediation-done")).toContainText("без оцінки");
  await page.goto("./");
  await page.getByRole("button", { name: "Мій прогрес" }).click();
  await expect(page.getByTestId("skill-totals").locator("> li").filter({ has: page.locator("strong", { hasText: /^Читання$/ }) })).toContainText("3 без оцінки");   // 2 dialogue questions + the relay
});

test("task-based: before the first own word the learner sees who they are, whom they talk to and what they want; a goal for each own turn, never the Finnish line; no discard button before there is a draft", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await expect(page.getByTestId("dialogue-situation")).toContainText("Ти вперше в мовному кафе");
  await expect(page.getByTestId("dialogue-situation")).toContainText("Мета:");
  await expect(page.getByTestId("dialogue-goal")).toContainText("Привітайся, запитай, чи тут мовне кафе");
  await expect(page.getByLabel(/Твоя репліка фінською/)).toHaveAttribute("aria-describedby", "dlg-goal");
  await expect(page.getByText(A1)).toHaveCount(0);                                   // the goal is not the line
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toHaveCount(0);   // nothing to discard yet
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Onko tämä kielikahvila?");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByText(A1)).toBeVisible();
  // the label is Ukrainian in the Ukrainian face; the scenario line beside it is Finnish in the Finnish one
  const label = page.locator(".dialogue .script > .muted").first();
  await expect(label).toHaveText(/У сценарії:/);
  expect(await label.evaluate(e => [e.closest("[lang]")!.getAttribute("lang"), getComputedStyle(e).fontFamily])).toEqual(["uk", expect.stringMatching(/^"?Arsenal/)]);
  expect(await page.getByText(A1).evaluate(e => getComputedStyle(e).fontFamily)).toMatch(/^"?Finlandica/);
  await expect(page.getByTestId("dialogue-goal")).toHaveCount(0);                    // after the own reply: the script line instead
  await expect(page.getByTestId("dialogue-situation")).toBeVisible();
  await expect(page.getByRole("button", { name: "Відкинути чернетку" })).toBeVisible();
});

test("on a phone each new line of the conversation takes the focus where it is; the screen does not jump back to its heading at every turn", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  await page.getByRole("button", { name: /Ensimmäinen kerta kielikahvilassa/ }).click();
  await expect(page.getByRole("heading", { name: "Розмова" })).toBeFocused();
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei! Onko tämä kielikahvila?");
  await page.getByRole("button", { name: "Сказати" }).click();
  await page.getByRole("button", { name: "Далі" }).click();                             // the partner's line appears
  const newest = page.locator(".dialogue .line").last();
  await expect(newest).toBeFocused();
  await expect(newest).toContainText("Kyllä on, tervetuloa!");
  await expect(page.getByRole("heading", { name: "Розмова" })).not.toBeFocused();
  const top = await newest.evaluate(e => e.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(844);
});

test("dialogue by ear (comprehensible-input, task-based): «Текстом» is the default; «На слух» plays the partner's newest line as a recording without its text, names the one synthetic voice nobody listened to and starts nothing by itself; the line's text comes with the learner's own reply or on request; the partner's «I did not understand» is heard the same way; the learner's own lines are never voiced", async ({ page }) => {
  await page.goto("./");
  await openTile(page, "nav-speaking"); await openList(page, "dialogues");
  const asText = page.getByRole("button", { name: "Текстом" });
  const byEar = page.getByRole("button", { name: "На слух" });
  await expect(asText).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("dialogue-mode-note")).toHaveCount(0);                        // nothing to explain about reading
  await byEar.click();
  await expect(byEar).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("dialogue-mode-note")).toContainText("Голос синтетичний, один диктор на всі ролі; записи ніхто не прослуховував");
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: /Soitto huoltoyhtiöön/ }).click();
  await expect(page.getByTestId("dialogue-voice-note")).toContainText("записи ніхто не прослуховував");
  await expect(page.locator("audio")).toHaveCount(0);                                         // the learner speaks first: nothing to hear yet
  await page.getByLabel(/Твоя репліка фінською/).fill("Hei, ikkunasta tulee kylmää ilmaa.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.locator("audio")).toHaveCount(0);                                         // the own line's script is text, never a recording
  await page.getByRole("button", { name: "Далі" }).click();

  // The partner's line: a recording, no text.
  const heard = page.getByTestId("partner-by-ear");
  await expect(heard).toHaveCount(1);
  await expect(page.getByText("Kiitos ilmoituksesta.")).toHaveCount(0);
  const audio = heard.locator("audio");
  await expect(audio).toHaveAttribute("data-media-context", "library");
  expect(await audio.evaluate(e => { const a = e as HTMLAudioElement; return [a.paused, a.autoplay, a.preload, a.controls]; })).toEqual([true, false, "none", true]);
  const file = await page.request.get(await audio.evaluate(e => (e as HTMLAudioElement).src));
  expect(file.ok()).toBe(true);
  expect((await file.body()).subarray(0, 4).toString("latin1")).toBe("OggS");
  expect(await serious(page)).toEqual([]);

  await page.getByRole("button", { name: "Далі" }).click();                                   // the own turn: the line is still only heard
  await expect(page.getByText("Kiitos ilmoituksesta.")).toHaveCount(0);
  await expect(heard).toHaveCount(1);
  await page.getByLabel(/Твоя репліка фінською/).fill("Viime viikolla.");
  await page.getByRole("button", { name: "Сказати" }).click();
  await expect(page.getByText("Kiitos ilmoituksesta. Onko ongelma ollut kauan?")).toBeVisible();   // answered → its text

  // The partner did not understand: heard, not read — until asked for.
  await expect(heard).toHaveCount(1);
  await expect(heard).toContainText("Співрозмовник не зрозумів — послухай, що він каже");
  await expect(page.getByText(/Anteeksi, en saanut selvää/)).toHaveCount(0);
  await page.getByRole("button", { name: "Показати текст репліки" }).click();
  await expect(page.getByText("Anteeksi, en saanut selvää. Voisitko toistaa hitaammin ja lyhyemmin?")).toBeVisible();
  await expect(heard).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);    // the focus went to the line that came
  await page.getByLabel(/іншими словами або простіше/).fill("Huomasin ongelman seitsemän päivää sitten.");
  await page.getByRole("button", { name: "Сказати інакше" }).click();
  await page.getByRole("button", { name: "Те саме за змістом" }).click();
  await page.getByRole("button", { name: "Далі" }).click();

  // The next partner line by ear; its text on request, without answering.
  await expect(heard).toHaveCount(1);
  await expect(page.getByText(/Voimmeko lähettää huoltomiehen/)).toHaveCount(0);
  await page.getByRole("button", { name: "Показати текст репліки" }).click();
  await expect(page.getByText("Ymmärrän. Voimmeko lähettää huoltomiehen torstaina aamupäivällä?")).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});
