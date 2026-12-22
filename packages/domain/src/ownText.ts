/**
 * «Придивись до свого тексту» — cues on the learner's OWN frozen draft (prompted-self-repair, feedback-uptake-not-rewriting,
 * balanced-deep-surface-feedback; LEARN-11, LE-06, R4-07). Deterministic, on the device, no model; the caller hands in a list
 * of everyday word forms (knowledge/dictionaries/b1/word-forms-v1.json), without which only the closed lists below work.
 *
 * What it is and is not:
 *  - every rule is a closed pattern over closed word lists, chosen for PRECISION: it fires only where the written words
 *    themselves show the problem («menen kauppa», «kaksi päivä», «ei on»). Most mistakes are not seen at all, so silence is
 *    never «correct» and the screen says so. False alarms on real Finnish are measured by scripts/measure_own_text_rules.mjs;
 *  - the learner's own words are quoted and a question is asked; the corrected form is never given — the repair is theirs;
 *  - at most three different cues at once, message and structure before form (research #26 GL, R04-E10): the choice takes
 *    one cue per layer in turn, so a missing greeting never hides a broken «where to?», nor the other way round;
 *  - nothing is scored, no level, no YKI estimate; a text without cues gets no praise for being right.
 *
 * Never used in EXAM and never before the learner's own text is saved.
 */
import type { ClinicTaskKind } from "./writingClinic.ts";

export type OwnTextLayer = "content" | "form" | "tone" | "spelling";
export interface OwnTextSpan { start: number; end: number; fragment: string }
export interface OwnTextCue { rule: OwnTextRuleId; layer: OwnTextLayer; spans: OwnTextSpan[] }
/** Nouns in the basic form, plural nouns in the basic form, infinitives — each form with that one reading only — and real words that only look glued together. */
export interface OwnTextWords { one: ReadonlySet<string>; many: ReadonlySet<string>; inf: ReadonlySet<string>; real: ReadonlySet<string> }
export interface OwnTextContext { kind: ClinicTaskKind | null; words?: OwnTextWords | undefined }
export const ownTextWords = (raw: { one: string; many: string; inf: string; real: string }): OwnTextWords =>
  ({ real: new Set(raw.real.split(" ")), one: new Set(raw.one.split(" ")), many: new Set(raw.many.split(" ")), inf: new Set(raw.inf.split(" ")) });
export interface OwnTextCues { text: string; shown: OwnTextCue[]; more: number }

export const OWN_TEXT_MAX_CUES = 3;

/* ---------- words ---------- */
const list = (s: string) => new Set(s.trim().split(/\s+/));
/** Adverbs that may stand between a verb and its complement without changing what the complement must look like. */
const ADVERBS = list("nyt huomenna tänään eilen aina usein joskus harvoin heti sitten myös taas ensin vielä enää ehkä kyllä pian kohta illalla aamulla");
const NEGATIVE = list("en et ei emme ette eivät");
const NEGATIVE_ALL = list("enkö etkö eikö emmekö ettekö eivätkö enhän ethän eihän emmehän ettehän eiväthän enpä eipä en et ei emme ette eivät enkä etkä eikä emmekä ettekä eivätkä älä älkää äläkä älkääkä etten ettet ettei ettemme ettette etteivät ellen ellet ellei jollen jollei miksen mikset");
const WEEKDAYS = list("maanantai tiistai keskiviikko torstai perjantai lauantai sunnuntai");

/** first sg · second sg · third sg · first pl · second pl · third pl · connegative */
const VERBS = `
olen olet on olemme olette ovat ole
menen menet menee menemme menette menevät mene
tulen tulet tulee tulemme tulette tulevat tule
lähden lähdet lähtee lähdemme lähdette lähtevät lähde
asun asut asuu asumme asutte asuvat asu
puhun puhut puhuu puhumme puhutte puhuvat puhu
haluan haluat haluaa haluamme haluatte haluavat halua
tarvitsen tarvitset tarvitsee tarvitsemme tarvitsette tarvitsevat tarvitse
tykkään tykkäät tykkää tykkäämme tykkäätte tykkäävät tykkää
pidän pidät pitää pidämme pidätte pitävät pidä
opiskelen opiskelet opiskelee opiskelemme opiskelette opiskelevat opiskele
työskentelen työskentelet työskentelee työskentelemme työskentelette työskentelevät työskentele
teen teet tekee teemme teette tekevät tee
käyn käyt käy käymme käytte käyvät käy
syön syöt syö syömme syötte syövät syö
juon juot juo juomme juotte juovat juo
luen luet lukee luemme luette lukevat lue
kirjoitan kirjoitat kirjoittaa kirjoitamme kirjoitatte kirjoittavat kirjoita
ostan ostat ostaa ostamme ostatte ostavat osta
maksan maksat maksaa maksamme maksatte maksavat maksa
odotan odotat odottaa odotamme odotatte odottavat odota
tiedän tiedät tietää tiedämme tiedätte tietävät tiedä
ymmärrän ymmärrät ymmärtää ymmärrämme ymmärrätte ymmärtävät ymmärrä
osaan osaat osaa osaamme osaatte osaavat osaa
voin voit voi voimme voitte voivat voi
saan saat saa saamme saatte saavat saa
otan otat ottaa otamme otatte ottavat ota
autan autat auttaa autamme autatte auttavat auta
soitan soitat soittaa soitamme soitatte soittavat soita
katson katsot katsoo katsomme katsotte katsovat katso
nukun nukut nukkuu nukumme nukutte nukkuvat nuku
muutan muutat muuttaa muutamme muutatte muuttavat muuta
matkustan matkustat matkustaa matkustamme matkustatte matkustavat matkusta
harrastan harrastat harrastaa harrastamme harrastatte harrastavat harrasta
ajattelen ajattelet ajattelee ajattelemme ajattelette ajattelevat ajattele
opin opit oppii opimme opitte oppivat opi
etsin etsit etsii etsimme etsitte etsivät etsi
tapaan tapaat tapaa tapaamme tapaatte tapaavat tapaa
toivon toivot toivoo toivomme toivotte toivovat toivo
kerron kerrot kertoo kerromme kerrotte kertovat kerro
lähetän lähetät lähettää lähetämme lähetätte lähettävät lähetä
sovin sovit sopii sovimme sovitte sopivat sovi
toimin toimit toimii toimimme toimitte toimivat toimi
leikin leikit leikkii leikimme leikitte leikkivät leiki
muistan muistat muistaa muistamme muistatte muistavat muista
kuulen kuulet kuulee kuulemme kuulette kuulevat kuule
näen näet näkee näemme näette näkevät näe
annan annat antaa annamme annatte antavat anna
alan alat alkaa alamme alatte alkavat ala
jaksan jaksat jaksaa jaksamme jaksatte jaksavat jaksa
ehdin ehdit ehtii ehdimme ehditte ehtivät ehdi
viihdyn viihdyt viihtyy viihdymme viihdytte viihtyvät viihdy
siivoan siivoat siivoaa siivoamme siivoatte siivoavat siivoa
laitan laitat laittaa laitamme laitatte laittavat laita
pesen peset pesee pesemme pesette pesevät pese
korjaan korjaat korjaa korjaamme korjaatte korjaavat korjaa
kuuntelen kuuntelet kuuntelee kuuntelemme kuuntelette kuuntelevat kuuntele
pelaan pelaat pelaa pelaamme pelaatte pelaavat pelaa
kysyn kysyt kysyy kysymme kysytte kysyvät kysy
sanon sanot sanoo sanomme sanotte sanovat sano
istun istut istuu istumme istutte istuvat istu
tunnen tunnet tuntee tunnemme tunnette tuntevat tunne
käytän käytät käyttää käytämme käytätte käyttävät käytä
valitsen valitset valitsee valitsemme valitsette valitsevat valitse
säästän säästät säästää säästämme säästätte säästävät säästä
vuotan vuotat vuotaa vuodamme vuodatte vuotavat vuoda`.trim().split("\n").map(l => l.split(" "));
const third = new Set(VERBS.map(v => v[2]!));
/** Finite forms by person index; forms that also serve another person or the connegative are left out, so a hit is unambiguous. */
const finite = (person: number) => new Set(VERBS.filter(v => v.filter(f => f === v[person]).length === 1).map(v => v[person]!));
const P1 = finite(0), P2 = finite(1), P3 = finite(2), P1P = finite(3), P2P = finite(4), P3P = finite(5);
const PAST_FINITE = list("oli olin olivat menin meni menivät tulin tulivat halusin halusi halusivat sain saivat tiesin tiesi voin voivat ostin otin otti söin kävin asuin asui puhuin puhui tein teki lähdin lähti");
/** Any first or second person verb (present, past, conditional of common verbs) — a clause in which the learner acts. */
const PERSONAL = new Set([...P1, ...P2, ...P1P, ...P2P, ...list("menin menimme tulin tulimme lähdin lähdimme olin olimme kävin kävimme sain saimme tapasin tapasimme haluaisin haluaisimme voisin voisimme tulisin tulisimme muutin ostin ostimme lähetin soitin")]);

