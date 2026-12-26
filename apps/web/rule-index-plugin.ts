import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const at = (p: string) => fileURLToPath(new URL(`../../learning/exercises/grammar/${p}`, import.meta.url));
/** Virtual module → the one physical bank, its list and the fields a name needs. */
const INDEXES: Record<string, { file: string; list: string; fields: string[] }> = {
  "virtual:grammar-path-index": { file: at("path/grammar-path-v1.json"), list: "rules", fields: ["id", "level", "group", "title_uk", "can_uk", "editor_check"] },
  "virtual:sentence-set-index": { file: at("sentences/whole-sentences-v1.json"), list: "sets", fields: ["id", "level", "title_uk", "rules", "editor_check"] },
};

/**
 * The names of the rules of «Граматика крок за кроком» and of the sets of «Цілі речення» without their sentences. Home,
 * the learning page and the session plan only name them and say when the next step opens; the banks themselves are
 * several hundred kilobytes and load with their own screens. The names are read from the one physical bank at build
 * time, so there is no second copy to keep.
 */
export function ruleIndexPlugin(): Plugin {
  return {
    name: "hospodar-rule-index",
    resolveId: id => id in INDEXES ? `\0${id}` : null,
    load(id) {
      const index = INDEXES[id.replace(/^\0/, "")];
      if (!index || !id.startsWith("\0")) return null;
      this.addWatchFile(index.file);
      const rows = (JSON.parse(readFileSync(index.file, "utf8")) as Record<string, Record<string, unknown>[]>)[index.list]!;
      return `export default ${JSON.stringify(rows.map(r => Object.fromEntries(index.fields.map(f => [f, r[f]]))))};`;
    },
  };
}
