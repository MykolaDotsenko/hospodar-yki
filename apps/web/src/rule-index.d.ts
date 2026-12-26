declare module "virtual:grammar-path-index" {
  import type { GrammarRule } from "@hospodar/domain";
  const index: readonly Pick<GrammarRule, "id" | "level" | "group" | "title_uk" | "can_uk">[];
  export default index;
}
