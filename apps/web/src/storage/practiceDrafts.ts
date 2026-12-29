/** Unfinished practice cards kept on this device (COG-11; first answer frozen). See draftStore.ts for the rules. */
import type { BaseDraft, GameDraft, SentenceDraft, PathDraft, FastDraft, StanceDraft, ListenerDraft, TimedDraft, ViewDraft, ThoughtDraft, RealDraft, CallDraft, DealDraft, MatterDraft, DiscoveryDraft, ExamTaskDraft, ExternalDraft, GeneralDraft, InputDraft, LetterDraft, LinkDraft, LongDraft, MasterclassDraft, BriefDraft, PartsDraft, PracticeDraft, R08Draft, SceneDraft, SeriesDraft, SituationDraft, SoundDraft, StemDraft, ToldDraft, TwiceDraft, PackDraft, VoiceDraft } from "@hospodar/domain";
import { createDraftStore } from "./draftStore.ts";

export const PRACTICE_DRAFTS_KEY = "hospodar-yki:web:practice-drafts:v1";
export const MASTERCLASS_DRAFTS_KEY = "hospodar-yki:web:masterclass-drafts:v1";
export const EXTERNAL_DRAFTS_KEY = "hospodar-yki:web:external-drafts:v1";
export const EXTERNAL_RECALL_DRAFTS_KEY = "hospodar-yki:web:external-recall-drafts:v1";
export const PICTURE_RECALL_DRAFTS_KEY = "hospodar-yki:web:picture-recall-drafts:v1";
export const R08_DRAFTS_KEY = "hospodar-yki:web:r08-drafts:v1";
export const DISCOVERY_DRAFTS_KEY = "hospodar-yki:web:discovery-drafts:v1";
export const INPUT_DRAFTS_KEY = "hospodar-yki:web:structured-input-drafts:v1";
export const STEM_DRAFTS_KEY = "hospodar-yki:web:stem-forms-drafts:v1";
export const SENTENCE_DRAFTS_KEY = "hospodar-yki:web:whole-sentence-drafts:v1";
export const BASE_DRAFTS_KEY = "hospodar-yki:web:base-check-drafts:v1";
export const GAME_DRAFTS_KEY = "hospodar-yki:web:game-drafts:v1";
export const PATH_DRAFTS_KEY = "hospodar-yki:web:grammar-path-drafts:v1";
export const LINK_DRAFTS_KEY = "hospodar-yki:web:link-ideas-drafts:v1";
export const PARTS_DRAFTS_KEY = "hospodar-yki:web:word-parts-drafts:v1";
export const BRIEF_DRAFTS_KEY = "hospodar-yki:web:short-recordings-drafts:v1";
export const TOLD_DRAFTS_KEY = "hospodar-yki:web:told-stories-drafts:v1";
export const CALL_DRAFTS_KEY = "hospodar-yki:web:phone-calls-drafts:v1";
export const DEAL_DRAFTS_KEY = "hospodar-yki:web:deal-drafts:v1";
export const MATTER_DRAFTS_KEY = "hospodar-yki:web:matter-drafts:v1";
export const TASK_DRAFTS_KEY = "hospodar-yki:web:exam-task-drafts:v1";
export const LETTER_DRAFTS_KEY = "hospodar-yki:web:letter-phrases-drafts:v1";
export const FAST_DRAFTS_KEY = "hospodar-yki:web:fast-speech-drafts:v1";
export const STANCE_DRAFTS_KEY = "hospodar-yki:web:stance-drafts:v1";
export const LISTENER_DRAFTS_KEY = "hospodar-yki:web:two-listeners-drafts:v1";
export const TIMED_DRAFTS_KEY = "hospodar-yki:web:timed-drafts:v1";
export const VIEW_DRAFTS_KEY = "hospodar-yki:web:two-views-drafts:v1";
export const THOUGHT_DRAFTS_KEY = "hospodar-yki:web:thought-line-drafts:v1";
export const REAL_DRAFTS_KEY = "hospodar-yki:web:real-finnish-drafts:v1";
export const GENERAL_DRAFTS_KEY = "hospodar-yki:web:own-to-general-drafts:v1";
export const TWICE_DRAFTS_KEY = "hospodar-yki:web:listen-twice-drafts:v1";
export const PACK_DRAFTS_KEY = "hospodar-yki:web:several-texts-drafts:v1";
export const SITUATION_DRAFTS_KEY = "hospodar-yki:web:photo-situation-drafts:v1";
export const SERIES_DRAFTS_KEY = "hospodar-yki:web:reaction-series-drafts:v1";
export const SOUND_DRAFTS_KEY = "hospodar-yki:web:sound-length-drafts:v1";
export const VOICE_DRAFTS_KEY = "hospodar-yki:web:voice-sentence-drafts:v1";
export const SCENE_DRAFTS_KEY = "hospodar-yki:web:video-scene-drafts:v1";
export const LONG_DRAFTS_KEY = "hospodar-yki:web:long-reading-drafts:v1";
export const PRACTICE_DRAFT_LIMIT = 20;
const practice = createDraftStore<PracticeDraft>(PRACTICE_DRAFTS_KEY, PRACTICE_DRAFT_LIMIT);
export const masterclassDrafts = createDraftStore<MasterclassDraft>(MASTERCLASS_DRAFTS_KEY);
export const externalDrafts = createDraftStore<ExternalDraft>(EXTERNAL_DRAFTS_KEY);
/** Unfinished «Значення → форма» runs (R08): the learner's own steps, replayed on restore (domain restoreR08Draft). */
export const r08Drafts = createDraftStore<R08Draft>(R08_DRAFTS_KEY);
/** Unfinished «Відкрий правило сам(а)» runs (guided corpus discovery): replayed on restore (domain restoreDiscoveryDraft). */
export const discoveryDrafts = createDraftStore<DiscoveryDraft>(DISCOVERY_DRAFTS_KEY);
/** Unfinished «Що вирішує закінчення» runs: replayed on restore (domain restoreInputDraft); counted with grammar. */
export const inputDrafts = createDraftStore<InputDraft>(INPUT_DRAFTS_KEY);
/** Unfinished «Основа слова» and «Дієслово вирішує відмінок» runs: replayed on restore (domain restoreStemDraft); counted with grammar. */
export const stemDrafts = createDraftStore<StemDraft>(STEM_DRAFTS_KEY);
export const pathDrafts = createDraftStore<PathDraft>(PATH_DRAFTS_KEY);
/** Unfinished «Цілі речення» sessions and «Чи тримається основа»: replayed on restore (domain restoreSentences, restoreBase); counted with grammar. */
export const sentenceDrafts = createDraftStore<SentenceDraft>(SENTENCE_DRAFTS_KEY);
export const baseDrafts = createDraftStore<BaseDraft>(BASE_DRAFTS_KEY);
/** Unfinished games: played again from what the learner did (domain gameRuns.ts); counted with grammar. */
export const gameDrafts = createDraftStore<GameDraft>(GAME_DRAFTS_KEY);
/** Unfinished «Зв'язати думки» runs: replayed on restore (domain restoreLinkDraft); counted with grammar. */
export const linkDrafts = createDraftStore<LinkDraft>(LINK_DRAFTS_KEY);
/** Unfinished «З чого складене слово» runs: replayed on restore (domain restorePartsDraft); counted with grammar. */
export const partsDrafts = createDraftStore<PartsDraft>(PARTS_DRAFTS_KEY);
/** Unfinished «Коротко на слух» runs: replayed on restore (domain restoreBriefDraft); counted with grammar. No voice is kept. */
export const briefDrafts = createDraftStore<BriefDraft>(BRIEF_DRAFTS_KEY);
/** Unfinished «Розкажи, як було» runs: replayed on restore (domain restoreToldDraft); counted with practice, because most of it is the own story. No voice is kept. */
export const toldDrafts = createDraftStore<ToldDraft>(TOLD_DRAFTS_KEY);
/** Unfinished «Розмова телефоном» calls: replayed on restore (domain restoreCallDraft); counted with practice. The own voice is never kept, so a restored call has none. */
export const callDrafts = createDraftStore<CallDraft>(CALL_DRAFTS_KEY);
/** Unfinished «Домовитися» talks: replayed on restore (domain restoreDealDraft); counted with practice. The own voice is never kept. */
export const dealDrafts = createDraftStore<DealDraft>(DEAL_DRAFTS_KEY);
/** Unfinished «Справа на 20 хвилин» matters: replayed on restore (domain restoreMatterDraft); counted with practice. The own voice is never kept. */
export const matterDrafts = createDraftStore<MatterDraft>(MATTER_DRAFTS_KEY);
/** Unfinished «Від завдання до тексту» runs with the own text: replayed on restore (domain restoreExamTaskDraft); counted with practice. */
export const taskDrafts = createDraftStore<ExamTaskDraft>(TASK_DRAFTS_KEY);
/** Unfinished «Фрази для листа» runs with the letter being written: replayed on restore (domain restoreLetterDraft); counted with practice. */
export const letterDrafts = createDraftStore<LetterDraft>(LETTER_DRAFTS_KEY);
/** Unfinished «Від свого до загального» runs with the text being written: replayed on restore (domain restoreGeneralDraft); counted with practice. */
export const generalDrafts = createDraftStore<GeneralDraft>(GENERAL_DRAFTS_KEY);
/** Unfinished «Послухати двічі» runs: the answers after each listening, replayed on restore (domain restoreTwiceDraft); counted with practice. */
export const twiceDrafts = createDraftStore<TwiceDraft>(TWICE_DRAFTS_KEY);
/** Unfinished «Кілька текстів разом» runs: the answers and the time spent on each text, replayed on restore (domain restorePackDraft); counted with practice. */
export const packDrafts = createDraftStore<PackDraft>(PACK_DRAFTS_KEY);
/** Unfinished «Дві думки про одне» runs with the answers and the text being written: replayed on restore (domain restoreViewDraft); counted with practice. */
export const viewDrafts = createDraftStore<ViewDraft>(VIEW_DRAFTS_KEY);
/** Unfinished «Хід думки» runs with the answers, the placed paragraphs and the text being written: replayed on restore (domain restoreThoughtDraft); counted with practice. */
export const thoughtDrafts = createDraftStore<ThoughtDraft>(THOUGHT_DRAFTS_KEY);
/** Unfinished «Справжня фінська» themes: replayed on restore (domain restoreRealDraft); counted with practice. */
export const realDrafts = createDraftStore<RealDraft>(REAL_DRAFTS_KEY);
/** Unfinished «Швидка розмовна фінська» runs with the answers and the words being written: replayed on restore (domain restoreFastDraft); counted with practice. */
export const fastDrafts = createDraftStore<FastDraft>(FAST_DRAFTS_KEY);
/** Unfinished «Ставлення й натяк» runs with the answers and the own words being written: replayed on restore (domain restoreStanceDraft); counted with practice. */
export const stanceDrafts = createDraftStore<StanceDraft>(STANCE_DRAFTS_KEY);
/** Unfinished «Двом слухачам» runs with the marks and a written answer: replayed on restore (domain restoreListenerDraft); counted with practice. No voice is kept. */
export const listenerDrafts = createDraftStore<ListenerDraft>(LISTENER_DRAFTS_KEY);
/** Unfinished «На час» trainings with the text and the time already spent: replayed on restore (domain restoreTimedDraft); counted with practice. No voice is kept. */
export const timedDrafts = createDraftStore<TimedDraft>(TIMED_DRAFTS_KEY);
/** Unfinished «Довгі й короткі звуки» runs: replayed on restore (domain restoreSoundDraft); counted with grammar. No voice is kept. */
export const soundDrafts = createDraftStore<SoundDraft>(SOUND_DRAFTS_KEY);
/** Unfinished «Речення двома голосами» runs, the same way (domain restoreVoiceDraft). No voice is kept. */
export const voiceDrafts = createDraftStore<VoiceDraft>(VOICE_DRAFTS_KEY);
/** Unfinished «Живі сцени» runs (domain restoreSceneDraft): the learner leaves for YouTube in the middle, so the choices made so far are kept too. No voice is kept. */
export const sceneDrafts = createDraftStore<SceneDraft>(SCENE_DRAFTS_KEY);
/** Unfinished «Довгі тексти» readings (domain restoreLongDraft): own steps, the answers not submitted yet and the text being written; counted with practice. */
export const longDrafts = createDraftStore<LongDraft>(LONG_DRAFTS_KEY);
/** Unfinished «Фото → ситуація YKI» runs: replayed on restore (domain restoreSituationDraft); counted with photo missions. */
export const situationDrafts = createDraftStore<SituationDraft>(SITUATION_DRAFTS_KEY);
/** The one unfinished «П'ять ситуацій поспіль» (domain restoreSeriesDraft): own steps and typed text, never a voice; counted with practice. */
export const seriesDrafts = createDraftStore<SeriesDraft>(SERIES_DRAFTS_KEY, 1);
export const SERIES_DRAFT_ID = "current";
/** The text of a later own recall being typed (no source, no model): kept until it is saved. Keyed by mission id. */
export interface RecallDraft { text: string; savedAt: string }
export const recallDrafts = createDraftStore<RecallDraft>(EXTERNAL_RECALL_DRAFTS_KEY);
/** The same for a live-voice picture mission's later recall (its own key, so «Мої дані» counts it as a picture mission). */
export const pictureRecallDrafts = createDraftStore<RecallDraft>(PICTURE_RECALL_DRAFTS_KEY);
type RecallStore = typeof recallDrafts;
const recallText = (store: RecallStore) => (missionId: string): string => {
  const d = store.read()[missionId];
  return d && typeof d.text === "string" && typeof d.savedAt === "string" ? d.text.slice(0, 1200) : "";
};
export const readRecallDraft = recallText(recallDrafts);
export const readPictureRecallDraft = recallText(pictureRecallDrafts);
/** A recall store as the shared recall screen (ui/LaterRecallRun.tsx) reads and writes it: text in, text out. */
const recallTexts = (store: RecallStore) => ({
  read: recallText(store),
  write: (missionId: string, text: string) => store.write(missionId, { text, savedAt: new Date().toISOString() }),
  clear: (missionId: string) => store.clear(missionId),
});
export const externalRecallTexts = recallTexts(recallDrafts);
export const pictureRecallTexts = recallTexts(pictureRecallDrafts);

