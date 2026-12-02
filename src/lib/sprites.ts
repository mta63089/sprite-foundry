import { strToU8, zipSync } from "fflate";
import type { Project } from "./model";
import {
  ACTIONS,
  canonicalClip,
  cellRect,
  validateGrid,
  type Clip,
} from "./model";
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode sprite image."));
    img.src = src;
  });
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function context(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
function bounds(c: HTMLCanvasElement) {
  const { width: w, height: h } = c,
    p = context(c).getImageData(0, 0, w, h).data;
  let l = w,
    r = -1,
    t = h,
    b = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (p[(y * w + x) * 4 + 3] > 32) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  return r < 0 ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}
export async function sliceClip(clip: Clip): Promise<{
  frames: HTMLCanvasElement[];
  warnings: string[];
}> {
  const g = clip.grid;
  if (!validateGrid(g)) throw new Error("Grid values are invalid.");
  const img = await loadImage(clip.image);
  const n = clip.pixels;
  const warnings: string[] = [...(clip.reviewWarnings ?? [])];
  const cells = Array.from({ length: g.count }, (_, i) => {
    const r = cellRect(img.naturalWidth, img.naturalHeight, g, i);
    if (r.w < 1 || r.h < 1)
      throw new Error(
        "Grid cells are smaller than one pixel. Reduce rows, columns, or margins.",
      );
    const c = canvas(r.w, r.h);
    context(c).drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return { c, b: bounds(c) };
  });
  const empty = cells.flatMap((c, i) => (c.b ? [] : [i + 1]));
  if (empty.length)
    warnings.push(
      `Empty frames: ${empty.join(", ")}. Adjust the grid or replace the sheet.`,
    );
  const edges = cells.flatMap(({ c, b }, i) =>
    b &&
    (b.x <= 1 ||
      b.y <= 1 ||
      b.x + b.w >= c.width - 1 ||
      b.y + b.h >= c.height - 1)
      ? [i + 1]
      : [],
  );
  if (edges.length)
    warnings.push(
      `Artwork touches cell edges in frames ${edges.join(", ")}; inspect for clipping or bleed.`,
    );
  const opaque = cells.some(
    ({ c, b }) =>
      b &&
      context(c).getImageData(0, 0, 1, 1).data[3] > 240 &&
      context(c).getImageData(c.width - 1, c.height - 1, 1, 1).data[3] > 240,
  );
  if (opaque)
    warnings.push(
      "Possible opaque background. Import a transparent PNG or regenerate.",
    );
  const maxW = Math.max(
    1,
    ...cells.map(({ c, b }) => (g.align === "ground" ? b?.w || 1 : c.width)),
  );
  const maxH = Math.max(
    1,
    ...cells.map(({ c, b }) => (g.align === "ground" ? b?.h || 1 : c.height)),
  );
  const ratio =
    clip.source === "sample"
      ? Math.min(1, n / maxW, n / maxH)
      : Math.min(n / maxW, n / maxH) * (g.align === "ground" ? 0.9 : 1);
  const frames = cells.map(({ c, b }) => {
    const f = canvas(n, n),
      ctx = context(f);
    if (!b) return f;
    if (g.align === "ground") {
      const w = Math.max(1, Math.round(b.w * ratio)),
        h = Math.max(1, Math.round(b.h * ratio));
      ctx.drawImage(
        c,
        b.x,
        b.y,
        b.w,
        b.h,
        Math.round((n - w) / 2),
        Math.round(n * 0.95) - h,
        w,
        h,
      );
    } else {
      const w = Math.max(1, Math.round(c.width * ratio)),
        h = Math.max(1, Math.round(c.height * ratio));
      ctx.drawImage(c, Math.round((n - w) / 2), Math.round((n - h) / 2), w, h);
    }
    return f;
  });
  if (["idle", "walk", "run"].includes(clip.action)) {
    const heights = frames.map((f) => bounds(f)?.h ?? 0).filter(Boolean);
    if (heights.length > 1 && Math.max(...heights) > Math.min(...heights) * 1.3)
      warnings.push(
        "Large silhouette-height changes; check for unwanted size drift.",
      );
  }
  const seen = new Map<string, number>();
  const duplicate: number[] = [];
  frames.forEach((f, i) => {
    const k = f.toDataURL();
    if (seen.has(k)) duplicate.push(i + 1);
    else seen.set(k, i);
  });
  if (duplicate.length)
    warnings.push(
      `Identical frames: ${duplicate.join(", ")}. Check timing before export.`,
    );
  return { frames, warnings };
}
export function atlas(frames: HTMLCanvasElement[], cols = 4) {
  if (!frames.length) throw new Error("No frames to export.");
  const w = frames[0].width,
    h = frames[0].height,
    c = canvas(w * cols, h * Math.ceil(frames.length / cols)),
    ctx = context(c);
  frames.forEach((f, i) =>
    ctx.drawImage(f, (i % cols) * w, Math.floor(i / cols) * h),
  );
  return c;
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function fileName(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "sprite"
  );
}
export function pngBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(new Error("PNG encoding failed."))),
      "image/png",
    ),
  );
}
export function mirrorFrames(frames: HTMLCanvasElement[]): HTMLCanvasElement[] {
  return frames.map((f) => {
    const out = canvas(f.width, f.height),
      ctx = context(out);
    ctx.translate(f.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(f, 0, 0);
    return out;
  });
}
export async function exportProject(p: Project) {
  const files: Record<string, Uint8Array> = {},
    manifest: {
      name: string;
      version: number;
      facingMode: string;
      clips: unknown[];
    } = {
      name: p.settings.name,
      version: 3,
      facingMode: "horizontal-mirror",
      clips: [],
    };
  for (const action of ACTIONS) {
    const clip = canonicalClip(p, action.id);
    if (!clip) continue;
    const { frames, warnings } = await sliceClip(clip);
    for (const direction of ["E", "W"] as const) {
      const output = direction === "E" ? frames : mirrorFrames(frames),
        key = `${action.id}-${direction}`,
        file = `sheets/${key}.png`;
      files[file] = new Uint8Array(
        await (await pngBlob(atlas(output))).arrayBuffer(),
      );
      const frameRects = output.map((f, i) => ({
        x: (i % 4) * f.width,
        y: Math.floor(i / 4) * f.height,
        w: f.width,
        h: f.height,
        durationMs: 1000 / clip.fps,
      }));
      for (const [i, f] of output.entries())
        files[`frames/${key}/${String(i + 1).padStart(3, "0")}.png`] =
          new Uint8Array(await (await pngBlob(f)).arrayBuffer());
      manifest.clips.push({
        action: clip.action,
        direction,
        mirrored: direction === "W",
        source: clip.source,
        sourceDirection: clip.direction,
        sheet: file,
        fps: clip.fps,
        loop: clip.loop,
        frameWidth: clip.pixels,
        frameHeight: clip.pixels,
        frames: frameRects,
        origin: {
          x: clip.pixels / 2,
          y: Math.round(
            clip.pixels * (clip.grid.align === "ground" ? 0.95 : 0.82),
          ),
        },
        events: (clip.events ?? []).filter(
          (e) => e.frame >= 0 && e.frame < frames.length,
        ),
        eventNote:
          "Zero-based suggested event frames; inspect and adjust for actual gameplay timing. Origin is a nominal anchor, not an automatically detected foot position.",
        warnings,
      });
    }
  }
  // Preserve all raw images, including legacy directional sheets, without creating extra API requests.
  for (const [key, clip] of Object.entries(p.clips)) {
    const raw = await fetch(clip.image);
    if (!raw.ok) throw new Error(`Could not export raw sheet ${key}.`);
    const rawBlob = await raw.blob();
    const ext =
      rawBlob.type === "image/jpeg"
        ? "jpg"
        : rawBlob.type === "image/webp"
          ? "webp"
          : "png";
    files[`raw/${key}.${ext}`] = new Uint8Array(await rawBlob.arrayBuffer());
  }
  if (p.master) {
    const master = await fetch(p.master);
    if (!master.ok) throw new Error("Could not export master.");
    const b = await master.blob();
    files[
      `master.${b.type === "image/jpeg" ? "jpg" : b.type === "image/webp" ? "webp" : "png"}`
    ] = new Uint8Array(await b.arrayBuffer());
  }
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  files["project.json"] = strToU8(JSON.stringify(p));
  const zip = zipSync(files, { level: 3 });
  download(
    new Blob([new Uint8Array(zip)], { type: "application/zip" }),
    `${fileName(p.settings.name)}.zip`,
  );
}
export function readFileData(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read file."));
    r.readAsDataURL(file);
  });
}
/** Validate a small source sheet before spending money on its successor. */
export async function inspectPoseBatch(image: string) {
  const img = await loadImage(image);
  if (img.naturalWidth < 2 || img.naturalHeight < 2)
    throw new Error("Pose batch is too small.");
  const g = { ...defaultGridForBatch(), count: 4 };
  const frames: HTMLCanvasElement[] = [],
    warnings: string[] = [];
  for (let i = 0; i < 4; i++) {
    const r = cellRect(img.naturalWidth, img.naturalHeight, g, i),
      c = canvas(r.w, r.h),
      ctx = context(c);
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    const b = bounds(c);
    if (!b)
      throw new Error(
        `Generated pose ${i + 1} is empty. This batch was not accepted.`,
      );
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let opaque = 0;
    for (let j = 3; j < data.length; j += 4) if (data[j] > 32) opaque++;
    if (opaque / (c.width * c.height) > 0.92)
      throw new Error(
        `Pose ${i + 1} has an opaque background or fills its cell. This batch was not accepted.`,
      );
    if (
      b.x <= 2 ||
      b.y <= 2 ||
      b.x + b.w >= c.width - 2 ||
      b.y + b.h >= c.height - 2
    )
      warnings.push(`Pose ${i + 1} touches a cell edge.`);
    frames.push(c);
  }
  if (new Set(frames.map((f) => f.toDataURL())).size < 2)
    throw new Error(
      "All four poses are identical. This batch was not accepted.",
    );
  return { frames, warnings, anchor: frames[3].toDataURL("image/png") };
}
function defaultGridForBatch() {
  return {
    cols: 2,
    rows: 2,
    count: 4,
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    align: "cell" as const,
  };
}
/** Assemble full cells at a single fixed source scale, preserving ground and camera registration. */
export async function assemblePoseBatches(parts: string[]) {
  const all: HTMLCanvasElement[] = [],
    warnings: string[] = [];
  for (const [i, part] of parts.entries()) {
    const r = await inspectPoseBatch(part);
    warnings.push(...r.warnings.map((w) => `Batch ${i + 1}: ${w}`));
    for (const frame of r.frames) {
      const c = canvas(512, 512),
        ctx = context(c);
      const ratio = Math.min(512 / frame.width, 512 / frame.height),
        w = Math.round(frame.width * ratio),
        h = Math.round(frame.height * ratio);
      ctx.drawImage(
        frame,
        Math.round((512 - w) / 2),
        Math.round((512 - h) / 2),
        w,
        h,
      );
      all.push(c);
    }
  }
  return { image: atlas(all, 4).toDataURL("image/png"), warnings };
}
