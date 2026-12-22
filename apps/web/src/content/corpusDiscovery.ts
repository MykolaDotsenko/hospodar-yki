/** «Відкрий правило сам(а)» (guided-corpus-discovery): real Finnish sentences from UD Finnish-FTB (CC BY 4.0). Learners get
 *  every set except an editor-withheld one in a release build (release.ts); the reviewer walk records nothing. */
import type { DiscoverySet } from "@hospodar/domain";
import { learnerPool } from "./release.ts";
import data from "../../../../learning/exercises/b1/grammar/corpus-discovery-v1.json";
import collocations from "../../../../learning/exercises/b1/grammar/corpus-collocations-v1.json";
import spoken from "../../../../learning/exercises/b1/grammar/corpus-spoken-v1.json";

type Bank = { provenance: { citation: string; source_url: string; license_url: string }; sets: DiscoverySet[] };
export const discoveryFile = data as unknown as Bank;
/** Collocation noticing (corpus-collocation-noticing): verb + noun collocations from the same corpus, a verb chosen among three. */
export const collocationFile = collocations as unknown as Bank;
/** Spoken and written Finnish (kirja-puhe): real colloquial sentences from the same corpus with standard counterparts written for the app. */
export const spokenFile = spoken as unknown as Bank;
export const discoveryAll: readonly DiscoverySet[] = [...discoveryFile.sets, ...collocationFile.sets, ...spokenFile.sets];
export const discoverySets: readonly DiscoverySet[] = learnerPool(discoveryAll);
/** Attribution shown with the sentences (CC BY 4.0 requires it where the material is used). */
export const DISCOVERY_SOURCE_UK = "Речення: FinnTreeBank / UD Finnish-FTB (FIN-CLARIN), CC BY 4.0; у реченні для заповнення одне слово замінено пропуском; стандартні відповідники розмовних речень написано для цього застосунку.";
