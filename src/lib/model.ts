import type { PaletteId, WorldId } from "./catalog.ts";
import type { Archetype, StyleStrictness } from "./references.ts";
import type { StyleId } from "./styles.ts";
export const ACTIONS = [
  {
    id: "idle",
    label: "Idle",
    frames: 8,
    fps: 8,
    loop: true,
    motion:
      "subtle breathing, weight shift, equipment follows body; seamless return",
  },
  {
    id: "walk",
    label: "Walk",
    frames: 12,
    fps: 12,
    loop: true,
    motion:
      "one complete alternating left/right stride cycle with contact, passing, lift, and plant poses; in-place walk",
  },
  {
    id: "run",
    label: "Run",
    frames: 12,
    fps: 16,
    loop: true,
    motion:
      "alternating strides, clear airborne and contact poses, stronger body lean; in-place run",
  },
  {
    id: "attack",
    label: "Primary attack",
    frames: 16,
    fps: 16,
    loop: false,
    motion:
      "anticipation, windup, strike, follow-through and return to ready stance; weapon stays fully inside cell",
  },
  {
    id: "attack-heavy",
    label: "Heavy attack",
    frames: 12,
    fps: 12,
    loop: false,
    motion:
      "a large deliberate heavy strike, deep windup, strong follow-through and slow recovery",
  },
  {
    id: "attack-alt",
    label: "Alternate attack",
    frames: 8,
    fps: 14,
    loop: false,
    motion:
      "a distinct alternate attack using a different trajectory than the primary attack",
  },
  {
    id: "shoot",
    label: "Shoot",
    frames: 8,
    fps: 12,
    loop: false,
    motion:
      "ready ranged weapon, aim, release projectile offscreen, recoil and recover",
  },
  {
    id: "shoot-alt",
    label: "Alternate shot",
    frames: 12,
    fps: 14,
    loop: false,
    motion: "distinct charged or rapid ranged attack, aim, release, recover",
  },
  {
    id: "cast-alt",
    label: "Alternate cast",
    frames: 12,
    fps: 12,
    loop: false,
    motion:
      "different deliberate magical gesture with buildup, release and recovery",
  },
  {
    id: "special",
    label: "Special move",
    frames: 12,
    fps: 14,
    loop: false,
    motion:
      "signature ability based on character brief, dramatic anticipation, decisive execution and recovery",
  },
  {
    id: "block",
    label: "Block",
    frames: 8,
    fps: 10,
    loop: false,
    motion: "raise defense, brace for impact, absorb force, return to ready",
  },
  {
    id: "dodge",
    label: "Dodge",
    frames: 8,
    fps: 16,
    loop: false,
    motion:
      "quick lean and evasive step in place, recover without changing facing",
  },
  {
    id: "interact",
    label: "Interact",
    frames: 8,
    fps: 10,
    loop: false,
    motion:
      "reach forward, perform a short deliberate interaction, withdraw and return to ready",
  },
  {
    id: "hit",
    label: "Hit",
    frames: 8,
    fps: 12,
    loop: false,
    motion: "brief recoil, stagger and recovery; no gore",
  },
  {
    id: "cast",
    label: "Cast",
    frames: 12,
    fps: 12,
    loop: false,
    motion:
      "preparation, gesture, release subtle magical effect, then recovery",
  },
  {
    id: "die",
    label: "Death",
    frames: 16,
    fps: 12,
    loop: false,
    motion:
      "stagger, collapse, settle into a final motionless pose; no gore; retain final fallen pose, no return",
  },
] as const;
export const DIRECTIONS = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"] as const;
export const DIRECTION_LABELS: Record<Direction, string> = {
  S: "front, facing toward the camera",
  SW: "three-quarter front facing screen-left",
  W: "side profile facing screen-left",
  NW: "three-quarter rear facing screen-left",
  N: "back, facing away from the camera",
  NE: "three-quarter rear facing screen-right",
  E: "side profile facing screen-right",
  SE: "three-quarter front facing screen-right",
};
export type Direction = (typeof DIRECTIONS)[number];
export type Action = (typeof ACTIONS)[number]["id"];
export type Quality = "low" | "medium" | "high";
export type Kind = "human" | "monster" | "mounted" | "creature";
export type Settings = {
  name: string;
  description: string;
  kind: Kind;
  pixels: 64 | 96 | 128 | 192;
  quality: Quality;
  density: "standard" | "fluid";
  palette: string;
  references: boolean;
  archetype?: Archetype;
  styleStrictness?: StyleStrictness;
  style?: StyleId;
  world?: WorldId;
  worldNotes?: string;
  paletteId?: PaletteId;
  selectedActions?: Action[];
  animationMode?: "precise" | "single";
  moveNotes?: Partial<Record<Action, string>>;
};
export type Grid = {
  cols: number;
  rows: number;
  count: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  align: "cell" | "ground";
};
export type Clip = {
  action: Action;
  direction: Direction;
  image: string;
  grid: Grid;
  fps: number;
  loop: boolean;
  source: "generated" | "sample" | "imported";
  pixels: number;
  updated: number;
  events?: {
    frame: number;
    name: string;
  }[];
  reviewWarnings?: string[];
};
export type AnimationDraft = {
  fingerprint: string;
  parts: string[];
};
export type Project = {
  id: string;
  settings: Settings;
  master: string | null;
  clips: Record<string, Clip>;
  updated: number;
  drafts?: Partial<Record<Action, AnimationDraft>>;
  conceptHistory?: {
    names: string[];
    descriptions: string[];
  };
};
export const DEFAULT_SETTINGS: Settings = {
  name: "Untitled unit",
  description: "",
  kind: "human",
  pixels: 96,
  quality: "high",
  density: "fluid",
  palette: "",
  references: true,
  archetype: "auto",
  styleStrictness: "strict",
  world: "iron",
  paletteId: "ember",
  animationMode: "precise",
};
export const keyFor = (action: Action, direction: Direction) =>
  `${action}-${direction}`;
