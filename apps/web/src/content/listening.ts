/** Listening lessons + their media, read from the single physical owners (learning/, assets/audio). */
import { admitMedia, answerPassages, admitVideo, cueParagraphs, heldOutReadingIds, isVideoLesson, listeningParts, parseVttCues, printedText, shuffleOptions, validateListeningLesson, validWordGlosses, type ListeningLesson, type ReadingGloss, type TimeAnchor, type VttCue } from "@hospodar/domain";
import sentenceStarts from "../../../../assets/audio/tts/harri/sentence-starts.json";
import data from "../../../../learning/exercises/b1/audio-long/lessons.json";
import courseData from "../../../../learning/exercises/b1/audio-long/course-lessons-v1.json";
import stories from "../../../../learning/exercises/b1/audio-long/human-stories.json";
import videoData from "../../../../learning/exercises/video/video-lessons-v1.json";
import videoManifest from "../../../../assets/video/open/available.json";
import novellaData from "../../../../learning/exercises/b1/audio-long/human-novellas-v1.json";
import novellaManifest from "../../../../assets/audio/human/selkonovellit/manifest.json";
import talkData from "../../../../learning/exercises/b1/audio-long/human-talk-v1.json";
import talkLecturers from "../../../../assets/audio/human/tamk-keskustelu/manifest.json";
import talkDigital from "../../../../assets/audio/human/sotepeda-digitaidot/manifest.json";
import talkMattila from "../../../../assets/audio/human/miestamo-mattila/manifest.json";
import talkMaths from "../../../../assets/audio/human/matikkakummit/manifest.json";
import talkBusiness from "../../../../assets/audio/human/yrittajan-matematiikka/manifest.json";
import talkFears from "../../../../assets/audio/human/oppimisen-pelot/manifest.json";
import talkSpeech from "../../../../assets/audio/human/puheterapeutin-tyo/manifest.json";
import talkSkills from "../../../../assets/audio/human/furman-taidot/manifest.json";
import talkHobby from "../../../../assets/audio/human/lammassaari-harrastus/manifest.json";
import talkChildren from "../../../../assets/audio/human/sinkkonen-lapset/manifest.json";
import talkTravel from "../../../../assets/audio/human/pesonen-matkailu/manifest.json";
import talkSelling from "../../../../assets/audio/human/peuhkuri-myynti/manifest.json";
import talkNature from "../../../../assets/audio/human/pajari-ymparisto/manifest.json";
import talkPlain from "../../../../assets/audio/human/airaksinen-selkokieli/manifest.json";
import talkHelping from "../../../../assets/audio/human/jatkotoimenpiteet/manifest.json";
import talkMosque from "../../../../assets/audio/human/moskeija-vierailu/manifest.json";
import talkChurch from "../../../../assets/audio/human/kirkko-vierailu/manifest.json";
import talkBakery from "../../../../assets/audio/human/leipomo-maatilalla/manifest.json";
import talkFarmer from "../../../../assets/audio/human/muhonen-viljelija/manifest.json";
import talkBerries from "../../../../assets/audio/human/hartikainen-mansikkatila/manifest.json";
import talkAccess from "../../../../assets/audio/human/saavutettava-opetus/manifest.json";
import talkStudent from "../../../../assets/audio/human/opiskelijan-nakokulma/manifest.json";
import talkTeaching from "../../../../assets/audio/human/kieli-opetuksessa/manifest.json";
import talkStudies from "../../../../assets/audio/human/opiskelu-ennen-ja-nyt/manifest.json";
import talkCleaning from "../../../../assets/audio/human/siivousfirma/manifest.json";
import talkTrade from "../../../../assets/audio/human/suomea-ammattiin/manifest.json";
import talkSynagogue from "../../../../assets/audio/human/synagoga-vierailu/manifest.json";
import talkCalls from "../../../../assets/audio/human/puheluita-toista/manifest.json";
import talkService from "../../../../assets/audio/human/palvelutilanteita/manifest.json";
import talkWork from "../../../../assets/audio/human/tyoelaman-puhetilanteet/manifest.json";
import talkOwner from "../../../../assets/audio/human/yrittajan-tarina/manifest.json";
import talkGreenTravel from "../../../../assets/audio/human/kestava-matkailu/manifest.json";
import talkVisitors from "../../../../assets/audio/human/matkailuinnovaatiot/manifest.json";
import talkEffects from "../../../../assets/audio/human/matkailun-vaikutukset/manifest.json";
import talkResearcher from "../../../../assets/audio/human/tutkijan-tyo/manifest.json";
import talkReader from "../../../../assets/audio/human/oppimisvaikeus-aikuisena/manifest.json";
import exam from "../../../../learning/exercises/b1/exam-patterns/mini-rehearsals-v1.json";
import training from "../../../../learning/exercises/b1/audio-training/index.json";
import inferenceBank from "../../../../learning/exercises/b1/high-yield/reading-inference-bank.json";
import glossBank from "../../../../learning/exercises/b1/audio-long/listening-glosses-v1.json";
import { builtFrom, knownUnits, learnerPool, showsDraft } from "./release.ts";

