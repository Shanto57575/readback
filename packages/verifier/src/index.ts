// Public API of @readback/verifier. Only what other packages need is exported here.

export { normalizeText } from "./normalize.js";
export { levenshtein, similarity } from "./similarity.js";
export { ACCEPT, REVIEW, matchItem, matchModifier } from "./match.js";
export type { ItemMatch, MatchVia, ModifierMatch } from "./match.js";
export { MAX_QTY_PER_LINE, SEVERITY_BY_CODE } from "./findings.js";
export { lineKey, resolveOrder } from "./resolve.js";
export type { ResolveResult } from "./resolve.js";
export { compareOrders } from "./compare.js";
export type { ComparePair, LineChange, SnapshotLabel } from "./compare.js";
export { verifyCall } from "./verifyCall.js";
export type { VerifyCallInput } from "./verifyCall.js";
export type * from "./types.js";
