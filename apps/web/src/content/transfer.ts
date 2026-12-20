import type { TransferBank } from "@hospodar/domain";
import bank from "../../../../learning/exercises/b1/grammar/delayed-transfer-v1.json";
import { learnerPool } from "./release.ts";

const raw = bank as unknown as TransferBank;
/** Release builds keep every delayed task the editor did not withhold. */
export const transferBank: TransferBank = { ...raw, items: learnerPool(raw.items) };
