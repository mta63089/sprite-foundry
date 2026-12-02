import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACTIONS,
  DIRECTIONS,
  cellRect,
  createClip,
  defaultGrid,
  frameCount,
  keyFor,
  sampleProject,
  touchProject,
  validateGrid,
} from "../src/lib/model.ts";
test("fluid animation grids support all actions", () => {
  for (const a of ACTIONS) {
    const count = frameCount(a.id, "fluid");
    assert.ok(count >= 8 && count <= 16);
    assert.ok(validateGrid(defaultGrid(count)));
    assert.equal(frameCount(a.id, "standard"), 8);
  }
});
test("all action-direction keys are unique", () => {
  const keys = ACTIONS.flatMap((a) => DIRECTIONS.map((d) => keyFor(a.id, d)));
  assert.equal(new Set(keys).size, ACTIONS.length * DIRECTIONS.length);
});
test("non-divisible image dimensions tile exactly without gaps", () => {
  const g = { ...defaultGrid(12), left: 2, right: 3, top: 4, bottom: 1 };
  for (let row = 0; row < 3; row++) {
    const cells = Array.from({ length: 4 }, (_, col) =>
      cellRect(1027, 769, g, row * 4 + col),
    );
    assert.equal(cells[0].x, Math.round(1027 * 0.02));
    for (let i = 1; i < 4; i++)
      assert.equal(cells[i].x, cells[i - 1].x + cells[i - 1].w);
    assert.equal(cells[3].x + cells[3].w, Math.round(1027 * 0.97));
  }
  const first = cellRect(1027, 769, g, 0),
    last = cellRect(1027, 769, g, 11);
  assert.equal(first.y, Math.round(769 * 0.04));
  assert.equal(last.y + last.h, Math.round(769 * 0.99));
});
test("invalid frame count, margins and columns are rejected", () => {
  const g = defaultGrid(8);
  assert.equal(validateGrid({ ...g, count: 9 }), false);
  assert.equal(validateGrid({ ...g, left: 80, right: 15 }), false);
  assert.equal(validateGrid({ ...g, cols: 0 }), false);
  assert.equal(validateGrid({ ...g, rows: 1.5 }), false);
});
test("sample clips are real and have valid grids", () => {
  const p = sampleProject();
  assert.equal(Object.keys(p.clips).length, 4);
  for (const c of Object.values(p.clips)) {
    assert.equal(c.source, "sample");
    assert.ok(validateGrid(c.grid));
    assert.equal(c.direction, "E");
  }
});

test("project timestamps are assigned on writes without mutating the original", () => {
  const original = sampleProject();
  const next = touchProject(original, 123456);
  assert.equal(next.updated, 123456);
  assert.equal(original.updated, 0);
  assert.notEqual(next, original);
  assert.deepEqual(next.clips, original.clips);
  const before = Date.now();
  const current = touchProject(original);
  assert.ok(current.updated >= before && current.updated <= Date.now());
});
test("generated and imported clip constructors assign timestamps and retain metadata", () => {
  const template = sampleProject().clips["idle-E"];
  for (const source of ["generated", "imported"] as const) {
    const input = { ...template, source, events: [{ frame: 2, name: "hit" }] };
    const clip = createClip(input, 654321);
    assert.equal(clip.updated, 654321);
    assert.equal(input.updated, 0);
    assert.equal(clip.source, source);
    assert.deepEqual(clip.events, input.events);
    const before = Date.now();
    const current = createClip(input);
    assert.ok(current.updated >= before && current.updated <= Date.now());
  }
});
