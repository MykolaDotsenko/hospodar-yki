# Media search round 3 — 20.12.2026 (CURATED-10, QL-08)

Owner direction: systematic A1.3–B2.1 media, each new material connected to a learning scenario. This round focused
on the life places of «Моє господарство» that had the fewest media missions (culture and environment had no video
mission, society one, identity two, housing one).

## Connected: 28 YouTube video missions (link only)

- **17 catalog videos** already in [youtube-catalog.json](youtube-catalog.json) (rounds 2–9) whose watch page still
  answers YouTube oEmbed on 20.12.2026 became missions in
  [youtube-video-missions-2026-12.json](youtube-video-missions-2026-12.json): cottage weekend, a day in Turku, life in
  Jyväskylä (culture); community, Kela and plain language (society); a lupin news item (environment); Laura's day 2,
  morning routines, «Kuka sä oot?» (identity); first day in Finland, hotel check-in (travel); specialist care (health);
  Veera's job, a remote-work day, first day at university, Aleksei's working language (work); a day of everyday
  situations (services). Language-editor round `2026-12-20-video2` ([log](../../learning/editor-check-2026-12-20-video-2.md)).
- **11 new videos** found by web search and added to the catalog as `round10_update` (title and channel confirmed by
  oEmbed; nothing watched, no captions or chapters read): sorting waste — an easy-Finnish channel, the Helsinki-region
  waste authority HSY, Satakunnan Museo (environment); a learner podcast on housing, a first-home advice video, a tenant
  video from a rental company (housing); midsummer, Friends' Day (plain language, publisher-labelled A2.1), Christmas
  (culture); a plain-language doctor visit from the coeliac society (health); Kela's plain-language rehabilitation video
  (society). Language-editor round `2026-12-20-video3` ([log](../../learning/editor-check-2026-12-20-video-3.md)).
- **Chapters and time codes:** nine long videos now name one part by its catalog chapter time; the link opens the watch
  page at that second (YouTube's own `t` parameter) and the screen shows the player times. Round `2026-12-20-segments`
  ([log](../../learning/editor-check-2026-12-20-segments.md)).

Every mission: own answer about what was heard first → self-check after a second viewing → a new situation without the
video → a dated recall from memory; nothing graded; no video is downloaded, embedded or copied.

## Screened, not used

- oEmbed refused (401/403/404 — embedding disabled, private or removed): four Daily Finnish catalog videos (job
  interview, first office day, apartment hunting, moving home), «Roskien lajittelu (A2)», «Juhannus (A2)», a tenancy
  ending video and a multilingual Christmas video. Not linked: a learner could not open them reliably.
- Finna (Helsinki City Museum, CC BY 4.0 photographs): the owner allowed `api.finna.fi`, but the API answers with a
  Cloudflare browser challenge to this client; it was not bypassed. A person can search
  [finna.fi](https://www.finna.fi/) in a browser.

## Photos and recordings: blocked this round

Wikimedia Commons (API, file pages and `upload.wikimedia.org`) answered HTTP 429 or «search is currently too busy» to
almost every request from this session; one query in about 10–15 minutes got through. No photo or recording was
downloaded. Candidates seen in the one answer that came back (not imported): historic laundry-room photographs and
a CC0 photo of the sauna and laundry building on Vallisaari, Helsinki. The 97 catalogued Commons recordings stay in
[commons-finnish-audio-candidates-2026-12-19.json](../audio/commons-finnish-audio-candidates-2026-12-19.json).

## Second download attempt (later on 20.12.2026)

A file-server thumbnail answered 200 again, so the 89 catalogued recordings not yet in the app (8 of the 97 are already
imported) were requested one by one with pauses of 1.5–15 s and a generic client name. Every original and every
transcoded copy answered HTTP 429; nothing was downloaded, and the attempt was stopped rather than retried in a loop.

## Next round

Photos for identity, work, culture and housing (a laundry room, a taloyhtiö sauna, an office, a construction site,
a Christmas market, a midsummer bonfire); the 97 recordings when Commons answers again; a person to watch the 44 video
missions' videos and confirm each part, time and task.

3–4 GB is the design ceiling of an optional full offline install, not today's Git size; YouTube streams from the
publisher online and is never packaged.