const DIRECTION_VERBS = list(`menen menet menemme menette mennään menin menit menimme mennä tulla tulen tulet tulemme tulette tullaan tulin tulit tulimme
 lähden lähdet lähdemme lähdette lähdetään lähdin lähdimme lähteä muutan muutimme muutin muutamme matkustan matkustin matkustamme matkustimme matkustaa`);
const NEG_DIRECTION = list("mene tule lähde muuta matkusta");
const LOCATION_VERBS = list(`asun asut asumme asutte asuin asuimme asua opiskelen opiskelet opiskelemme opiskelin työskentelen työskentelet työskentelin
 työskentelemme käyn käyt käymme käytte kävin kävimme käydä`);
const NEG_LOCATION = list("asu opiskele työskentele");
/** Nominatives of places and events: next to a verb of going or being somewhere they always need a case. */
const PLACES = list(`kauppa ruokakauppa koulu työ asema rautatieasema juna-asema linja-autoasema bussiasema lentoasema lentokenttä sairaala kirjasto keskusta
 uimahalli sali kuntosali ravintola kahvila museo teatteri posti pankki apteekki yliopisto päiväkoti puisto metsä mökki kylä kaupunki torni tori kirkko
 poliisiasema toimisto lääkäri hammaslääkäri terveyskeskus terveysasema koti ulkomaat saari satama kurssi juhla juhlat konsertti kokous matka loma sauna
 kerrostalo rivitalo omakotitalo helsinki espoo vantaa turku tampere oulu lahti kuopio jyväskylä pori vaasa rovaniemi joensuu kouvola lappeenranta
 hämeenlinna lappi suomi ukraina kiova viro tallinna ruotsi tukholma eurooppa puola saksa`);
const VEHICLES = list("bussi juna metro raitiovaunu ratikka auto taksi lentokone pyörä polkupyörä laiva lautta");
const LANGUAGES = list("suomi englanti ukraina venäjä ruotsi saksa puola viro arabia ranska espanja");
const LANGUAGE_VERBS = list("puhun puhut puhuu puhumme puhutte puhuvat puhua opiskelen opiskelemme opiskella opin oppia ymmärrän ymmärtää osaan osaamme osata harjoittelen harjoitella");
/** Singular nominatives that differ from their partitive and their -n object form. */
const COUNT_NOUNS = list(`päivä viikko kuukausi vuosi tunti minuutti euro lapsi huone ihminen kerta henkilö kilometri poika tyttö kappale lippu kirja ystävä kaveri
 auto koira kissa opiskelija asiakas sisko veli tehtävä kurssi asunto vaate kuva`);
const PLURALS = list("ihmiset lapset ystävät kaverit kirjat vaatteet päivät viikot vuodet asiat ongelmat autot tehtävät");
const MASS_NOUNS = list("raha aika työ apu ruoka vesi ongelma kokemus vaiva");
const NUMERALS = list("kaksi kolme neljä viisi kuusi seitsemän kahdeksan yhdeksän kymmenen kaksitoista viisitoista kaksikymmentä kolmekymmentä pari monta");
const OBJECT_NOUNS = list(`lamppu huone lippu koodi todistus paketti kirja vastaus viesti kirje lasku kurssi asunto lahja ruoka auto puhelin avain lomake
 hakemus kuitti tuote reppu laukku työpaikka vuokrasopimus sopimus tietokone aamupala lounas kahvi tee vesi`);
const OBJECT_VERBS = list(`haluan haluaisin haluamme haluaisimme tarvitsen tarvitset tarvitsemme tarvitsin ostan ostin ostamme ostimme sain saimme otan otin otamme varaan
 tein teimme teen säästän säästämme säästin laitan laitoin korjasin pesin pesen toin käytän käytin katson katsoin kuuntelen harrastan pelaan soitan varasin löysin lähetän lähetin maksan maksoin unohdin luen luin kirjoitan kirjoitin syön söin juon join etsin tilaan tilasin`);
/** After «haluan», «voin»: only verbs that act on a whole thing or a part of it — «osallistua», «vastata», «kysyä» ask for other cases. */
const OBJECT_INF = list(`ostaa lukea syödä juoda saada tehdä katsoa nähdä löytää tilata varata kirjoittaa lähettää käyttää ottaa etsiä hakea oppia myydä lainata vuokrata vaihtaa
 palauttaa korjata pestä tuoda viedä`);
/** «hän syö kala», «olen ostanut auto»: other verbs that act on a thing. */
const ACTS = list("syö juo ostaa lukee kirjoittaa etsii tarvitsee ottaa säästää pelaa soittaa harrastaa katsoo tekee kuuntelee ymmärtää käyttää osti sai söi teki otti löysi maksoi");
const HAS_DONE = list("tehnyt ostanut saanut lukenut nähnyt kirjoittanut löytänyt maksanut tilannut varannut syönyt juonut etsinyt lähettänyt unohtanut katsonut käyttänyt valinnut");
const OBJECT_ADJECTIVES = list("uusi iso pieni toinen halpa kallis suomalainen");
const LIKED = list(`kirjasto musiikki kahvi ruoka talvi kesä syksy kevät luonto jalkapallo urheilu suomi helsinki kaupunki työ koira kissa sauna metsä elokuva
 kahvia musiikkia ruokaa talvea kesää luontoa jalkapalloa urheilua suomea helsinkiä kaupunkia työtä saunaa metsää elokuvia koiria kissoja lumityöt lumitöitä`);
const LIKE_VERBS = list("tykkään tykkäät tykkää tykkäämme tykkäätte tykkäävät tykkäsin tykkäsimme tykätä");
const LIKE_KEEP = list("pidän pidät pidämme pidin pidimme pidä");
const LIKE_ADVERBS = list("kovasti todella tosi erittäin paljon eniten myös hyvin aina");
const STATES = list("kiire nälkä jano kuume flunssa yskä nuha");
const PEOPLE = list("ihmiset lapset nuoret vanhemmat ystävät naapurit opiskelijat työntekijät vanhukset suomalaiset ukrainalaiset asiakkaat opettajat miehet naiset");
const ADJECTIVES = list("hyvä tärkeä kallis halpa iso pieni kaunis mukava kiva vaikea helppo huono uusi vanha ystävällinen kohtelias iloinen nuori terveellinen hyödyllinen");
const PLURAL_THINGS = list("autot ulkomaat kurssit kirjat vaatteet hinnat vuokrat liput bussit junat kaupat ihmiset lapset nuoret vanhemmat naapurit suomalaiset");
/** Everyday words that do not exist without their dots; pairs where both spellings are words (vahan/vähän, silta/siltä) are left out. */
const DOTLESS = list(`paiva paivaa paivan paivana hyva hyvaa hyvan tyo tyota tyon tyossa tyopaikka tyopaikan aiti aidin tanaan sina mina tama taman tassa
 myohemmin lahella laheta lahetan kiitan jalkeen syntymapaiva syntymapaivaa ystava ystavan ystavani ystavallisin elama elaman mielellaan etta valilla kylla enaa
 aamupaivalla iltapaivalla taalla siella pitaa menna tehda nahda nahdaan pidan tykkaan syoda laakari sahkoposti terveisia`);
const DURATION = list("vuotta kuukautta viikkoa päivää");
const CONTINUING = list("asun opiskelen työskentelen");
/** Words that carry an argument; with any of them the text is taken as reasoned, whatever its quality. */
const REASONS = list("koska sillä siksi joten vuoksi takia johtuu syynä syy syystä jotta ansiosta jos siis esimerkiksi ensinnäkin toiseksi näin kun kuten eli hyöty etu haitta nimittäin syitä syyt");
/** First and second person verbs that take another verb in the basic form: «voin ostaa». */
const MODALS = list(`haluan haluat haluamme haluatte haluaisin haluaisit haluaisimme haluaisitte voin voit voimme voitte voisin voisit voisimme voisitte osaan osaat osaamme
 aion aiot aiomme saan saat saamme saisin saisinko ehdin ehdit ehdimme jaksan jaksat jaksamme yritän yrität yritämme uskallan päätin päätimme lupaan muistan unohdin haluaa haluavat osaa osaavat aikoo aikovat`);
