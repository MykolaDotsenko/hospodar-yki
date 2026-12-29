/**
 * Rules of «Розбір тексту» about the thing a verb acts on, for verbs and nouns in general and not for a short list of them:
 * ostin netistä käytetty sohva, en ymmärrä ohjeet, odotan sinun vastaus. They run after all the others, so they only add marks.
 * Added on 29.12.2026, when two new sets of learner texts showed that most of what the check missed was here
 * (first_run in packages/domain/test/fixtures/learner-errors-v1.json).
 */
import type { Reading } from "./finnishLexicon.ts";
import { every, finite, lemmaIs, near, nominal, set, some, ASKING, CONJ, HAS_OBJECT, MASS, MEASURE, MONTH, PARTITIVE_BEFORE, PERSON, POST, TIME, WEEKDAY, type Kit, type Tok } from "./finnishCheckBase.ts";

/** Verbs whose whole object is in the genitive when the deed is done: ostin auton. */
const WHOLE = set([...HAS_OBJECT].join(" ") + " järjestää lisätä nostaa viedä rakentaa asettaa ilmoittaa hyväksyä kutsua valmistaa suorittaa luoda saavuttaa toteuttaa heittää poistaa korvata kääntää merkitä huomata päättää laatia ylittää menettää kuljettaa ratkaista säilyttää selvittää nimetä kaataa liittää yhdistää julkaista kokea esittää siirtää jakaa kerätä ansaita tarkistaa luovuttaa peruuttaa keittää varastaa rikkoa pudottaa löytää keksiä kohdata pelastaa tallentaa maalata sammuttaa sytyttää purkaa pakata pukea riisua asentaa kiinnittää piirtää palkata hylätä periä jättää kirjata täydentää katkaista irrottaa noutaa toimittaa oppia koota ommella uudistaa lunastaa saattaa viettää suunnitella valita vastaanottaa skannata kopioida lähettää liimata määrätä grillata lämmittää säästää pilata hajottaa siivota tuulettaa imuroida katkaista kytkeä testata mitata punnita leventää lyhentää pidentää kaventaa värjätä kastella istuttaa kylvää nostaa kaivaa kattaa tiskata ripustaa neuloa parkkeerata pysäköidä remontoida perustaa keskeyttää huoltaa pyyhkiä imuroida silittää paistaa leikata syöttää");
/** Verbs whose object is always in the partitive, or nearly so: odotan bussia. */
export const PARTLY = set("odottaa odotella ehdottaa toivoa toivottaa pyytää ihmetellä rakastaa arvostaa suositella pelätä harrastaa kuunnella katsella vihata kaivata ajatella hävetä inhota ihailla kunnioittaa vastustaa kannattaa tukea puolustaa suojella valvoa miettiä pohtia harkita epäillä tarkoittaa korostaa edistää kehua kritisoida arvostella moittia syyttää kiittää onnitella tervehtiä lohduttaa halata suudella häiritä haitata ärsyttää juhlia harjoitella opiskella tavoitella etsiä vaatia sietää edellyttää seurata noudattaa koskettaa kokeilla maistaa tarkkailla tutkia pahoitella surra käyttää tarjoilla");
/** Of these the whole thing is said too: pyysin laskun, tutkin asian. */
const DONE_TOO = set("kuunnella katsella suositella käyttää noudattaa korostaa edistää kritisoida arvostella koskettaa onnitella etsiä pyytää vaatia tukea kokeilla tutkia seurata opiskella harjoitella maistaa edellyttää valvoa vastustaa halata suudella tervehtiä kiittää ajatella miettiä pohtia juhlia puolustaa");
/** The first of two verbs: haluan ostaa, pyydän teitä siirtämään. */
const CHAIN = set("voida haluta osata aikoa yrittää jaksaa ehtiä saada saattaa taitaa tahtoa uskaltaa viitsiä muistaa unohtaa luvata päättää alkaa pyytää mennä tulla lähteä käydä päästä joutua ruveta pystyä auttaa mahtaa suostua olla");
/** What is not counted: some of it is always in the partitive. */
export const STUFF = set([...MASS].join(" ") + " makkara sähkö kaasu polttoaine diesel lämpö valo pimeys tuuli sade hiekka multa lanta muovi metalli villa proteiini vitamiini rasva kuitu gluteeni laktoosi margariini jugurtti rahka piimä mehukeitto limonadi limu kaakao pasta makaroni perunamuusi muusi kasvisruoka pikaruoka saippua pesuaine alkoholi käteinen palkkatyö etätyö kotityö tietämys osaaminen kritiikki palaute rauha hiljaisuus turvallisuus onnellisuus terveys vapaus rakkaus ystävyys vastuu luottamus huomio hoito tuki neuvonta ohjaus väkivalta köyhyys työttömyys yksinäisyys kipu väsymys pelko liikunta urheilu kirjallisuus historia taide kulttuuri politiikka matematiikka fysiikka kemia luonto ilmasto saaste roska jäte pöly lika home kosteus savu tupakka kasvu kehitys laatu melu näkkileipä ruisleipä leipä sipuli valkosipuli");
/** With these even a mass is one whole: maksoin bensan, sain työn. */
const ALL_OF_IT = set("maksaa sulkea aloittaa lopettaa unohtaa menettää hyväksyä päättää katkaista sammuttaa palauttaa peruuttaa perua varata siirtää");
/** In these the thing to be done is right in the basic form: minun täytyy ostaa auto. */
export const MUST = /^(pit(ää|äisi|i|änyt)|täyty(y|i|isi|nyt)|tä[yi]tyy|kannat(taa|taisi|ti)|kuuluu|kuuluisi|tulee|tulisi|pakko|hyvä|tärkeää|mahdollista|helppo|helpompi|kiva|parasta|syytä|tarkoitus|vaikea|vaikeaa|mukava|kivaa|hauskaa|lupa)(ko|kö|han|hän)?$/;
const ME_TOO: Readonly<Record<string, string>> = { minut: "minua", sinut: "sinua", hänet: "häntä", meidät: "meitä", teidät: "teitä", heidät: "heitä" };
/** näin hänet tulevan: the person belongs to the next word. */
const mineOf = (w: Reading | undefined) => !!w && /(sg1|sg2|pl1|pl2)$/.test(w.tag);
const joined0 = (x: Tok | undefined) => some(x, r => r.cls === "num") || /^\d/.test(x?.text ?? "");
const joinedTo = (x: Tok | undefined) => some(x, r => !!r.part || /^inf|\.(tra|ill)$/.test(r.tag));
const OBLIQUE = /\.(ine|ela|ill|ade|abl|all|ess|tra)$/;
const verbish = (r: Reading) => r.cls === "verb" || r.cls === "neg";
const DENIES = /^(en|et|ei|emme|ette|eivät|enkä|etkä|eikä|emmekä|ettekä|eivätkä|etten|ettet|ettei|ettemme|ettette|etteivät)(kö)?$/;

