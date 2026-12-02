# Sprite Foundry · v0.3

A local-first, reference-driven character and motion studio for original tactical RPG sprites. Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 and pnpm. No external font downloads, database or background worker.

## Run locally

Node.js 22+ and pnpm 10 are required. For an existing v0.2 installation, replace the repository files, preserve `.env.local`, and run `pnpm dev`. No dependencies were added. For a fresh install:

```bash
pnpm install
cp .env.example .env.local
# Add your OpenAI API key to .env.local.
pnpm dev
```

Open http://localhost:3000. To bind only to loopback, run `pnpm dev --hostname 127.0.0.1`. The visual style gallery, reference demo, importing and exporting work without a key. `pnpm build && pnpm start` starts a production build locally. Do not expose the server to the public Internet without adding authentication and spending quotas. The process-local request locks and same-origin checks are not substitutes for authentication. The hosting runtime must support Node and long-running image requests.

## Studio

- **Art direction:** three visual treatments (Classic, Gilded, Nocturne), all rooted in the supplied Vandal Hearts art. Click a sample or drag it onto the shared canvas. The examples are isolated sprites from the supplied reference sheets, not AI-generated examples or guarantees of resulting art. The selected treatment affects future requests, not previously generated artwork.
- **Identity:** enter a name and brief, or click the sparkle icon beside either field to generate its content. Description generation also chooses a compatible unit kind. The same sparkle icon identifies all generation actions. Unit kind can be set manually. If the master already exists, edits to the brief may cause inconsistency; regenerate its master to change the actual character.
- **Generate character:** creates one original master facing right in a shallow three-quarter tactical view. Regenerating the master clears previous clips only after successful generation and confirmation when existing clips would be replaced. Import a PNG/JPEG/WebP in Settings instead if you have existing artwork.
- **Animation:** select an action below the character (idle, walk, run, attack, interact, hit, cast, death), and generate that action. No directional generation grid. New clips are always generated facing right. The arrow below the sprite reverses its facing immediately without an API call. Asymmetric armor, weapons, handedness, etc. are also mirrored.
- **Preview:** drag the character to pan, zoom in/out, reset the view, flip it, pause/restart, adjust FPS, or scrub through frames. Frames and sheet controls expand on demand. The sample in an empty project is a static style reference, not a generated character. The included paladin reference animation demo is under Projects.
- **Generate all:** fills missing name/description with at most one text request, creates a master if missing, then sequentially renders missing actions. A fresh project requests at most nine images (one master and eight action sheets) plus one text request. Existing clips are retained when a master exists; a project with clips but no master requires a new master and explicitly warns that those clips will be replaced after the master succeeds. A confirmation displays the request count. Each successful result is saved to IndexedDB. Stop after request prevents later requests; it cannot cancel or refund the active request. Failed requests are not retried automatically. Generate all resumes missing work.
- **Advanced settings:** resolution, frame density, render quality, optional palette, import/remove assets. The sheet tools allow correction of grid dimensions, margins, frame count, alignment and cell size. Warnings flag empty, identical, opaque-looking or edge-touching frames. Standard requests eight poses; fluid requests 8–16 poses. FPS controls playback, not generated pose count. No interpolation is implemented.
- **Projects:** saved locally in the browser, not synced. Export a portable backup regularly. Existing v0.2 projects still load. Old E and SE clips are usable in the new preview (E takes precedence). Other legacy facings are retained in project data and raw exports but are not new generation targets. Project JSON is a backup record; no JSON reimport interface is provided.
- **Export:** ZIP contains both right (E) and left (W) normalized four-column PNG atlases and individual frames, original raw sheets, master, manifest JSON v2 and project JSON. The W frames are horizontally mirrored from the selected E/SE source. Manifest includes source direction, mirrored flag, cell rectangles, timing, loop and warnings. The optional Source atlas download in the sheet inspector exports the original facing only.

## Reference library

The 18 distinct Vandal Hearts sources consist of the class overview plus 17 additional sheets. `display.jpg` was byte-identical to the original overview. Full sheets remain unmodified in `public/references/vandal-hearts/originals/` with attribution intact. The 53 curated crops preserve pixel clusters with nearest-neighbor magnification and remove exact magenta chroma-key backgrounds. The three visual sample PNGs in `public/styles/` are isolated reference sprites. These are supplied game artwork, not generated results.

Reference selection uses deterministic archetype/keyword matching with the chosen visual treatment. Strict mode uses up to three style references, including the selected treatment when space permits. The master is always the first image in animation requests. At most one relevant motion crop is added, and the paladin motion examples are used only for mounted units. Pose crops are not necessarily chronological sequences. Limited creature and polearm references use honest fallbacks. All original reference assets remain available for future refinement. More image inputs can increase billed input tokens.

## APIs

All API calls are server-side. Image generation uses the Images API (multipart edits when references are present, text-only generation otherwise). Text identity generation uses the Responses API with a structured output schema. Configure `.env.local`:

```env
OPENAI_API_KEY=your_key
OPENAI_IMAGE_MODEL=gpt-image-2.6-flare
OPENAI_TEXT_MODEL=gpt-4.1-mini
```

Both model settings are optional because these are the defaults. Your existing image-model override is preserved. API charges are separate from ChatGPT subscriptions. No API key is sent to the browser, and no Codex CLI integration is required. See https://developers.openai.com/api/docs/guides/image-generation and https://developers.openai.com/api/docs/guides/structured-outputs for current API details. Requests are individually billed; no automatic retries. The application has no distributed budget limit.

## Art and rights

Image generation cannot guarantee consistent anatomy, exact pixel clusters, transparent backgrounds, correct poses or grid placement. Inspect and calibrate outputs before using them in a game. Reference art is included as provided for local development. Confirm permission to redistribute reference assets or derivative art before publishing. Replace the supplied samples with original artwork before public deployment if necessary.

## Project structure

- `src/components/studio.tsx`: shared canvas, visual gallery, identity controls, projects, generation orchestration
- `src/components/preview.tsx`: animation player, mirroring, drag/zoom, frame and grid inspection
- `src/lib/styles.ts`: visual treatments and samples
- `src/lib/model.ts`: action and project model, canonical facing, missing-work plan
- `src/lib/references.ts`: reference ranking and art/motion selection
- `src/lib/prompts.ts`: master and animation prompts
- `src/lib/sprites.ts`: slicing, warnings, mirrored atlas/frame export
- `src/lib/storage.ts`: IndexedDB persistence
- `src/app/api/generate/route.ts`: image generation endpoint
- `src/app/api/concept/route.ts`: structured name and description generation
- `public/styles/`: visual sample thumbnails
- `public/references/`: original and curated references

## Verification

18 dependency-free unit tests passed, core model/prompt/reference/style TypeScript checking passed, and all 13 application source files passed TypeScript syntax transpilation. npm registry DNS is unavailable in the delivery environment, so package installation, actual Next.js build, complete typecheck/lint, interactive browser testing and live paid API calls have not been verified. Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` on your machine. A lockfile is created by `pnpm install` if missing.