const NEG_MODALS = list("halua haluaisi voi voisi osaa aio saa ehdi jaksa yritä uskalla");
/** Verbs that take another verb in the -maan form. */
const MAAN_VERBS = list("opin opit oppii opimme oppi oppivat pystyn pystyt pystyy pystymme pysty pystyvät joudun joudut joutuu joudumme jouduin jouduimme joutui rupean rupesin rupesi");
const MAAN = /(maan|mään)$/;
/** «Haluatko syömään?», «lapsi ei halua nukkumaan»: haluta may skip «mennä» before what one goes out to do. */
const OUT_TO = list("syömään juomaan nukkumaan uimaan tanssimaan pelaamaan leikkimään kävelemään juoksemaan hiihtämään kalastamaan elämään asumaan");
const MAAN_NOUNS = list("suomaan ukrainaan maan kotimaan ulkomaan pohjanmaan");
/** Verbs that act on a thing: after «en» or «ei» that thing cannot stay in the basic form. */
const ACTING = list("syö juo osta myy lue katso kuuntele harrasta tarvitse maksa ymmärrä käytä tilaa pelaa soita kirjoita löydä muista saa halua tiedä tunne tee");
const SMALL_ADJECTIVES = list("uusi iso pieni vanha kaunis hyvä halpa kallis oma uutta");
const LOCAL = /(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle)$/;
/** Everyday words whose t, k or p changes between vowels too: «kodista», «kadulla», not «kotista», «katulla». */
const WEAKENING = list("koti katu pöytä äiti lehti tähti mäki jalka selkä apu leipä tapa työpaikka paikka");
const NOT_NOUN = list("tässä tästä tällä tältä tälle siinä siitä sillä siltä sille näissä näistä niissä niistä niillä täällä täältä siellä sieltä tuolla tuolta missä mistä millä mille jossa josta jolla jolta jolle kaikille kaikilla lähellä vierellä keskellä luulta mielestä kanssa");
const SUFFIXED = /(ni|si|nsa|nsä|mme|nne|an|en|än|in)$/;
/** What a learner has, not is: «minä olen uusi työ». Words that can also name a person are left out. */
const POSSESSED = list("työ auto asunto koti koira kissa ongelma kysymys lippu varaus ajanvaraus aikavaraus puhelin");
const HELP_ASK = /^(autan|autat|auttaa|autamme|autatte|auttavat|auta|autoin|autoit|auttoi|autoimme|auttoivat|auttaisin|auttaisit|auttaisi|auttaisivat|auttanut|auttaneet|auttamaan|auttakaa|kysyn|kysyt|kysyy|kysymme|kysytte|kysyvät|kysy|kysyin|kysyit|kysyi|kysyimme|kysyivät|kysyä|kysynyt|kysyneet|kysymään|kysyisin|kysyisit|kysykää)(k[oö])?$/;
const WITH_WHOM = list("ystävä kaveri perhe lapsi lapset ystävät kaverit äiti isä mies vaimo tyttö poika veli sisko koira naapuri naapurit opettaja");
const EVENT_NOUNS = list("työ koulu loma juhla juhlat tapaaminen kurssi lounas illallinen kesä talvi sairaus koronavirus sota sää lääkäri ystävä kaveri kokous");
const MONTHS = list("tammikuu helmikuu maaliskuu huhtikuu toukokuu kesäkuu heinäkuu elokuu syyskuu lokakuu marraskuu joulukuu");
const GREETING = /^\s*(?:aihe\s*:[^\n]*\n\s*)?(hei|heippa|heipä|moi|moikka|moro|terve|tervehdys|iltaa|hyvä|hyvät|hyvää|rakkaat|arvoisa|arvoisat|parahin|rakas|päivää|huomenta)(?![\p{L}])/iu;
const CLOSING = /(terveisin|terveisiä|terveiset|terv\.|(?<!\p{L})t\.|kiitos|kiitän|kiitoksia|kunnioit|terkuin|terkkuja|halau|hyvää viikonloppua|hyvää jatkoa|nähdään|näkemiin|ystävällisesti|halauksin|moikka|heippa|hei hei|moi moi|rakkaudella|odotan|pidetään yhteyttä)/iu;

/** Time words: next to a verb they answer «when?», not «where?» or «what?». */
const TIMES = list("aamu aamupäivä päivä iltapäivä ilta yö viikonloppu talvi kevät kesä syksy viikko kuukausi vuosi");
const POSTPOSITIONS = list("kanssa takia vuoksi luona luokse jälkeen aikana mukaan kautta vieressä edessä takana lähellä kohdalla");
const PERSON = /(.{3}(aja|äjä|ija|ijä|oja|yjä)|myyjä|lääkäri|kokki|poliisi|insinööri|mies|nainen|hoitaja|äiti|isä|sisko|veli|ystävä|kaveri|naapuri|lapsi|vaimo|serkku|setä|täti|mummo|ukki|pappi|juristi|kampaaja|pomo|esihenkilö)$/;
/** «voitko ne lähettää», «saako lapset ottaa mukaan»: an object may stand between these verbs and the infinitive. */
const TAKES_VERB = /^(voi|saa|sai|pitä|piti|täyty|kannatta|halua|haluai|aio|aiko|ehdi|ehti|osaa)/;