export const readPracticeDrafts = practice.read;
export const writePracticeDraft = (d: PracticeDraft) => practice.write(d.cardId, d);
export const clearPracticeDraft = practice.clear;
/** Any unfinished LEARN lesson of these kinds on this device (a later recall counts with its mission's kind). */
export const hasPracticeDrafts = () => practice.has() || masterclassDrafts.has() || externalDrafts.has() || recallDrafts.has() || pictureRecallDrafts.has() || r08Drafts.has() || discoveryDrafts.has() || inputDrafts.has() || stemDrafts.has() || pathDrafts.has() || sentenceDrafts.has() || gameDrafts.has() || baseDrafts.has() || linkDrafts.has() || partsDrafts.has() || briefDrafts.has() || toldDrafts.has() || callDrafts.has() || dealDrafts.has() || matterDrafts.has() || taskDrafts.has() || letterDrafts.has() || generalDrafts.has() || twiceDrafts.has() || packDrafts.has() || viewDrafts.has() || thoughtDrafts.has() || realDrafts.has() || fastDrafts.has() || stanceDrafts.has() || listenerDrafts.has() || timedDrafts.has() || soundDrafts.has() || voiceDrafts.has() || sceneDrafts.has() || longDrafts.has() || situationDrafts.has() || seriesDrafts.has();
/** Erases them all; throws when anything is still there afterwards. */
export function clearPracticeDrafts(): void { practice.clearAll(); masterclassDrafts.clearAll(); externalDrafts.clearAll(); recallDrafts.clearAll(); pictureRecallDrafts.clearAll(); r08Drafts.clearAll(); discoveryDrafts.clearAll(); inputDrafts.clearAll(); stemDrafts.clearAll(); pathDrafts.clearAll(); sentenceDrafts.clearAll(); gameDrafts.clearAll(); baseDrafts.clearAll(); linkDrafts.clearAll(); partsDrafts.clearAll(); briefDrafts.clearAll(); toldDrafts.clearAll(); callDrafts.clearAll(); dealDrafts.clearAll(); matterDrafts.clearAll(); taskDrafts.clearAll(); letterDrafts.clearAll(); generalDrafts.clearAll(); twiceDrafts.clearAll(); packDrafts.clearAll(); viewDrafts.clearAll(); thoughtDrafts.clearAll(); realDrafts.clearAll(); fastDrafts.clearAll(); stanceDrafts.clearAll(); listenerDrafts.clearAll(); timedDrafts.clearAll(); soundDrafts.clearAll(); voiceDrafts.clearAll(); sceneDrafts.clearAll(); longDrafts.clearAll(); situationDrafts.clearAll(); seriesDrafts.clearAll(); }
/** Count per kind, for «Мої дані». */
export const lessonDraftCounts = () => ({ practice: Object.keys(practice.read()).length + Object.keys(seriesDrafts.read()).length + Object.keys(longDrafts.read()).length + Object.keys(toldDrafts.read()).length + Object.keys(callDrafts.read()).length + Object.keys(dealDrafts.read()).length + Object.keys(matterDrafts.read()).length + Object.keys(taskDrafts.read()).length + Object.keys(letterDrafts.read()).length + Object.keys(generalDrafts.read()).length + Object.keys(twiceDrafts.read()).length + Object.keys(packDrafts.read()).length + Object.keys(viewDrafts.read()).length + Object.keys(thoughtDrafts.read()).length + Object.keys(realDrafts.read()).length + Object.keys(fastDrafts.read()).length + Object.keys(stanceDrafts.read()).length + Object.keys(listenerDrafts.read()).length + Object.keys(timedDrafts.read()).length, masterclass: Object.keys(masterclassDrafts.read()).length, external: Object.keys(externalDrafts.read()).length + Object.keys(recallDrafts.read()).length,
  pictureRecall: Object.keys(pictureRecallDrafts.read()).length + Object.keys(situationDrafts.read()).length, r08: Object.keys(r08Drafts.read()).length + Object.keys(discoveryDrafts.read()).length + Object.keys(inputDrafts.read()).length + Object.keys(stemDrafts.read()).length + Object.keys(pathDrafts.read()).length + Object.keys(sentenceDrafts.read()).length + Object.keys(gameDrafts.read()).length + Object.keys(baseDrafts.read()).length + Object.keys(linkDrafts.read()).length + Object.keys(partsDrafts.read()).length + Object.keys(briefDrafts.read()).length + Object.keys(soundDrafts.read()).length + Object.keys(voiceDrafts.read()).length + Object.keys(sceneDrafts.read()).length });
