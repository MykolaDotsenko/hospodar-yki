#!/usr/bin/env python3
"""Data for the on-device reading of Finnish word forms (packages/domain/src/finnishLexicon.ts; LEARN-11).

Inputs : 1) the Finnish word list of the Institute for the Languages of Finland, version 1 (kotus-sanalista_v1.xml, © Kotimaisten
            kielten tutkimuskeskus 2006, GNU LGPL): word, inflection type 1–78, gradation letter A–M. Not kept here as XML.
         2) the Yle news frequency dictionary kept in this repository (CC BY 4.0): order of the common words, word class.
         3) CoNLL-U files of UD_Finnish-FTB (CC BY 4.0) and UD_Finnish-TDT (CC BY-SA 4.0): which words are used as adjectives.
Outputs: knowledge/dictionaries/fi/inflection-types-v1.json   (LGPL: every word of the list with its type, nothing else)
         knowledge/dictionaries/fi/word-classes-v1.json       (CC BY-SA 4.0: adjectives, common words in order; words we add)

Usage  : python3 -I scripts/build_finnish_lexicon.py <kotus-sanalista_v1.xml> <file.conllu> …
"""
import collections, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "knowledge/dictionaries/fi"
YLE = ROOT / "knowledge/dictionaries/b1/frequency/yle-news-top10000-v1.1.1.tsv"
# Everyday words the list of 2006 does not have, with the type of the same scale. Written by hand for this project.
ADDED = """euro 1|värinen 38|pitoinen 38|kohtainen 38|vihko 1|viive 48|alueellistua 52|lihas 39|vegaaninen 38|kokoinen 38|päiväinen 38|muotoinen 38|ikäinen 38|kuukautinen 38|viikkoinen 38|hintainen 38|tasoinen 38|mittainen 38|kerroksinen 38|syntyinen 38|sivuinen 38|desi 5|yhteisöllinen 38|toimivuus 40|biohajoava 10|padel 6|kirjautua 52F|smoothie 3|bloggaaja 10|bändi 5|vuotias 41|vuotinen 38|kertainen 38|säädäntö 1J|pidempi 16H|pitempi 16H|pisin 36|messut 1|oppija 12|työkkäri 6|netti 5C|blogi 5|sivusto 2|sprintti 5C|podcast 5|sote 8|internet 5|luomu 1|tsunami 5|ranking 5|shokki 5A|läppäri 6|poppi 5B|kattaus 39|some 8|triathlon 5
palvelin 33|kirjautua 52|päivittyä 52C|fanittaa 53C|tunnistautua 52|tuunata 73|kerryttää 53C|olympialainen 38|virtuaalinen 38|epäonninen 38|äppi 5B|wifi 5|meili 5|emoji 5|chatti 5C|chat 5
googlata 73|striimata 73|skypettää 53C|tviitata 73C|tviitti 5C|gluteeniton 34C|laktoositon 34C|vegaani 5|vegaaninen 38|barista 10|sushi 5|hummus 39|falafel 5|avokado 2|mokkula 12|powerpankki 5A
maahanmuuttaja 10|maahantulija 12|turvapaikanhakija 12|kotouttaa 53C|kotoutua 52|kotoutuminen 38|varhaiskasvatus 39|esiopetus 39|erityisopettaja 10|seniori 6|influenssa 10|korona 11|koronavirus 39|etätyö 19|lähityö 19
ajanvaraus 39|verkkokauppa 9B|verkkopankki 5A|pankkitunnus 39|henkilötunnus 39|sähköposti 5|tekstiviesti 5|kuntosali 5|kierrätyspiste 48|lajittelu 2|muovipakkaus 39|sekajäte 48C|biojäte 48C|kaukolämpö 1H
sosiaalityöntekijä 12|kotihoito 1F|palvelutalo 1|rivitalo 1|kerrostalo 1|omakotitalo 1|asumistuki 7D|toimeentulotuki 7D|työttömyysturva 10|työnhakija 12|työhaastattelu 2|osa-aikatyö 19|kesätyö 19|vuorotyö 19|irtisanoa 52|perehdyttää 53C|perehdytys 39"""
NAMES = """suomi 7|helsinki 5G|espoo 17|vantaa 17|tampere 48|turku 1D|oulu 1|jyväskylä 10|kuopio 3|lahti 7F|pori 5|joensuu 18|lappeenranta 10J|vaasa 10|rovaniemi 25|hämeenlinna 10|seinäjoki 7D|kotka 10|kouvola 10|mikkeli 5
savonlinna 10|kerava 10|järvenpää 18|salo 1|rauma 10|porvoo 17|kokkola 10|kajaani 5|imatra 10|lohja 10|hyvinkää 17|riihimäki 7D|kemi 5|tornio 3|iisalmi 7|pietarsaari 26|raahe 8|naantali 5|kirkkonummi 7|nurmijärvi 7|tuusula 10|lappi 5B
ukraina 10|syyria 12|irak 5|iran 5|kiova 10|kyiv 5|lviv 5|harkova 10|odessa 10|dnipro 1|venäjä 10|viro 1|ruotsi 5|norja 10|tanska 10|islanti 5J|saksa 10|puola 10|eurooppa 10B|tallinna 10|tukholma 10|pietari 5|moskova 10|lontoo 17|englanti 5J|britannia 10
espanja 10|italia 10|ranska 10|pariisi 5|amerikka 10A|yhdysvallat 9I|kreikka 10A|turkki 5A|latvia 10|liettua 10|romania 10|bulgaria 10|unkari 5|itävalta 10I|sveitsi 5|belgia 10|hollanti 5J|kiina 10|japani 5|intia 10|thaimaa 18|aasia 10|afrikka 10A
pasila 10|kallio 3|itäkeskus 39|kela 10|migri 5|prisma 10|joulu 1|juhannus 39|pääsiäinen 38|vappu 1B"""


