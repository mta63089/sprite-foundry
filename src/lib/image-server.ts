import { readFile } from "node:fs/promises";
import path from "node:path";
import { type ReferenceInput } from "./references";
let active = false;
export function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
export function dataImage(value: unknown): {
  bytes: Uint8Array;
  type: string;
  ext: string;
} | null {
  if (typeof value !== "string" || value.length > 11000000) return null;
  const match = value.match(
    /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) return null;
  const bytes = new Uint8Array(Buffer.from(match[3], "base64"));
  if (!bytes.length || bytes.length > 8000000) return null;
  return { bytes, type: match[1], ext: match[2] };
}
export function appendImage(
  form: FormData,
  image: NonNullable<ReturnType<typeof dataImage>>,
  name: string,
) {
  form.append(
    "image[]",
    new Blob([new Uint8Array(image.bytes)], { type: image.type }),
    `${name}.${image.ext}`,
  );
}
export async function appendReferences(form: FormData, refs: ReferenceInput[]) {
  for (const r of refs) {
    const bytes = await readFile(
      path.join(process.cwd(), "public", "references", r.file),
    );
    form.append(
      "image[]",
      new Blob([new Uint8Array(bytes)], {
        type: r.file.endsWith(".jpg") ? "image/jpeg" : "image/png",
      }),
      path.basename(r.file),
    );
  }
}
export async function createImage({
  form,
  prompt,
  size,
  quality,
  animation = false,
}: {
  form: FormData;
  prompt: string;
  size: string;
  quality: string;
  animation?: boolean;
}) {
  if (!process.env.OPENAI_API_KEY)
    throw new Error("Add OPENAI_API_KEY to .env.local and restart.");
  if (active) throw new Error("Another image generation is running.");
  active = true;
  try {
    const fields = {
      model: animation
        ? process.env.OPENAI_ANIMATION_MODEL || "gpt-image-2.6-sunburst"
        : process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare",
      prompt,
      size,
      quality,
      background: "transparent",
      output_format: "png",
      n: "1",
    };
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    const editing = form.has("image[]");
    const r = await fetch(
      `https://api.openai.com/v1/images/${editing ? "edits" : "generations"}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          ...(!editing ? { "Content-Type": "application/json" } : {}),
        },
        body: editing ? form : JSON.stringify({ ...fields, n: 1 }),
        signal: AbortSignal.timeout(280000),
        cache: "no-store",
      },
    );
    const data = await r.json();
    if (!r.ok)
      throw new Error(data.error?.message || `Image API returned ${r.status}.`);
    if (typeof data.data?.[0]?.b64_json !== "string")
      throw new Error("No image data returned.");
    return {
      image: `data:image/png;base64,${data.data[0].b64_json}`,
      usage: data.usage ?? null,
    };
  } finally {
    active = false;
  }
}
