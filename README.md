# Sprite Foundry

Sprite Foundry is a local-first character and animation studio for creating original pixel-art sprites for 2D tactical RPGs and other games.

I'm building Sprite Foundry to make it easier to turn a character concept into a coherent, playable collection of sprite animations without having to create every frame by hand. The focus is on expressive retro pixel art, visual character creation, and assets that can be integrated into a game engine.

## Features

- Eight selectable color palettes and six detailed fantasy world designs, presented in visual carousels.
- Original, AI-generated character showcases that can be revised and reused.
- Repeatable character name, description, and artwork generation.
- Sixteen independently configurable animations, including multiple attacks, ranged attacks, casting, and special abilities.
- Two animation generation strategies: precise four-pose batches or economical single-sheet generation.
- Interactive character preview with playback, frame scrubbing, FPS controls, zoom, panning, and reversible facing.
- Sprite sheet inspection, frame validation, and editable gameplay event markers.
- Local project persistence, resumable generation, and ZIP exports containing game-ready assets.

## Tech stack

| Technology | Purpose |
| --- | --- |
| Next.js 16 (App Router) | Application framework and server-side API routes |
| React 19 | Interactive studio |
| TypeScript | Application and sprite-processing logic |
| Tailwind CSS 4 | Styling |
| OpenAI Images and Responses APIs | Character, animation, showcase, and concept generation |
| IndexedDB | Browser-local project storage |
| Canvas API and fflate | Sprite processing and ZIP exports |
| pnpm | Package management |

## Getting started

### Prerequisites

- Node.js 22 or later
- pnpm 10 (the project specifies pnpm 10.15.1)
- An OpenAI API key with access to the configured models and available API credits for generation

### Installation

Clone the repository and install its dependencies:

```bash
git clone https://github.com/mta63089/sprite-foundry.git
cd sprite-foundry
pnpm install
cp .env.example .env.local
```

Add an OpenAI API key to `.env.local`. The example configuration includes the application's model defaults:

```dotenv
OPENAI_API_KEY=your_api_key
OPENAI_IMAGE_MODEL=gpt-image-2.6-flare
OPENAI_ANIMATION_MODEL=gpt-image-2.6-sunburst
OPENAI_TEXT_MODEL=gpt-4.1-mini
SPRITE_FOUNDRY_AUTO_SHOWCASE=0
```

Only the API key is required for generation when the default models are available to your API account. Model overrides are optional. Keep the key server-side and never commit `.env.local` or expose the key through a `NEXT_PUBLIC_` variable.

| Variable | Description |
| --- | --- |
| `OPENAI_API_KEY` | API credential used for text and image generation. |
| `OPENAI_IMAGE_MODEL` | Model for character masters, showcases, and economy-mode animations. |
| `OPENAI_ANIMATION_MODEL` | Model for precise-mode animation batches. |
| `OPENAI_TEXT_MODEL` | Model for name and character description generation. |
| `SPRITE_FOUNDRY_AUTO_SHOWCASE` | Set to `1` to automatically attempt initialization of missing showcases on the first browser visit; defaults to `0`. |

Start the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). For loopback-only development access, use `pnpm dev --hostname 127.0.0.1` instead. Restart the server after changing environment variables.

### Production build

```bash
pnpm build
pnpm start
```

The application is designed for local or trusted private use. Public deployment requires authentication, spending quotas, and rate limiting to protect the API key and account balance. The hosting environment must support a Node.js runtime, long-running image requests, and writable persistent storage for showcases. Static-only hosting is not sufficient.

## Using the studio

### Art direction

Choose a palette and world design before creating a character. The world designs are Iron Kingdoms, Aurora Court, Hollow Dominion, Verdant Tribes, Sable Caravans, and Arcane Industry. Each has its own costume, material, silhouette, and atmosphere instructions.

Select **Create showcase** to generate the missing original three-character sample lineups. This requires one paid image request per missing world (up to six). Automatic initialization is optional and disabled by default. Completed samples are cached in `.sprite-foundry/showcase/` on the server and reused across browser sessions. The cache is excluded from Git. A failed or interrupted initialization can be resumed manually without replacing completed samples.

Use the sparkle control on a world to revise its sample with additional art-direction notes. A successful revision replaces the active showcase, and its notes can guide subsequent character generation. Existing character artwork does not change automatically when a different palette or world is selected.

### Character creation

Enter a name and description manually, or generate either field using its sparkle control. The generators request multiple candidates and use recent project history to avoid repeated results. Name-only generation preserves the description; description-only generation preserves the name and character kind.

Generate a character master, or import existing artwork through Settings. The master serves as the visual identity reference for subsequent animation requests. Generating a replacement master clears the previous animation set only after the new master succeeds; the interface requests confirmation when existing clips would be replaced.

