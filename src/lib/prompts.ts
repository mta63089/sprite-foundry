import {
  actionInfo,
  DIRECTION_LABELS,
  frameCount,
  type Action,
  type Direction,
  type Settings,
} from "./model.ts";
import { resolveArchetype, strictness } from "./references.ts";
import { getStyle } from "./styles.ts";
const STYLE = `Create an ORIGINAL hand-pixeled late-1990s isometric tactical JRPG battle unit. The Vandal Hearts visual language is the primary target: chunky economical pixel clusters, strongly readable silhouettes, compact stylized proportions (large heads/hands for humanoids), angled overhead 3/4 camera, bold dark selective outlines, warm earthy shadows and cool teal/cyan accents where appropriate, restrained saturated highlights, hard-edged stepped shading with very limited colors per material, dramatic readable faces and equipment. Match the reference's low-resolution character and monster aesthetic, not modern HD illustration, chibi vector art, 3D renders, smooth gradients, antialiasing, or realistic proportions. Do not reproduce any existing character from the reference. Use the character description to invent a new unit. Typical humanoid bodies should occupy a small low-resolution silhouette with approximately 35–48 pixel-equivalent height excluding extended weapons, preserving the reference’s dense, hand-placed pixel clusters even when enlarged. Avoid excessive micro-detail, overly smooth outlines and modern game-render lighting. The paladin references, when included, communicate motion timing and pose progression ONLY; their ornate blue/gold art is not the target style.`;
function style(s: Settings) {
  const level = strictness(s);
  return `${STYLE}\nVisual treatment: ${getStyle(s.style).guidance}\nStyle adherence: ${level === "strict" ? "Strict — match the reference-era proportions, selective outlines, compact pixel clusters, limited shade ramps and overhead camera as closely as possible while inventing a distinct character." : level === "balanced" ? "Balanced — preserve the core retro tactical RPG style with some flexibility in detailing and palette." : "Loose — use the references as inspiration; allow more variation in proportions and shading while retaining crisp low-resolution pixel art."}`;
}
function identity(s: Settings) {
  return `Unit category: ${s.kind}. Archetype: ${resolveArchetype(s)}. Name: ${s.name}. Character brief: ${s.description}. Palette: ${s.palette || "limited era-appropriate palette chosen for this character"}. Intended game cell: ${s.pixels} × ${s.pixels} pixels. Render enlarged crisp square pixel clusters for later nearest-neighbor reduction. No text, UI, scenery, labels, decorative border, ground platform, or cast shadow. Fully transparent background. Keep weapons and effects within the cell.`;
}
export function masterPrompt(s: Settings) {
  return `${style(s)}\n${identity(s)}\nOutput exactly ONE complete full-body original character in a neutral battle-ready stance, facing screen-right in a shallow three-quarter side view, with a fixed slightly elevated tactical camera, centered with generous empty transparent margins. This will be the canonical identity reference for all future movements; the opposite facing will be produced by mirroring horizontally. Show costume, silhouette, proportions, equipment and palette clearly.`;
}
export function animationPrompt(
  s: Settings,
  action: Action,
  direction: Direction,
) {
  const count = frameCount(action, s.density),
    rows = Math.ceil(count / 4),
    a = actionInfo(action);
  return `${style(s)}\n${identity(s)}\nThe FIRST input is the canonical original character. Preserve its exact outfit, colors, anatomy, species, proportions, equipment and recognizable silhouette in EVERY frame. Other inputs are visual style and/or motion references only. Render a production sprite sheet, NOT a storyboard. EXACTLY ${count} frames arranged in a regular grid of exactly FOUR columns and ${rows} rows, row-major chronological order. Entire image divided into ${4} × ${rows} equally sized cells; use the full canvas; no grid lines, no labels, no frame numbers, no separators. One complete isolated figure per cell. Every cell has the same camera angle (${direction === "E" ? "screen-right in the same shallow three-quarter side view as the master" : DIRECTION_LABELS[direction]}), orthographic tactical view, scale, ground origin, and palette. Keep the ground origin at horizontal center and about 82% of cell height. Leave sufficient empty transparent space at all cell boundaries. No overlapping adjacent cells or clipping. All frames face screen-right when not reacting or falling. Do not turn to face the viewer or reverse direction. All frames in place, no camera pan or zoom. Action: ${a.label}. Motion: ${a.motion}. Draw distinct intermediate poses, not duplicate stills. ${a.loop ? "Seamless loop: final frame flows naturally into first; do not duplicate first frame." : "One-shot animation with a meaningful final pose."} The result must be a regular transparent sprite atlas that can be sliced mathematically.`;
}
