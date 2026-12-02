export const PALETTES = [
  {
    id: "ember",
    name: "Ember & ash",
    colors: ["#30212b", "#683039", "#b85239", "#ed9860", "#f4d8a3"],
  },
  {
    id: "tidal",
    name: "Tidal glass",
    colors: ["#142d40", "#32647c", "#54a6ab", "#a4d5c4", "#f5e8ce"],
  },
  {
    id: "forest",
    name: "Wild moss",
    colors: ["#272d27", "#456249", "#8d9d56", "#cbb879", "#eaddc0"],
  },
  {
    id: "royal",
    name: "Royal dusk",
    colors: ["#26243b", "#53467a", "#8a6caa", "#c7a45c", "#fae3ad"],
  },
  {
    id: "frost",
    name: "Frost & steel",
    colors: ["#283344", "#536477", "#91a8b8", "#c8dfe6", "#f7f3e8"],
  },
  {
    id: "blood",
    name: "Crimson oath",
    colors: ["#281e29", "#6d2639", "#b94151", "#d88279", "#e8cfaa"],
  },
  {
    id: "sand",
    name: "Desert brass",
    colors: ["#40302b", "#8d6044", "#c69b59", "#e6c68e", "#6c9692"],
  },
  {
    id: "void",
    name: "Void bloom",
    colors: ["#1e2330", "#403850", "#725678", "#b57dbe", "#93cdbd"],
  },
] as const;
export type PaletteId = (typeof PALETTES)[number]["id"];
export const WORLDS = [
  {
    id: "iron",
    name: "Iron kingdoms",
    tagline: "Earthbound medieval warfare",
    prompt:
      "Grounded late-medieval frontier: practical riveted mail, battered plate, quilted wool, broad shields, simple polearms, weathered leather, compact human silhouettes, readable rank insignia, modest magic. No giant anime weapons or ornamental excess.",
    examples:
      "a weathered sword-and-shield captain, a hooded longbow scout, a rural spear militia soldier",
  },
  {
    id: "aurora",
    name: "Aurora court",
    tagline: "Celestial high fantasy",
    prompt:
      "Ancient celestial court: sculpted enamel armor, star-shaped clasps, layered ceremonial cloth, wing-like decorative silhouettes, sun disks and slender ritual weapons. Elegant but compact anatomy; bold distinct materials; magical details localized to equipment.",
    examples:
      "an enamel-armored sun knight, a crescent-staff priestess, a wing-crested duelist",
  },
  {
    id: "hollow",
    name: "Hollow dominion",
    tagline: "Gothic ruin & forbidden magic",
    prompt:
      "Ruined gothic empire: oxidized steel, dark layered mourning cloth, chipped bone ornaments, angular armor, heavy hoods, spectral accents and severe silhouettes. High-contrast highlights keep dark figures legible. Menacing without obscuring body mechanics.",
    examples:
      "a disgraced armored knight, a bone-masked necromancer, a hunched undead beast",
  },
  {
    id: "verdant",
    name: "Verdant tribes",
    tagline: "Primal wilderness & spirits",
    prompt:
      "Forest clans and living wilderness: woven fibers, bark and antler armor, carved wood, hide, stone blades, moss textures, totemic marks, animal forms. Compact expressive shapes, asymmetric equipment, natural materials rendered with selective pixel clusters.",
    examples:
      "an antler-shield guardian, a leaf-cloaked hunter, a stocky woodland spirit creature",
  },
  {
    id: "sands",
    name: "Sable caravans",
    tagline: "Desert empires & relic hunters",
    prompt:
      "Desert trade cities and buried empires: layered wrapped linen, bronze lamellar plates, patterned sashes, curved blades, compact bows, carved stone and antique relics. Distinct cloth folds and dry warm material ramps with cool contrasting details.",
    examples:
      "a curved-sword caravan guard, a wrapped relic sorcerer, a bronze-armored crossbow hunter",
  },
  {
    id: "arcane",
    name: "Arcane industry",
    tagline: "Alchemical machines & artificers",
    prompt:
      "Early industrial fantasy: brass joints, riveted steel, leather aprons, glass vials, compact mechanical implements, wind-up automatons and rune-powered ranged equipment. No photorealism, modern military aesthetic or neon cyberpunk. Readable silhouettes and mechanical articulation.",
    examples:
      "a goggle-wearing alchemist, a compact clockwork sentinel, a rune-powered marksman",
  },
] as const;
export type WorldId = (typeof WORLDS)[number]["id"];
export function getWorld(id?: WorldId) {
  return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
}
export function getPalette(id?: PaletteId) {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}
export function palettePrompt(id?: PaletteId) {
  const p = getPalette(id);
  return `${p.name}: ${p.colors.join(", ")}. Use these as dominant color families with limited lighter/darker pixel shade ramps; preserve readable skin, eyes and material contrasts.`;
}
export const SAMPLE_VERSION = 1;
export type Sample = {
  id: WorldId;
  revision: string;
  updated: number;
  url: string;
  version: number;
};
