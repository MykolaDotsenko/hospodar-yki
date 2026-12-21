/** «Відкрий правило сам(а)» (guided-corpus-discovery): real Finnish sentences from UD Finnish-FTB (CC BY 4.0). Learners get
 *  every set except an editor-withheld one in a release build (release.ts); the reviewer walk records nothing. */
import type { DiscoverySet } from "@hospodar/domain";
import { learnerPool } from "./release.ts";
import data from "../../../../learning/exercises/b1/grammar/corpus-discovery-v1.json";

export const discoveryFile = data as unknown as { provenance: { citation: string; source_url: string; license_url: string }; sets: DiscoverySet[] };
export const discoveryAll: readonly DiscoverySet[] = discoveryFile.sets;
export const discoverySets: readonly DiscoverySet[] = learnerPool(discoveryFile.sets);
/** Attribution shown with the sentences (CC BY 4.0 requires it where the material is used). */
export const DISCOVERY_SOURCE_UK = "Речення: FinnTreeBank / UD Finnish-FTB (FIN-CLARIN), CC BY 4.0; у реченні для заповнення одне слово замінено пропуском.";
