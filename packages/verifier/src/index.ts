// Public API of @readback/verifier. Only what other packages need is exported here.

export { normalizeText } from "./normalize.js";
export { levenshtein, similarity } from "./similarity.js";
export { ACCEPT, REVIEW, matchItem, matchModifier } from "./match.js";
export type { ItemMatch, MatchVia, ModifierMatch } from "./match.js";
export type * from "./types.js";
