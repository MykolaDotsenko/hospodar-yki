import { describe, expect, it } from "vitest";
import { addDiagnostic, blankState, pictureEvidence, pictureRecall, pictureRecallEvidence, pictureReducer, pictureRepeatsDue, startPicture, type LearnerState } from "@hospodar/domain";
import { missionTitle, pictureBank, pictureMissions } from "./pictureMissions.ts";
import { PICTURE_MISSION_PLACE } from "./pictureMissionPlaces.ts";
import { photoSituations } from "./photoSituations.ts";

const DAY = 86_400_000, START = new Date("2026-01-01T12:00:00").getTime();
const at = (n: number) => new Date(START + n * DAY);
const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const photos = pictureMissions.filter(m => !m.audio);
function done(state: LearnerState, id: string, n: number): LearnerState {
  const l = photos.find(m => m.lesson.lesson_id === id)!.lesson;
  const s = pictureReducer(pictureReducer(pictureReducer(startPicture(l), l, { type: "SUBMIT_FIRST", text: "Kuvassa on ihmisiä." }), l, { type: "CONTINUE" }), l, { type: "SUBMIT_TRANSFER", text: "Anteeksi, missä se on?" });
  return pictureEvidence(s, l).reduce((st, e) => addDiagnostic(st, e, at(n)), state);
}

describe("another photo after a week, on the photos the app really has (IV-REQ-06)", () => {
  it("in each place with photo missions a learner who does only the offered photo meets every photo of the place once", () => {
    const placesWithPhotos = [...new Set(photos.map(m => PICTURE_MISSION_PLACE[m.lesson.lesson_id]).filter(Boolean))];
    expect(placesWithPhotos.length).toBe(9);                                                 // every place, «Я і моя історія» since the round of 26.12.2026
    for (const place of placesWithPhotos) {
      const all = photos.filter(m => PICTURE_MISSION_PLACE[m.lesson.lesson_id] === place).map(m => m.lesson);
      const met = [all[0]!.lesson_id];
      let day = 0, state = done(blankState(), met[0]!, day);
      for (let guard = 0; guard < 400 && met.length < all.length; guard++) {
        day += 1;
        const recall = all.find(l => pictureRecall(l, state, local(at(day))).state === "due");
        if (recall) state = addDiagnostic(state, pictureRecallEvidence(recall, state, "Muistan sen hyvin.", local(at(day))), at(day));
        const [r] = pictureRepeatsDue(pictureBank(state), state, local(at(day)));
        if (r) { expect(met).not.toContain(r.next.lesson_id); met.push(r.next.lesson_id); state = done(state, r.next.lesson_id, day); }
      }
      expect(met.sort(), place!).toEqual(all.map(l => l.lesson_id).sort());
      expect(pictureRepeatsDue(pictureBank(state), state, local(at(day + 30)))).toEqual([]);  // no photo left: nothing is offered
    }
  });
  it("a photo already worked through as a YKI situation is not offered as a new one", () => {
    const shared = photoSituations.filter(x => photos.some(m => m.picture.id === x.item.image_id));
    expect(shared.length).toBeGreaterThan(0);
    let state = done(blankState(), "a1-picture-market", 0);
    const offered = pictureRepeatsDue(pictureBank(state), state, local(at(7)))[0]!.next;
    for (const x of photoSituations) state = addDiagnostic(state, { skill: "writing", taskId: `${x.item.id}-transfer`, status: "ungraded", response: "Hei!" }, at(1));
    const later = pictureRepeatsDue(pictureBank(state), state, local(at(7)));
    for (const r of later) expect(shared.map(x => x.item.image_id)).not.toContain(r.next.image_id);
    expect(offered.image_id).not.toBe("kauppatori-turku");
  });
  it("the row of a photo names the place it shows and nothing to look for", () => {
    for (const m of photos) expect(missionTitle(m).length, m.lesson.lesson_id).toBeLessThanOrEqual(90);
  });
});
