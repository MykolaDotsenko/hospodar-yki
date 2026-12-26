declare module "virtual:grammar-path-index" {
  import type { GrammarRule } from "@hospodar/domain";
  const index: readonly Pick<GrammarRule, "id" | "level" | "group" | "title_uk" | "can_uk">[];
  export default index;
}
declare module "virtual:sentence-set-index" {
  import type { SentenceSet } from "@hospodar/domain";
  const index: readonly Pick<SentenceSet, "id" | "level" | "title_uk" | "rules">[];
  export default index;
}
