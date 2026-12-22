# Photo search round — 22.12.2026 (21 new photos)

CURATED-09/10, QL-08; methods information-gap-decisions, task-based. Goal of the round: 20–30 open-licensed Wikimedia Commons photos for the life places with few photo missions (work 1, society 3, health 4, housing 4, culture 5).

## First attempt: refused

Wikimedia answered the automated requests of this round with HTTP 429 and, on `upload.wikimedia.org`, with the text «Your request does not comply with our robot policy». The round used a generic client name without contact details, on purpose: the project's and the owner's details are not sent to outside services without the owner's explicit decision. Wikimedia's policy asks an automated client to identify itself with a contact address or URL; until the owner decides how the project identifies itself there, no further automated requests are made.

- Commons API search: about one answered request in five minutes; the search back end answered «Search is currently too busy».
- Category pages worked for a while and gave candidate pools, recorded here so the next round does not start from nothing: `Finnish-language signs` (48 files), `Signs in Finland` (110), `Construction sites in Finland` (97), `Health centres in Finland` (115), `Classrooms in Finland` (62), `People at work in Finland` (43, mostly museum photos from 1960–1985: little use for today's situations), `Parcel lockers in Finland` (13), `Flea markets in Finland` (63), `Christmas markets in Finland` (20), `Midsummer in Finland` (38), `Recycling in Finland` (23), `Saunas in Finland` (74), `Museums in Helsinki` (29), `Bus drivers in Finland` (7), `Stairways in Finland` (8).
- Thumbnails: 12 of about 190 downloaded before the round was stopped; none was imported, no licence was verified, nothing was added to `assets/`.

The first attempt found 0 and added 0.

## What was done instead, with photos already in the app

- Two new «Фото → ситуація YKI» units on admitted photos whose signs carry a fact: the library self-service machine in Herttoniemi (A2.2: three buttons, three languages) and the police building beside Malmi station (B1.1: bilingual signs). Proofread in round `2026-12-22-situations`.
- «Збільшити фото»: at phone width a photo is about 300 px wide and the signs on it could not be read, though the task needs them. The photo can now be shown at its own width inside its frame.

## Second attempt, the same day: 21 photos added

The owner decided that, for Wikimedia Commons only, the project may name itself and its public repository address in the client name (no e-mail, no personal data). With that name the files are served; the limit on requests is shared by the network address, so they arrive slowly (one connection, waiting as long as `Retry-After` says).

- Candidates came from the category pages above; author, licence, date and size were read through the Commons API for each file. 59 passed (open licence, 960 px or more, not a historical photo); 28 of them were downloaded and looked at.
- **Added: 21.** Chosen for a readable Finnish sign or an everyday scene that a YKI task can be built on, and for thin places: work +4, housing +3, society +1, health +2, culture +3, services +4, travel +3, environment +1.
- **Not added, with the reason:** «Risuille paikka» (the sign was multiplied digitally: not a real scene), «Merkki kotirauha» (shows the address of a private home), «Mynämäki bus station sign» (only a name, too dark), two photos of the Pieksämäki emergency entrance and the second one of the JUST building (the same task as photos already in the app), the children's hospital cafeteria (no task beyond «cafeteria», which the app has).
- People: only public scenes; nobody is named, and no task asks about a recognisable person's private matters.
- `scripts/validate_visual_assets.py` now also admits CC BY-SA 2.0 and CC BY 3.0 with their one deed URL.

Each photo has an ungraded mission with a named day for the later recall, five words visible in it, a life place, and — for 12 — a «Фото → ситуація YKI». Proofread by an AI language editor who opened every photo (round `2026-12-22-photos`: 25 errors and 38 improvements applied). List: `assets/images/pictures/SOURCES-AND-LICENSES.md`, part 6.

**Limits:** the photos are from 2010–2026; whether a sign, a detour or a door number is still there was not checked, and the year stands in every description. Not measured: whether learners find facts on new photos or real signs better afterwards.

## Next round

Still thin: identity (0 photos), society, work. 31 licence-checked candidates were not downloaded (among them the Kivistö health centre, the Stadi adult vocational college, a recycling centre, a carpet-washing pier, a public post box, a parking-control sign, thin-ice sign).
