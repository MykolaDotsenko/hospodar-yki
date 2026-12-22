#!/usr/bin/env python3
"""Everyday Finnish word forms for the own-text cues (packages/domain/src/ownText.ts).

Input : the Yle news frequency dictionary kept in this repository (lemma + word class, CC BY 4.0) and CoNLL-U files of the
        Universal Dependencies treebanks UD_Finnish-FTB (CC BY 4.0) and UD_Finnish-TDT (CC BY-SA 4.0), which are not kept here.
Output: knowledge/dictionaries/b1/word-forms-v1.json with four lists: nouns in the basic form, nouns in the plural basic
        form, first infinitives, and real forms that only look like a basic form with an ending glued on. A form is listed only if every use of it in the treebanks has that one analysis, so «kuusi»
        (six / spruce) or «tuli» (fire / came) is left out. No sentence of a treebank is copied.

Usage : python3 -I scripts/build_word_forms.py <file.conllu> …
"""
import collections, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
YLE = ROOT / "knowledge/dictionaries/b1/frequency/yle-news-top10000-v1.1.1.tsv"
OUT = ROOT / "knowledge/dictionaries/b1/word-forms-v1.json"
WORD = re.compile(r"^[a-zåäö]+(-[a-zåäö]+)*$")
# Nouns of set phrases, names of days and the like: next to a verb they are often right as they are.
SKIP = set("kiitos anteeksi apu hei moi osa asia kerta vuosi itse muu kaikki sama ihme vaara vara pakko lupa tapa syy aihe halu into aikomus pala ala maksa".split())
# Everyday nouns the treebanks also carry under another tag by mistake or as a rare word.
KEEP = {"one": set("työ piano keskusta huoltoyhtiö".split()), "many": {"vanhemmat"}, "inf": set()}


def kind(cols):
    feats = dict(x.split("=", 1) for x in cols[5].split("|") if "=" in x)
    if cols[3] == "NOUN" and feats.get("Case") == "Nom" and "Person[psor]" not in feats:
        return "one" if feats.get("Number") == "Sing" else "many"
    if cols[3] == "VERB" and feats.get("InfForm") == "1" and feats.get("Case") in (None, "Lat") and "Person[psor]" not in feats:
        return "inf"
    return cols[3]


def main(files):
    seen = collections.defaultdict(collections.Counter)
    for name in files:
        for line in pathlib.Path(name).read_text(encoding="utf-8").split("\n"):
            cols = line.split("\t")
            if len(cols) == 10 and cols[0].isdigit():
                seen[cols[1].lower()][kind(cols)] += 1
    lists = {"one": set(), "many": set(), "inf": set()}
    for word, kinds in seen.items():
        if set(kinds) <= {"inf", "VERB", "AUX"} and "inf" in kinds:     # «ostaa»: to buy / buys — after a modal verb only the first
            kinds = {"inf": kinds["inf"]}
        if len(kinds) == 1 and WORD.match(word) and 2 < len(word) <= 20 and word not in SKIP:
            k = next(iter(kinds))
            if k in lists and (k != "many" or word.endswith("t")) and (k != "inf" or re.search(r"[aä]$", word)):
                if kinds[k] >= 2 or k == "many" or len(word) <= 12:
                    lists[k].add(word)
    for row in YLE.read_text(encoding="utf-8").splitlines()[1:]:
        lemma, classes, _ = row.split("\t")
        only = {"substantiivi": "one", "verbi": "inf"}.get(classes)
        if only and WORD.match(lemma) and 2 < len(lemma) <= 20 and lemma not in SKIP and set(seen.get(lemma, {})) <= {only, *(("VERB", "AUX") if only == "inf" else ())}:
            if only == "one" and lemma.endswith("t"):      # «juhlat», «housut»: a plural word
                only = "many"
            lists[only].add(lemma)
    for k, words in KEEP.items():
        lists[k] |= words
    lists["many"] -= lists["one"]
    # Real forms that look like a dictionary form with an ending glued on: «suurelle» is of suuri, not of suure.
    glued = re.compile(r"^(.{3,}?)(ssa|ssä|sta|stä|lla|llä|lta|ltä|lle|n)$")
    lists["real"] = {w for w in seen if (m := glued.match(w)) and m[1] in lists["one"] and w not in lists["inf"] and re.search(r"((kk|pp|tt|nk|nt|mp|lt|rt)[aeiouyäö]|[^aeiouyäö]e|nen)$", m[1])}
    lists["real"] |= {"kannessa"}                          # of kansi, not of kanne
    # borrowed words keep their stem: «karaokessa», «tempossa», «esperanton»
    lists["real"] |= {w + e for w in ("karaoke", "deadline", "tempo", "esperanto") for e in ("ssa", "sta", "lla", "lta", "lle", "n")}
    lists["real"] |= {"genre" + e for e in ("ssä", "stä", "llä", "ltä", "lle", "n")}
    OUT.write_text(json.dumps({
        "schema_version": "1.0.0",
        "name": "Everyday Finnish word forms: nouns in the basic form, plural basic forms, first infinitives",
        "kind": "licensed_third_party_derived_word_list",
        "license": "CC BY-SA 4.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "changes": "Word forms only, one list per form; forms with more than one analysis removed; built by scripts/build_word_forms.py.",
        "provenance": [
            {"title": "Yle Uutisten taajuussanakirja v1.1.1", "author": "Daniel Radice", "license": "CC BY 4.0", "source_url": "https://github.com/danradice/yle-uutiset-taajuussanakirja/tree/v1.1.1"},
            {"title": "Universal Dependencies: UD_Finnish-FTB (FinnTreeBank 1)", "author": "FIN-CLARIN and contributors", "license": "CC BY 4.0", "source_url": "https://github.com/UniversalDependencies/UD_Finnish-FTB"},
            {"title": "Universal Dependencies: UD_Finnish-TDT (Turku Dependency Treebank)", "author": "Filip Ginter, Jenna Kanerva, Veronika Laippala, Anna Missilä, Stina Ojala, Sampo Pyysalo and others, University of Turku", "license": "CC BY-SA 4.0", "source_url": "https://github.com/UniversalDependencies/UD_Finnish-TDT"},
        ],
        **{k: " ".join(sorted(v)) for k, v in lists.items()},
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print({k: len(v) for k, v in lists.items()}, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
