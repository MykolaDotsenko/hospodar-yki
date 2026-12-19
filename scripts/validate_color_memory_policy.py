#!/usr/bin/env python3
"""Static validation of evidence-linked and delayed color cues, not efficacy proof."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SKILLS={"reading","listening","writing","speaking"}

# AC-45 (docs/15): the checks tell a signalling ENSEMBLE (colour together with captions, bold, highlights, pictures)
# from COLOUR ALONE, and never let a standardised effect size (g, d, r) be retold as a percentage.
CUE_SCOPES={"signaling_ensemble","color_alone"}
ENSEMBLE_QUALIFIER=re.compile(r"not (?:an? )?(?:isolated )?colou?r|colou?r alone|colou?r-only|not hue|hue alone|hue-alone|"
                              r"including but not limited|blends|mixed cues|jointly|may include|includes hue",re.I)
EFFECT_KEY=re.compile(r"(?:^|_)(?:g|d|r)$|^effect_")
PERCENT=re.compile(r"(\d+(?:[.,]\d+)?)\s?%")
EFFECT_AS_PERCENT=re.compile(r"\b[gdr]\s*[=≈]\s*[-+−]?0[.,]\d+\s*%")
CUE_TOPIC=re.compile(r"колір|кольор|colou?r|сигнал|signal|\bcue|підказ|highlight|виділ|пам['ʼ’]ят|memory|retention|запам",re.I)
NEGATION=re.compile(r"(?<!\w)(?:не|ні|not|never|ніколи|no)(?!\w)",re.I)
TEXT_DIRS=("docs","research","brand","app","apps/web/src","learning","sources","knowledge")
TEXT_SUFFIXES={".md",".json",".ts",".tsx",".mjs",".html"}

def cue_scope_errors(sources:list[dict],policy_sources:list[dict])->list[str]:
    """Every source with numbers says whether they belong to colour alone or to a signalling ensemble, in data and words."""
    errors:list[str]=[]
    scope_of:dict[str,str]={}
    for src in sources:
        if not src.get("quantitative"):
            continue
        scope=src.get("cue_scope")
        if scope not in CUE_SCOPES:
            errors.append(f"{src['id']}: a source with effect sizes must declare cue_scope signaling_ensemble or color_alone")
            continue
        scope_of[src["id"]]=scope
        words=f"{src.get('finding','')} {src.get('scope','')}"
        if scope=="signaling_ensemble" and not ENSEMBLE_QUALIFIER.search(words):
            errors.append(f"{src['id']}: a signalling-ensemble effect must say in its finding or scope that it is not colour alone")
        if scope=="color_alone" and not re.search(r"\bnot\b",words):
            errors.append(f"{src['id']}: a colour-alone effect must state the limit of its task (what it does not show)")
    for src in policy_sources:
        if scope_of.get(src.get("id"))=="signaling_ensemble" and not ENSEMBLE_QUALIFIER.search(src.get("note","")):
            errors.append(f"policy {src.get('id')}: the note of a signalling-ensemble source must say it is not colour alone")
    return errors

def effect_percents(sources:list[dict])->set[str]:
    """The standardised effects of the colour/cue sources written as the percentages a careless retelling would use."""
    out:set[str]=set()
    for src in sources:
        for key,val in (src.get("quantitative") or {}).items():
            if "pct" in key or isinstance(val,(list,bool)) or not isinstance(val,(int,float)) or not EFFECT_KEY.search(key):
                continue
            if 0<abs(val)<2:
                x=abs(val)*100
                out.add(str(round(x)))
                out.add(f"{x:.1f}".rstrip("0").rstrip("."))
    return out

def _sentence(line:str,start:int,end:int)->str:
    left=max(line.rfind(sep,0,start) for sep in (". ","; ","! ","? "))
    rights=[i for i in (line.find(sep,end) for sep in (". ","; ","! ","? ")) if i!=-1]
    return line[left+1:min(rights) if rights else len(line)]

def effect_percent_errors(name:str,text:str,percents:set[str])->list[str]:
    """«g=0.261» is never «26 %»: an effect size written as a percentage near a colour/cue/memory claim fails,
    unless the same sentence negates it (as docs/15 COLOR-13 does when it forbids exactly this wording)."""
    errors:list[str]=[]
    for no,line in enumerate(text.split("\n"),1):
        if EFFECT_AS_PERCENT.search(line):
            errors.append(f"{name}:{no}: an effect size is written as a percentage")
            continue
        for m in PERCENT.finditer(line):
            if m.group(1).replace(",",".") not in percents:
                continue
            sentence=_sentence(line,m.start(),m.end())
            if CUE_TOPIC.search(sentence) and not NEGATION.search(sentence):
                errors.append(f"{name}:{no}: «{m.group(0)}» retells a colour/cue effect size as a percentage")
    return errors

def repository_texts()->list[Path]:
    files=[ROOT/"README.md",ROOT/"AGENTS.md"]
    for folder in TEXT_DIRS:
        for path in sorted((ROOT/folder).rglob("*")):
            if path.suffix in TEXT_SUFFIXES and path.is_file() and "node_modules" not in path.parts:
                files.append(path)
    return [f for f in files if f.is_file()]

def luminance(col:str)->float:
    h=col.lstrip("#")
    vals=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    rgb=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in vals]
    return sum(x*y for x,y in zip(rgb,(0.2126,0.7152,0.0722)))

def contrast(a:str,b:str)->float:
    x,y=sorted((luminance(a),luminance(b)))
    return (y+0.05)/(x+0.05)

def main():
    data=json.loads((ROOT/"research/design/color-memory-evidence-v1.json").read_text(encoding="utf8"))
    tokens=json.loads((ROOT/"brand/tokens.json").read_text(encoding="utf8"))
    assert data["schema_version"]=="1.0.0"
    assert data["not_systematic_review"] is True
    assert data["study_plan"]["status"]=="not_run"
    assert data["study_plan"]["no_learning_claim_until_tested"] is True
    assert data["mode_policy"]["exam"]["answer_cues"] is False
    assert data["mode_policy"]["learn"]["morphology_segmentation"]=="manual_teacher_reviewed"
    ids={s["id"] for s in data["sources"]}
    assert len(ids)==len(data["sources"])>=20
    assert {"schneider2018","richter2016","alpizar2020","meusel2024",
        "dunlosky2013","cintron2021","garcia2021","wcag2023",
        "ma2026","leehuang2008","ozcelik2009","karpicke2011","wcagcolor2023"}<=ids
    for src in data["sources"]:
        assert src["url"].startswith("https://")
        assert 1990<=src["year"]<=2026
        assert src["finding"] and src["scope"]
        assert 0<=src["evidenceFit100"]<=100
    for feature in data["features"]:
        assert set(feature["why"])<=ids
        assert feature["first_attempt_colored"] is False or feature["id"]=="use_skill_colors_only_for_navigation"
        assert feature["exam_colored"] is False or feature["id"]=="use_skill_colors_only_for_navigation"
    assert set(data["colors"]) >= SKILLS|{"cue_background","cue_ink"}
    assert contrast(data["colors"]["cue_ink"],data["colors"]["cue_background"])>=4.5
    assert tokens["version"]=="0.3.2"
    assert tokens["learning_cue"]["allowed_phases"]==["feedback"]
    assert "answer" in tokens["learning_cue"]["blocked_phases"]
    assert "exam" in tokens["learning_cue"]["blocked_phases"]
    assert tokens["learning_cue"]["underline"] is True
    assert tokens["evidence"]["long_term_yki_gain_verified"] is False

    js=(ROOT/"app/app.mjs").read_text(encoding="utf8")
    appcss=(ROOT/"app/styles.css").read_text(encoding="utf8")
    exam=(ROOT/"app/exam.mjs").read_text(encoding="utf8")
    mission=js.split("function renderMission()",1)[1].split("function renderDiagnostic()",1)[0]
    before=mission.split('if(m.phase === "feedback")',1)[0]
    feedback=mission.split('if(m.phase === "feedback")',1)[1].split('if(m.phase === "transfer")',1)[0]
    transfer=mission.split('if(m.phase === "transfer")',1)[1]
    assert "learning-cue" not in before and "learning-cue" not in transfer
    assert feedback.count('class="learning-cue"')==1
    assert "h(t.answer_fi)" in feedback
    assert "learning-cue" not in exam
    assert "meaning-first" not in exam
    assert "t.meaning_uk" not in before and "t.meaning_uk" not in transfer
    assert "meaning-first" in feedback and "h(t.meaning_uk)" in feedback
    assert feedback.index('h(t.meaning_uk)') < feedback.index('h(t.answer_fi)')
    assert "meaning-first" in appcss
    tasks=json.loads((ROOT/"learning/exercises/b1/grammar/contextual-cloze.json").read_text(encoding="utf8"))
    prepared=[x for x in tasks["exercises"] if x.get("meaning_uk")]
    assert len(prepared)==3
    assert {x["id"] for x in prepared}=={"b1-g-001","b1-g-002","b1-g-003"}
    assert all(x.get("meaning_review_status")=="editorial_draft_pending_S2_review" and
               x.get("semantic_relation_uk") for x in prepared)
    extra=json.loads((ROOT/"research/design/color-attention-design-policy-v2.json").read_text(encoding="utf8"))
    assert extra["schema_version"]=="2.0.0"
    source_ids={x["id"] for x in extra["science_constraints"]["data_sources"]}
    assert source_ids=={"ma2026","leehuang2008","ozcelik2009","schneider2018"}
    assert extra["test_plan"]["status"]=="planned_not_executed"
    assert extra["test_plan"]["guardrail"].startswith("unseen gist comprehension")
    assert extra["visual_layers"]["explanation"]["available_only_post_response"] is True
    assert (ROOT/"research/design/17-color-attention-l2-deep-dive.md").is_file()
    for gate in extra["gates"]:
        assert set(gate["why"]) <= ids,gate["id"]
    assert ".learning-cue" in appcss and "text-decoration:underline" in appcss
    assert "forced-colors:active" in appcss
    assert (ROOT/"research/design/16-color-attention-memory-research-2026-10.md").exists()
    spec=(ROOT/"docs/15-two-modes-skill-scopes.md").read_text(encoding="utf8")
    for tag in ["COLOR-01","COLOR-02","COLOR-03","COLOR-04","COLOR-05",
                "COLOR-06","COLOR-07","COLOR-08","COLOR-09","COLOR-10",
                "AC-33","AC-34","AC-35","AC-36","AC-37","AC-38",
                "COLOR-11","COLOR-12","COLOR-13","COLOR-14","COLOR-15",
                "COLOR-16","COLOR-17","COLOR-18","COLOR-19","COLOR-20",
                "AC-39","AC-40","AC-41","AC-42","AC-43","AC-44","AC-45","AC-46"]:
        assert tag in spec,tag
    scope_problems=cue_scope_errors(data["sources"],extra["science_constraints"]["data_sources"])
    assert not scope_problems,"\n".join(scope_problems)
    percents=effect_percents(data["sources"])
    assert {"26","26.1","53"}<=percents
    texts=repository_texts()
    percent_problems=[e for path in texts for e in effect_percent_errors(str(path.relative_to(ROOT)),path.read_text(encoding="utf8"),percents)]
    assert not percent_problems,"\n".join(percent_problems)
    print(f"PASS: {len(ids)} sources, delayed-feedback-only color cue, no exam leaks, contrast={contrast(data['colors']['cue_ink'],data['colors']['cue_background']):.2f}:1; "
          f"AC-45 cue scope declared for {sum(1 for s in data['sources'] if s.get('quantitative'))} quantitative sources, "
          f"no effect size retold as a percentage in {len(texts)} texts")

if __name__=="__main__":
    main()