PEOPLE = """aino aleksi ali anna anne anni anniina antti anu ari arja arto auli eero eetu eeva eija elina elisa ella emilia emma emmi ensio erkki essi esa eveliina hanna hannele hannu harri heidi heikki helena heli helmi henna henri henrik henrikki iida iiris iiro ilkka ilona inka irene irja irma ismo ivan jaakko jaana jani janina janne jari jarkko jarmo jenna jenni jere jesse jimi joel johanna johannes joni jonna joona joonas jorma jouko jouni juha juhani jukka julia juhana jussi juulia juuso kaarina kaija kaisa kalevi kalle kari karoliina katariina kati katja katri kerttu kimmo kirsi kristiina krista lari lasse laura lauri leena leila leo liisa lotta maarit maija maiju marika marja marjatta marjo markku marko markus markka martta marja matias matti mari maria merja miia mika mikael mikko milla minna minttu mira miro mirja miska mohamed niina niko niklas noora olavi olli onni oona oskari otto outi paavo paula pauli pekka pentti pertti petra petri pia piia pilvi pirjo pirkko päivi raija raimo raisa reetta reijo reino riikka riina riitta risto ritva roope roosa saara saija salla sami samu samuli sanna santeri sara sari satu seija senja seppo silja sini sinikka sirpa sirkka sofia soile suvi taina tanja tapani tapio taneli tarja teemu teija tero terhi terttu tiina timo tomi toni topi tuija tuomas tuomo tuula tuulia tytti ulla urho valtteri veera veikko venla vesa vieno viivi ville virpi virtanen korhonen mäkinen nieminen mäkelä hämäläinen laine heikkinen koskinen järvinen lehtonen saarinen niemi heinonen salonen salminen lehto laitinen
andrij anastasija anton artem bohdan darja dmytro halyna iryna katerina kateryna ljudmyla marija maryna mykola nadija natalija oksana oleh olena oleksandr oleksii olha roman serhij svitlana taras tetjana valentyna viktor viktorija volodymyr jaroslav jevhen julija yuliia ihor ivanna alina diana denys bogdan andriy sergei olga natalia tatjana elena igor vladimir""".split()