type Story = { id: string; title_fi: string; audio_path: string; transcript_path: string; duration_seconds: number; narrator: string;
  rights: string; audio_source: string; teacher_review: string; questions: { prompt_fi: string; options_fi: string[]; correct_index: number }[]; review_card?: unknown };
/** `line_uk`: the whole credit line where «who reads» alone would not name everyone (a story has a writer and a reader). */
export interface LessonCredit { credit: string; licence: string; source: string | null; line_uk?: string }

/** Human-voiced public-domain story → listening lesson. Options are shuffled per question: the source has every key first. */
const human: (ListeningLesson & { credit: LessonCredit })[] = learnerPool((stories as unknown as { items: Story[] }).items).flatMap(s => {
  const gate = admitMedia({ id: s.id, path: s.audio_path, rights: s.rights, narrator: s.narrator, audio_source: s.audio_source });
  if (!gate.ok) return [];
  const lesson = { id: s.id, title_fi: s.title_fi, path: s.audio_path, transcript_path: s.transcript_path, duration_seconds: s.duration_seconds,
    narrators_type: "human_single_narrator_public_domain_reading", teacher_review: s.teacher_review,
    questions: s.questions.map((q, i) => { const id = `${s.id}-q${i + 1}`; const sh = shuffleOptions(id, q.options_fi, q.correct_index);
      return { id, prompt_fi: q.prompt_fi, options_fi: sh.options, correct_index: sh.correct_index }; }),
    credit: { credit: `${s.narrator} (LibriVox)`, licence: gate.licence, source: gate.source },
    ...(s.review_card ? { review_card: s.review_card } : {}) };                                    // keeps the draft label honest
  return validateListeningLesson(lesson) ? [lesson] : [];
});

const examIds = new Set((exam as unknown as { blueprints: { skill_blocks: { item_id: string }[] }[] }).blueprints.flatMap(b => b.skill_blocks.map(x => x.item_id)));

/**
 * Short synthetic recordings of the nine theme situations (a dialogue and a notice each) and of two inference texts
 * (CURATED-09: they were saved but unused). One synthetic voice; like every lesson. The notice's slower and
 * the inference text's faster recording are offered only after the answers, to replay at another tempo.
 * The inference texts withheld for the delayed reading checks are never turned into LEARN listening.
 */
type TrainingLesson = { id: string; category: string; original_content_path: string; quality_status: string; transcript_fi: string;
  questions: { id: string; type?: string; prompt_fi?: string; statement_fi?: string; options?: string[]; options_fi?: string[];
    correct_index?: number; answer?: boolean; explanation_uk?: string; evidence_fi?: string }[];
  audio_versions: { path: string; variant: string; tempo_multiplier: number; duration_seconds: number }[] };
export interface AltRecording { variant: "scaffold_slow" | "challenge_fast"; path: string; tempo: number }
export type TrainingListening = ListeningLesson & { topic?: string; transcript_text: string; alternates: AltRecording[] };
const THEME_PLACE: Record<string, string> = { "01": "identity", "02": "housing", "03": "services", "04": "culture", "05": "travel",
  "06": "health", "07": "work", "08": "environment", "09": "society" };
const themeFiles = import.meta.glob("../../../../learning/exercises/b1/themes/*.json", { eager: true, import: "default" }) as
  Record<string, { id: string; reading: { title_fi: string }; listening: { title_fi: string }; speaking: object[]; writing: object[]; chunks: object[] }>;
