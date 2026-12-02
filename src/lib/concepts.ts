export type ConceptMode = "name" | "description" | "both";
export type Concept = {
  name: string;
  description: string;
  kind: "human" | "monster" | "mounted" | "creature";
};
export const normalizeConcept = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function conceptSimilarity(a: string, b: string) {
  const tokens = (s: string) =>
    new Set(
      normalizeConcept(s)
        .split(" ")
        .filter((w) => w.length > 3),
    );
  const x = tokens(a),
    y = tokens(b);
  const union = new Set([...x, ...y]);
  return union.size ? [...x].filter((w) => y.has(w)).length / union.size : 0;
}
export function selectNovel(
  candidates: Concept[],
  mode: ConceptMode,
  names: string[],
  descriptions: string[],
) {
  const n = new Set(names.map(normalizeConcept)),
    d = new Set(descriptions.map(normalizeConcept));
  return candidates.find(
    (c) =>
      (mode === "description" || !n.has(normalizeConcept(c.name))) &&
      (mode === "name" ||
        (!d.has(normalizeConcept(c.description)) &&
          !descriptions.some(
            (previous) => conceptSimilarity(previous, c.description) >= 0.72,
          ))),
  );
}
export function appendHistory(old: string[], value: string) {
  return [
    ...old.filter((v) => normalizeConcept(v) !== normalizeConcept(value)),
    value,
  ]
    .filter(Boolean)
    .slice(-20);
}
