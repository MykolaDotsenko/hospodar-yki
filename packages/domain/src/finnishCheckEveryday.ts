/**
 * The first mistakes of «Розбір тексту»: the word left in its dictionary form where Finnish asks for an ending (odotan sinä,
 * menen bussi, olen koti), and a few sentences built the Ukrainian way (minä en ole auto, minä tarvitsen mennä). They run
 * before the other rules, so that a simple mistake gets the simple explanation. Same terms as in finnishCheckPatterns.ts.
 */
import type { Reading } from "./finnishLexicon.ts";
import { ends, every, finite, GOING, GOVERNS, INF1, INNER, LANGUAGE, lemmaIs, like, near, nominal, PERSON, set, some, TIME, TO_PERSON, WEEKDAY, type Kit } from "./finnishCheckBase.ts";

const OWNED = set("auto aika raha työ asunto puhelin tietokone ajokortti lippu passi pyörä koira kissa");
const VEHICLE = set("bussi juna metro raitiovaunu lentokone laiva taksi polkupyörä pyörä ratikka");
const ROOMS = set("sauna ostoskeskus supermarketti kellari keittiö kylpyhuone makuuhuone puutarha luokka baari kioski uimahalli marketti yökerho päivähoito");
const THING = set("huone asunto talo auto vuokra hinta kylpyhuone keittiö makuuhuone olohuone kaupunki kylä opettaja naapuri lääkäri puhelin tietokone kirja kurssi koira kissa kauppa ravintola matka takki sohva sänky parveke ikkuna ovi piha kokous kokki pomo hoitaja televisio jääkaappi pesukone hissi katto seinä lattia");
const HURTS = set("pää selkä kurkku jalka vatsa hammas käsi korva silmä polvi niska");
const FORMS: Readonly<Record<string, Readonly<Record<"par" | "all" | "abl" | "acc" | "ade" | "gen" | "own", string>>>> = {
  minä: { par: "minua", all: "minulle", abl: "minulta", acc: "minut", ade: "minulla", gen: "minun", own: "ni" }, sinä: { par: "sinua", all: "sinulle", abl: "sinulta", acc: "sinut", ade: "sinulla", gen: "sinun", own: "si" },
  hän: { par: "häntä", all: "hänelle", abl: "häneltä", acc: "hänet", ade: "hänellä", gen: "hänen", own: "nsa" }, me: { par: "meitä", all: "meille", abl: "meiltä", acc: "meidät", ade: "meillä", gen: "meidän", own: "mme" },
  te: { par: "teitä", all: "teille", abl: "teiltä", acc: "teidät", ade: "teillä", gen: "teidän", own: "nne" }, he: { par: "heitä", all: "heille", abl: "heiltä", acc: "heidät", ade: "heillä", gen: "heidän", own: "nsa" } };
const PERSON_OF: Readonly<Record<string, string>> = { minä: "sg1", sinä: "sg2", hän: "sg3", me: "pl1", te: "pl2", he: "pl3" };
const TO_WHOM: Readonly<Record<string, "all" | "abl">> = { soittaa: "all", vastata: "all", näyttää: "all", opettaa: "all", lainata: "all", ehdottaa: "all", suositella: "all" };
const DAYTIME: Readonly<Record<string, string>> = { aamu: "aamulla", ilta: "illalla", yö: "yöllä", päivä: "päivällä", iltapäivä: "iltapäivällä", aamupäivä: "aamupäivällä" };
const LAST: Readonly<Record<string, string>> = { viikko: "viikolla", vuosi: "vuonna", kuukausi: "kuussa", kesä: "kesänä", talvi: "talvena", syksy: "syksynä", kevät: "keväänä", viikonloppu: "viikonloppuna", yö: "yönä" };
const PERSONAL = /(sg1|sg2|pl1|pl2)$/;
const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const bare = (r: Reading) => r.tag === "sg.nom" && !r.poss;