// Theme units are stored apart from the recordings made of them: known here, so a recording's lesson can be tied to its title's unit.
for (const f of Object.values(themeFiles)) knownUnits(f.reading, f.listening, ...f.speaking, ...f.writing, ...f.chunks);
type InferenceItem = { id: string; title_fi: string };
const inferenceItems = (inferenceBank as unknown as { items: InferenceItem[] }).items;
export const heldOutReading = new Set(heldOutReadingIds(inferenceItems, [...examIds]));
/** The stored unit a training recording takes its Finnish title from (its text is the lesson's own transcript). */
const trainingTitleUnit = (t: TrainingLesson): { title_fi: string } | null => {
  if (t.original_content_path.endsWith("reading-inference-bank.json")) return inferenceItems.find(i => `${i.id}-audio` === t.id) ?? null;
  const theme = Object.values(themeFiles).find(f => t.original_content_path.endsWith(`/${f.id}.json`));
  return theme ? (t.category === "one_voice_dialogue_script" ? theme.listening : theme.reading) : null;
};
export const trainingLessons: TrainingListening[] = learnerPool((training as unknown as { lessons: TrainingLesson[] }).lessons).flatMap(t => {
  if (heldOutReading.has(t.id.replace(/-audio$/, ""))) return [];                      // a withheld check text, never in LEARN
  const normal = t.audio_versions.find(v => v.variant === "normal");
  const titleUnit = trainingTitleUnit(t), title = titleUnit?.title_fi ?? null;
  if (!normal || !titleUnit || !title) return [];
  const theme = /^(\d{2})-/.exec(t.id)?.[1];
  const lesson: TrainingListening = {
    id: t.id, title_fi: title, path: normal.path, duration_seconds: normal.duration_seconds, narrators_type: "single_finnish_tts",
    teacher_review: t.quality_status, transcript_text: t.transcript_fi,
    // The mission is choice-only: true/false becomes Oikein/Väärin (as in the exam and delayed checks); open questions are left out.
    questions: t.questions.flatMap(q => {
      const why = { ...(q.explanation_uk ? { why_uk: q.explanation_uk } : {}), ...(q.evidence_fi ? { evidence_fi: q.evidence_fi } : {}) };
      if (q.type === "true_false" && typeof q.answer === "boolean" && q.statement_fi)
        return [{ id: q.id, prompt_fi: q.statement_fi, options_fi: ["Oikein", "Väärin"], correct_index: q.answer ? 0 : 1, ...why }];
      const options = q.options ?? q.options_fi;
      return q.type !== "open" && options && typeof q.correct_index === "number" && q.prompt_fi
        ? [{ id: q.id, prompt_fi: q.prompt_fi, options_fi: options, correct_index: q.correct_index, ...why }] : [];
    }),
    alternates: t.audio_versions.filter(v => v.variant === "scaffold_slow" || v.variant === "challenge_fast")
      .map(v => ({ variant: v.variant as AltRecording["variant"], path: v.path, tempo: v.tempo_multiplier })),
    ...(theme && THEME_PLACE[theme] ? { topic: THEME_PLACE[theme] } : {}),
  };
  return validateListeningLesson(lesson) ? [builtFrom(lesson, t, titleUnit)] : [];
});

/** Long lessons of the course places that had none at B1+ (learning/plans/course-v1.json); same shape and voice as the others. */
const courseLessons = learnerPool((courseData as unknown as { lessons: ListeningLesson[] }).lessons).filter(validateListeningLesson);

/**
 * Listening on video: real speakers under an open licence (assets/video/open), the same mission as with a recording. A
 * video is a lesson only with captions (A11Y-03): they stay hidden in the task like any transcript, and are one press
 * away as recorded help. Its rights come from the video's own manifest entry.
 */
export type VideoListening = ListeningLesson & { video_id: string; level_target: string; poster_path: string; voice_uk: string; captions_note_uk: string; speak_fi: string; speak_uk: string };
type VideoSource = Parameters<typeof admitVideo>[0] & { captions_path?: string };
const videoSources = (videoManifest as unknown as { assets: VideoSource[] }).assets;
const videoCredit = new Map<string, LessonCredit>();
export const videoLessons: VideoListening[] = learnerPool((videoData as unknown as { lessons: VideoListening[] }).lessons).filter(l => {
  const source = videoSources.find(v => v.id === l.video_id);
  const gate = source ? admitVideo(source, l.subtitles_path) : null;
  if (!gate?.ok || source!.path !== l.path || source!.captions_path !== l.subtitles_path || !validateListeningLesson(l)) return false;
  videoCredit.set(l.id, { credit: gate.credit, licence: gate.licence, source: gate.source });
  return true;
});
export const videoLessonOf = (l: ListeningLesson): VideoListening | null => isVideoLesson(l) ? l as VideoListening : null;