/* ---------- text ---------- */
interface Tok { w: string; start: number; end: number; cap: boolean; joined: boolean }   // joined: only spaces between this word and the previous one
interface Sentence { toks: Tok[]; end: string; start: number; stop: number }
function sentencesOf(text: string): Sentence[] {
  const out: Sentence[] = [];
  let cur: Tok[] = [], from = 0;
  const word = /[\p{L}\p{N}]+(?:[-'’:][\p{L}\p{N}]+)*/gu;
  let last = 0, m: RegExpExecArray | null;
  const close = (gap: string, stop: number) => { if (cur.length) out.push({ toks: cur, end: gap, start: from, stop }); cur = []; };
  while ((m = word.exec(text))) {
    const gap = text.slice(last, m.index);
    // «kello 14.20» and «30.6.» stay inside a sentence: a full stop between digits or before a small letter ends nothing.
    const next = m[0]!;
    if (cur.length && (/\n/.test(gap) || /[!?]/.test(gap) || (/\.\s/.test(gap) && /^\p{Lu}/u.test(next)))) { close(gap.trim(), last); }
    if (!cur.length) from = m.index;
    // «työ- ja elinkeinotoimisto»: a word cut by a hyphen is not in its basic form, so it keeps the hyphen and matches no list
    const cut = /^[-–]/.test(text.slice(m.index + next.length)) ? "-" : "";
    cur.push({ w: next.toLocaleLowerCase("fi-FI") + cut, cap: /^\p{Lu}/u.test(next), start: m.index, end: m.index + next.length, joined: cur.length > 0 && /^\s+$/.test(gap) });
    last = m.index + next.length;
  }
  close(text.slice(last).trim(), text.length);
  return out;
}
type Hit = [from: Tok, to: Tok];
const INFLECTED = /(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|ksi|na|nä|ni|si|nsa|nsä|mme|nne|ta|tä|vat|vät|sti|an|än|en|in|on|un)$/;
const NO_WORDS: OwnTextWords = { one: new Set(), many: new Set(), inf: new Set(), real: new Set() };
/** A noun in the basic form: listed itself, or a compound whose last part is («huoltoyhtiö»). */
const isCompound = (x: OwnTextContext, w: string) => {
  const one = (x.words ?? NO_WORDS).one;
  for (let k = 3; w.length - k >= 5; k++) if (one.has(w.slice(k))) return true;
  return false;
};
const isOne = (x: OwnTextContext, w: string) => (x.words ?? NO_WORDS).one.has(w) || (!INFLECTED.test(w) && isCompound(x, w));
const isMany = (x: OwnTextContext, w: string) => (x.words ?? NO_WORDS).many.has(w) || PEOPLE.has(w) || PLURAL_THINGS.has(w);
const isInf = (x: OwnTextContext, w: string) => (x.words ?? NO_WORDS).inf.has(w);
/** «aika» is a noun only where nothing follows it or an adjective comes before: «aika paljon» means «quite a lot». */
const nameAfter = (t: Tok[], i: number) => t[i + 1]?.joined === true && t[i + 1]!.cap;          // «kahvila Ursulassa», «herra Virtaselle»
const isThing = (x: OwnTextContext, t: Tok[], i: number) => !nameAfter(t, i) && !/^(kello|maksan)$/.test(t[i]!.w) && !WEEKDAYS.has(t[i]!.w) && !MONTHS.has(t[i]!.w) && (isOne(x, t[i]!.w) || (t[i]!.w === "aika" && (!t[i + 1]?.joined || /^(uusi|toinen|oma)$/.test(t[i - 1]?.w ?? ""))));
/** A thing or a place that the verb before it needs: not a time word, not «ystävä kanssa» (that is about kanssa). */
const isGoal = (x: OwnTextContext, t: Tok[], i: number) => isThing(x, t, i) && !TIMES.has(t[i]!.w) && !postposed(t, i);
const postposed = (t: Tok[], i: number) => t[i + 1]?.joined === true && POSTPOSITIONS.has(t[i + 1]!.w);
/** The infinitive behind «ostamaan», «varaamaan», «menemään»: other words in -maan are nouns («firmaan», «maailmaan»). */
const fromVerb = (x: OwnTextContext, w: string) => {
  const s = w.slice(0, -4), cut = s.slice(0, -1);
  return /^(teke|näke)$/.test(s) || [s + "a", s + "ä", s + "da", s + "dä", ...(/[lnr]e$/.test(s) ? [cut + s.at(-2) + "a", cut + s.at(-2) + "ä"] : []), ...(/([aeiouyäö]{2}|se)$/.test(s) ? [cut + "ta", cut + "tä"] : []), ...(/itse$/.test(s) ? [s.slice(0, -2) + "a", s.slice(0, -2) + "ä"] : [])].some(v => isInf(x, v));
};
/** A verb with or without the question ending: «tulet», «tuletko». */
const isVerb = (set: ReadonlySet<string>, w: string) => set.has(w) || (/k[oö]$/.test(w) && set.has(w.slice(0, -2)));
/** The next word that carries the meaning after `i`, stepping over at most two adverbs; a comma or a full stop stops the search. */
function after(t: Tok[], i: number, skip: ReadonlySet<string> = ADVERBS): number {
  for (let j = i + 1, n = 0; j < t.length && t[j]!.joined; j++) { if (!skip.has(t[j]!.w) || n === 2) return j; n++; }
  return -1;
}
const eachWord = (ss: Sentence[], f: (t: Tok[], i: number, s: Sentence) => Hit | null): Hit[] =>
  ss.flatMap(s => s.toks.flatMap((_, i) => { const h = f(s.toks, i, s); return h ? [h] : []; }));
/** «ei mene», «en enää mene»: the connegative after a negative verb. */
const negated = (t: Tok[], i: number) => t.slice(Math.max(0, i - 3), i).some(x => NEGATIVE_ALL.has(x.w));
/** «en tule», «emme enää mene»: the learner is the one who does not. */
const weDoNot = (t: Tok[], i: number) => t.slice(Math.max(0, i - 3), i).some(x => /^(en|et|emme|ette)$/.test(x.w));
/** The learner or someone goes somewhere. «Tulla», «mennä» count only after «haluan», «voin»: «pitäisi tulla kirjasto» is right. */
const going = (t: Tok[], i: number) => {
  const w = t[i]!.w;
  if (NEG_DIRECTION.has(w)) return w === "tule" ? weDoNot(t, i) : negated(t, i);                  // «huomenna ei tule bussi» is right
  return isVerb(DIRECTION_VERBS, w) && (!/^(tulla|mennä)$/.test(w) || t.slice(Math.max(0, i - 3), i).some(x => PERSONAL.has(x.w) || (isVerb(MODALS, x.w) && !/^(haluaa|osaa|aikoo)/.test(x.w)) || /^(en|et|emme|ette)$/.test(x.w)));
};
/** «Soitan lääkäri»: a person who is called answers «to whom?», which is another question. */
const calls = (t: Tok[], verb: number, i: number) => /^soit/.test(t[verb]!.w) && PERSON.test(t[i]!.w);
/** Nothing is said ABOUT the noun after it: «minulla ei ole auto» — but «minulla ei ole auto kunnossa» is right. */
const endsThere = (t: Tok[], i: number) => { const n = t[i + 1]; return !n?.joined || ADVERBS.has(n.w) || /^(ja|tai|eikä|koska|mutta|kun|jos|kotona|täällä|siellä)$/.test(n.w); };
/** «Minulla ei ole auto» lacks a thing; a state, a season, a day («ei ole nälkä, talvi, syntymäpäivä»), «ei ole vika, vaan …» and «ei ole kurssi vielä alkanut» do not. */
const isLacking = (t: Tok[], who: number, i: number) => t[who]!.w !== "kyseessä" && !/^(kiire|nälkä|jano|talvi|kevät|kesä|syksy|loma|joulu|juhannus|pääsiäinen|.*päivä)$/.test(t[i]!.w)
  && t[i + 1]?.w !== "vaan" && !t.slice(i + 1, i + 4).some(y => /[nlrs][uy]t$/.test(y.w));
const isNumber = (w: string) => /^\d+$/.test(w) && Number(w) >= 2;

/** The sentence where the message ends: the name, address and phone lines below it are short and are stepped over (at most four). */
const beforeSignature = (ss: Sentence[]) => { let e = ss.length; for (let k = 0; k < 4 && e > 2 && ss[e - 1]!.toks.length <= 3; k++) e--; return e; };

/* ---------- rules ---------- */
type Find = (ss: Sentence[], ctx: OwnTextContext, text: string) => Hit[] | "whole" | null;
interface Rule { id: string; layer: OwnTextLayer; find: Find }

/** Order inside a layer = what hurts understanding most comes first. */
const RULES = [
  { id: "no-reason", layer: "content", find: (ss, ctx) =>
    ctx.kind === "opinion" && ss.length >= 2 && ss.length <= 6 && !ss.some(s => s.toks.some(t => REASONS.has(t.w))) ? "whole" : null },
  { id: "no-greeting", layer: "content", find: (_ss, ctx, text) =>
    (ctx.kind === "message" || ctx.kind === "formal") && !GREETING.test(text) ? "whole" : null },
  { id: "no-closing", layer: "content", find: (ss, ctx, text) =>
    (ctx.kind === "message" || ctx.kind === "formal") && ss.length >= 2 && !CLOSING.test(text.slice(ss[Math.max(1, beforeSignature(ss) - 3)]!.start)) ? "whole" : null },
  { id: "koska-alone", layer: "content", find: ss => ss.flatMap((s, k) => {
    const t = s.toks;                                                                  // «Miksi? Koska …» answers a question
    return t[0]!.w === "koska" && !/^(tahansa|vain|hyvänsä)$/.test(t[1]?.w ?? "") && t.length >= 3 && !s.end.includes("?") && !ss[k - 1]?.end.includes("?") && t.slice(1).every(x => x.joined) ? [[t[0]!, t[t.length - 1]!] as Hit] : [];
  }) },
  { id: "minulla-on", layer: "form", find: ss => eachWord(ss, (t, i) => {
    const w = t[i]!.w;
    if (w === "minulla" || w === "sinulla" || w === "meillä") { const j = t[i + 1]; return j?.joined && /^(olen|olet|olemme)$/.test(j.w) ? [t[i]!, j] : null; }
    if (!/^(olen|olet|olemme|olin)$/.test(w)) return null;
    const j = after(t, i, new Set([...ADVERBS, "uusi", "iso", "pieni", "yksi"]));
    return j > 0 && (STATES.has(t[j]!.w) || POSSESSED.has(t[j]!.w)) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "must-whom", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const w = t[i]!.w, n = t[i + 1], p = t[i - 1]?.w;
    if (/^(en|et|emme|ette|ei|eivät)$/.test(w) && n?.joined && n.w === "tarvitse" && t[i + 2]?.joined && isInf(x, t[i + 2]!.w))      // «hän ei tarvitse tulla»
      return !/^(ei|eivät)$/.test(w) || (p && /^(hän|he)$/.test(p)) ? [/^ei/.test(w) ? t[i - 1]! : t[i]!, n] : null;
    const v = /^(ei)$/.test(n?.w ?? "") && t[i + 2]?.w === "tarvitse" ? t[i + 3] : /^(pitää|pitäisi|täytyy)$/.test(n?.w ?? "") ? t[i + 2] : undefined;
    if (v?.joined && v.w === "olla" && n!.joined && ((isOne(x, w) && PERSON.test(w)) || PEOPLE.has(w))) return [t[i]!, n!];      // «lapsi pitää olla kotona»; «passi pitää olla mukana» is common usage
    if (!n?.joined || p === "ja" || p === "tai" || /st[aä]$/.test(t[i + 2]?.w ?? "")) return null;      // «minä pitää kahvista» is liking
    return (/^(minä|sinä|me|te)$/.test(w) && /^(pitää|pitäisi|täytyy)$/.test(n.w)) || (/^(hän|he)$/.test(w) && n.w === "täytyy") ? [t[i]!, n] : null;
  }) },
  { id: "negation", layer: "form", find: ss => eachWord(ss, (t, i) => {
    if (!NEGATIVE.has(t[i]!.w)) return null;
    const j = after(t, i);
    if (j < 0) return null;
    const w = t[j]!.w;
    if (NEGATIVE_ALL.has(t[i - 1]?.w ?? "") || w === "voin" || w === "voivat") return null;
    return (P1.has(w) || P2.has(w) || P3.has(w) || P1P.has(w) || P2P.has(w) || P3P.has(w) || PAST_FINITE.has(w)) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "person", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const w = t[i]!.w, n = t[i + 1], p = t[i - 1]?.w;
    if (!n?.joined || n.cap || n.w === "alan" || (p && /^(ja|tai|eikä|kuin|sekä|oma|toinen|vai|jonka|jota)$/.test(p))) return null;      // «onko hän Annan sisko?»
    if ((w === "ne" || !/^(minä|sinä|hän|me|te|he)$/.test(w)) && t.slice(0, i).some(y => TAKES_VERB.test(y.w))) return null;              // «voitko ne lähettää?»
    // the negative verb has a person too: «minä en», «ihmiset eivät»; «minä voi» counts only outside a negative clause
    const no = ({ minä: "en", sinä: "et", hän: "ei", me: "emme", te: "ette", he: "eivät" } as Record<string, string>)[w];
    if (NEGATIVE.has(n.w) && (no ? n.w !== no : PEOPLE.has(w) && n.w === "ei")) return [t[i]!, n];
    if (w === "ne" && (n.w === "on" || (P3.has(n.w) && !/^(voi|saa|tulee|pitää)$/.test(n.w)))             // «ne voi pestä» = they can be washed
      && !t.slice(i + 2, i + 6).some(y => /(t|d|l|r|n|st)[uy]$|t[aä]v[aä]$/.test(y.w) || (n.w === "on" && isInf(x, y.w)))) return [t[i]!, n];
    if (/^(minä|me|he)$/.test(w) && /^(voi|saa|syö|juo|käy)$/.test(n.w) && !negated(t, i)) return [t[i]!, n];
    if (n.w === "pitää") return null;
    const bad = w === "minä" ? P2.has(n.w) || P3.has(n.w) || P3P.has(n.w) || P1P.has(n.w)
      : w === "sinä" ? P1.has(n.w) || P3.has(n.w) || P3P.has(n.w)
      : w === "hän" ? P1.has(n.w) || P2.has(n.w) || P3P.has(n.w)
      : w === "me" ? P1.has(n.w) || P3.has(n.w) || P3P.has(n.w)
      : w === "te" ? P3.has(n.w) || P3P.has(n.w)
      : w === "he" ? P3.has(n.w) || P1.has(n.w)
      : PEOPLE.has(w) ? P3.has(n.w) && n.w !== "on" && n.w !== "tulee" : false;       // «lapset tulee hakea» is standard for «must»
    if (bad) return [t[i]!, n];
    const a = t[i + 2];
    if (PLURAL_THINGS.has(w) && n.w === "on" && a?.joined && ADJECTIVES.has(a.w) && !t[i + 3]?.joined) return [t[i]!, a];
    if (!isMany(x, w) && !/^(molemmat|monet|jotkut|useimmat)$/.test(w)) return null;
    if (n.w === "on") {                                                                 // «vaatteet on ostettu», «kirjat on palautettava», «liput on hyvä varata» are right
      const rest = t.slice(i + 2, i + 6).map(y => y.w);
      return a?.joined && !rest.some(y => /(t|d|l|r|n|st)[uy]$|t[aä]v[aä]$|^pakko$|^syytä$/.test(y) || isInf(x, y)) ? [t[i]!, n] : null;
    }
    return P3.has(n.w) && n.w !== "tulee" && /(j[aä]t|l[aä]iset|miehet|naiset|naapurit|vanhemmat|pojat|tytöt|lääkärit|kaverit|ystävät|jäsenet)$/.test(w) ? [t[i]!, n] : null;     // «asiat näkee itse» = one sees things for oneself
  }) },
  { id: "agree", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const w = t[i]!.w, n = t[i + 1], p = t[i - 1]?.w ?? "";
    if (w === "ovat") {                                                   // «lapset ovat iloinen»
      const j = after(t, i, new Set([...ADVERBS, "tosi", "todella", "hyvin", "erittäin", "liian"]));
      return j > 0 && !t[j + 1]?.joined && !/(inen|[aä]v[aä])$/.test(t[j + 1]?.w ?? "") && !ADJECTIVES.has(t[j + 1]?.w ?? "") && (ADJECTIVES.has(t[j]!.w) || /l[aä]inen$/.test(t[j]!.w)) ? [t[i]!, t[j]!] : null;      // «iloinen, ystävällinen perhe»
    }
    if (!n?.joined || !/^(uusi|vanha|iso|pieni|hyvä|kaunis|kallis|halpa|mukava|käytetty|suuri|tärkeä)$/.test(w)) return null;
    if (isMany(x, n.w)) return !/^(yhtä|kuin)$/.test(p) ? [t[i]!, n] : null;            // «pieni lapset»
    return LOCAL.test(n.w) && !isOne(x, n.w) && !isCompound(x, n.w) && !NOT_NOUN.has(n.w) && n.w.length > 5 && /^(uusi|vanha|iso|pieni|suuri|kaunis)$/.test(w) && !isInf(x, n.w)      // «asun uusi asunnossa»
      && !(w === "uusi" && /[sl]t[aä]$/.test(n.w))                                                           // «tilasin uusi netistä»: the new one, from the net
      && !t.slice(0, i).some(y => /^(on|onko|oli|olisi|olisiko|olivat|olla|olen|olet|olemme|olin|ole|ollut|tuli|jo|kuin|näyttää|tuntuu)$/.test(y.w)) && i > 0 ? [t[i]!, n] : null;
  }) },
  { id: "where-to", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    if (!going(t, i)) return null;
    const j = after(t, i);
    if (j < 0 || VEHICLES.has(t[j]!.w) || nameAfter(t, j) || postposed(t, j) || (PERSON.test(t[j]!.w) && (/^tul/.test(t[i]!.w) || !/lääkäri$/.test(t[j]!.w)))) return null;         // «tulla opettaja»: who, not where
    if (/^(kädessä|selässä|päässä|sylissä|kainalossa|mukana)/.test(t[j + 1]?.w ?? "")) return null;                                                  // «menen reppu selässä»
    return (PLACES.has(t[j]!.w) && !TIMES.has(t[j]!.w)) || isGoal(x, t, j) || (/^(uusi|iso|pieni|vanha|toinen)$/.test(t[j]!.w) && t[j + 1]?.joined) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "where", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    if (!isVerb(LOCATION_VERBS, t[i]!.w) && !(NEG_LOCATION.has(t[i]!.w) && negated(t, i)) && !(t[i]!.w === "käy" && /^(en|et|emme|ette)$/.test(t[i - 1]?.w ?? ""))) return null;
    if (t[i]!.w === "käydä" && !t.slice(Math.max(0, i - 3), i).some(y => PERSONAL.has(y.w) || isVerb(MODALS, y.w))) return null;      // «minun täytyy käydä kurssi» is right
    const j = after(t, i);
    if (j > 0 && (nameAfter(t, j) || postposed(t, j) || TIMES.has(t[j]!.w) || (/lääkäri$/.test(t[j]!.w) && !/^k[äa]/.test(t[i]!.w)))) return null;       // «työskentelen lääkäri …»: who, not where
    if (j > 0 && /^(asu|käy|käv)/.test(t[i]!.w) && (isGoal(x, t, j) || (/^(uusi|iso|pieni|vanha)$/.test(t[j]!.w) && t[j + 1]?.joined === true))) return [t[i]!, t[j]!];
    return j > 0 && PLACES.has(t[j]!.w) && !LANGUAGES.has(t[j]!.w) || (j > 0 && /^(asu|käy|käv)/.test(t[i]!.w) && PLACES.has(t[j]!.w)) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "by-what", layer: "form", find: ss => eachWord(ss, (t, i) => {
    if (!going(t, i) || (NEG_DIRECTION.has(t[i]!.w) && !weDoNot(t, i))) return null;
    const j = after(t, i);
    return j > 0 && !/^mukana/.test(t[j + 1]?.w ?? "") && VEHICLES.has(t[j]!.w) && !nameAfter(t, j) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "buy-where", layer: "form", find: ss => eachWord(ss, (t, i) => {
    if (!/^(ostan|ostin|ostamme|ostimme|tilaan|tilasin)$/.test(t[i]!.w)) return null;
    const j = after(t, i);
    return j > 0 && /^(kauppa|ruokakauppa|kirpputori|apteekki|kioski|netti)$/.test(t[j]!.w) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "verb-chain", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const w = t[i]!.w, j = after(t, i);
    if (j < 0) return null;
    if (/^(pyydän|pyydämme|pyysin|pyysimme|autan|autoin|auttoi)$/.test(w) && /^(teitä|sinua|häntä|heitä|minua|meitä)$/.test(t[j]!.w) && t[j + 1]?.joined && isInf(x, t[j + 1]!.w)) return [t[i]!, t[j + 1]!];
    if ((isVerb(DIRECTION_VERBS, w) || (NEG_DIRECTION.has(w) && w !== "muuta" && /^(en|et|emme|ette)$/.test(t[i - 1]?.w ?? "")) || isVerb(MAAN_VERBS, w)) && isInf(x, t[j]!.w)) return [t[i]!, t[j]!];      // «menen ostaa»
    return (isVerb(MODALS, w) || (NEG_MODALS.has(w) && negated(t, i))) && !/^eh[dt]i/.test(w) && MAAN.test(t[j]!.w) && !MAAN_NOUNS.has(t[j]!.w) && fromVerb(x, t[j]!.w) && !(/^halu/.test(w) && OUT_TO.has(t[j]!.w)) ? [t[i]!, t[j]!] : null;      // «haluan ostamaan»
  }) },
  { id: "weekday", layer: "form", find: ss => eachWord(ss, (t, i) => {
    if (!WEEKDAYS.has(t[i]!.w)) return null;
    const before = t.slice(0, i), prev = t[i - 1];
    if (!prev || !t[i]!.joined || /^(joka|ensi|viime|tämä|seuraava|koko|yksi|ja|tai|vai|on|oli|eli|kuin)$/.test(prev.w)) return null;
    if (before.some(x => /^(on|oli|olisi|olla|sopii|kävisi|sopisi|käy|tulee|alkaa)$/.test(x.w))) return null;
    const verb = before.map(x => x.w).findIndex((w, k) => PERSONAL.has(w) || (NEG_DIRECTION.has(w) && negated(before, k)) || w === "tule" || w === "tulkaa");
    if (verb < 0) return null;
    const n = t[i + 1];
    return !n || !n.joined || /^(kello|klo|\d+)$/.test(n.w) ? [prev, t[i]!] : null;
  }) },
  { id: "month", layer: "form", find: (ss, _ctx, text) => eachWord(ss, (t, i) => {
    if (!MONTHS.has(t[i]!.w)) return null;
    const p = t[i - 1];
    if (!p) return null;
    if (/^\d{1,2}$/.test(p.w)) return /^\.\s*$/.test(text.slice(p.end, t[i]!.start)) ? [p, t[i]!] : null;                     // «5. toukokuu»
    if (!t[i]!.joined || /^(joka|ensi|viime|tämä|seuraava|koko|ja|tai|vai|on|oli|eli|kuin)$/.test(p.w)) return null;
    const n = t[i + 1];
    return t.slice(0, i).some(x => PERSONAL.has(x.w)) && !t.slice(0, i).some(x => /^(on|oli|olisi|olla|sopii|tulee|alkaa)$/.test(x.w)) && !n?.joined ? [p, t[i]!] : null;
  }) },
  { id: "year", layer: "form", find: ss => eachWord(ss, (t, i) => {
    const n = t[i + 1];
    if (!n?.joined) return null;
    return (/^(19|20)\d\d$/.test(t[i]!.w) && t[i]!.w !== "2000" && /^(vuonna|vuodessa)$/.test(n.w)) || (t[i]!.w === "vuodessa" && /^(19|20)\d\d$/.test(n.w) && n.w !== "2000" && !/[aä]$/.test(t[i + 2]?.joined ? t[i + 2]!.w : "")) ? [t[i]!, n] : null;
  }) },
  { id: "quantity", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const w = t[i]!.w, n = t[i + 1];
    if (!n?.joined) return null;
    const next = t[i + 2]?.joined ? t[i + 2]! : null, moved = t.slice(0, i).some(y => /^(autt|auta|vaikut|kiinnost)/.test(y.w));      // «ovat auttaneet paljon ystävät», «minua kiinnostaa enemmän historia»
    if (t[i - 1]?.w === "noin" && PERSON.test(n.w)) return null;                                                                      // «noin kahdeksan opettaja tuli»: around eight
    if (next && isNumber(next.w)) return null;                                                                                     // «Koulukatu 5 asunto 12»
    if (w === "ennen" && next && !PERSONAL.has(next.w) && !/^(ja|tai|mutta|koska|kun)$/.test(next.w)) return null;                 // «ennen ruoka oli halvempaa»: formerly
    if (w === "lähellä" && next) return null;                                                                                      // «kodin lähellä kauppa ja koulu ovat …»
    if (w === "ilman" && /^(laatu|lämpötila|kosteus|suunta|paine)$/.test(n.w)) return null;                                        // of the air
    if (/^(ennen|lähellä|yhtään|enemmän|vähemmän|useita|ilman)$/.test(w) && isThing(x, t, i + 1) && !moved && !/^(jota|joita|sitä|niitä|mitä|ennen|lähellä)$/.test(t[i - 1]?.w ?? "")) return [t[i]!, n];
    if (/^\d+$/.test(w) && (/^\d/.test(t[i - 1]?.w ?? "") || /^(19|20)\d\d$/.test(w))) return null;                    // «1.9.2023 poika», «klo 17.30 kurssi»
    if (/^(kello|klo|vuonna|viikolla|numero|nro|sivu|linja|puoli|vaille|yli)$/.test(t[i - 1]?.w ?? "")) return null;
    if (w === "paljon" && moved) return null;
    if (NUMERALS.has(w) && !/^(yksi|kuin)$/.test(t[i - 1]?.w ?? "") && (isThing(x, t, i + 1) || isMany(x, n.w))) return [t[i]!, n];
    if (/^(kuinka|miten|niin|liian|yhtä)$/.test(t[i - 1]?.w ?? "") && w === "paljon") return null;
    const adjective = ADJECTIVES.has(n.w) && t[i + 2]?.joined === true && (COUNT_NOUNS.has(t[i + 2]!.w) || MASS_NOUNS.has(t[i + 2]!.w) || PLURALS.has(t[i + 2]!.w));
    if (adjective && (NUMERALS.has(w) || isNumber(w) || w === "paljon" || w === "ilman")) return [t[i]!, t[i + 2]!];
    if (NUMERALS.has(w) || isNumber(w)) {
      return COUNT_NOUNS.has(n.w) ? [t[i]!, n] : null;
    }
    if (w === "paljon" || w === "vähän") return MASS_NOUNS.has(n.w) && n.w !== "aika" || (w === "paljon" && PLURALS.has(n.w)) ? [t[i]!, n] : null;
    if (w === "ilman") return MASS_NOUNS.has(n.w) || COUNT_NOUNS.has(n.w) || OBJECT_NOUNS.has(n.w) ? [t[i]!, n] : null;
    return null;
  }) },
  { id: "have-not", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    if (/(ll|ss)[aä]$/.test(t[i]!.w) && t[i + 1]?.w === "ei" && t[i + 2]?.w === "ole" && t[i + 1]!.joined && t[i + 2]!.joined) {
      const k = after(t, i + 2, new Set([...ADVERBS, "yhtään"]));
      if (k > 0 && isThing(x, t, k) && endsThere(t, k) && isLacking(t, i, k)) return [t[i + 1]!, t[k]!];
    }
    if (/^(älä|älkää)$/.test(t[i]!.w)) {                                              // «älkää lähettäkö muistutus»
      const v = after(t, i), k = v > 0 ? after(t, v) : -1;
      if (k > 0 && isThing(x, t, k) && endsThere(t, k)) return [t[i]!, t[k]!];
    }
    if (NEGATIVE.has(t[i]!.w)) {                                                       // «en syö kala»
      const v = after(t, i), k = v > 0 ? after(t, v) : -1;
      if (k > 0 && ACTING.has(t[v]!.w) && isThing(x, t, k) && !LANGUAGES.has(t[k]!.w) && !(t[k + 1]?.joined && isInf(x, t[k + 1]!.w))) return [t[i]!, t[k]!];
    }
    if (!/^(minulla|sinulla|hänellä|meillä|teillä|heillä|siellä|täällä)$/.test(t[i]!.w) || t[i + 1]?.w !== "ei" || t[i + 2]?.w !== "ole") return null;
    const j = after(t, i + 2, new Set([...ADVERBS, "yhtään", "paljon"]));
    return j > 0 && t[i + 1]!.joined && t[i + 2]!.joined && endsThere(t, j) && isLacking(t, i, j) && (COUNT_NOUNS.has(t[j]!.w) || MASS_NOUNS.has(t[j]!.w) || OBJECT_NOUNS.has(t[j]!.w)) ? [t[i + 1]!, t[j]!] : null;
  }) },
  { id: "object", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    if ((isVerb(MODALS, t[i]!.w) && !/^(pitää|pitäisi|täytyy)$/.test(t[i - 1]?.w ?? "")) || (NEG_MODALS.has(t[i]!.w) && weDoNot(t, i))) {          // «haluan juoda kahvi»; «sitä ei saa tehdä lapsi yksin» is right
      const v = after(t, i);
      if (v > 0 && OBJECT_INF.has(t[v]!.w)) {
        const k = after(t, v);
        if (k > 0 && !LANGUAGES.has(t[k]!.w) && !postposed(t, k) && !TIMES.has(t[k]!.w) && (isThing(x, t, k) || (SMALL_ADJECTIVES.has(t[k]!.w) && t[k + 1]?.joined === true && isThing(x, t, k + 1)))) return [t[v]!, isThing(x, t, k) ? t[k]! : t[k + 1]!];
      }
    }
    const who = t[i - 1]?.w ?? "", acts = ACTS.has(t[i]!.w) && t[i]!.joined && (/^(hän|se|joka|kuka|aina|usein)$/.test(who) || isOne(x, who));
    const done = HAS_DONE.has(t[i]!.w) && t.slice(Math.max(0, i - 4), i).some(y => /^(olen|olet|olemme|olin|olimme|en|et|emme)$/.test(y.w));
    if (/^(teen|maksan)$/.test(t[i]!.w) && i > 0 && !/^(minä|ja|mutta|aina|usein|nyt)$/.test(who)) return null;            // of tea, of liver
    if (acts || done) { const j = after(t, i); return j > 0 && !LANGUAGES.has(t[j]!.w) && isGoal(x, t, j) && !calls(t, i, j) && endsThere(t, j) ? [t[i]!, t[j]!] : null; }
    if (!isVerb(OBJECT_VERBS, t[i]!.w)) return null;
    const j = after(t, i);
    if (j < 0) return null;
    if (nameAfter(t, j) || postposed(t, j) || TIMES.has(t[j]!.w) || calls(t, i, j) || /^(kortti|korttimaksu)$/.test(t[j]!.w)) return null;
    return OBJECT_NOUNS.has(t[j]!.w) || (!LANGUAGES.has(t[j]!.w) && isThing(x, t, j)) || (OBJECT_ADJECTIVES.has(t[j]!.w) && t[j + 1]?.joined === true) ? [t[i]!, t[j]!] : null;
  }) },
  { id: "like", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const keep = isVerb(LIKE_KEEP, t[i]!.w);
    if (!keep && !isVerb(LIKE_VERBS, t[i]!.w)) return null;
    const j = after(t, i, LIKE_ADVERBS);
    if (j > 0 && ((/k[oö]$/.test(t[i]!.w) && /^(sinä|hän|te|he)$/.test(t[j]!.w)) || t.slice(0, i).some(y => /st[aä]$|^siitä$/.test(y.w)) || (keep && /^(tauko|puhe|esitelmä|kokous|juhla|juhlat|loma|tunti|kurssi)$/.test(t[j]!.w)))) return null;      // «siitä tykkää opettajakin»; «pidän tauon» is to hold
    if (j > 0 && (!/^pidä$/.test(t[i]!.w) || negated(t, i)) && ((isThing(x, t, j) && !/^huoli$/.test(t[j]!.w)) || (/^(se|tämä|hän|sinä)$/.test(t[j]!.w) && !t[j + 1]?.joined))) return [t[i]!, t[j]!];
    if (j < 0 || !LIKED.has(t[j]!.w)) return null;
    return keep && /(a|ä)$/.test(t[j]!.w) && !/^(kissa|koira|sauna|metsä|elokuva)$/.test(t[j]!.w) ? null : [t[i]!, t[j]!];
  }) },
  { id: "help-whom", layer: "form", find: ss => eachWord(ss, (t, i) => {
    const n = t[i + 1], w = t[i]!.w;
    if (!n?.joined) return null;
    const k = /^(vanhat|nuoret|monet|uudet|köyhät|sairaat)$/.test(n.w) && t[i + 2]?.joined ? t[i + 2]! : n;
    if (HELP_ASK.test(w) && /^(minulle|sinulle|hänelle|meille|teille|heille)$/.test(n.w)) return [t[i]!, n];
    if (/^(soitan|soitat|soittaa|soitamme|soitin|soitti|soittaisin)$/.test(w)) { const j = after(t, i); if (j > 0 && PERSON.test(t[j]!.w) && !nameAfter(t, j) && (!/^soitt[ai]/.test(w) || /^(hän|aina|usein)$/.test(t[i - 1]?.w ?? ""))) return [t[i]!, t[j]!]; }      // «soitan lääkäri», but «Annalle soitti isä»
    const goal = t.slice(i + 2).some(y => /^(ulos|ylös|alas|sisään)$|([aeiouyäö])\1n$|seen$/.test(y.w));           // «autoin lapset autoon» is right
    if (/^(autan|autamme|autoin|autoimme)$/.test(w) && PEOPLE.has(k.w) && !goal) return [t[i]!, k];
    if (/^(odotan|odotamme|odotin)$/.test(w) && /^(vastaus|vastauksen|vastaukset|viesti|viestin)$/.test(n.w) && !(/n$/.test(n.w) && t[i + 2]?.joined)) return [t[i]!, n];
    if (/^(autan|autat|auta|auttaa|autamme|auttaisin|auttaisit|autoin|auttoi|odotan|odota|odottaa|odotamme)$/.test(w)) return /^(minut|sinut|hänet|meidät|teidät|heidät)$/.test(n.w) && !(/^autt?o/.test(w) && t[i + 2]?.joined) && !goal ? [t[i]!, n] : null;
    if (/^(soitan|soita|soittaa|soitin|soittaisin|soittaisit)$/.test(w)) return /^(minut|sinut|hänet|minua|sinua|teitä|teidät)$/.test(n.w) ? [t[i]!, n] : null;
    return null;
  }) },
  { id: "whose", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {
    const n = t[i + 1];
    if (!n?.joined || (n.w === "jälkeen" && t[i + 2]?.joined && /n$/.test(t[i + 2]!.w) && !PERSONAL.has(t[i + 2]!.w))) return null;      // «viikko jälkeen joulun»
    if (/^(kanssa|takia|vuoksi|luona|luokse|jälkeen|aikana)$/.test(n.w) && (isThing(x, t, i) || isMany(x, t[i]!.w))) return [t[i]!, n];
    return (n.w === "kanssa" && WITH_WHOM.has(t[i]!.w)) || (/^(jälkeen|aikana|takia|luona|vuoksi)$/.test(n.w) && EVENT_NOUNS.has(t[i]!.w)) ? [t[i]!, n] : null;
  }) },
  { id: "language", layer: "form", find: ss => eachWord(ss, (t, i) => {
    if (!isVerb(LANGUAGE_VERBS, t[i]!.w)) return null;
    const j = after(t, i, new Set([...ADVERBS, "hyvin", "vähän", "vain", "paljon"]));
    return j > 0 && LANGUAGES.has(t[j]!.w) && t[j + 1]?.w !== "toisena" ? [t[i]!, t[j]!] : null;
  }) },
  { id: "since", layer: "form", find: ss => eachWord(ss, (t, i, s) => {
    const m = t[i + 1], d = t[i + 2];                                     // «hana vuotaa jo kaksi viikkoa»
    if (t[i]!.w === "jo" && m?.joined && d?.joined && (NUMERALS.has(m.w) || isNumber(m.w)) && /^(vuotta|kuukautta|viikkoa|päivää|tuntia)$/.test(d.w) && !/^(sitten|ennen|aikaisemmin|etukäteen|vanha|vanhempi)$/.test(t[i + 3]?.w ?? "") && !/^(on|olen|olet)$/.test(t[i - 1]?.w ?? "")
      && !t.some(y => /([nlrs][uy]t|[nlrs]eet|t[uy]|in|imme|oli|olivat|ensi|kunnes|siitä|siitähän)$/.test(y.w))) {
      const v = t.slice(Math.max(0, i - 5), i).reverse().find(y => P1.has(y.w) || P1P.has(y.w) || P3.has(y.w) || y.w === "on");
      if (v) return [v, d];
    }
    if (!CONTINUING.has(t[i]!.w) || s.toks.some(x => /^(vielä|enää|ensi|seuraavat|ainakin|kunnes|viikossa|kuukaudessa|vuodessa)$/.test(x.w))) return null;
    const since = t.findIndex((x, k) => k > i && x.w === "vuodesta");
    if (since > 0) return [t[i]!, t[Math.min(since + 1, t.length - 1)]!];
    for (let j = i + 1; j <= i + 5 && j < t.length && t[j]!.joined; j++)
      if (DURATION.has(t[j]!.w) && (NUMERALS.has(t[j - 1]!.w) || isNumber(t[j - 1]!.w))) return [t[i]!, t[j]!];
    return null;
  }) },
  { id: "thanks-for", layer: "form", find: ss => eachWord(ss, (t, i) => {
    const n = t[i + 1];
    return t[i]!.w === "kiitos" && n?.joined && (/^(kutsu|viesti|apu|lahja|kirje|tieto|tiedot|vastaus|ilta|tapaaminen)$/.test(n.w)
      || (!t[i + 2]?.joined && /^(viestin|avun|lahjan|kirjeen|vastauksen|eilen)$/.test(n.w))) ? [t[i]!, n] : null;
  }) },
  { id: "good-day", layer: "form", find: ss => ss.flatMap(s => {
    const t = s.toks, n = t[1];
    return t[0]!.w === "hyvä" && n?.joined && /^(päivä|ilta|syntymäpäivä|joulu|viikonloppu|matka|vappu|juhannus|pääsiäinen)$/.test(n.w) && t.length === 2 ? [[t[0]!, n] as Hit]
      : t.flatMap((x, i) => x.w === "kuuluu" && t[i + 1]?.joined && t[i + 1]!.w === "hyvä" && !t[i + 2]?.joined ? [[x, t[i + 1]!] as Hit] : []);
  }) },
  { id: "demand", layer: "tone", find: (ss, ctx) => ctx.kind !== "formal" ? null : ss.flatMap(s => {
    const t = s.toks, w = t[0]!.w;
    if (t.some(x => x.w === "jos")) return [];                            // «soita, jos tarvitset lisätietoja» is an offer
    if ((w === "anna" && /^(minulle|meille|takaisin)$/.test(t[1]?.w ?? "")) || (/^(vastaa|soita|kerro|lähetä|tule|korjaa|auta|hae)$/.test(w) && t[1]?.w !== "tervetulleeksi") || (/^(antakaa|vastatkaa|soittakaa|lähettäkää|tulkaa|korjatkaa)$/.test(w) && t.some(x => x.w === "heti" || x.w === "nopeasti")) || (t.length === 2 && w === "rahat" && t[1]!.w === "heti"))
      return [[t[0]!, t[Math.min(t.length - 1, 2)]!] as Hit];
    const k = t.findIndex(x => x.w === "haluan");                       // «I want» is fine in itself; «I want … at once» is a demand
    return k >= 0 && !negated(t, k) && !t.slice(k + 1, k + 3).some(x => isInf(ctx, x.w)) && t.slice(k).some(x => x.w === "heti") ? [[t[k]!, t[Math.min(t.length - 1, k + 1)]!] as Hit] : [];
  }) },
  { id: "written-suffix", layer: "tone", find: (ss, x) => eachWord(ss, (t, i) => {
    const n = t[i + 1];                                                                 // «meidän perhe» without the ending is accepted usage
    if (x.kind !== "message" && /^(minun|sinun|hänen|heidän)$/.test(t[i]!.w) && n?.joined && !SUFFIXED.test(t[i + 2]?.joined ? t[i + 2]!.w : "") && !t.slice(i + 3, i + 5).some(y => /.{3}(ni|si|nsa|nsä|mme|nne)$/.test(y.w) && y.w !== "tosi")
      && !/^(onko|olisiko|täytyykö|pitääkö|on|olisi)$/.test(t[i - 1]?.w ?? "") && !t.slice(i + 1, i + 5).some(y => /^(pitää|pitäisi|piti|täytyy|täytyi|kannattaa)$/.test(y.w))      // «minun aamulla pitää herätä»
      && (isOne(x, n.w) || isMany(x, n.w) || (/[aeiouyäö]t$/.test(n.w) && n.w.length > 5 && !/^ainoat$|[uy]t$/.test(n.w)) || (LOCAL.test(n.w) && n.w.length > 5 && !NOT_NOUN.has(n.w) && !isInf(x, n.w) && !/^(oma|yhtei|paris)/.test(n.w)))) return [t[i]!, n];
    return /^(minun|sinun|meidän|teidän)$/.test(t[i]!.w) && n?.joined && /^(mielestä|kanssa|luokse|takia)$/.test(n.w) ? [t[i]!, n] : null;
  }) },
  { id: "mina-start", layer: "tone", find: ss => {
    const own = ss.filter(s => s.toks[0]!.w === "minä" && s.toks[1]?.joined);
    return own.length >= 3 && own.length * 2 >= ss.length ? own.map(s => [s.toks[0]!, s.toks[1]!] as Hit) : [];
  } },
  { id: "stem", layer: "form", find: (ss, x) => eachWord(ss, (t, i) => {                // «kauppassa», «mökkille», «huonessa»: the dictionary form with an ending glued on
    const m = /^(.{3,}?)(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|n)$/.exec(t[i]!.w), one = (x.words ?? NO_WORDS).one;
    if (!m || t[i]!.cap && i > 0 || isInf(x, t[i]!.w) || (x.words ?? NO_WORDS).real.has(t[i]!.w)) return null;
    const base = m[1]!;
    if (!one.has(base) && !PLACES.has(base)) return null;
    const strong = /(kk|pp|tt|nk|nt|mp|lt|rt)[aeiouyäö]$/.test(base), eNoun = m[2] !== "n" && /[^aeiouyäö]e$/.test(base) && base.length > 4;
    return strong || eNoun || WEAKENING.has(base) || /nen$/.test(base) ? [t[i]!, t[i]!] : null;
  }) },
  { id: "dots", layer: "spelling", find: ss => eachWord(ss, (t, i) => DOTLESS.has(t[i]!.w) ? [t[i]!, t[i]!] : null) },
  { id: "comma", layer: "spelling", find: ss => eachWord(ss, (t, i) => {
    const p = t[i - 1];
    if (!t[i]!.joined || !p) return null;
    if (t[i]!.w === "että") return /^(luulen|toivon|tiedän|sanoi|sanoin|kerroin|kuulin|ajattelen|uskon|huomasin|mieltä|iloinen|tärkeää|hienoa|varma|pahoittelen|kirjoitit)$/.test(p.w) ? [p, t[i]!] : null;
    return t[i]!.w === "koska" && i >= 2 && !/^(ja|sekä|tai|eikä|vaan|mutta|vain|siis|eli|ei|juuri|siksi|en|tiedä|sitä|siitä|vai|lähinnä|osin|osittain|nimenomaan|siitäkin|ehkä|varsinkin|etenkin|erityisesti|pelkästään|että|et|aivan|kun|ihan)$/.test(p.w)
      && !/^(tahansa|vain|hyvänsä|viimeksi|sitten|haluat|haluatte|sopii|sinulle)$/.test(t[i + 1]?.w ?? "") ? [p, t[i]!] : null;
  }) },
] as const satisfies readonly Rule[];

