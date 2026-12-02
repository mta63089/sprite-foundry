import type { Action, Settings } from "./model.ts";
import { getStyle } from "./styles.ts";

export const ARCHETYPES = [
  { id: "auto", label: "Auto · match brief" },
  { id: "knight", label: "Knight / heavy armor" },
  { id: "soldier", label: "Soldier / swordsman" },
  { id: "shield", label: "Shield specialist" },
  { id: "spearman", label: "Spearman / polearm" },
  { id: "archer", label: "Archer / ranged" },
  { id: "caster", label: "Mage / cleric" },
  { id: "rogue", label: "Rogue / light fighter" },
  { id: "civilian", label: "Civilian" },
  { id: "monster", label: "Monster" },
  { id: "beast", label: "Beast / creature" },
  { id: "mounted", label: "Mounted unit" },
] as const;
export const STRICTNESS = [
  {
    id: "loose",
    label: "Loose",
    description: "One style reference; allow greater visual variation.",
  },
  {
    id: "balanced",
    label: "Balanced",
    description:
      "Two style references; retain the core tactical RPG aesthetic.",
  },
  {
    id: "strict",
    label: "Strict",
    description:
      "Up to three style references; prioritize original Vandal Hearts proportions, pixel clusters and shading.",
  },
] as const;
export type Archetype = (typeof ARCHETYPES)[number]["id"];
export type ResolvedArchetype = Exclude<Archetype, "auto">;
export type StyleStrictness = (typeof STRICTNESS)[number]["id"];
type Source = {
  id: string;
  label: string;
  tags: ResolvedArchetype[];
  attack?: boolean;
  fallen?: boolean;
  note: string;
};
// These are visual reference categories, not claims about canonical game classes.
export const SOURCES: Source[] = [
  {
    id: "ash-champion",
    label: "Ash · Champion",
    tags: ["shield", "knight", "soldier"],
    attack: true,
    note: "Round shield, compact armor, broad slash poses",
  },
  {
    id: "ash-paragon",
    label: "Ash · Paragon",
    tags: ["knight", "shield", "soldier"],
    attack: true,
    note: "Tall shield, steel shading and heavy armor",
  },
  {
    id: "ash-vandalier",
    label: "Ash · Vandalier",
    tags: ["knight", "soldier"],
    attack: true,
    note: "Gold armor, exaggerated highlights and sweeping sword poses",
  },
  {
    id: "clint-dragoon",
    label: "Clint · Dragoon",
    tags: ["shield", "knight", "soldier"],
    attack: true,
    note: "Broad torso, large shield and heavy blade",
  },
  {
    id: "clint-duelist",
    label: "Clint · Duelist",
    tags: ["shield", "soldier", "knight"],
    attack: true,
    note: "Decorated shield, teal steel and wide attack arcs",
  },
  {
    id: "clint-guardsman",
    label: "Clint · Guardsman",
    tags: ["shield", "knight"],
    attack: true,
    note: "Heavy shield silhouette, chunky armor and broad sweeps",
  },
  {
    id: "clint-prisoner",
    label: "Clint · Prisoner",
    tags: ["civilian"],
    note: "Unarmored proportions, simple clothing and movement poses",
  },
  {
    id: "clint-soldier",
    label: "Clint · Soldier",
    tags: ["soldier", "shield", "rogue"],
    attack: true,
    note: "Compact infantry, circular shield and blade gestures",
  },
  {
    id: "clint-swordsman",
    label: "Clint · Swordsman",
    tags: ["soldier", "shield"],
    attack: true,
    note: "Sword, rectangular shield and directional stance groups",
  },
  {
    id: "death-ant",
    label: "Death ant",
    tags: ["monster", "beast"],
    attack: true,
    note: "Nonhuman segmented silhouette, spines and creature attack poses",
  },
  {
    id: "dumas",
    label: "Dumas",
    tags: ["caster", "knight"],
    attack: true,
    note: "Dark flowing garments, strong silhouette and curved action effects",
  },
  {
    id: "hassan",
    label: "Hassan",
    tags: ["monster", "knight", "soldier"],
    attack: true,
    fallen: true,
    note: "Broad armored silhouette, large axe and fallen poses",
  },
  {
    id: "hero",
    label: "Hero",
    tags: ["soldier", "shield", "rogue"],
    attack: true,
    note: "Compact figure, warm shield colors and expressive poses",
  },
  {
    id: "kane",
    label: "Kane",
    tags: ["soldier", "rogue", "knight"],
    attack: true,
    note: "Long blade, red and dark armor, emphatic sword actions",
  },
  {
    id: "lando",
    label: "Lando",
    tags: ["archer", "rogue"],
    attack: true,
    note: "Curved ranged-weapon silhouette, dark armor and crouched poses",
  },
  {
    id: "magnus",
    label: "Magnus",
    tags: ["caster", "knight"],
    attack: true,
    fallen: true,
    note: "Long cloak, upright silhouettes, gestures and fallen poses",
  },
  {
    id: "clive",
    label: "Clive",
    tags: ["rogue", "soldier"],
    attack: true,
    fallen: true,
    note: "Light equipment, leaning action poses and fallen poses",
  },
];
const byId = new Map(SOURCES.map((s) => [s.id, s]));
export type ReferenceInput = {
  file: string;
  label: string;
  role: "style" | "motion";
  note: string;
  original?: string;
};
const overview: ReferenceInput = {
  file: "vandal-hearts.jpg",
  label: "Vandal Hearts · class overview",
  role: "style",
  note: "Broad class, equipment, humanoid and creature visual language",
  original: "vandal-hearts.jpg",
};
const styleOrder: Record<ResolvedArchetype, string[]> = {
  knight: [
    "ash-paragon",
    "ash-vandalier",
    "clint-guardsman",
    "clint-dragoon",
    "hassan",
    "dumas",
    "magnus",
  ],
  soldier: ["clint-soldier", "hero", "clint-swordsman", "kane", "hassan"],
  shield: ["ash-champion", "clint-duelist", "clint-guardsman", "clint-dragoon"],
  spearman: [],
  archer: ["lando"],
  caster: ["magnus", "dumas"],
  rogue: ["clive", "kane", "hero"],
  civilian: ["clint-prisoner"],
  monster: ["death-ant"],
  beast: ["death-ant"],
  mounted: [],
};
export function resolveArchetype(
  s: Pick<Settings, "kind" | "description" | "name" | "archetype">,
): ResolvedArchetype {
  if (s.archetype && s.archetype !== "auto") return s.archetype;
  if (s.kind === "mounted") return "mounted";
  if (s.kind === "monster") return "monster";
  if (s.kind === "creature") return "beast";
  const text = `${s.name} ${s.description}`.toLowerCase();
  if (
    /\b(civilian|villager|merchant|farmer|prisoner|peasant|shopkeeper)\b/.test(
      text,
    )
  )
    return "civilian";
  if (/\b(archer|archers|bow|crossbow|bowman|ranger|marksman)\b/.test(text))
    return "archer";
  if (
    /\b(mage|wizard|cleric|priest|sorcerer|witch|warlock|necromancer|healer|caster|shaman)\b/.test(
      text,
    )
  )
    return "caster";
  if (
    /\b(spear|spearman|polearm|halberd|glaive|pike|lance|lancer)\b/.test(text)
  )
    return "spearman";
  if (/\b(shield|buckler|guardsman)\b/.test(text)) return "shield";
  if (/\b(rogue|assassin|thief|dagger|daggers|scout)\b/.test(text))
    return "rogue";
  if (
    /\b(knight|paladin|heavy armor|heavy armour|armored|armoured)\b/.test(text)
  )
    return "knight";
  return "soldier";
}
export function strictness(
  s: Pick<Settings, "styleStrictness">,
): StyleStrictness {
  return s.styleStrictness ?? "strict";
}
function crop(
  id: string,
  kind: "style" | "attack" | "stance" | "fallen",
): ReferenceInput {
  const source = byId.get(id)!;
  return {
    file: `vandal-hearts/curated/${id}-${kind}.png`,
    label: source.label,
    role: kind === "style" ? "style" : "motion",
    note:
      kind === "style"
        ? source.note
        : kind === "attack"
          ? "Combat or gesture poses (not necessarily chronological)"
          : kind === "fallen"
            ? "Fallen poses and body placement"
            : "Stance and locomotion pose vocabulary (not necessarily chronological)",
    original: `vandal-hearts/originals/${id}.png`,
  };
}
export const LIBRARY: ReferenceInput[] = [
  overview,
  ...SOURCES.map((s) => crop(s.id, "style")),
];
const mountedMotion: Partial<Record<Action, string>> = {
  attack: "paladin-attack.png",
  run: "paladin-run.png",
  die: "paladin-death.png",
  idle: "paladin-idle.png",
  walk: "paladin.png",
};
const visualMatches: Partial<Record<string, RegExp>> = {
  "ash-vandalier": /\b(gold|golden|gilded)\b/i,
  "ash-paragon": /\b(tall shield|tower shield|steel plate)\b/i,
  "ash-champion": /\b(round shield|buckler)\b/i,
  "clint-dragoon": /\b(broad torso|axe|heavy blade)\b/i,
  "clint-duelist": /\b(decorated shield|ornate shield|teal)\b/i,
  "clint-guardsman": /\b(heavy shield|fortified|guard)\b/i,
  "clint-soldier": /\b(infantry|round shield)\b/i,
  "clint-swordsman": /\b(rectangular shield|red shield)\b/i,
  dumas: /\b(dark robes|black cloak|scythe)\b/i,
  hassan: /\b(axe|red armor|red armour|broad torso)\b/i,
  hero: /\b(orange shield|bronze shield)\b/i,
  kane: /\b(greatsword|long blade|dark armor)\b/i,
  magnus: /\b(cloak|robe|cape|cleric)\b/i,
  clive: /\b(light armor|light armour|scout|blond)\b/i,
};
function rankSources(archetype: ResolvedArchetype, s: Settings): string[] {
  const brief = `${s.name} ${s.description} ${s.palette}`;
  return [...styleOrder[archetype]].sort(
    (a, b) =>
      Number(!!visualMatches[b]?.test(brief)) -
      Number(!!visualMatches[a]?.test(brief)),
  );
}
export function selectReferences(
  s: Settings,
  action?: Action,
): ReferenceInput[] {
  if (!s.references) return [];
  const archetype = resolveArchetype(s),
    level = strictness(s),
    limit = level === "strict" ? 3 : level === "balanced" ? 2 : 1;
  const ids = rankSources(archetype, s);
  // Never fill missing creature/weapon classes with unrelated humanoid motion.
  const preset = s.style ? getStyle(s.style) : null;
  const selected = ids.map((id) => crop(id, "style"));
  // The chosen visual preset is a style-only exemplar; species and pose come from matching references.
  const presetRef = preset ? crop(preset.reference, "style") : null;
  const styles = [
    ...selected.slice(0, presetRef ? 1 : limit),
    ...(presetRef ? [presetRef] : []),
    ...selected,
    overview,
  ]
    .filter((r, i, all) => all.findIndex((x) => x.file === r.file) === i)
    .slice(0, limit);
  if (!action) return styles;
  if (archetype === "mounted") {
    const file = mountedMotion[action];
    return file
      ? [
          ...styles,
          {
            file,
            label: "Paladin · motion only",
            role: "motion",
            note: "Mounted pose progression only; ignore its blue/gold art style",
          },
        ]
      : styles;
  }
  if (!ids.length) return styles;
  const sources = ids.map((id) => byId.get(id)!);
  const kind =
    action === "attack"
      ? "attack"
      : action === "die"
        ? "fallen"
        : (["idle", "walk", "run"] as Action[]).includes(action)
          ? "stance"
          : null;
  if (!kind) return styles; // no verified action-specific example for cast, interact or hit
  const candidates = sources.filter(
    (source) =>
      kind === "stance" ||
      (kind === "attack" && source.attack) ||
      (kind === "fallen" && source.fallen),
  );
  if (!candidates.length) return styles;
  const motion =
    candidates.find(
      (source) =>
        !styles.some(
          (ref) => ref.original === `vandal-hearts/originals/${source.id}.png`,
        ),
    ) ?? candidates[0];
  return [...styles, crop(motion.id, kind)];
}
export function referenceInstructions(
  refs: ReferenceInput[],
  hasMaster: boolean,
): string {
  if (!refs.length)
    return "No external style or motion images are attached. Use the written style guidance.";
  return [
    "Attached image roles (use only for these purposes):",
    ...refs.map(
      (r, i) =>
        `Image ${i + (hasMaster ? 2 : 1)}: ${r.role.toUpperCase()} — ${r.note}.`,
    ),
    "Never copy reference characters, grid layout, props unrelated to the brief, credits, labels, magenta background or exact palette. Motion crops are pose vocabulary, not a guaranteed ordered animation. Follow the requested frame grid and chronological action instead.",
  ].join("\n");
}