/**
 * Short stories in easy Finnish read aloud by a person (assets/audio/human/selkonovellit, CC BY-SA 4.0; CURATED-09,
 * comprehensible-input): the same mission as with any recording. The captions follow the voice, not the printed page.
 * Writers, reader, licence and source come from the recordings' own manifest.
 */
export type NovellaListening = ListeningLesson & { recording_id: string; level_target: string; speak_fi: string; speak_uk: string };
const novellaSources = novellaManifest.items as { id: string; path: string; captions_path: string; text_author: string; reader: string | null }[];
const novellaCredit = new Map<string, LessonCredit>();
export const novellaLessons: NovellaListening[] = learnerPool((novellaData as unknown as { lessons: NovellaListening[] }).lessons).filter(l => {
  const source = novellaSources.find(x => x.id === l.recording_id);
  const gate = source ? admitMedia({ id: source.id, path: source.path, author: source.text_author, license: novellaManifest.license, source_page: novellaManifest.source_page }) : null;
  if (!gate?.ok || source!.path !== l.path || source!.captions_path !== l.subtitles_path || !validateListeningLesson(l)) return false;
  novellaCredit.set(l.id, { credit: gate.credit, licence: gate.licence, source: gate.source,
    line_uk: `Текст: ${source!.text_author}. ${source!.reader ? `Читає ${source!.reader}` : "Хто читає, видавець не вказав"}. Збірка «Opiskelijan hetkiä», проєкт VIERKO 2` });
  return true;
});
const novellaIds = new Set(novellaLessons.map(l => l.id));
export const isNovella = (l: { id: string }): boolean => novellaIds.has(l.id);

/**
 * Passages of real conversations at an ordinary speaking rate (assets/audio/human/<source>, open licences; kirja-puhe,
 * evidence-guided-listening). Each source keeps its own manifest: who speaks, the licence, where every passage was cut, and
 * the two sentences the screen says about the voices and about the text. Where the publisher does not say who says what, the
 * app does not guess. `spoken_forms` are words of the passage as they are said, beside the form one writes; the learner
 * recalls the written form before it is shown. A speaker who talks almost as one writes (near_written) has few such words or none.
 */
export interface SpokenForm { said_fi: string; written_fi: string }
export type TalkListening = ListeningLesson & { recording_id: string; topic: string; level_target: string; scene_uk?: string; speak_fi: string; speak_uk: string; spoken_forms: SpokenForm[]; near_written?: true };
type TalkSource = { speakers: string; license: string; source_page: string; about_uk: string; voice_uk: string; credit_uk: string; captions_note_uk: string; items: { id: string; path: string; captions_path: string; voice_uk?: string }[] };
const talkSources: TalkSource[] = [talkLecturers, talkDigital, talkMattila, talkMaths, talkBusiness, talkFears, talkSpeech,
  talkSkills, talkHobby, talkChildren, talkTravel, talkSelling, talkNature, talkPlain, talkHelping,
  talkMosque, talkChurch, talkBakery, talkFarmer, talkBerries, talkAccess,
  talkStudent, talkTeaching, talkStudies, talkCleaning, talkTrade, talkSynagogue,
  talkCalls, talkService, talkWork, talkOwner, talkGreenTravel, talkVisitors, talkEffects, talkResearcher, talkReader];
const talkSourceOf = (l: { path: string }): TalkSource | undefined => talkSources.find(m => m.items.some(x => x.path === l.path));
const talkCredit = new Map<string, LessonCredit>();
export const talkLessons: TalkListening[] = learnerPool((talkData as unknown as { lessons: TalkListening[] }).lessons).filter(l => {
  const from = talkSourceOf(l), source = from?.items.find(x => x.id === l.recording_id);
  const gate = source ? admitMedia({ id: source.id, path: source.path, author: from!.speakers, license: from!.license, source_page: from!.source_page }) : null;
  if (!gate?.ok || source!.path !== l.path || source!.captions_path !== l.subtitles_path || !validateListeningLesson(l)) return false;
  talkCredit.set(l.id, { credit: gate.credit, licence: gate.licence, source: gate.source, line_uk: from!.credit_uk });
  return true;
});
const talkIds = new Set(talkLessons.map(l => l.id));
export const isTalk = (l: { id: string }): boolean => talkIds.has(l.id);
/** The subject of the recording a passage was cut from, for the list. */
export const talkAbout = (l: { path: string }): string => talkSourceOf(l)!.about_uk;
/** Who speaks and about what, shown before listening, as an exam task also says it; never an answer. Null where the title is enough. */
export const sceneOf = (l: { id: string }): string | null => talkLessons.find(x => x.id === l.id)?.scene_uk ?? null;

