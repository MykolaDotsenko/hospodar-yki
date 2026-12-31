/**
 * The names of the near sets (RANGE-02, graduated-task-sequencing): six sentences on the point of one grammar set of the
 * course, offered when its first answers went badly. The sentences load with their own screen (grammarPath.ts).
 */
import type { NearSet } from "@hospodar/domain";
import index from "virtual:near-set-index";
import { learnerPool } from "./release.ts";

export type NearName = Pick<NearSet, "id" | "after" | "level" | "title_uk">;
export const nearNames: readonly NearName[] = learnerPool(index);