export const actionInfo = (action: Action) =>
  ACTIONS.find((a) => a.id === action)!;
export const defaultGrid = (count: number): Grid => ({
  cols: 4,
  rows: Math.ceil(count / 4),
  count,
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  align: "cell",
});
export function frameCount(
  action: Action,
  density: Settings["density"],
): number {
  return density === "fluid" ? actionInfo(action).frames : 8;
}
// Write-time constructors: call from event handlers or asynchronous mutation
// workflows, never while deriving the rendered UI.
export function touchProject(project: Project, updated = Date.now()): Project {
  return { ...project, updated };
}
export function createClip(
  clip: Omit<Clip, "updated">,
  updated = Date.now(),
): Clip {
  return { ...clip, updated };
}
export function newProject(): Project {
  return {
    id: crypto.randomUUID(),
    settings: { ...DEFAULT_SETTINGS },
    master: null,
    clips: {},
    updated: Date.now(),
  };
}
export function sampleProject(): Project {
  const clip = (
    action: Action,
    image: string,
    cols: number,
    rows: number,
    count: number,
  ): Clip => ({
    action,
    direction: "E",
    image: `/references/${image}`,
    grid: { ...defaultGrid(count), cols, rows },
    fps: actionInfo(action).fps,
    loop: actionInfo(action).loop,
    source: "sample",
    pixels: 160,
    updated: 0,
  });
  return {
    id: "sample",
    settings: {
      ...DEFAULT_SETTINGS,
      name: "Royal lancer",
      kind: "mounted",
      description:
        "Reference animation demonstration — mounted royal guard in blue and gold armor.",
    },
    master: null,
    updated: 0,
    clips: {
      "idle-E": clip("idle", "paladin-idle.png", 5, 1, 5),
      "run-E": clip("run", "paladin-run.png", 4, 2, 8),
      "attack-E": clip("attack", "paladin-attack.png", 4, 4, 15),
      "die-E": clip("die", "paladin-death.png", 5, 3, 11),
    },
  };
}
export function validateGrid(g: Grid) {
  return (
    [g.cols, g.rows, g.count, g.left, g.top, g.right, g.bottom].every(
      Number.isInteger,
    ) &&
    g.cols >= 1 &&
    g.cols <= 16 &&
    g.rows >= 1 &&
    g.rows <= 16 &&
    g.count >= 1 &&
    g.count <= Math.min(g.cols * g.rows, 64) &&
    [g.left, g.top, g.right, g.bottom].every((v) => v >= 0) &&
    g.left + g.right < 90 &&
    g.top + g.bottom < 90
  );
}
export function cellRect(width: number, height: number, g: Grid, i: number) {
  const left = Math.round((width * g.left) / 100),
    right = Math.round((width * (100 - g.right)) / 100),
    top = Math.round((height * g.top) / 100),
    bottom = Math.round((height * (100 - g.bottom)) / 100);
  const col = i % g.cols,
    row = Math.floor(i / g.cols),
    x = Math.round(left + ((right - left) * col) / g.cols),
    y = Math.round(top + ((bottom - top) * row) / g.rows);
  return {
    x,
    y,
    w: Math.round(left + ((right - left) * (col + 1)) / g.cols) - x,
    h: Math.round(top + ((bottom - top) * (row + 1)) / g.rows) - y,
  };
}
export const CANONICAL_DIRECTION = "E" as const;
export function canonicalClip(p: Project, action: Action): Clip | undefined {
  return p.clips[keyFor(action, "E")] ?? p.clips[keyFor(action, "SE")];
}
export function enabledActions(s: Settings): Action[] {
  return (
    s.selectedActions ?? [
      "idle",
      "walk",
      "run",
      "attack",
      "attack-heavy",
      "attack-alt",
      "interact",
      "hit",
      "die",
    ]
  );
}
export function missingActions(p: Project): Action[] {
  return enabledActions(p.settings).filter((a) => !canonicalClip(p, a));
}
export function missingName(s: Settings) {
  return !s.name.trim() || s.name.trim() === "Untitled unit";
}
export function generationPlan(p: Project) {
  return {
    text: missingName(p.settings) || !p.settings.description.trim() ? 1 : 0,
    master: p.master ? 0 : 1,
    actions: p.master ? missingActions(p) : enabledActions(p.settings),
  };
}