/** A lesson with a real voice that ends in the learner's own turn aloud; what the screen says about its voice and its text. */
export interface LiveVoice { voice_uk: string; captions_note_uk: string; speak_fi: string; speak_uk: string; spoken_forms?: SpokenForm[] }
export const liveVoiceOf = (l: ListeningLesson): LiveVoice | null => videoLessonOf(l) ?? (isTalk(l) ? {
  voice_uk: talkSourceOf(l)!.items.find(x => x.path === l.path)?.voice_uk ?? talkSourceOf(l)!.voice_uk,   // one recording can hold acted and free talk
  captions_note_uk: talkSourceOf(l)!.captions_note_uk,
  speak_fi: (l as TalkListening).speak_fi, speak_uk: (l as TalkListening).speak_uk, spoken_forms: (l as TalkListening).spoken_forms } : isNovella(l) ? {
  voice_uk: "живий голос, повільне читання",
  captions_note_uk: "Текст новели — авторський. Де голос каже інакше, ніж надруковано, тут записано сказане. Час рядків виміряно автоматично, на слух його ніхто не звіряв.",
  speak_fi: (l as NovellaListening).speak_fi, speak_uk: (l as NovellaListening).speak_uk } : null);
/** Who speaks or reads in a lesson's human recording, with the licence; null for the synthetic voice. */
export const creditFor = (l: ListeningLesson): LessonCredit | null => videoCredit.get(l.id) ?? novellaCredit.get(l.id) ?? talkCredit.get(l.id) ?? (l as { credit?: LessonCredit }).credit ?? null;

/** Every lesson, incl. those an EXAM blueprint uses (for banks that exclude exam ids themselves). */
export const allListeningLessons: (ListeningLesson & { credit?: LessonCredit })[] =
  [...learnerPool((data as unknown as { lessons: ListeningLesson[] }).lessons), ...courseLessons, ...human, ...trainingLessons, ...videoLessons, ...novellaLessons, ...talkLessons];
/** The LEARN listening pool: never a lesson an EXAM blueprint uses (EXAM-11 held-out isolation). */
export const listeningLessons = allListeningLessons.filter(l => !examIds.has(l.id));
const audio = import.meta.glob(["../../../../assets/audio/long/b1/*.ogg", "../../../../assets/audio/human/short-stories/*.mp3", "../../../../assets/audio/human/selkonovellit/*.mp3", "../../../../assets/audio/human/tamk-keskustelu/*.mp3", "../../../../assets/audio/human/sotepeda-digitaidot/*.mp3", "../../../../assets/audio/human/miestamo-mattila/*.mp3", "../../../../assets/audio/human/{matikkakummit,yrittajan-matematiikka,oppimisen-pelot,puheterapeutin-tyo,furman-taidot,lammassaari-harrastus,sinkkonen-lapset,pesonen-matkailu,peuhkuri-myynti,pajari-ymparisto,airaksinen-selkokieli,jatkotoimenpiteet,moskeija-vierailu,kirkko-vierailu,leipomo-maatilalla,muhonen-viljelija,hartikainen-mansikkatila,saavutettava-opetus,opiskelijan-nakokulma,kieli-opetuksessa,opiskelu-ennen-ja-nyt,siivousfirma,suomea-ammattiin,synagoga-vierailu,puheluita-toista,palvelutilanteita,tyoelaman-puhetilanteet,yrittajan-tarina,kestava-matkailu,matkailuinnovaatiot,matkailun-vaikutukset,tutkijan-tyo,oppimisvaikeus-aikuisena}/*.mp3", "../../../../assets/audio/tts/harri/*.ogg", "../../../../assets/video/open/*.webm"],
  { query: "?url", import: "default", eager: true }) as Record<string, string>;
