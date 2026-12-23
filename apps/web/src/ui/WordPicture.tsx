import { useEffect, useState } from "react";
import type { StudyWord } from "@hospodar/domain";
import { pictures } from "../content/media.ts";
import type { WordStore } from "../storage/wordStore.ts";
import { CreditLine } from "./CreditLine.tsx";

const libraryPhoto = (id: string | null) => (id ? pictures.find(p => p.id === id) ?? null : null);

/** A learner's own picture as a URL of this page (freed when the word changes); null while it loads or cannot be read. */
export function useOwnPicture(store: WordStore, id: string | null, version: number): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!id) return;
    let made: string | null = null, live = true;
    store.picture(id).then(p => {
      if (!p || !live) return;
      made = URL.createObjectURL(new Blob([p.bytes], { type: p.type }));
      setUrl(made);
    }, () => { /* the word is shown without its picture */ });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [store, id, version]);
  return url;
}

/**
 * The picture of a word: the learner's own one, or a licensed photo of the app with its credit. `quiet`: before the own
 * answer the alternative text only says that there is a photo — a description could give the word away.
 */
export function WordPicture({ word, store, own, small = false, quiet = false }: {
  word: Pick<StudyWord, "key" | "photoId">; store: WordStore; own?: { hasPicture: boolean; revision: number } | undefined; small?: boolean; quiet?: boolean;
}) {
  const url = useOwnPicture(store, own?.hasPicture ? word.key : null, own?.revision ?? 0);
  const photo = own?.hasPicture ? null : libraryPhoto(word.photoId);
  if (small) {
    const src = url ?? photo?.url;
    return src ? <img className="word-thumb" src={src} alt="" width={56} height={56} loading="lazy" decoding="async" /> : null;
  }
  if (own?.hasPicture) return url ? <figure className="word-photo"><img className="media-img" src={url} alt="Твоя картинка до цього слова" /></figure> : null;
  if (!photo) return null;
  return (
    <figure className="word-photo">
      <img className="media-img" src={photo.url} width={photo.width} height={photo.height} {...(quiet ? { alt: "Фото до цього слова" } : { alt: photo.alt_uk })} />
      <figcaption><CreditLine c={photo.credit} /></figcaption>
    </figure>
  );
}
