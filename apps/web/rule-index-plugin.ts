import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const FILE = fileURLToPath(new URL("../../learning/exercises/grammar/path/grammar-path-v1.json", import.meta.url));
const NAME = "virtual:grammar-path-index", ID = `\0${NAME}`;

/**
 * The names of the rules of «Граматика крок за кроком» without their sentences. Home, the learning page and the session
 * plan only name a rule and say when its check opens; the bank itself is several hundred kilobytes and loads with the
 * rule's own screen. The names are read from the one physical bank at build time, so there is no second copy to keep.
 */
export function ruleIndexPlugin(): Plugin {
  return {
    name: "hospodar-rule-index",
    resolveId: id => id === NAME ? ID : null,
    load(id) {
      if (id !== ID) return null;
      this.addWatchFile(FILE);
      const { rules } = JSON.parse(readFileSync(FILE, "utf8")) as { rules: Record<string, unknown>[] };
      return `export default ${JSON.stringify(rules.map(({ id, level, group, title_uk, can_uk, editor_check }) => ({ id, level, group, title_uk, can_uk, editor_check })))};`;
    },
  };
}