export type OwnTextRuleId = typeof RULES[number]["id"];
export const OWN_TEXT_RULE_IDS: readonly OwnTextRuleId[] = RULES.map(r => r.id);
/** What spoken Finnish allows («mun kanssa», «ihmiset haluaa») or cannot show (a comma): not named in a reply written down as speech. */
export const OWN_TEXT_WRITTEN_ONLY: readonly OwnTextRuleId[] = ["written-suffix", "person", "comma"];

/** Every rule that fires on a text, in the rules' own order. */
export function findOwnTextCues(raw: string, ctx: OwnTextContext): OwnTextCue[] {
  const text = raw.normalize("NFC");
  const ss = sentencesOf(text);
  if (ss.length === 0) return [];
  return (RULES as readonly Rule[]).flatMap(r => {
    const hits = r.find(ss, ctx, text);
    if (!hits || hits.length === 0) return [];
    const spans = hits === "whole" ? [] : hits.map(([a, b]) => ({ start: a.start, end: b.end, fragment: text.slice(a.start, b.end) }));
    return [{ rule: r.id as OwnTextRuleId, layer: r.layer, spans }];
  });
}

/** The few cues a learner sees at once: message first, then form, then tone — a second form cue before anything about spelling. */
const TURNS: readonly OwnTextLayer[] = ["content", "form", "tone", "form", "spelling", "form"];
export function ownTextCues(raw: string, ctx: OwnTextContext, known: (rule: OwnTextRuleId) => boolean = () => true, max = OWN_TEXT_MAX_CUES): OwnTextCues {
  const all = findOwnTextCues(raw, ctx).filter(c => known(c.rule));
  const left = [...all], shown: OwnTextCue[] = [];
  for (let k = 0; shown.length < max && left.length > 0; k++) {
    const at = left.findIndex(c => c.layer === TURNS[k % TURNS.length]);
    if (at >= 0) shown.push(...left.splice(at, 1));
  }
  return { text: raw.normalize("NFC"), shown, more: left.length };
}

