import { PALETTES, WORLDS } from "@/lib/catalog";
import {
  appendImage,
  appendReferences,
  checkOrigin,
  createImage,
  dataImage,
} from "@/lib/image-server";
import { ACTIONS, frameCount, type Action, type Settings } from "@/lib/model";
import { animationPrompt, masterPrompt } from "@/lib/prompts";
import {
  ARCHETYPES,
  STRICTNESS,
  referenceInstructions,
  selectReferences,
} from "@/lib/references";
import { STYLES } from "@/lib/styles";
import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const maxDuration = 300;
const MAX_BODY = 24000000;
function validSettings(s: unknown): s is Settings {
  if (!s || typeof s !== "object") return false;
  const x = s as Settings;
  return (
    typeof x.name === "string" &&
    x.name.length <= 100 &&
    typeof x.description === "string" &&
    x.description.trim().length > 0 &&
    x.description.length <= 2500 &&
    ["human", "monster", "mounted", "creature"].includes(x.kind) &&
    [64, 96, 128, 192].includes(x.pixels) &&
    ["low", "medium", "high"].includes(x.quality) &&
    ["standard", "fluid"].includes(x.density) &&
    typeof x.palette === "string" &&
    x.palette.length <= 300 &&
    typeof x.references === "boolean" &&
    (!x.archetype || ARCHETYPES.some((a) => a.id === x.archetype)) &&
    (!x.styleStrictness ||
      STRICTNESS.some((a) => a.id === x.styleStrictness)) &&
    (!x.style || STYLES.some((a) => a.id === x.style)) &&
    (!x.world || WORLDS.some((a) => a.id === x.world)) &&
    (x.worldNotes === undefined ||
      (typeof x.worldNotes === "string" && x.worldNotes.length <= 1500)) &&
    (!x.paletteId || PALETTES.some((a) => a.id === x.paletteId)) &&
    (!x.animationMode || ["precise", "single"].includes(x.animationMode)) &&
    (!x.moveNotes ||
      (typeof x.moveNotes === "object" &&
        Object.entries(x.moveNotes).every(
          ([k, v]) =>
            ACTIONS.some((a) => a.id === k) &&
            typeof v === "string" &&
            v.length <= 1000,
        )))
  );
}
export async function POST(req: Request) {
  if (!checkOrigin(req))
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  if (!process.env.OPENAI_API_KEY)
    return NextResponse.json(
      { error: "Add OPENAI_API_KEY to .env.local and restart." },
      { status: 503 },
    );
  try {
    if (Number(req.headers.get("content-length")) > MAX_BODY)
      return NextResponse.json(
        { error: "Request too large." },
        { status: 413 },
      );
    const raw = await req.text();
    if (raw.length > MAX_BODY)
      return NextResponse.json(
        { error: "Request too large." },
        { status: 413 },
      );
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    if (
      !body ||
      !validSettings(body.settings) ||
      !["master", "clip"].includes(body.type)
    )
      return NextResponse.json(
        { error: "Invalid settings. A character description is required." },
        { status: 400 },
      );
    const s: Settings = body.settings,
      a = body.action as Action,
      isClip = body.type === "clip",
      form = new FormData();
    const precise = isClip && s.animationMode !== "single";
    let anchor = false;
    if (isClip) {
      const master = dataImage(body.master);
      if (!master || body.direction !== "E" || !ACTIONS.some((x) => x.id === a))
        return NextResponse.json(
          { error: "A valid master and action are required." },
          { status: 400 },
        );
      if (
        precise &&
        (!Number.isInteger(body.part) ||
          body.part < 0 ||
          body.part >= Math.ceil(frameCount(a, s.density) / 4))
      )
        return NextResponse.json(
          { error: "Invalid pose batch." },
          { status: 400 },
        );
      appendImage(form, master, "master");
      if (precise && body.part > 0) {
        const image = dataImage(body.anchor);
        if (!image)
          return NextResponse.json(
            { error: "Previous pose required for continuity." },
            { status: 400 },
          );
        appendImage(form, image, "previous-pose");
        anchor = true;
      }
    }
    // Keep source artwork strictly out of the user-facing catalog. Master carries identity; one motion reference is enough for clips.
    const refs = selectReferences(
      { ...s, style: undefined },
      isClip ? a : undefined,
    );
    const chosen = isClip
      ? refs.filter((r) => r.role === "motion").slice(0, 1)
      : refs;
    await appendReferences(form, chosen);
    const count = isClip ? frameCount(a, s.density) : 1;
    const prompt = isClip
      ? animationPrompt(s, a, "E", precise ? body.part : undefined, anchor)
      : masterPrompt(s);
    const roles = referenceInstructions(chosen, isClip).replace(
      /Image (\d+):/g,
      (_, n) => `Image ${Number(n) + (anchor ? 1 : 0)}:`,
    );
    const size = precise
      ? "1024x1024"
      : !isClip
        ? "1024x1024"
        : count === 8
          ? "1536x768"
          : count === 12
            ? "1536x1152"
            : "1536x1536";
    return NextResponse.json(
      await createImage({
        form,
        prompt: `${prompt}\n${roles}`,
        size,
        quality: precise ? "high" : s.quality,
        animation: precise,
      }),
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Generation failed." },
      { status: 502 },
    );
  }
}
