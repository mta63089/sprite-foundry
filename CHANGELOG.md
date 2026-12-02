# Changelog

Release history for [Sprite Foundry](README.md). Entries are ordered newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## v0.4.1

### Fixed

- Moved timestamp assignment for saved projects, generated animations, and imported sheets into write-time model helpers, removing direct clock calls from the React studio component without disabling the purity lint rule.
- Added regression tests for timestamp assignment and preservation of project and clip data.

### Changed

- Rewrote the README as a standalone setup and usage guide for new users and contributors.
- Moved the complete release history into `CHANGELOG.md` and linked it from the README.

## v0.4.0

### Added

- Eight color palettes and six detailed world designs with original three-character showcase generation.
- Persistent server-side showcase caching, optional automatic initialization, and individually revisable showcase prompts.
- Eight additional actions: heavy attack, alternate attack, shoot, alternate shot, alternate cast, special move, block, and dodge.
- Per-action motion instructions, selectable action sets, and editable gameplay event markers.
- Four-pose precise animation batches, explicit pose phases, continuity references, and resumable partial generation.
- Concept generation history and candidate novelty checks.

### Changed

- Reorganized character creation around palette selection, world design, and character identity.
- Made precise animation generation the default while retaining economy mode.
- Expanded structural frame validation and updated export metadata to manifest v3.
- Updated generation planning to include selected actions and remaining compatible batches.

### Fixed

- Name and description rerolls now request new candidates and filter repeated results.
- Improved recovery from partial animation generation failures by preserving accepted batches.

### Removed

- Source game artwork from the selectable studio gallery and built-in sample workflow; internal reference assets remain available for generation.

## v0.3.0

### Added

- A unified interactive character canvas with drag-to-pan, zoom, and visual style selection.
- Three visual style presets: Classic, Gilded, and Nocturne.
- AI-assisted name and description generation and consistent sparkle generation controls.
- Generate all workflow for completing missing character content and animations.
- Horizontal sprite mirroring and dual-facing export metadata.

### Changed

- Replaced the multi-direction generation workflow with a single canonical facing and reversible 2D preview.
- Moved technical sheet calibration and advanced settings out of the primary workflow.
- Reduced a complete eight-action character build from 65 image requests to nine, before optional text generation.

## v0.2.0

### Added

- Expanded the internal reference library to 18 distinct source sheets and 53 curated reference crops.
- Eleven character archetypes, automatic reference matching, and three style-adherence levels.
- Reference previews showing which artwork would accompany a generation request.
- Context-specific motion reference selection for mounted units.

### Changed

- Strengthened tactical pixel-art generation prompts and reference selection.
- Restricted mounted paladin motion references to relevant characters.

## v0.1.0

### Added

- Initial Next.js, React, TypeScript, Tailwind CSS, and pnpm application.
- Character master generation, image imports, and reference-guided animation generation.
- Eight actions and eight independently generated facing directions.
- Adjustable FPS, looping, frame inspection, and sprite sheet calibration.
- Batch generation, local project persistence, and PNG/JSON ZIP exports.
- An offline reference animation demo.

## Release maintenance

Add each release above the previous version and move applicable Unreleased entries into the new section. Keep the release version aligned with `package.json`. Record Added, Changed, Fixed, Removed, Deprecated, and Security entries as appropriate, including migration requirements when needed. Preserve previous releases and keep installation instructions in the [README](README.md) accurate for a fresh clone.
