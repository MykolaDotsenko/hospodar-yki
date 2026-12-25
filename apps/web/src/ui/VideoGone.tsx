import { videoGone } from "../content/linkStatus.ts";

/** YTP-14: said before the link, so that the learner does not spend a try on a video that is not there. */
export const VideoGone = ({ url }: { url: string | null | undefined }) => videoGone(url)
  ? <p className="feedback" data-testid="video-gone">Це відео зараз недоступне на YouTube. Завдання й твої записи лишаються; обери тим часом інше відео.</p>
  : null;
