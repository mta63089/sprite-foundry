import {
  actionInfo,
  frameCount,
  type Action,
  type Project,
  type Settings,
} from "./model.ts";
// Eight key poses are the minimum. Longer actions insert distinct in-between poses, not duplicated stills.
const KEYS: Record<Action, string[]> = {
  idle: [
    "neutral ready",
    "inhale begins",
    "chest rises",
    "peak inhale",
    "exhale begins",
    "chest lowers",
    "weight settles",
    "near neutral",
  ],
  walk: [
    "right heel contact, left leg trailing",
    "right weight acceptance",
    "left leg passes planted right",
    "left leg swings forward",
    "left heel contact, right trailing",
    "left weight acceptance",
    "right leg passes planted left",
    "right leg swings forward",
  ],
  run: [
    "right foot contact, forward lean",
    "right leg compresses",
    "right push-off",
    "airborne legs switching",
    "left foot contact",
    "left leg compresses",
    "left push-off",
    "airborne legs switching back",
  ],
  attack: [
    "ready guard",
    "draw weapon back",
    "load weight and rotate torso",
    "accelerate toward target",
    "primary impact, fully extended",
    "follow through beyond impact",
    "draw weapon back toward guard",
    "ready guard restored",
  ],
  "attack-heavy": [
    "wide ready stance",
    "raise or draw heavy weapon",
    "deep crouch and shoulder load",
    "powerful descending or sweeping acceleration",
    "heavy impact and braced legs",
    "large follow-through",
    "lift weight back to center",
    "return to guard",
  ],
  "attack-alt": [
    "ready guard",
    "shift weight to opposite side",
    "prepare reverse strike or thrust",
    "quick launch",
    "alternate impact on a distinct trajectory",
    "retract weapon",
    "reset feet",
    "ready guard restored",
  ],
  shoot: [
    "ready weapon",
    "prepare ammunition or charge",
    "raise and align weapon",
    "hold aim",
    "release projectile, weapon stays in cell",
    "recoil or string release",
    "lower weapon or reload",
    "ready stance",
  ],
  "shoot-alt": [
    "ready ranged stance",
    "draw or charge deeply",
    "brace against force",
    "full aim and charge",
    "power shot release",
    "strong recoil",
    "recover and rearm",
    "ready stance",
  ],
  cast: [
    "neutral stance",
    "hands or staff rise",
    "gather energy",
    "focus energy before release",
    "release spell with clear hand gesture",
    "dissipate energy",
    "lower arms",
    "return to neutral",
  ],
  "cast-alt": [
    "neutral stance",
    "alternate casting gesture",
    "draw magic toward torso",
    "expand arms or staff",
    "release distinct area or charged spell",
    "effects dissipate",
    "reset hands",
    "return to neutral",
  ],
  special: [
    "signature ready pose",
    "unique preparation",
    "increase tension or charge",
    "launch signature action",
    "decisive peak ability",
    "physical follow-through",
    "recover balance",
    "ready pose",
  ],
  interact: [
    "ready",
    "lean toward object",
    "reach",
    "extend hand",
    "perform contact gesture",
    "withdraw hand",
    "straighten",
    "ready",
  ],
  hit: [
    "ready",
    "sudden impact recoil",
    "body bends backward",
    "stagger under force",
    "catch balance",
    "recover torso",
    "return to stance",
    "ready",
  ],
  block: [
    "ready guard",
    "raise defensive equipment",
    "lower center of gravity",
    "brace",
    "absorb impact",
    "small recoil",
    "release guard",
    "ready",
  ],
  dodge: [
    "ready",
    "anticipatory knee bend",
    "push off",
    "evade with strong lean",
    "lowest or furthest evasive pose",
    "plant foot",
    "recover weight",
    "ready",
  ],
  die: [
    "ready",
    "initial stagger",
    "knees buckle",
    "body starts falling",
    "body contacts ground",
    "limbs settle",
    "final settled fallen pose",
    "remain fallen",
  ],
};
export function motionPhases(action: Action, count: number): string[] {
  const keys = KEYS[action];
  return Array.from({ length: count }, (_, i) => {
    const position = (i * 7) / (count - 1),
      lo = Math.floor(position),
      hi = Math.min(7, lo + 1);
    return lo === hi || position - lo < 0.01
      ? keys[lo]
      : `intermediate transition from ${keys[lo]} toward ${keys[hi]} (${Math.round((position - lo) * 100)}%)`;
  });
}
export function batchCount(s: Settings, a: Action) {
  return s.animationMode === "single"
    ? 1
    : Math.ceil(frameCount(a, s.density) / 4);
}
export function motionFingerprint(p: Project, a: Action) {
  const s = p.settings;
  return JSON.stringify([
    p.master?.length,
    p.master?.slice(-100),
    a,
    s.description,
    s.kind,
    s.pixels,
    s.density,
    s.quality,
    s.palette,
    s.paletteId,
    s.world,
    s.worldNotes,
    s.style,
    s.references,
    s.archetype,
    s.styleStrictness,
    s.animationMode,
    s.moveNotes?.[a],
  ]);
}
export function remainingRequests(p: Project, a: Action) {
  const d = p.drafts?.[a];
  return Math.max(
    0,
    batchCount(p.settings, a) -
      (p.master && d?.fingerprint === motionFingerprint(p, a)
        ? d.parts.length
        : 0),
  );
}
export function suggestedEvents(a: Action, count: number) {
  const frame = Math.round(((count - 1) * 4) / 7);
  const name = a.startsWith("attack")
    ? "hit"
    : a.startsWith("shoot")
      ? "projectile"
      : a.startsWith("cast")
        ? "spell"
        : a === "special"
          ? "ability"
          : a === "interact"
            ? "interact"
            : null;
  return name ? [{ frame, name }] : [];
}
export function actionGroup(a: Action) {
  return [
    "idle",
    "walk",
    "run",
    "interact",
    "hit",
    "die",
    "block",
    "dodge",
  ].includes(a)
    ? "Basics"
    : a.startsWith("attack")
      ? "Melee"
      : a.startsWith("shoot")
        ? "Ranged"
        : a.startsWith("cast")
          ? "Magic"
          : "Special";
}
export function motionBrief(a: Action, s: Settings) {
  return `${actionInfo(a).motion}. ${s.moveNotes?.[a] ?? ""}`;
}