export function everyday(kit: Kit, i: number): void {
  const { t, lex, put, recast, phrase, turn, inCase, alone, next, seg, conj, onto, place } = kit;
  const k = t[i]!, n = t[i + 1], p = t[i - 1], [from] = seg(i), before = t.slice(from, i);
  const me = FORMS[k.low], own = every(k, verbish) || kit.acts(i) || k.first && k.low === "tulen" ? k.r.find(r => finite(r) && PERSONAL.test(r.tag)) : undefined, acts = (x: typeof n) => every(x, verbish) && some(x, r => finite(r) && PERSONAL.test(r.tag));
  /* minä en ole auto → minulla ei ole autoa */
  if (own?.cls === "neg" && near(k, n) && n!.low === "ole") { const x = t[next(i + 1)]; if (every(x, r => OWNED.has(r.lemma) && bare(r) || r.cls === "word") && some(x, bare) && (ends(x) || /^(ja|eikä|mutta|koska|enkä)$/.test(t[t.indexOf(x!) + 1]?.low ?? ""))) {
    const who = Object.keys(PERSON_OF).find(w => PERSON_OF[w] === own.tag.split(".")[1])!, a = p && p.low === who ? p : k;
    put("have", "form", a, x!, `${like(a.text, FORMS[who]!.ade)} ei ole ${recast(x!, "sg.par")}`, x!.r.find(bare)!.lemma);
  } }
  /* minulla ei ole aika */
  if (k.low === "ole" && p?.low === "ei" && /^(minulla|sinulla|hänellä|meillä|teillä|heillä)$/.test(t[i - 2]?.low ?? "") && n?.low === "aika" && near(k, n) && (ends(n) || some(t[i + 2], r => r.tag === "inf1"))) put("none", "form", n, n, "aikaa", "aika");
  /* minä olen kipeä pää → minulla on pää kipeä */
  if (own?.lemma === "olla" && near(k, n) && n!.low === "kipeä" && every(t[i + 2], r => HURTS.has(r.lemma) && bare(r)) && ends(t[i + 2])) {
    const who = Object.keys(PERSON_OF).find(w => PERSON_OF[w] === own.tag.split(".")[1])!, a = p && p.low === who ? p : k;
    put("have", "form", a, t[i + 2]!, `${like(a.text, FORMS[who]!.ade)} ${own.tag.startsWith("past") ? "oli" : "on"} ${t[i + 2]!.text} kipeä`, t[i + 2]!.r[0]!.lemma);
  }
  /* minä tarvitsen mennä → minun täytyy mennä */
  if (/^(tarvitsen|tarvitsemme|tarvitset)$/.test(k.low) && near(k, n) && every(n, r => r.cls === "verb") && some(n, r => r.tag === "inf1" || r.tag === own?.tag)) {
    const who = { n: "minä", e: "me", t: "sinä" }[k.low.at(-1) as "n"]!, a = p && p.low === who ? p : k;
    put("necessity", "form", a, n!, `${like(a.text, FORMS[who]!.gen)} täytyy ${conj(n!.r[0]!.lemma, "inf1")}`, "täytyä");
  }
  /* voinko minä tulen → voinko minä tulla */
  if (some(k, r => INF1.has(r.lemma) && finite(r) && /^k[oö]/.test(r.clitic ?? "")) && FORMS[n?.low ?? ""] && near(k, n) && near(n, t[i + 2]) && some(t[i + 2], r => finite(r) && r.tag.endsWith(PERSON_OF[n!.low]!)) && !some(t[i + 2], r => r.tag === "inf1")) { const v = t[i + 2]!; put("infinitive", "form", v, v, conj(v.r.find(r => finite(r) && r.tag.endsWith(PERSON_OF[n!.low]!))!.lemma, "inf1"), k.r[0]!.lemma); }
  /* odotan sinä, voitko auttaa minä, lähetän sinä kuva: the person after the verb is not the one who acts (in «hotellin voin varata minä» it is) */
  if (me && p && near(p, k) && !(near(k, n) && some(n, r => finite(r) && r.tag.endsWith(PERSON_OF[k.low]!)) && !some(n, nominal) && n!.low !== "lisää") && !/^(itse|kanssa|ja)$/.test(n?.low ?? "")) {
    const inf = p.r.find(r => r.tag === "inf1"), f = every(p, verbish) ? p.r.find(r => r.cls === "verb" && finite(r) && PERSONAL.test(r.tag) && !r.clitic) : undefined, v = f && f.tag.split(".")[1] !== PERSON_OF[k.low] ? f : inf && every(p, verbish) && t.slice(from, i - 1).some(acts) && !t.slice(from, i - 1).some(x => some(x, r => finite(r) && r.tag.endsWith(PERSON_OF[k.low]!))) ? inf : undefined;
    if (v && !/^(olla|tulla|voida|haluta|luulla|sanoa|tietää|uskoa|toivoa)$/.test(v.lemma)) {
      const g = GOVERNS[v.lemma]?.[1], case_ = TO_PERSON[v.lemma]?.[1] ?? TO_WHOM[v.lemma] ?? g;
      const fix = case_ === "ela" ? lex.inflect(k.low, "sg.ela", "pron")[0] : me[(case_ === "all" || case_ === "abl" || case_ === "par" ? case_ : "acc")];
      if (!case_ || /^(all|abl|par|ela)$/.test(case_)) put(case_ === "all" || case_ === "abl" ? "tell" : case_ ? "government" : "object", "form", k, k, fix, v.lemma);
      if (case_ === "all" && near(k, n)) { const q = phrase(i + 1); if (q && q.tags.every(x => x === "sg.nom") && q.head.every(r => r.cls === "noun" && !r.poss && !TIME.has(r.lemma)) && alone(q)) put("object", "form", t[q.a]!, t[q.b]!, turn(q, "gen"), q.head[0]!.lemma); }
    }
  }
  if (k.low === "ilman" && near(k, n) && FORMS[n!.low]) put("before", "form", n!, n!, FORMS[n!.low]!.par, "ilman");
  /* puhun suomi */
  if (own && /^(puhua|osata|ymmärtää|oppia)$/.test(own.lemma) && near(k, n)) { const x = t[next(i)]; if (every(x, r => LANGUAGE.has(r.lemma) && bare(r)) && !lemmaIs(t[t.indexOf(x!) + 1], set("kieli"))) put("language", "form", x!, x!, recast(x!, "sg.par"), own.lemma); }
  /* tulen koti, olen koti, olen töihin; lapset ovat koulu; olen ollut Suomi viisi vuotta */
  const who = own ?? (before.some(x => FORMS[x.low] || some(x, r => PERSON.has(r.lemma) && r.tag.endsWith("nom"))) ? k.r.find(r => finite(r) && r.cls === "verb") : undefined);
  if (who && near(k, n) && t[next(i)]) {
    let j = next(i); if (who.lemma === "olla" && t[j]?.low === "ollut" || t[j]?.low === "olleet") j = next(j);
    const x = t[j] ?? n!, stop = ends(x) || /^(ja|mutta|koska|kun|sitten|kello|klo)$/.test(t[j + 1]?.low ?? "") || some(t[j + 1], r => TIME.has(r.lemma) || WEEKDAY.has(r.lemma) || r.cls === "num" || r.cls === "word");
    if (x.low === "koti" && stop) { if (who.lemma === "tulla" || GOING.has(who.lemma)) put("where-to", "form", x, x, "kotiin", "koti"); else if (who.lemma === "olla") put("where", "form", x, x, "kotona", "koti"); }
    if (who.lemma === "olla" && stop) {
      if (/^(töihin|kouluun|kotiin|kauppaan|sairaalaan|kirjastoon|työhön)$/.test(x.low)) put("where", "form", x, x, x.low === "kotiin" ? "kotona" : recast(x, x.r[0]!.tag.replace("ill", "ine")), x.r[0]!.lemma);
      else if (!before.some(y => y.low === "kotoisin") && !/^kotoisin$/.test(n!.low) && every(x, r => bare(r) && place(r) && !/^(suomi|ruotsi|talo|asunto|maa|matka|kurssi|loma|lounas|lääkäri|hammaslääkäri)$/.test(x.cap ? "" : r.lemma)) && (every(x, r => INNER.has(r.lemma) || lex.names.has(r.lemma)))) put("where", "form", x, x, recast(x, onto(x.r[0]!.lemma) ? "sg.ade" : "sg.ine"), x.r[0]!.lemma);
    }
    if ((GOING.has(who.lemma) || who.lemma === "tulla") && every(n, bare)) {
      if (every(n, r => VEHICLE.has(r.lemma))) put("travel", "form", n!, n!, recast(n!, "sg.ade"), n!.r[0]!.lemma);
      else if (every(n, r => ROOMS.has(r.lemma)) && stop) put("where-to", "form", n!, n!, recast(n!, "sg.ill"), n!.r[0]!.lemma);
    }
  }
  /* kaikki ihminen tietää */
  if (k.low === "kaikki" && near(k, n) && every(n, r => PERSON.has(r.lemma) || /^(ihminen|asukas|oppilas|opiskelija|työntekijä|suomalainen)$/.test(r.lemma)) && some(n, bare) && near(n, t[i + 2]) && every(t[i + 2], verbish)) { const v = t[i + 2]!.r.find(r => finite(r) && r.tag.endsWith("sg3")); if (v) put("these", "form", n!, t[i + 2]!, `${recast(n!, "pl.nom")} ${conj(v.lemma, v.tag.replace("sg3", "pl3"))}`, n!.r[0]!.lemma); }
  /* huone on kylmää: one whole thing is kylmä */
  if (/^(on|oli)$/.test(k.low) && p && near(p, k) && every(p, r => THING.has(r.lemma) && r.tag === "sg.nom")) { const x = t[next(i)]; if (every(x, r => r.cls === "adj" && r.tag === "sg.par") && (ends(x) || /^(ja|mutta|koska)$/.test(t[t.indexOf(x!) + 1]?.low ?? ""))) put("predicate", "form", x!, x!, recast(x!, "sg.nom"), p.r[0]!.lemma); }
  /* kiitos sinun viesti → kiitos viestistäsi */
  if (k.low === "kiitos" && near(k, n) && near(n, t[i + 2])) { const w = Object.values(FORMS).find(x => x.gen === n!.low), x = t[i + 2]!; const r = x.r.find(y => y.cls === "noun" && /^(sg|pl)\.(nom|gen|par|ela)$/.test(y.tag) && !y.poss); if (w && r && every(x, y => y === r || y.cls === "noun" && !y.poss || verbish(y))) put("government", "form", n!, x, lex.possessed1(r.lemma, `${r.tag.slice(0, 2)}.ela`, w.own), "kiitos"); }
  /* ennen työ käyn, jälkeen työ olen */
  if (k.low === "ennen" && near(k, n) && near(n, t[i + 2]) && every(n, r => r.cls === "noun" && bare(r)) && acts(t[i + 2]) && !some(t[i + 2], r => /pass/.test(r.tag))) put("before", "form", n!, n!, recast(n!, "sg.par"), "ennen");
  if (k.low === "jälkeen" && i === from && near(k, n)) { const q = phrase(i + 1); if (q && inCase(q, "nom gen par") && q.head.every(r => r.cls === "noun" && !r.poss) && near(t[q.b], t[q.b + 1]) && (acts(t[q.b + 1]) || FORMS[t[q.b + 1]!.low])) { const g = turn(q, "gen"); if (g) put("adposition-order", "form", k, t[q.b]!, `${like(k.text, g)} jälkeen`, "jälkeen"); } }
  /* viime viikko olin, maanantai menen, kello kymmenen aamu */
  if (/^(viime|ensi)$/.test(k.low) && n && LAST[n.low] && near(n, t[i + 2]) && acts(t[i + 2])) put("last-week", "form", n, n, LAST[n.low], n.low);
  if (every(k, r => WEEKDAY.has(r.lemma) && r.tag === "sg.nom") && near(k, n) && acts(n) && !/^(joka|ensi|viime|on|oli)$/.test(p?.low ?? "")) put("when", "form", k, k, recast(k, "sg.ess"), k.low);
  if (DAYTIME[k.low] && p && near(p, k) && (/^\d{1,2}([.:]\d\d)?$/.test(p.text) || some(p, r => r.cls === "num")) && /^(kello|klo)$/.test(t[i - 2]?.low ?? "")) put("when", "form", k, k, DAYTIME[k.low], k.low);
}
