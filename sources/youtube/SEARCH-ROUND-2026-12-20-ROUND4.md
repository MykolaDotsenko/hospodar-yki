# Media search round 4 — 20.12.2026 (CURATED-10, QL-08)

Owner direction (repeated 20.12.2026): systematic A1.3–B2.1 media — realistic photos, native audio and dialogues,
licensed video with checked subtitles, YouTube with chapters, time codes and tasks — each new item connected to a
learning scenario, for the best YKI preparation. This round looked for the topics a YKI candidate meets in Finnish life
that the missions did not cover yet: renting, the child health clinic and daycare, voting, everyman's rights.

## Connected: 10 YouTube video missions (link only)

- **6 new videos** found by web search, added to [youtube-catalog.json](youtube-catalog.json) as `round12_update`
  (title and channel confirmed by YouTube oEmbed on 20.12.2026; nothing watched, no captions or chapters read):
  - Takuusäätiö, «Vuokralla asuminen – suomi» (renting a flat, the lease, help with rent arrears) → housing;
  - Espoo, «Tervetuloa neuvolaan 4-vuotias!» (the 4-year-old's child-health-clinic visit) → health;
  - Kuopio, «Meidän ruokapäivä päiväkodissa» (meals in daycare) → identity (family life);
  - Ministry of Justice, plain-language «Näin äänestät vaaleissa vaalipäivänä» and «… ennakkoon» → society;
  - «Mitä tarkoittaa jokamiehenoikeudet?» (an educational video on moving in the forest) → environment.
- **4 catalog videos** that had no mission and still answer oEmbed: Suomen kurssi «Kuuntelu (B1): Behm» (culture),
  Laurea «Opi työelämän suomea – työkaverit tasavertaisesti» (work), Selkotuubi, a Satasairaala professional on plain
  language (health), and a 26-minute two-speaker conversation on learning to speak and listen (no single place; the
  task names the first ten minutes). That conversation's channel name was corrected to the one oEmbed returns.
- Missions file: [youtube-video-missions-2026-12.json](youtube-video-missions-2026-12.json) (56 missions);
  places: `apps/web/src/content/externalMissionPlaces.ts`. Language-editor round `2026-12-20-video4`
  ([log](../../learning/editor-check-2026-12-20-video-4.md)).

Every mission: own answer about what was heard first (asks only for what the title promises) → self-check after a
second viewing → a new situation without the video → a dated recall from memory. Nothing graded; no video downloaded,
embedded or copied; no legal, medical or electoral fact is given as certain (election dates: vaalit.fi).

## Screened, not used

- oEmbed refused (removed, private or embedding off): «Roskien lajittelu (A2)», a tenancy-ending video, a plain-language
  advance-voting video, a neuvola check-up video, and four catalog videos (three Daily Finnish scenes, one Kata job
  interview). Not linked: a learner could not open them reliably.
- Same topic already covered: more waste-sorting videos (HSY «Kierrätys alkaa lajittelusta», two sorting guides); the
  English version of the Takuusäätiö animation.
- Voice not verified (slow scripted stories): Simple Finnish Stories and a Daily Finnish hospital night. Travel already
  has eight missions, so two more Kielibuusti hotel scenes and a natural-speed outdoor conversation wait for a later round.

## Photos and recordings: blocked again

Wikimedia Commons answered HTTP 429 to the API and the file server alike; Finna's API answered with a Cloudflare browser
challenge, which was not bypassed. No photo or recording was downloaded. The 97 catalogued Commons recordings stay in
[commons-finnish-audio-candidates-2026-12-19.json](../audio/commons-finnish-audio-candidates-2026-12-19.json).

## Next round

Photos for a laundry room, a taloyhtiö sauna, a polling station, a daycare entrance and a neuvola waiting room once
Commons answers; the 97 recordings; publisher chapters for the long videos; a person to watch the 56 videos and confirm
each part, time and task.

3–4 GB is the design ceiling of an optional full offline install, not today's Git size; YouTube streams from the
publisher online and is never packaged.