/** kouluruoka, lasinpuhdistusaine: a compound of something not counted. */
export const stuff = (l: string): boolean => STUFF.has(l) || [...STUFF].some(x => x.length > 3 && l.endsWith(x) && !/^(palkka|koti)?työ$/.test(x));

export function objects(kit: Kit, i: number): void {
  const { t, text, put, recast, phrase, turn, alone, seg, adverb, headIs, acts } = kit;
  const k = t[i]!, [from, to] = seg(i), before = t.slice(from, i);
  if (k.r.some(r => /^imp/.test(r.tag)) && !k.r.some(r => finite(r) || r.part) && !before.length) return;
  if (before.length && t[from]!.first && some(t[from], r => /^imp\.(sg2|pl2)$/.test(r.tag)) && !some(t[from], nominal) && !some(t[from], finite)) return;          // osta leipä ja juo lasi vettä
  const inf = k.r.find(r => r.tag === "inf1" || r.tag === "inf3.ill" || r.tag === "inf3.ine"), nut = k.r.find(r => r.part === "nut" && r.tag.endsWith("nom"));
  const no = before.map(x => DENIES.test(x.low)).lastIndexOf(true), denied = no >= 0 && !(() => { const c = before.map(x => /^(ja|mutta|vaan|tai|joten)$/.test(x.low)).lastIndexOf(true); return c > no && before.slice(c + 1).concat(k).some(x => every(x, verbish) && some(x, r => finite(r) && !/neg$/.test(r.tag)) && !some(x, r => r.tag.endsWith(".neg"))); })();
  /** The verb that says who acts; a verb before this one when this one has no person of its own. */
  const second = !!inf && before.some(x => every(x, verbish) && some(x, r => finite(r) || r.tag.endsWith("neg") && r.cls === "verb"));
  const own = !second && (acts(i) || every(k, verbish)) ? k.r.find(finite) : undefined;
  const bare = denied ? k.r.find(r => /^(pres|cond)\.neg$/.test(r.tag)) : undefined;
  let act: Reading | undefined, who: Reading | undefined, at = i;
  if (own && !denied) { act = own; who = own; }
  else if (bare && every(k, verbish)) { act = bare; who = t[from + no]!.r.find(r => r.cls === "neg"); at = from + no; }
  else if (inf && (second || every(k, r => r.cls === "verb" || r.part === "ma")) || nut) {
    act = inf ?? nut;
    for (let m = i - 1; m >= from; m--) { const x = t[m]!; if (every(x, verbish) && some(x, r => finite(r)) || acts(m)) { who = x.r.find(finite); at = m; break; } if (every(x, r => r.cls === "verb") && !some(x, r => /^inf1|neg$|nut/.test(r.tag)) ) return; }
    if (!who && !denied || who && !denied && (nut ? who.lemma !== "olla" : !CHAIN.has(who.lemma) || who.lemma === "olla" && inf!.tag !== "inf3.ine")) return;
    if (!who && inf) return;
  }
  if (!act || !(WHOLE.has(act.lemma) || PARTLY.has(act.lemma)) || act.clitic === "kin") return;
  if (!denied && before.some(x => MUST.test(x.low))) return;
  if (!denied && who) {
    const mine = /(sg1|sg2|pl1|pl2)$/.test(who.tag);
    const named = t.slice(from, at).some(x => every(x, r => (/nom$/.test(r.tag) || !!r.poss && /(nom|gen)$/.test(r.tag)) && (r.cls === "noun" || r.cls === "pron")) && !lemmaIs(x, TIME) && !/^(mikä|mitä|joka|kaikki|se)$/.test(x.low)) || at !== i && t.slice(at + 1, i).some(x => /^(hän|he|minä|sinä|me|te|joku)$/.test(x.low));
    const theirs = who.tag.endsWith("pl3") && at === from && !t[from]!.first && !denied;          // ihmiset, joilla oli rahaa, saivat ruoka
    if (!mine && !theirs && !(named && /(sg3|pl3)$/.test(who.tag))) return;
  }
  /* over adverbs and places to the thing: ostin eilen kaupasta … */
  let j = i + 1;
  const asks = !!who?.clitic?.startsWith("k");
  for (let n = 0; n < 6 && t[j] && near(t[j - 1], t[j]); n++, j++) {
    const x = t[j]!;
    if (CONJ.test(x.low) || POST.has(x.low) || PARTITIVE_BEFORE.has(x.low) || ASKING.has(x.low) || /^\d/.test(x.text)) return;
    if (/^(viime|ensi)$/.test(x.low)) continue;
    if (x.low !== "aika" && adverb(x) || every(x, r => nominal(r) && OBLIQUE.test(r.tag)) || asks && /^(sinä|te|hän|minä|me|he)$/.test(x.low)) continue;
    break;
  }
  /* tilaisuus selvittää asia, muuta kuin ottaa ne: the whole sentence decides, not this verb */
  if (act === inf && (every(t[i - 1], nominal) && !some(t[i - 1], r => r.cls === "pron") && !every(t[i - 1], r => OBLIQUE.test(r.tag) && r.cls === "noun") || /^(kuin|kun)$/.test(t[i - 1]?.low ?? ""))) return;
  if (k.low === "perin" && t[i - 1]?.low === "alun" || own && k.r.some(r => r.tag === "imp.sg2") && !/(sg1|sg2|pl1|pl2)$/.test(own.tag) && text.length && t.some(x => x.first && t.indexOf(x) < i && some(x, r => r.tag === "imp.sg2"))) return;
  if (j > to || !near(t[j - 1], t[j]) || /["«»“”]/.test(text.slice(k.end, t[j]!.start))) return;
  /* odottaa minut → minua */
  if (ME_TOO[t[j]!.low]) { if ((denied || PARTLY.has(act.lemma) && !DONE_TOO.has(act.lemma)) && !(joinedTo(t[j + 1]))) put(denied ? "none" : "government", "form", t[j]!, t[j]!, ME_TOO[t[j]!.low], act.lemma); return; }
  let whole = t[j]!.low === "koko" ? 1 : 0;
  if (t[j]!.low === "joku" && (t[j + 1]?.gap.startsWith(",") || !t[j + 1] || t[j + 1]!.first)) { if (!denied) put("object", "form", t[j]!, t[j]!, "jonkun", "joku"); return; }
  /* pomon nimi, kirjanpitäjän paikka: the owner stands right, the thing does not */
  if (!whole) while (whole < 2 && every(t[j + whole], r => r.tag.endsWith("gen") && nominal(r) && r.cls !== "adj") && near(t[j + whole], t[j + whole + 1]) && some(t[j + whole + 1], r => nominal(r) && r.tag.endsWith("nom")) && !some(t[j + whole + 1], r => r.tag.endsWith("gen"))) whole++;
  if (t[j]!.low === "aika" && (CONJ.test(t[j + 1]?.low ?? "") || !near(t[j], t[j + 1])) && (mineOf(who) || denied)) { put(denied ? "none" : "object", "form", t[j]!, t[j]!, denied || wholeOrPart(act.lemma, "aika") === "par" ? "aikaa" : "ajan", "aika"); return; }
  const q = phrase(j + whole), lemma = q?.head[0]?.lemma ?? "";
  if (!q) {
    /* anna minulle uusi. / ota tämä: an adjective that stands for the thing */
    const x = t[j]!; if (!denied && /^(ostaa|saada|antaa|ottaa|haluta|tarvita|valita|hankkia|löytää|tilata|tuoda|vuokrata)$/.test(act.lemma) && every(x, r => r.cls === "adj" && r.tag === "sg.nom") && (/[.!?]/.test(x.after) || !t[j + 1]) && !t.slice(from, to + 1).some(y => lemmaIs(y, "olla"))) put("object", "form", x, x, recast(x, "sg.gen"), x.r[0]!.lemma);
    return;
  }
  const x = t[q.b + 1], joined = near(t[q.b], x);
  if (!q.head.every(r => r.cls === "noun" && !r.poss && !r.clitic) || t[q.a]!.cap || headIs(q, TIME) && lemma !== "aika" || lemma === "kello" && (!/^(siirtää|korjata|ostaa|unohtaa|hukata|tarvita)$/.test(act.lemma) || joined0(t[q.b + 1])) || headIs(q, MONTH) || headIs(q, WEEKDAY) || /^(sillain|puoli|kaikki|nolla|loppu|osa|pari|tuhat|miljoona|väli|kerta|pala)$/.test(lemma) || /^(sitten|yllä|alla|päällä|vieressä|kohti|muuten)$/.test(t[q.b + 1]?.low ?? "") || /(kaan|kään)$/.test(t[q.b]!.low) || some(t[q.b], finite) && !every(t[q.b], r => nominal(r) || r.tag === "pres.neg")) return;
  if (t[q.b]!.low === "sillain") return;
  const lasts = joined && every(x, r => r.cls === "num") && lemmaIs(t[q.b + 2], TIME) || joined && adverb(x) && !some(x, r => finite(r) || r.cls === "neg");
  if (/-$/.test(text.slice(0, t[q.b]!.end + 1)) || joined && !lasts && (x!.cap || some(x, r => finite(r) || r.cls === "neg" || r.tag === "inf1" || r.part === "va" || r.part === "ma" || /^inf/.test(r.tag)) || some(x, r => nominal(r) && r.tag.endsWith("nom") && r.cls !== "adj") && !CONJ.test(x!.low) || /^(kuin|kerrallaan|vastaan|eli|per|ja|tai|sekä)$/.test(x!.low) && !/^(ja|tai|sekä)$/.test(x!.low))) return;
  if (headIs(q, MEASURE) && joined && some(x, r => /par$/.test(r.tag)) || /^joku$/.test(t[j]!.low) && who && !/(sg1|sg2|pl1|pl2)$/.test(who.tag)) return;
  const nom = q.tags.every(y => y === "sg.nom"), many = q.tags.every(y => y === "pl.nom"), gen = q.tags.every(y => /\.gen$/.test(y)) && alone(q);
  const a = t[j]!.low === "koko" ? t[j]! : t[q.a]!, b = t[q.b]!, fix = (c: string) => { const f = turn(q, c)?.replace(/^jotakuta /, "jotakin ").replace(/^jonkun /, "jonkin "); return f && a === t[j] && whole ? `${a.text} ${f}` : f; };
  if (lemma === "numero" && joined && /^\d/.test(x!.text)) return;                                // vuokrasin pöydän numero 57
  if (denied) { if ((nom || many || gen && !(joined && adverb(x) && lemma === "aika")) && !(who?.tag === "pres.sg3" && nut && some(k, r => r.lemma === "olla"))) put("none", "form", a, b, fix("par"), lemma); return; }
  if (act.lemma === "käyttää" && t[j]!.low === "kaikki") return;
  if (act.lemma === "kuunnella" && t.slice(i + 1, i + 5).some(x => some(x, r => /^(uutinen|ohjelma|laulu|levy|podcast|viesti)$/.test(r.lemma)))) return;          // the whole broadcast: kuuntelen aamun uutiset
  if (PARTLY.has(act.lemma) && !(act.lemma === "vaatia" && whole)) { if (nom || gen && !DONE_TOO.has(act.lemma) || many && act.lemma !== "etsiä" && !/3$/.test(who?.tag ?? "")) put("government", "form", a, b, fix("par"), act.lemma); return; }
  if (nom && person3(who) && (headIs(q, PERSON) || /(firma|yritys|yhtiö|kaupunki|kunta|virasto|poliisi|taloyhtiö|huolto)$/.test(lemma))) return;                                       // päätökset tekee opettaja
  if (nom && t.slice(from, i).some(x => /^(me|mä|mää)$/.test(x.low)) && k.r.some(r => /pass/.test(r.tag) || r.tag === "inf1") && t.slice(from, i + 1).some(x => some(x, r => /pass/.test(r.tag)) || /tais$|täis$|dais$|däis$/.test(x.low))) return;                 // me voitais ottaa lasku
  if (nom && some(t[i], r => r.lemma === "tuoda") && k.low === "toi" && /^(on|oli|onko)$/.test(t[i - 1]?.low ?? "")) return;      // se on toi salaatti
  if (nom) put("object", "form", a, b, fix(wholeOrPart(act.lemma, lemma, q.a < q.b)), lemma);
}

const person3 = (r: Reading | undefined) => !!r && r.tag.endsWith("sg3");
/** Which case the thing takes when the sentence itself does not say: varaan ajan, säästän aikaa; haen työtä, sain työn. */
export function wholeOrPart(act: string, lemma: string, described = false): "gen" | "par" {
  if (act === "hakea" && /(paikka|työ|korvaus|lupa|apu|tuki|raha|asunto|vaihto)$/.test(lemma) || act === "tarvita" && /^(uni|lepo|hoito)$/.test(lemma)) return "par";
  if (lemma === "aika") return /^(varata|tilata|perua|siirtää|saada|antaa|vaihtaa|unohtaa)$/.test(act) || described && /^(haluta|tarvita|pyytää)$/.test(act) ? "gen" : "par";
  if (act === "saada" && /työ$/.test(lemma) || ALL_OF_IT.has(act)) return "gen";
  return stuff(lemma) || /(minen|nta|ntä)$/.test(lemma) ? "par" : "gen";
}
