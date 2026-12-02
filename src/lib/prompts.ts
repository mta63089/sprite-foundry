import { getWorld, palettePrompt } from "./catalog.ts";
import {
  actionInfo,
  frameCount,
  type Action,
  type Direction,
  type Settings,
} from "./model.ts";
import { motionBrief, motionPhases } from "./motion.ts";
import { resolveArchetype, strictness } from "./references.ts";
export const ART = `Original game-ready late-1990s tactical RPG pixel sprites. Compact stylized anatomy, readable silhouettes, strong selective dark outlines, 3–5 hard-edged shade steps per material, purposeful square pixel clusters, warm and cool contrast, expressive heads and hands, shallow overhead three-quarter side view facing screen-right. Reference style is Vandal Hearts: use its low-resolution rendering grammar, never its actual characters. No anti-aliasing, smooth digital painting, vector graphics, gradients, 3D render, text, borders, shadows on a ground plane or background scenery. Keep the humanoid body approximately 40–48 logical pixels tall; enlarge the pixel clusters uniformly for the source image. Each character is an original design.`;
function style(s: Settings) {
  return `${ART}\nWorld design: ${getWorld(s.world).prompt}\nAdditional world direction: ${s.worldNotes || "none"}\nPalette: ${s.palette || palettePrompt(s.paletteId)}\nStyle adherence: ${strictness(s) === "strict" ? "Strict" : "Flexible"}; use reference material for rendering grammar only.`;
}
function identity(s: Settings) {
  return `Unit type: ${s.kind}; archetype: ${resolveArchetype(s)}. Character: ${s.name}. Visual brief: ${s.description}. Game cell: ${s.pixels} × ${s.pixels}. Preserve anatomy, costume, equipment, palette and pixel scale.`;
}
export function masterPrompt(s: Settings) {
  return `${style(s)}\n${identity(s)}\nDraw exactly ONE entire unit in neutral ready stance, facing screen-right, shallow overhead 3/4 side view. Transparent square canvas. The visual body (not extended weapon) occupies roughly 55% of canvas height; ground/feet anchor at x=50%, y=82%. Leave generous room around limbs, weapons and head. Full body only, not portrait, no other poses. The same pixel scale, anchor and proportions will be used for every animation. Do not copy any source character.`;
}
export function animationPrompt(
  s: Settings,
  a: Action,
  direction: Direction,
  part?: number,
  hasAnchor = false,
) {
  const count = frameCount(a, s.density),
    precise = part !== undefined,
    start = precise ? part * 4 : 0,
    n = precise ? 4 : count,
    cols = precise ? 2 : 4,
    rows = Math.ceil(n / cols),
    phases = motionPhases(a, count).slice(start, start + n);
  return `${style(s)}\n${identity(s)}\nThe FIRST input is the approved master character. Match it EXACTLY: same head, face, limb lengths, weapon, clothing, silhouette, material ramps, and pixel cluster size. The master is an identity and size reference, not a pose reference. ${hasAnchor ? "The SECOND input is the previous chronological pose. Continue its motion naturally, without copying it as a duplicate frame." : ""}\nACTION: ${actionInfo(a).label}. ${motionBrief(a, s)}. ${actionInfo(a).loop ? "The last pose must flow into the initial pose; do not duplicate first frame." : "A nonlooping one-shot; finish at the requested final pose."}\nDraw exactly ${n} distinct chronological poses in ${cols} columns and ${rows} rows, equally sized SQUARE cells, row-major left to right. No visible grid, no labels or numbers. This is ${precise ? `part ${part + 1} of ${Math.ceil(count / 4)}, global frames ${start + 1}–${start + n} of ${count}` : `the full ${count}-frame action`}. Use the following pose instructions per cell:\n${phases.map((p, i) => `Cell ${i + 1} (global frame ${start + i + 1}): ${p}`).join("\n")}\nAll frames face screen-right; camera ${direction === "E" ? "matches the master" : "must remain consistent"}, fixed orthographic angle. Each cell uses identical camera, scale and ground origin at x=50%, y=82%, exactly as the master on its own square canvas. Do not resize the character to fill individual cells. Keep locomotion in place with feet changing naturally; no lateral camera movement. Keep each figure entirely within its cell with generous transparent padding. No overlapping cells, extra figures, separated projectile traveling across cells, hit sparks outside cell, text or extra props. Ensure each pose is visibly distinct and physically coherent. If a weapon is unsuitable, use the actual character's attack anatomy rather than inventing new gear.`;
}
export function showcasePrompt(
  world: ReturnType<typeof getWorld>,
  revision: string,
) {
  return `${ART}\nWorld design: ${world.prompt}\nDraw a horizontal lineup of THREE different original full-body sample sprites: ${world.examples}. Each facing screen-right, all approximately the same logical pixel scale, spaced generously with no overlap. Transparent background, no ground shadow, no labels, no title, no panel borders, no environment. Use diverse restrained material palettes appropriate to this world, not a single uniform costume. The lineup is a design showcase, not an animation. ${revision ? `Additional art-direction notes: ${revision}` : ""}`;
}