def main(xml, treebanks):
    text = pathlib.Path(xml).read_text(encoding="utf-8-sig")
    words = collections.OrderedDict()
    for w, rest in re.findall(r"<st><s>(.*?)</s>(?:<hn>\d</hn>)?(.*?)</st>", text):
        types = re.findall(r"<tn>(\d+)</tn>(?:<av[^>]*>(\w)</av>)?", rest)
        if w.startswith("-") or w.endswith("-") or " " in w:
            continue
        have = words.setdefault(w, [])
        for t, g in types or [("0", "")]:
            if t + g not in have:
                have.append(t + g)
    adj, noun = collections.Counter(), collections.Counter()
    for name in treebanks:
        for line in pathlib.Path(name).read_text(encoding="utf-8").split("\n"):
            c = line.split("\t")
            if len(c) == 10 and c[0].isdigit():
                (adj if c[3] == "ADJ" else noun if c[3] in ("NOUN", "PROPN") else collections.Counter())[c[2].replace("#", "").lower()] += 1
    people = set(PEOPLE)
    for f in treebanks:
        for line in open(f, encoding="utf-8"):
            c = line.split("\t")
            if len(c) > 3 and c[3] == "PROPN" and re.fullmatch(r"[A-ZÅÄÖ][a-zåäö]{2,}", c[2]) and c[2].lower() not in words: people.add(c[2].lower())
    adjectives, common = set(), []
    for row in YLE.read_text(encoding="utf-8").splitlines()[1:]:
        lemma, classes, _ = row.split("\t")
        if re.fullmatch(r"[a-zåäöšž-]+", lemma) and lemma != "peljätä":          # an old by-form with the same forms as «pelätä»
            common.append(lemma)
            if classes == "adjektiivi" or (classes.startswith("adjektiivi") and adj[lemma] >= noun[lemma]) or ("adjektiivi" in classes and adj[lemma] > noun[lemma]):
                adjectives.add(lemma)
    adjectives |= {w for w in adj if adj[w] >= 2 and adj[w] > 3 * noun[w] and w in words} | {"pisin", "parhain", "vanhin"}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "inflection-types-v1.json").write_text(json.dumps({
        "schema_version": "1.0.0", "name": "Finnish words with their inflection type and consonant-gradation letter",
        "kind": "licensed_third_party_word_list", "license": "GNU LGPL",
        "license_url": "https://www.gnu.org/licenses/lgpl.html",
        "title": "Kotimaisten kielten tutkimuskeskuksen nykysuomen sanalista, versio 1 (15.12.2006)",
        "author": "Copyright (C) Kotimaisten kielten tutkimuskeskus 2006",
        "changes": "XML turned into «word type+letter» rows; prefixes, suffixes and phrases left out; type 0 = no type of its own (a compound takes that of its last part).",
        "words": "|".join(f"{w} {','.join(t)}" for w, t in words.items())}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (OUT / "word-classes-v1.json").write_text(json.dumps({
        "schema_version": "1.0.0", "name": "Common Finnish words in order of use, adjectives, and everyday words added by this project",
        "kind": "licensed_third_party_derived_word_list", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "provenance": json.loads((ROOT / "knowledge/dictionaries/b1/word-forms-v1.json").read_text(encoding="utf-8"))["provenance"],
        "changes": "Words only: order of use from Yle, word class from all three; no sentence is copied. «added» and «names» are this project's own.",
        "common": " ".join(common), "adjectives": " ".join(sorted(adjectives)),
        "added": ADDED.replace("\n", "|"), "names": NAMES.replace("\n", "|"), "people": " ".join(sorted(people - set(PEOPLE))), "given": " ".join(sorted(set(PEOPLE)))}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(words)} words with types, {len(common)} common words, {len(adjectives)} adjectives")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2:])
