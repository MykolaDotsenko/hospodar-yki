declare module "virtual:grammar-path-index" {
  import type { GrammarRule } from "@hospodar/domain";
  const index: readonly Pick<GrammarRule, "id" | "level" | "group" | "title_uk" | "can_uk">[];
  export default index;
}
declare module "virtual:near-set-index" {
  import type { NearSet } from "@hospodar/domain";
  const index: readonly Pick<NearSet, "id" | "after" | "level" | "title_uk">[];
  export default index;
}
declare module "virtual:sentence-set-index" {
  import type { SentenceSet } from "@hospodar/domain";
  const index: readonly Pick<SentenceSet, "id" | "level" | "title_uk" | "rules">[];
  export default index;
}
declare module "virtual:game-trip-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-room-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-face-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-cafe-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-puzzle-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-riddle-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
declare module "virtual:game-word-index" {
  const rows: import("./content/gameNames.ts").GameName[];
  export default rows;
}