const vtt = import.meta.glob(["../../../../assets/audio/long/b1/*.vtt", "../../../../assets/audio/human/selkonovellit/*.vtt", "../../../../assets/audio/human/tamk-keskustelu/*.vtt", "../../../../assets/audio/human/sotepeda-digitaidot/*.vtt", "../../../../assets/audio/human/miestamo-mattila/*.vtt", "../../../../assets/audio/human/{matikkakummit,yrittajan-matematiikka,oppimisen-pelot,puheterapeutin-tyo,furman-taidot,lammassaari-harrastus,sinkkonen-lapset,pesonen-matkailu,peuhkuri-myynti,pajari-ymparisto,airaksinen-selkokieli,jatkotoimenpiteet,moskeija-vierailu,kirkko-vierailu,leipomo-maatilalla,muhonen-viljelija,hartikainen-mansikkatila,saavutettava-opetus,opiskelijan-nakokulma,kieli-opetuksessa,opiskelu-ennen-ja-nyt,siivousfirma,suomea-ammattiin,synagoga-vierailu,puheluita-toista,palvelutilanteita,tyoelaman-puhetilanteet,yrittajan-tarina,kestava-matkailu,matkailuinnovaatiot,matkailun-vaikutukset,tutkijan-tyo,oppimisvaikeus-aikuisena}/*.vtt", "../../../../assets/video/open/*.vtt"], { query: "?url", import: "default", eager: true }) as Record<string, string>;
const txt = import.meta.glob(["../../../../assets/audio/long/b1/*.txt", "../../../../assets/audio/human/short-stories/*.txt"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const find = (m: Record<string, string>, repoPath?: string) => repoPath ? Object.entries(m).find(([k]) => k.endsWith("/" + repoPath))?.[1] ?? null : null;
const posters = import.meta.glob("../../../../assets/video/open/*.jpg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
/** `audio` is the lesson's recording — for a video lesson the video itself, with a still picture to show before it starts. */
export const mediaFor = (l: ListeningLesson) => ({ audio: find(audio, l.path), subtitles: find(vtt, l.subtitles_path),
  poster: find(posters, videoLessonOf(l)?.poster_path),
  transcript: (l as Partial<TrainingListening>).transcript_text ?? (l.transcript_path ? fileText(l.transcript_path) : captionText(l)) });
/** A story of a printed book comes without the marks and line ends of its plain-text edition. */
const fileText = (path: string): string | null => { const t = find(txt, path); return t && path.includes("/human/short-stories/") ? printedText(t) : t; };
/** Other-tempo recordings of a lesson, for replaying after the answers (never during the task). */
export const alternatesFor = (l: ListeningLesson) => ((l as Partial<TrainingListening>).alternates ?? [])
  .map(a => ({ ...a, url: find(audio, a.path) })).filter((a): a is AltRecording & { url: string } => a.url !== null);

/** Subtitle cues of a lesson (its own transcript chunks with timing) — the segments for dictogloss. */
const vttRaw = import.meta.glob(["../../../../assets/audio/long/b1/*.vtt", "../../../../assets/audio/human/selkonovellit/*.vtt", "../../../../assets/audio/human/tamk-keskustelu/*.vtt", "../../../../assets/audio/human/sotepeda-digitaidot/*.vtt", "../../../../assets/audio/human/miestamo-mattila/*.vtt", "../../../../assets/audio/human/{matikkakummit,yrittajan-matematiikka,oppimisen-pelot,puheterapeutin-tyo,furman-taidot,lammassaari-harrastus,sinkkonen-lapset,pesonen-matkailu,peuhkuri-myynti,pajari-ymparisto,airaksinen-selkokieli,jatkotoimenpiteet,moskeija-vierailu,kirkko-vierailu,leipomo-maatilalla,muhonen-viljelija,hartikainen-mansikkatila,saavutettava-opetus,opiskelijan-nakokulma,kieli-opetuksessa,opiskelu-ennen-ja-nyt,siivousfirma,suomea-ammattiin,synagoga-vierailu,puheluita-toista,palvelutilanteita,tyoelaman-puhetilanteet,yrittajan-tarina,kestava-matkailu,matkailuinnovaatiot,matkailun-vaikutukset,tutkijan-tyo,oppimisvaikeus-aikuisena}/*.vtt", "../../../../assets/video/open/*.vtt"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
export const cuesFor = (l: ListeningLesson): VttCue[] => {
  const raw = find(vttRaw, l.subtitles_path);
  return raw ? parseVttCues(raw) : [];
};
/** Captions written line by line (`paragraph.line`), as on a video or in a story read aloud: too short for a dictogloss passage. */
export const lineCaptions = (l: ListeningLesson): VttCue[] => { const cues = cuesFor(l); return cues.length && cues.every(c => c.id !== undefined) ? cues : []; };
/** The text of a video or a story is its captions, the lines of one paragraph joined; a paragraph is where it may stop. */
function captionText(l: ListeningLesson): string | null {
  const paragraphs = cueParagraphs(cuesFor(l));
  return paragraphs.length ? paragraphs.map(p => p.text).join("\n\n") : null;
}

/**
 * Known moments of a lesson's recording, for «Послухати, де це сказано» after the answers (evidence-guided-listening):
 * the measured sentence starts of a synthetic theme recording (bound to this very recording and transcript), or the
 * starts of the lesson's subtitle cues. Empty when neither fits — the replay then falls back to a share of the text.
 */
type MeasuredStarts = { audio_path: string; transcript_chars: number; starts: [number, number, string][] };
const measuredStarts = (sentenceStarts as unknown as { lessons: Record<string, MeasuredStarts> }).lessons;
export const anchorsFor = (l: ListeningLesson): TimeAnchor[] => {
  const transcript = mediaFor(l).transcript;
  if (!transcript) return [];
  const measured = measuredStarts[l.id];
  if (measured && measured.audio_path === l.path && measured.transcript_chars === transcript.length)
    return measured.starts.map(([at, seconds]) => ({ at, seconds }));
  const anchors: TimeAnchor[] = [];
  let from = 0;
  for (const cue of cuesFor(l)) {
    const at = transcript.indexOf(cue.text, from);
    if (at < 0) return [];                                   // the subtitles are not this transcript: no claim
    anchors.push({ at, seconds: cue.start });
    from = at + cue.text.length;
  }
  return anchors;
};

/**
 * Listening in parts (UIO-02): a LEARN lesson whose subtitle cues and answer evidence allow an honest cut gets its
 * parts once, here. The stored lesson object is kept (its draft note and release gate hang on its identity); an exam
 * lesson never gets parts — the rehearsal plays a recording as a whole.
 */
for (const l of listeningLessons) {
  const parts = listeningParts(l.questions, cueParagraphs(cuesFor(l)), l.duration_seconds);
  // Not enumerable: the parts are derived from the unit, they are not content — the unit's JSON (and so its content
  // hash, which the editor check is bound to) stays exactly what the repository file says.
  if (parts && mediaFor(l).audio) Object.defineProperty(l, "parts", { value: Object.freeze(parts), enumerable: false });
  // The place of each answer, for a second listen after a miss (IV-04); derived in the same way, so not enumerable either.
  const { audio, transcript } = mediaFor(l), passages = transcript ? answerPassages(transcript, l.questions, l.duration_seconds, anchorsFor(l)) : [];
  if (audio && passages.length) Object.defineProperty(l, "passages", { value: Object.freeze(passages), enumerable: false });
}

/**
 * Word glosses in a transcript (method glosses), from their own gloss bank: shown only in the review after the
 * learner's own answers, so they change no answer. A release build keeps only published sets. A set that does not fit
 * its transcript, or that targets a lesson an EXAM rehearsal uses, fails at load (and every test with it) instead of
 * reaching a learner.
 */
type GlossSet = { id: string; lesson_id: string; glosses: ReadingGloss[]; quality_status: string };
const glossSets = learnerPool((glossBank as unknown as { items: GlossSet[] }).items).filter(g => {
  if (examIds.has(g.lesson_id)) throw new Error(`listening-glosses-v1.json: ${g.id} glosses a lesson an EXAM rehearsal uses`);
  const lesson = listeningLessons.find(l => l.id === g.lesson_id);
  if (!lesson) return false;                       // its lesson is not in this build's pool (a release build: published only)
  const text = mediaFor(lesson).transcript;
  if (!text || !validWordGlosses(g.glosses, text)) throw new Error(`listening-glosses-v1.json: ${g.id} does not fit its transcript`);
  return true;
});
export const glossesFor = (l: ListeningLesson): { id: string; glosses: ReadingGloss[]; draft: boolean; status: string } | null => {
  const g = glossSets.find(x => x.lesson_id === l.id);
  return g ? { id: g.id, glosses: g.glosses, draft: showsDraft(g), status: g.quality_status } : null;
};