/** The learner-facing words of one rule (learning/exercises/b1/high-yield/own-text-cues-v1.json): a question, never the form. */
export interface OwnTextCard { id: string; rule: OwnTextRuleId; title_uk: string; ask_uk: string; examples: { fi: string; uk: string }[]; family: string | null }
export function validateOwnTextCard(x: unknown): x is OwnTextCard {
  const c = x as OwnTextCard;
  return Boolean(c) && typeof c.id === "string" && c.id === `cue-${c.rule}` && (OWN_TEXT_RULE_IDS as readonly string[]).includes(c.rule)
    && [c.title_uk, c.ask_uk].every(t => typeof t === "string" && t.trim().length > 0) && (c.family === null || typeof c.family === "string")
    && Array.isArray(c.examples) && c.examples.length >= 2 && c.examples.every(e => Boolean(e?.fi?.trim()) && Boolean(e?.uk?.trim()));
}
/** An example of the pattern on ANOTHER word: one that shares a word beginning with the learner's own fragment would give the form away. */
export function exampleFor(card: OwnTextCard, cue: Pick<OwnTextCue, "spans">): { fi: string; uk: string } | null {
  const stems = (s: string) => (s.toLocaleLowerCase("fi-FI").match(/\p{L}{4,}/gu) ?? []).map(w => w.slice(0, 4));
  const own = new Set(cue.spans.flatMap(x => stems(x.fragment.split(/\s+/).slice(-1)[0]!)));
  if (card.rule === "year") return card.examples[0] ?? null;            // the shared word «vuonna» is the pattern itself
  if (card.rule === "must-whom" && cue.spans.some(x => /tarvitse$/.test(x.fragment))) return card.examples.find(e => /tarvitse/.test(e.fi)) ?? null;      // «en tarvitse» needs the negative pattern
  return card.examples.find(e => !stems(e.fi).some(w => own.has(w))) ?? null;
}

