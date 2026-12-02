import assert from "node:assert/strict";
import { test } from "node:test";
import { PALETTES, WORLDS, palettePrompt } from "../src/lib/catalog.ts";
import { appendHistory, selectNovel } from "../src/lib/concepts.ts";
import {
  ACTIONS,
  CANONICAL_DIRECTION,
  DEFAULT_SETTINGS,
  canonicalClip,
  enabledActions,
  frameCount,
  generationPlan,
  sampleProject,
  type Clip,
  type Project,
  type Settings,
} from "../src/lib/model.ts";
import {
  batchCount,
  motionFingerprint,
  motionPhases,
  remainingRequests,
  suggestedEvents,
} from "../src/lib/motion.ts";
import {
  animationPrompt,
  masterPrompt,
  showcasePrompt,
} from "../src/lib/prompts.ts";
const blank = (): Project => ({
  id: "test",
  master: null,
  settings: { ...DEFAULT_SETTINGS },
  clips: {},
  updated: 0,
});
test("fresh build counts enabled actions and canonical facing", () => {
  const p = blank(),
    plan = generationPlan(p);
  assert.equal(plan.text, 1);
  assert.equal(plan.master, 1);
  assert.deepEqual(plan.actions, enabledActions(p.settings));
  assert.equal(CANONICAL_DIRECTION, "E");
});
test("generate all skips completed actions and honors explicitly selected actions", () => {
  const p = blank();
  p.master = "existing-master";
  p.settings = {
    ...p.settings,
    name: "Eira",
    description: "Armored mage",
    selectedActions: ["idle", "cast", "cast-alt", "shoot"],
  };
  p.clips = sampleProject().clips;
  const plan = generationPlan(p);
  assert.equal(plan.text, 0);
  assert.equal(plan.master, 0);
  assert.deepEqual(plan.actions, ["cast", "cast-alt", "shoot"]);
});
test("an imported sheet without a master counts replacement actions", () => {
  const p = sampleProject();
  assert.equal(generationPlan(p).master, 1);
  assert.equal(
    generationPlan(p).actions.length,
    enabledActions(p.settings).length,
  );
});
test("legacy southeast clips are playable; new east clips take precedence", () => {
  const p = blank();
  const clip = sampleProject().clips["idle-E"];
  const legacy: Clip = { ...clip, direction: "SE" };
  p.clips = { "idle-SE": legacy };
  assert.equal(canonicalClip(p, "idle"), legacy);
  p.clips["idle-E"] = clip;
  assert.equal(canonicalClip(p, "idle"), clip);
});
test("worlds have matching showcase and master directions; palettes are independent", () => {
  for (const w of WORLDS) {
    const s: Settings = {
      ...DEFAULT_SETTINGS,
      world: w.id,
      description: "Original warrior",
      paletteId: "tidal",
    };
    assert.ok(masterPrompt(s).includes(w.prompt));
    assert.ok(masterPrompt(s).includes(palettePrompt("tidal")));
    assert.ok(showcasePrompt(w, "More cloth").includes(w.prompt));
    assert.ok(showcasePrompt(w, "More cloth").includes("More cloth"));
  }
  assert.equal(PALETTES.length, 8);
});
test("every action has ordered phases and 4-pose precise requests", () => {
  for (const a of ACTIONS) {
    const s = { ...DEFAULT_SETTINGS },
      n = frameCount(a.id, s.density);
    assert.equal(motionPhases(a.id, n).length, n);
    assert.equal(batchCount(s, a.id), n / 4);
    assert.match(
      animationPrompt(s, a.id, "E", 0),
      /exactly 4 distinct chronological poses in 2 columns and 2 rows/,
    );
    assert.match(animationPrompt(s, a.id, "E", 1, true), /global frames 5–8/);
    assert.match(animationPrompt(s, a.id, "E", 1, true), /SECOND input/);
    assert.match(animationPrompt(s, a.id, "E"), /All frames face screen-right/);
    assert.equal(batchCount({ ...s, animationMode: "single" }, a.id), 1);
  }
});
test("precise batches resume only for matching generation settings", () => {
  const p = blank();
  p.master = "image";
  p.drafts = {
    walk: { fingerprint: motionFingerprint(p, "walk"), parts: ["a", "b"] },
  };
  assert.equal(remainingRequests(p, "walk"), 1);
  p.settings = { ...p.settings, moveNotes: { walk: "limp" } };
  assert.equal(remainingRequests(p, "walk"), 3);
});
test("combat event markers are distinct and zero-based", () => {
  assert.deepEqual(suggestedEvents("shoot", 8), [
    { frame: 4, name: "projectile" },
  ]);
  assert.equal(suggestedEvents("cast-alt", 12)[0].name, "spell");
  assert.equal(suggestedEvents("attack-heavy", 12)[0].name, "hit");
  assert.deepEqual(suggestedEvents("walk", 12), []);
});
test("name and description rerolls reject duplicates and retain novel alternatives", () => {
  const a = {
      name: "Eira",
      description: "Armored knight with a blue shield and gold metal armor",
      kind: "human" as const,
    },
    b = {
      name: "Nyx",
      description: "Hooded bone sorcerer with a crooked wooden staff",
      kind: "human" as const,
    };
  assert.equal(selectNovel([a, b], "name", ["EIRA!"], []), b);
  assert.equal(selectNovel([a, b], "description", [], [a.description]), b);
  assert.equal(selectNovel([a], "both", [a.name], []), undefined);
  assert.deepEqual(appendHistory(["EIRA"], "Eira"), ["Eira"]);
});
