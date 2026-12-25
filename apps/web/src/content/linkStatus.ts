/**
 * YTP-14: videos the app links to that YouTube no longer knows (sources/youtube/link-status.json, written by
 * scripts/check_youtube_links.py, asked again every week by a workflow). Only the link steps back: the task, its notes
 * and the learner's answers stay where they were.
 */
import status from "../../../../sources/youtube/link-status.json";

const gone = new Set((status as { unavailable: { video_id: string }[] }).unavailable.map(u => u.video_id));
export const videoIdOf = (url: string | null | undefined): string | null => /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(url ?? "")?.[1] ?? null;
export const videoGone = (url: string | null | undefined, unavailable: ReadonlySet<string> = gone): boolean => unavailable.has(videoIdOf(url) ?? "");
export const checkedVideos: readonly string[] = status.videos;