/** Whether a cue still holds in the text being rewritten. «Gone» says the learner changed that place, not that it is right. */
export function cueStillThere(cue: OwnTextCue, text: string, ctx: OwnTextContext): boolean {
  return findOwnTextCues(text, ctx).some(c => c.rule === cue.rule);
}

/**
 * What repeats across the learner's own texts (error-bottleneck-deliberate on free production): a rule found in at least two
 * different texts written without the model. Computed from the saved texts each time — nothing new is stored, and a rule that
 * is not listed is simply not seen by these patterns.
 */
export const OWN_TEXT_REPEATS = 2;
/** Only the latest texts count, so a pattern leaves the list once the learner has written several texts without it. */
export const OWN_TEXT_RECENT = 8;
export interface OwnTextRepeat { rule: OwnTextRuleId; texts: number; latest: string }
export function ownTextRepeats(texts: readonly { text: string; kind: ClinicTaskKind | null }[], words?: OwnTextWords): OwnTextRepeat[] {   // oldest first
  const seen = new Map<OwnTextRuleId, OwnTextRepeat>();
  for (const t of texts.slice(-OWN_TEXT_RECENT)) for (const c of findOwnTextCues(t.text, { kind: t.kind, words })) {
    const was = seen.get(c.rule);
    seen.set(c.rule, { rule: c.rule, texts: (was?.texts ?? 0) + 1, latest: c.spans[c.spans.length - 1]?.fragment ?? "" });
  }
  return [...seen.values()].filter(r => r.texts >= OWN_TEXT_REPEATS)
    .sort((a, b) => b.texts - a.texts || OWN_TEXT_RULE_IDS.indexOf(a.rule) - OWN_TEXT_RULE_IDS.indexOf(b.rule));
}
