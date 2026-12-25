#!/usr/bin/env node
import fs from "node:fs";
const load=p=>JSON.parse(fs.readFileSync(p,"utf8")).items;
const root="learning/exercises/b1/high-yield/";
const [p,s,w,r]=["paraphrase-drills.json","speaking-reaction-bank.json","writing-repair-clinic.json","reading-inference-bank.json"].map(x=>load(root+x));
const ok=(value,msg)=>{if(!value)throw Error(msg)};
const opinion=load(root+"opinion-argumentation-v1.json");
const ids=[...p,...s,...w,...r,...opinion].map(x=>x.id);ok(new Set(ids).size===ids.length,"Duplicate IDs");
ok(p.length===24&&s.length===54&&w.length===47&&r.length===5,"Item count changed");
ok(p.filter(x=>x.correct_index===0).length===12&&p.filter(x=>x.correct_index===1).length===12,"Answer key imbalance");
for(const x of p)ok(x.choices_fi.length===3&&new Set(x.choices_fi).size===3&&x.source_fi&&x.explanation_uk&&x.transfer_prompt_fi,"Bad paraphrase "+x.id);
for(const x of s)ok(x.stimulus_fi&&x.model_answer_fi&&x.transfer_prompt_fi&&x.model_visibility==="after_first_attempt"&&!x.model_is_official_yki_answer,"Bad speaking "+x.id);
for(const x of w){ok(x.issues.length>=3&&x.required.length>=4&&x.model_fi&&x.transfer_fi&&x.model_visibility==="after_attempt","Bad writing "+x.id);for(const issue of x.issues)ok(x.first_draft_fi.includes(issue.fragment_fi),"Missing fragment "+x.id)}
let total=0;
for(const x of r){ok(x.text_fi.length>500&&x.questions.length===4,"Short reading "+x.id);for(const q of x.questions){total++;ok(x.text_fi.includes(q.evidence_fi)&&q.explanation_uk,"Unverifiable evidence "+q.id);if(q.type==="single_choice")ok(q.options_fi.length===3&&new Set(q.options_fi).size===3&&q.correct_index>=0&&q.correct_index<3,"MC invalid "+q.id);else if(q.type==="true_false")ok(typeof q.answer==="boolean","TF invalid "+q.id);else if(q.type==="open")ok(q.model_answer_fi&&q.scoring.includes("semantic"),"OPEN invalid "+q.id);else throw Error("Wrong q type")}}
// Speech acts: every situation names one; its three checks are questions and its phrases carry a translation (series and single cards show them only after the own answer).
const acts=load(root+"speech-acts-v1.json"),actNames=new Set(acts.map(a=>a.act));
ok(acts.length===14&&actNames.size===acts.length&&acts.every(a=>a.id===`act-${a.act}`&&a.name_uk&&a.moves_uk.length===3&&a.moves_uk.every(m=>m.endsWith("?"))&&a.phrases.length===3&&a.phrases.every(x=>x.fi&&x.uk)),"Bad speech act");
ok(s.every(x=>actNames.has(x.act)),"Situation without a known speech act");
ok(new Set(s.map(x=>x.stimulus_fi)).size===s.length&&new Set(s.map(x=>x.transfer_prompt_fi)).size===s.length,"Repeated situation");
ok(opinion.length===18,"Expected 18 opinion tasks");
const themes=new Map();
for(const task of opinion){
  ok(task.question_fi&&task.question_uk&&Array.isArray(task.required_points_fi)&&task.required_points_fi.length===2,"Incomplete opinion "+task.id);
  ok(task.constraint_change_fi&&task.attempt_policy==="independent_first_attempt_then_feedback","Transfer or attempt policy missing "+task.id);
  ok(task.unseen_transfer_required===true&&!task.official_yki_timing,"False exam timing / missing transfer "+task.id);
  ok(task.linguistic_review==="pending_S2_teacher","Unverified prompt labeled teacher reviewed "+task.id);
  ok(task.scaffold_hidden_until_attempt.length>=4,"No scaffold policy "+task.id);
  themes.set(task.theme,(themes.get(task.theme)||0)+1);
}
ok(themes.size===9&&[...themes.values()].every(n=>n===2),"Two arguments per nine topics required");
// Cues on the learner's own text: one card per rule, a question and never «write X», examples on other words.
const cues=load(root+"own-text-cues-v1.json");
ok(cues.length===33&&new Set(cues.map(c=>c.rule)).size===cues.length,"Own-text cues: one card per rule");
for(const c of cues)ok(c.id===`cue-${c.rule}`&&c.title_uk&&/\?/.test(c.ask_uk)&&c.examples.length>=2&&c.examples.every(e=>e.fi&&e.uk),"Bad own-text cue "+c.id);
// «Розбір тексту»: one explanation per rule of packages/domain finnishCheck.ts, an example on another word, and the authors of the word lists.
const notes=load(root+"text-check-notes-v1.json");
ok(notes.length===81&&new Set(notes.map(c=>c.rule)).size===notes.length,"Text check: one card per rule");
for(const c of notes)ok(c.id===`check-${c.rule}`&&c.title_uk&&c.why_uk&&c.why_uk.length<=220&&c.examples.length&&c.examples.every(e=>e.fi&&e.uk&&!/[а-яіїєґ]/i.test(e.fi)),"Bad text-check card "+c.id);
const lists=JSON.parse(fs.readFileSync("knowledge/dictionaries/fi/sources-v1.json","utf8")).sources;
ok(lists.length===4&&lists.every(s=>s.title&&s.author&&s.license&&s.used_for),"Text check: licence and authors of the word lists");
const forms=JSON.parse(fs.readFileSync("knowledge/dictionaries/b1/word-forms-v1.json","utf8"));
ok(forms.license==="CC BY-SA 4.0"&&forms.provenance.length===3&&forms.provenance.every(s=>s.author&&s.license&&s.source_url),"Word forms: licence and authors");
for(const k of ["one","many","inf","real"]){const words=forms[k].split(" ");ok(words.length===new Set(words).size&&words.every(x=>/^[a-zåäö-]+$/.test(x)),`Word forms: list ${k}`)}
console.log(JSON.stringify({status:"PASS",own_text_cues:cues.length,text_check_notes:notes.length,paraphrases:p.length,answer_positions:[12,12],speaking:s.length,speech_acts:acts.length,writing:w.length,reading:r.length,reading_questions:total,opinion_tasks:opinion.length,opinion_themes:themes.size}));
