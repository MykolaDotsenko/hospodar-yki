import type { Page } from "@playwright/test";
const isOgg = (url: string) => /\.ogg(?:\?|$)/.test(url);
export async function diagnoseMedia(page: Page) {
  page.on("console", message => { if (message.text().startsWith("[media-state]")) console.log(message.text()); });
  page.on("request", r => { if (isOgg(r.url())) console.log("[media-request]", JSON.stringify({url:r.url(),range:r.headers().range})); });
  page.on("response", r => { if (isOgg(r.url())) { const h=r.headers(); console.log("[media-response]", JSON.stringify({url:r.url(), status:r.status(), range:h["content-range"], length:h["content-length"], type:h["content-type"], acceptRanges:h["accept-ranges"]})); } });
  page.on("requestfailed", r => { if (isOgg(r.url())) console.log("[media-requestfailed]", JSON.stringify({url:r.url(), failure:r.failure()})); });
  await page.addInitScript(() => {
    for (const name of ["loadstart","loadedmetadata","loadeddata","canplay","playing","pause","seeking","seeked","stalled","waiting","suspend","abort","emptied","ended","error"]) {
      document.addEventListener(name, e => {
        const a=e.target;
        if (!(a instanceof HTMLAudioElement)) return;
        console.log("[media-state] "+JSON.stringify({event:name, src:a.src,currentSrc:a.currentSrc,time:a.currentTime, duration:a.duration, paused:a.paused,seeking:a.seeking,ready:a.readyState,network:a.networkState,error:a.error?{code:a.error.code,message:a.error.message}:null}));
      }, true);
    }
  });
}