### Animation production

Select an action, optionally describe the intended motion, and generate its animation. Choose which actions to include in a full character build.

| Category | Available actions |
| --- | --- |
| Movement | Idle, walk, run |
| Melee | Primary attack, heavy attack, alternate attack |
| Ranged | Shoot, alternate shot |
| Magic and abilities | Cast, alternate cast, special move |
| Defensive | Block, dodge, hit reaction |
| Other | Interact, death |

The default build selects nine common actions. Additional actions can be enabled as needed.

**Precise mode** generates four chronological poses per request in a regular 2×2 grid. Each batch uses the master image, action-specific motion phases, and, after the first batch, a continuity reference from the preceding pose. Accepted batches are retained in IndexedDB and assembled into a consistent atlas. The number of intended poses ranges from 8 to 16, depending on the action and frame density.

**Economy mode** generates a complete action sheet in one request. It is useful for lower-cost experimentation, though pose continuity and grid accuracy can be less reliable.

The frame inspector flags structural issues such as duplicate poses, empty cells, suspected opaque backgrounds, clipping, and large changes in locomotion silhouette height. These checks do not guarantee correct movement, identity consistency, or foot placement. Review generated animations before integrating them into a game.

**Generate all** fills missing identity fields, creates a master if necessary, and generates the remaining selected actions. Completed animations and compatible partial batches are reused. Generation can stop after the active request, but an in-flight request cannot be canceled or refunded through the studio.

### Preview and export

The preview supports panning, zoom, playback speed adjustment, frame scrubbing, and horizontal facing reversal. Facing reversal mirrors the artwork rather than generating another view; asymmetric equipment and handedness are mirrored too.

Animation event markers identify suggested hit, projectile-release, spell-release, ability, and interaction frames. These can be adjusted before export.

ZIP exports include:

- Transparent PNG sprite sheets for both facings and individual animation frames.
- JSON manifest v3 containing frame rectangles, nominal anchors, timing, loop settings, and zero-based event markers.
- Original source images, the character master, and project JSON.

Verify hitboxes, event timing, sprite anchors, root motion, and asymmetric equipment in the target engine. The exported metadata does not automatically implement game combat or movement logic.

## Storage and API costs

Character projects, animation batches, and concept history are stored locally in the browser using IndexedDB. Clearing browser data can remove projects; export important characters regularly. Showcase images and their revision metadata are stored separately on the server under `.sprite-foundry/showcase/`.

OpenAI API usage is billed separately from a ChatGPT subscription. Precise mode requires two to four image requests per action, while economy mode requires one. The studio displays the expected request count before generation and does not automatically retry failed paid requests. Costs depend on the configured model, output settings, and image input tokens. Consult the [OpenAI API documentation](https://developers.openai.com/api/docs) for current availability and pricing.

## Project structure

```text
src/
  app/
    api/
      concept/       Name and description generation
      generate/      Master and animation generation
      showcase/      Showcase generation and caching
  components/
    catalog.tsx      Palette and world selection
    studio.tsx       Main character workspace
    preview.tsx      Playback and frame inspection
  lib/
    catalog.ts       Palette and world definitions
    concepts.ts      Concept novelty checks
    image-server.ts  Server-side image API integration
    model.ts         Character and animation data models
    motion.ts        Pose phases and batch planning
    prompts.ts       Generation prompts
    references.ts    Internal art and motion references
    sprites.ts       Frame processing and ZIP export
    storage.ts       IndexedDB persistence
public/
  references/        Internal source and curated reference artwork
tests/               Automated tests
```

## Development

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the development server. |
| `pnpm test` | Run the Node.js unit tests. |
| `pnpm typecheck` | Check TypeScript types. |
| `pnpm lint` | Run ESLint. |
| `pnpm build` | Create a production build. |
| `pnpm start` | Serve a production build. |

The automated tests cover project and grid logic, reference selection, motion planning, catalog prompts, concept novelty, and animation event markers. Live API generation and visual animation quality require separate testing.

## Limitations and artwork rights

Sprite Foundry generates raster artwork rather than rigged skeletal animation or 3D models. AI-generated poses can be inconsistent, misaligned, or visually incorrect even when they pass structural validation. Text-history filtering reduces repeated concepts but cannot guarantee semantic uniqueness.

Original generated showcases are used in the studio rather than displaying the source game artwork as selectable examples. Internal reference artwork remains in the project for art direction. Third-party artwork is not claimed as original work; verify the applicable rights and permissions before redistributing references or using generated assets commercially.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the complete release history, changes, fixes, and migration notes. Each release is documented there and its version matches `package.json`.
