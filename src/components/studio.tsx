"use client";
import {
  getPalette,
  getWorld,
  WORLDS,
  type Sample,
  type WorldId,
} from "@/lib/catalog";
import { appendHistory, type Concept, type ConceptMode } from "@/lib/concepts";
import {
  actionInfo,
  ACTIONS,
  CANONICAL_DIRECTION,
  canonicalClip,
  createClip,
  defaultGrid,
  enabledActions,
  frameCount,
  generationPlan,
  keyFor,
  missingName,
  newProject,
  touchProject,
  type Action,
  type Clip,
  type Project,
  type Settings,
} from "@/lib/model";
import {
  actionGroup,
  batchCount,
  motionFingerprint,
  remainingRequests,
  suggestedEvents,
} from "@/lib/motion";
import {
  assemblePoseBatches,
  exportProject,
  inspectPoseBatch,
  loadImage,
  readFileData,
  sliceClip,
} from "@/lib/sprites";
import { deleteProject, listProjects, saveProject } from "@/lib/storage";
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  FolderOpen,
  LoaderCircle,
  Plus,
  ScanLine,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Catalog from "./catalog";
import Preview from "./preview";
async function request<T>(endpoint: string, body: unknown): Promise<T> {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Request failed.");
  return d as T;
}
const groups = ["Basics", "Melee", "Ranged", "Magic", "Special"];
export default function Studio() {
  const [project, setProject] = useState<Project>(newProject),
    [library, setLibrary] = useState<Project[]>([]),
    [samples, setSamples] = useState<Sample[]>([]),
    [action, setAction] = useState<Action>("idle"),
    [flipped, setFlipped] = useState(false),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [dialog, setDialog] = useState<
      "projects" | "settings" | "all" | "sample" | null
    >(null),
    [revisionId, setRevisionId] = useState<WorldId>("iron"),
    [revision, setRevision] = useState(""),
    [exporting, setExporting] = useState(false),
    [stopRequested, setStopRequested] = useState(false),
    [previewVersion, setPreviewVersion] = useState(0),
    [showMoves, setShowMoves] = useState(false);
  const current = useRef(project),
    busyRef = useRef(false),
    stop = useRef(false),
    saveQueue = useRef<Promise<unknown>>(Promise.resolve()),
    masterInput = useRef<HTMLInputElement>(null),
    sheetInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let ignore = false;
    listProjects()
      .then((p) => {
        if (!ignore)
          setLibrary((old) => [
            ...old,
            ...p.filter(
              (item) =>
                !old.some((existing) => existing.id === item.id) &&
                item.id !== "sample",
            ),
          ]);
      })
      .catch(() => {
        if (!ignore)
          setNotice(
            "Browser storage unavailable. Export your work before closing.",
          );
      });
    fetch("/api/showcase", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("Could not load showcase");
        return r.json();
      })
      .then(async (d) => {
        if (ignore) return;
        const existing: Sample[] = d.samples ?? [];
        setSamples(existing);
        if (
          !d.configured ||
          !d.autoBuild ||
          busyRef.current ||
          existing.length === WORLDS.length
        )
          return;
        // Explicit server opt-in. Automatic setup is attempted once per browser; cached samples are reused across browsers.
        try {
          if (localStorage.getItem("sprite-foundry-showcase-autobuild-v1"))
            return;
          localStorage.setItem("sprite-foundry-showcase-autobuild-v1", "1");
        } catch {
          return;
        }
        busyRef.current = true;
        stop.current = false;
        setStopRequested(false);
        setBusy("Preparing original showcases");
        try {
          for (const w of WORLDS.filter(
            (w) => !existing.some((x) => x.id === w.id),
          )) {
            if (ignore || stop.current) break;
            setBusy(`Creating ${w.name} showcase`);
            const sample = await request<Sample>("/api/showcase", {
              id: w.id,
              revision: "",
              replace: false,
            });
            if (!ignore)
              setSamples((old) => [
                ...old.filter((x) => x.id !== sample.id),
                sample,
              ]);
          }
          if (!ignore) setNotice("Showcase progress saved on the server.");
        } catch (e) {
          if (!ignore) setError(e instanceof Error ? e.message : String(e));
        } finally {
          busyRef.current = false;
          if (!ignore) setBusy("");
        }
      })
      .catch(() => {
        if (!ignore) setNotice("Could not load the generated showcase.");
      });
    return () => {
      ignore = true;
    };
  }, []);
  function commit(p: Project) {
    const next = touchProject(p);
    current.current = next;
    setProject(next);
    setLibrary((old) => [next, ...old.filter((x) => x.id !== next.id)]);
    saveQueue.current = saveQueue.current
      .catch(() => {})
      .then(() => saveProject(next))
      .catch(() =>
        setNotice("Could not save locally. Export your work before closing."),
      );
  }
  function load(p: Project) {
    if (busyRef.current) return;
    p = {
      ...p,
      clips: Object.fromEntries(
        Object.entries(p.clips).filter(([, c]) => c.source !== "sample"),
      ),
    };
    current.current = p;
    setProject(p);
    setAction(ACTIONS.find((a) => canonicalClip(p, a.id))?.id ?? "idle");
    setFlipped(false);
    setPreviewVersion((v) => v + 1);
    setDialog(null);
    setError("");
    setNotice("");
  }
  function editSettings(patch: Partial<Settings>) {
    if (busyRef.current) return;
    const p = current.current;
    commit({ ...p, settings: { ...p.settings, ...patch } });
    if (
      p.master &&
      ["description", "world", "paletteId", "kind"].some((k) => k in patch)
    )
      setNotice(
        "Design changes apply to future artwork. Regenerate the master before animating a different design.",
      );
  }
  const s = project.settings,
    clip = canonicalClip(project, action),
    plan = generationPlan(project),
    selected = enabledActions(s),
    imageCount =
      plan.master +
      plan.actions.reduce(
        (sum, a) =>
          sum +
          (project.master ? remainingRequests(project, a) : batchCount(s, a)),
        0,
      ),
    disabled = !!busy || exporting;
  function start(label: string) {
    if (busyRef.current || exporting) return false;
    busyRef.current = true;
    stop.current = false;
    setStopRequested(false);
    setError("");
    setNotice("");
    setBusy(label);
    return true;
  }
  function finish() {
    busyRef.current = false;
    setBusy("");
  }
  function fail(e: unknown) {
    setError(e instanceof Error ? e.message : String(e));
  }
  async function concept(mode: ConceptMode) {
    const p = current.current,
      settings = p.settings,
      h = p.conceptHistory ?? { names: [], descriptions: [] };
    const result = await request<Concept>("/api/concept", {
      mode,
      name: missingName(settings) ? "" : settings.name,
      description: settings.description,
      world: getWorld(settings.world).id,
      worldNotes: settings.worldNotes ?? "",
      paletteId: getPalette(settings.paletteId).id,
      kind: settings.kind,
      names: h.names,
      descriptions: h.descriptions,
    });
    const name = mode === "description" ? settings.name : result.name,
      description = mode === "name" ? settings.description : result.description;
    commit({
      ...p,
      settings: {
        ...settings,
        name,
        description,
        ...(mode === "both"
          ? { kind: result.kind, archetype: "auto" as const }
          : {}),
      },
      conceptHistory: {
        names:
          mode === "description"
            ? h.names
            : appendHistory(appendHistory(h.names, settings.name), name),
        descriptions:
          mode === "name"
            ? h.descriptions
            : appendHistory(
                appendHistory(h.descriptions, settings.description),
                description,
              ),
      },
    });
  }
  async function generateText(mode: ConceptMode) {
    if (
      !start(mode === "name" ? "Finding a new name" : "Inventing a new concept")
    )
      return;
    try {
      await concept(mode);
      if (current.current.master && mode !== "name")
        setNotice(
          "New concept saved. Regenerate the character master to apply it to the artwork.",
        );
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function master() {
    const p = current.current;
    const { image } = await request<{
      image: string;
    }>("/api/generate", { type: "master", settings: p.settings });
    await loadImage(image);
    commit({ ...p, master: image, clips: {}, drafts: {} });
    await saveQueue.current;
    setPreviewVersion((v) => v + 1);
  }
  async function generateCharacter() {
    const p = current.current;
    if (!p.settings.description.trim()) {
      setError("Write or generate a character description first.");
      return;
    }
    if (
      p.master &&
      !window.confirm(
        "Generate a new master? Existing animations and drafts will be cleared only if the new master succeeds.",
      )
    )
      return;
    if (!start("Designing character")) return;
    try {
      await master();
      setNotice("Character ready. Choose an action to animate.");
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function generateClip(a: Action) {
    let p = current.current;
    if (!p.master) throw new Error("Generate or import a character first.");
    const settings = p.settings,
      info = actionInfo(a),
      count = frameCount(a, settings.density),
      fingerprint = motionFingerprint(p, a);
    let image: string,
      warnings: string[] = [];
    if (settings.animationMode === "single") {
      const r = await request<{
        image: string;
      }>("/api/generate", {
        type: "clip",
        settings,
        master: p.master,
        action: a,
        direction: CANONICAL_DIRECTION,
      });
      image = r.image;
    } else {
      const draft = p.drafts?.[a];
      const parts = draft?.fingerprint === fingerprint ? [...draft.parts] : [];
      const total = batchCount(settings, a);
      for (let i = parts.length; i < total; i++) {
        if (stop.current) return false;
        setBusy(`${info.label} · pose batch ${i + 1}/${total}`);
        const anchor = i
          ? (await inspectPoseBatch(parts[i - 1])).anchor
          : undefined;
        const r = await request<{
          image: string;
        }>("/api/generate", {
          type: "clip",
          settings,
          master: p.master,
          action: a,
          direction: CANONICAL_DIRECTION,
          part: i,
          anchor,
        });
        await inspectPoseBatch(r.image);
        parts.push(r.image);
        p = {
          ...current.current,
          drafts: {
            ...current.current.drafts,
            [a]: { fingerprint, parts: [...parts] },
          },
        };
        commit(p);
        await saveQueue.current;
      }
      const assembled = await assemblePoseBatches(parts);
      image = assembled.image;
      warnings = assembled.warnings;
    }
    p = current.current;
    const c = createClip({
      action: a,
      direction: CANONICAL_DIRECTION,
      image,
      grid: defaultGrid(count),
      fps: info.fps,
      loop: info.loop,
      source: "generated",
      pixels: settings.pixels,
      events: suggestedEvents(a, count),
      reviewWarnings: warnings.slice(),
    });
    const review = await sliceClip(c);
    warnings.push(...review.warnings);
    const drafts = { ...p.drafts };
    delete drafts[a];
    commit({
      ...p,
      drafts,
      clips: { ...p.clips, [keyFor(a, CANONICAL_DIRECTION)]: c },
    });
    await saveQueue.current;
    setPreviewVersion((v) => v + 1);
    if (warnings.length)
      setNotice(
        `${info.label} saved with frame warnings. Open Sheet & settings to inspect the result.`,
      );
    return true;
  }
  async function generateOne() {
    if (!project.master) {
      setError("Generate a character first.");
      return;
    }
    const cost = remainingRequests(project, action);
    if (
      !window.confirm(
        `${actionInfo(action).label}: ${cost} image request${cost === 1 ? "" : "s"}${project.drafts?.[action] ? " (resuming compatible saved batches)" : ""}. Continue?`,
      )
    )
      return;
    if (!start(`Animating ${actionInfo(action).label}`)) return;
    try {
      const done = await generateClip(action);
      if (!done) setNotice("Stopped. Completed batches are saved.");
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function generateAll() {
    if (!start("Starting selected actions")) return;
    setDialog(null);
    try {
      const p = current.current,
        hasDesc = !!p.settings.description.trim(),
        hasName = !missingName(p.settings);
      if (!hasDesc || !hasName) {
        setBusy("Creating concept");
        await concept(hasDesc ? "name" : hasName ? "description" : "both");
      }
      if (stop.current) return;
      if (!current.current.master) {
        setBusy("Designing master");
        await master();
      }
      for (const a of generationPlan(current.current).actions) {
        if (stop.current) break;
        setAction(a);
        if (!(await generateClip(a))) break;
      }
      setNotice(
        stop.current
          ? "Stopped. Completed batches are saved."
          : "Selected animations completed. Review frames and suggested event markers before export.",
      );
    } catch (e) {
      setError(
        `${e instanceof Error ? e.message : String(e)}. Completed batches are saved; Generate all resumes missing actions.`,
      );
    } finally {
      if (stop.current) setNotice("Stopped. Completed batches are saved.");
      finish();
    }
  }
  async function buildShowcase() {
    const missing = WORLDS.filter((w) => !samples.some((x) => x.id === w.id));
    if (
      !missing.length ||
      !window.confirm(
        `Create ${missing.length} original showcase images using ${missing.length} paid image requests? They will be cached on this server and reused.`,
      ) ||
      !start("Creating showcase")
    )
      return;
    try {
      for (const w of missing) {
        if (stop.current) break;
        setBusy(`Creating ${w.name} showcase`);
        const sample = await request<Sample>("/api/showcase", {
          id: w.id,
          revision: "",
          replace: false,
        });
        setSamples((old) => [...old.filter((x) => x.id !== sample.id), sample]);
      }
      setNotice("Showcase progress saved on the server.");
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function reviseShowcase() {
    if (
      !window.confirm(
        "Generate one new showcase image? The previous sample remains until the request succeeds.",
      ) ||
      !start("Revising showcase")
    )
      return;
    setDialog(null);
    try {
      const sample = await request<Sample>("/api/showcase", {
        id: revisionId,
        revision,
        replace: true,
      });
      setSamples((old) => [...old.filter((x) => x.id !== sample.id), sample]);
      if (getWorld(current.current.settings.world).id === revisionId)
        commit({
          ...current.current,
          settings: { ...current.current.settings, worldNotes: revision },
        });
      setNotice(
        "Showcase updated. Its revised art direction applies to future generations in this world.",
      );
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  function updateClip(c: Clip) {
    if (busyRef.current) return;
    const p = current.current;
    commit({ ...p, clips: { ...p.clips, [keyFor(c.action, c.direction)]: c } });
  }
  async function importImage(file: File | undefined, isMaster: boolean) {
    if (!file || disabled) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8000000
    ) {
      setError("Use PNG, JPEG or WebP under 8 MB.");
      return;
    }
    if (
      isMaster &&
      current.current.master &&
      !window.confirm("Replace master and clear existing clips?")
    )
      return;
    if (!start("Importing image")) return;
    try {
      const image = await readFileData(file);
      await loadImage(image);
      const p = current.current;
      if (isMaster) commit({ ...p, master: image, clips: {}, drafts: {} });
      else {
        const a = actionInfo(action),
          count = frameCount(action, p.settings.density);
        updateImported(
          { ...p },
          createClip({
            action,
            direction: CANONICAL_DIRECTION,
            image,
            grid: defaultGrid(count),
            fps: a.fps,
            loop: a.loop,
            source: "imported",
            pixels: p.settings.pixels,
            events: suggestedEvents(action, count),
          }),
        );
      }
      setPreviewVersion((v) => v + 1);
      setDialog(null);
      setNotice(
        isMaster
          ? "Character imported."
          : "Sheet imported. Adjust the grid in Sheet & settings.",
      );
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  function updateImported(p: Project, c: Clip) {
    const drafts = { ...p.drafts };
    delete drafts[c.action];
    commit({
      ...p,
      drafts,
      clips: { ...p.clips, [keyFor(c.action, c.direction)]: c },
    });
  }
  async function doExport() {
    if (disabled) return;
    setExporting(true);
    setError("");
    try {
      await exportProject(current.current);
      setNotice("Export prepared with both facings.");
    } catch (e) {
      fail(e);
    } finally {
      setExporting(false);
    }
  }
  function removeClip() {
    if (!clip || !window.confirm("Remove this animation?")) return;
    const p = current.current,
      clips = { ...p.clips },
      drafts = { ...p.drafts };
    delete clips[keyFor(action, "E")];
    delete clips[keyFor(action, "SE")];
    delete drafts[action];
    commit({ ...p, clips, drafts });
    setPreviewVersion((v) => v + 1);
  }
  function toggleAction(a: Action) {
    editSettings({
      selectedActions: selected.includes(a)
        ? selected.filter((x) => x !== a)
        : [...selected, a],
    });
  }
  const requestLabel = remainingRequests(project, action),
    compatibleDraft =
      project.drafts?.[action]?.fingerprint ===
      motionFingerprint(project, action);
  return (
    <main className='mx-auto min-h-screen max-w-360 px-5 pb-14 sm:px-9 lg:px-14'>
      <header className='flex flex-wrap items-center justify-between gap-3 py-6'>
        <div className='flex items-center gap-3'>
          <span className='flex size-10 items-center justify-center rounded-[14px] bg-ink text-[#e0d9ff]'>
            <ScanLine size={23} />
          </span>
          <span className='text-xl font-black tracking-[-.07em]'>
            spritefoundry<span className='text-[#8b79bd]'>.</span>
          </span>
        </div>
        <nav className='flex items-center gap-2'>
          <button
            className='subtle-button'
            disabled={disabled}
            onClick={() => setDialog("projects")}
          >
            <FolderOpen size={16} /> Projects
          </button>
          <button
            className='subtle-button'
            disabled={disabled}
            onClick={() => load(newProject())}
          >
            <Plus size={16} /> New
          </button>
          <button
            className='dark-button'
            disabled={
              disabled ||
              (!project.master && !Object.keys(project.clips).length)
            }
            onClick={doExport}
          >
            <ArrowDownToLine size={16} /> Export
          </button>
        </nav>
      </header>
      <div className='flex flex-wrap items-end justify-between gap-4 pt-6 pb-7'>
        <div>
          <p className='eyebrow'>Character atelier</p>
          <h1 className='mt-2 text-[clamp(2.6rem,6vw,4.6rem)] leading-none font-medium tracking-[-.075em]'>
            Make a character.
          </h1>
        </div>
        <button
          className='dark-button'
          disabled={disabled}
          onClick={() => setDialog("all")}
        >
          <Sparkles size={18} /> Generate all
        </button>
      </div>
      <Catalog
        settings={s}
        samples={samples}
        busy={disabled}
        onPalette={(paletteId) => editSettings({ paletteId, palette: "" })}
        onWorld={(world) =>
          editSettings({
            world,
            style: undefined,
            worldNotes: samples.find((x) => x.id === world)?.revision ?? "",
          })
        }
        onBuild={buildShowcase}
        onRevise={(id) => {
          setRevisionId(id);
          setRevision(samples.find((x) => x.id === id)?.revision ?? "");
          setDialog("sample");
        }}
      />
      <section className='relative mt-7 rounded-4xl bg-stage p-5 sm:p-8'>
        <div className='mb-4 flex justify-between'>
          <p className='eyebrow'>03 / Character & motion</p>
          <button
            className='subtle-button'
            disabled={disabled}
            onClick={() => setDialog("settings")}
          >
            <Settings2 size={16} /> Settings
          </button>
        </div>
        <div className='grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]'>
          <div className='space-y-5 pt-3'>
            <div>
              <label className='eyebrow' htmlFor='unit-name'>
                Name
              </label>
              <div className='mt-2 flex items-center gap-2'>
                <input
                  id='unit-name'
                  className='min-w-0 flex-1 bg-transparent text-3xl font-semibold tracking-tight outline-none'
                  value={s.name}
                  maxLength={100}
                  disabled={disabled}
                  onChange={(e) => editSettings({ name: e.target.value })}
                />
                <button
                  className='icon-button'
                  disabled={disabled}
                  aria-label='Generate another name'
                  title='Generate another name'
                  onClick={() => generateText("name")}
                >
                  <Sparkles size={19} />
                </button>
              </div>
            </div>
            <div>
              <div className='flex items-center justify-between'>
                <label className='eyebrow' htmlFor='unit-description'>
                  Visual concept
                </label>
                <button
                  className='icon-button'
                  disabled={disabled}
                  aria-label='Generate a different description'
                  title='Generate a different description'
                  onClick={() => generateText("description")}
                >
                  <Sparkles size={18} />
                </button>
              </div>
              <textarea
                id='unit-description'
                className='field min-h-36 resize-y bg-white/50 leading-relaxed'
                value={s.description}
                maxLength={2500}
                disabled={disabled}
                onChange={(e) => editSettings({ description: e.target.value })}
                placeholder='A weathered mercenary with a jagged sword, layered leather armor…'
              />
            </div>
            <div className='flex flex-wrap gap-2'>
              {(["human", "monster", "mounted", "creature"] as const).map(
                (k) => (
                  <button
                    key={k}
                    aria-pressed={s.kind === k}
                    disabled={disabled}
                    className={`rounded-full px-3 py-1.5 text-xs capitalize transition ${s.kind === k ? "bg-ink text-white" : "bg-white/65 hover:bg-white"}`}
                    onClick={() => editSettings({ kind: k, archetype: "auto" })}
                  >
                    {k}
                  </button>
                ),
              )}
            </div>
            <button
              className='dark-button w-full'
              disabled={disabled || !s.description.trim()}
              onClick={generateCharacter}
            >
              <Sparkles size={17} />
              {project.master ? "Regenerate character" : "Generate character"}
            </button>
            <button
              className='subtle-button'
              disabled={disabled}
              onClick={() => masterInput.current?.click()}
            >
              <Upload size={14} /> Import character
            </button>
          </div>
          <Preview
            key={`${project.id}-${action}-${previewVersion}`}
            clip={clip}
            master={project.master}
            masterPixels={s.pixels}
            flipped={flipped}
            onFlip={() => setFlipped((v) => !v)}
            onChange={updateClip}
            busy={disabled}
            name={s.name}
          />
        </div>
        <div className='mt-5 border-t border-ink/10 pt-5'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div>
              <p className='eyebrow'>04 / Motion library</p>
              <h2 className='mt-1 text-xl font-semibold tracking-tight'>
                Give it life.
              </h2>
            </div>
            <button
              className='subtle-button'
              onClick={() => setShowMoves((v) => !v)}
              aria-expanded={showMoves}
            >
              {selected.length} actions in build{" "}
              <ChevronDown
                size={15}
                className={showMoves ? "rotate-180" : ""}
              />
            </button>
          </div>
          {showMoves && (
            <div className='my-3 grid gap-4 rounded-xl bg-white/45 p-4 sm:grid-cols-2 lg:grid-cols-5'>
              {groups.map((g) => (
                <div key={g}>
                  <p className='eyebrow mb-2'>{g}</p>
                  {ACTIONS.filter((a) => actionGroup(a.id) === g).map((a) => (
                    <label className='mb-2 flex gap-2 text-xs' key={a.id}>
                      <input
                        type='checkbox'
                        checked={selected.includes(a.id)}
                        disabled={disabled}
                        onChange={() => toggleAction(a.id)}
                        className='accent-ink'
                      />
                      {a.label}
                    </label>
                  ))}
                </div>
              ))}
            </div>
          )}
          <div className='scrollbar mt-3 flex gap-2 overflow-x-auto pb-2'>
            {ACTIONS.filter(
              (a) =>
                selected.includes(a.id) ||
                canonicalClip(project, a.id) ||
                a.id === action,
            ).map((a) => (
              <button
                key={a.id}
                disabled={disabled}
                aria-pressed={action === a.id}
                onClick={() => setAction(a.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs transition ${action === a.id ? "bg-ink text-white" : "bg-white/70 hover:bg-white"}`}
              >
                {a.label}
                {canonicalClip(project, a.id) && <Check size={12} />}
              </button>
            ))}
          </div>
          <div className='mt-4 flex flex-wrap items-end gap-3'>
            <label className='min-w-48 flex-1'>
              <span className='eyebrow'>
                {actionInfo(action).label} direction (optional)
              </span>
              <input
                className='field mt-1'
                maxLength={1000}
                disabled={disabled}
                value={s.moveNotes?.[action] ?? ""}
                onChange={(e) =>
                  editSettings({
                    moveNotes: { ...s.moveNotes, [action]: e.target.value },
                  })
                }
                placeholder='e.g. low sweeping slash, two-handed windup…'
              />
            </label>
            <button
              className='dark-button'
              disabled={disabled || !project.master}
              onClick={generateOne}
            >
              <Sparkles size={16} />
              {compatibleDraft
                ? "Resume"
                : clip
                  ? "Regenerate"
                  : "Generate"} · {requestLabel} request
              {requestLabel === 1 ? "" : "s"}
            </button>
            <button
              className='icon-button'
              title='Import sprite sheet'
              aria-label='Import sprite sheet'
              disabled={disabled}
              onClick={() => sheetInput.current?.click()}
            >
              <Upload size={16} />
            </button>
            {project.drafts?.[action] && (
              <button
                className='subtle-button'
                disabled={disabled}
                onClick={() => {
                  if (
                    !window.confirm(
                      "Discard cached pose batches for this action? The completed animation, if any, will stay.",
                    )
                  )
                    return;
                  const p = current.current,
                    drafts = { ...p.drafts };
                  delete drafts[action];
                  commit({ ...p, drafts });
                }}
              >
                Discard draft
              </button>
            )}
            {clip && (
              <button
                className='icon-button'
                title='Remove animation'
                aria-label='Remove animation'
                disabled={disabled}
                onClick={removeClip}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </section>
      <input
        ref={masterInput}
        type='file'
        accept='image/png,image/jpeg,image/webp'
        hidden
        onChange={(e) => {
          void importImage(e.target.files?.[0], true);
          e.target.value = "";
        }}
      />
      <input
        ref={sheetInput}
        type='file'
        accept='image/png,image/jpeg,image/webp'
        hidden
        onChange={(e) => {
          void importImage(e.target.files?.[0], false);
          e.target.value = "";
        }}
      />
      {(busy || error || notice) && (
        <div
          className='mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm'
          role={error ? "alert" : "status"}
        >
          {busy && (
            <>
              <LoaderCircle size={17} className='animate-spin' />
              <span>{busy}</span>
              <button
                className='subtle-button ml-auto'
                disabled={stopRequested}
                onClick={() => {
                  stop.current = true;
                  setStopRequested(true);
                }}
              >
                {stopRequested
                  ? "Stopping after request"
                  : "Stop after request"}
              </button>
            </>
          )}
          {error && <span className='text-red-700'>{error}</span>}
          {notice && <span className='text-muted'>{notice}</span>}
        </div>
      )}
      {dialog && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-5 backdrop-blur-sm'
          onClick={() => setDialog(null)}
        >
          <section
            role='dialog'
            aria-modal='true'
            className='enter max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-paper p-6 shadow-xl'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='mb-5 flex items-center justify-between'>
              <h2 className='text-xl font-semibold tracking-tight'>
                {dialog === "projects"
                  ? "Your characters"
                  : dialog === "settings"
                    ? "Studio settings"
                    : dialog === "sample"
                      ? "Showcase art direction"
                      : "Generate selected actions"}
              </h2>
              <button
                className='icon-button'
                aria-label='Close'
                onClick={() => setDialog(null)}
              >
                <X size={20} />
              </button>
            </div>
            {dialog === "projects" && (
              <div className='space-y-2'>
                {library.length === 0 && (
                  <p className='text-sm text-muted'>No saved projects yet.</p>
                )}
                {library.map((p) => (
                  <div key={p.id} className='flex items-center gap-2'>
                    <button className='project-row' onClick={() => load(p)}>
                      {p.settings.name}
                      <span>{Object.keys(p.clips).length} clips</span>
                    </button>
                    <button
                      className='icon-button'
                      disabled={disabled}
                      aria-label={`Delete ${p.settings.name}`}
                      onClick={async () => {
                        if (!window.confirm(`Delete ${p.settings.name}?`))
                          return;
                        try {
                          await saveQueue.current;
                          await deleteProject(p.id);
                          setLibrary((old) => old.filter((x) => x.id !== p.id));
                          if (current.current.id === p.id) load(newProject());
                        } catch (e) {
                          fail(e);
                        }
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {dialog === "settings" && (
              <div className='space-y-4'>
                <label className='label'>
                  Animation quality strategy
                  <select
                    className='field mt-1'
                    value={s.animationMode ?? "precise"}
                    onChange={(e) =>
                      editSettings({
                        animationMode: e.target
                          .value as Settings["animationMode"],
                      })
                    }
                  >
                    <option value='precise'>
                      Precise · 4 poses per request (Sunburst)
                    </option>
                    <option value='single'>
                      Economy · one sheet per request
                    </option>
                  </select>
                </label>
                <label className='label'>
                  Frame density
                  <select
                    className='field mt-1'
                    value={s.density}
                    onChange={(e) =>
                      editSettings({
                        density: e.target.value as Settings["density"],
                      })
                    }
                  >
                    <option value='standard'>8 frames</option>
                    <option value='fluid'>
                      8–16 frames depending on action
                    </option>
                  </select>
                </label>
                <label className='label'>
                  Export cell size
                  <select
                    className='field mt-1'
                    value={s.pixels}
                    onChange={(e) =>
                      editSettings({
                        pixels: Number(e.target.value) as Settings["pixels"],
                      })
                    }
                  >
                    {[64, 96, 128, 192].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className='label'>
                  Image quality (master / economy)
                  <select
                    className='field mt-1'
                    value={s.quality}
                    onChange={(e) =>
                      editSettings({
                        quality: e.target.value as Settings["quality"],
                      })
                    }
                  >
                    {["low", "medium", "high"].map((q) => (
                      <option key={q}>{q}</option>
                    ))}
                  </select>
                </label>
                <p className='text-xs text-muted'>
                  Precise mode uses high image quality and continuity
                  references. Existing clips are not changed by settings;
                  regenerate them if needed.
                </p>
              </div>
            )}
            {dialog === "sample" && (
              <div className='space-y-4'>
                <p className='text-sm text-muted'>
                  {getWorld(revisionId).name} · original three-character
                  showcase. One paid image request; cached after success.
                </p>
                <textarea
                  className='field min-h-28'
                  maxLength={1500}
                  value={revision}
                  onChange={(e) => setRevision(e.target.value)}
                  placeholder='What should change about the sample?'
                />
                <button className='dark-button w-full' onClick={reviseShowcase}>
                  <Sparkles size={16} /> Generate showcase
                </button>
              </div>
            )}
            {dialog === "all" && (
              <div className='space-y-4'>
                <p className='text-sm'>
                  {plan.text} text request · {imageCount} image requests ·{" "}
                  {plan.actions.length} missing actions. Existing compatible
                  batches and completed animations will be reused. Samples are
                  not included in this build.
                </p>
                {!project.master && Object.keys(project.clips).length > 0 && (
                  <p className='text-sm text-amber-800'>
                    Creating a new master will replace existing imported clips
                    after the master succeeds.
                  </p>
                )}
                <p className='text-xs text-muted'>
                  Generation costs vary by model, image size and input reference
                  tokens. No automatic paid retries. Stop after any request.
                </p>
                <div className='flex flex-wrap gap-2'>
                  {plan.actions.map((a) => (
                    <span
                      key={a}
                      className='rounded-full bg-stage px-3 py-1 text-xs'
                    >
                      {actionInfo(a).label}
                    </span>
                  ))}
                </div>
                <button
                  className='dark-button w-full'
                  disabled={!plan.text && !imageCount}
                  onClick={generateAll}
                >
                  <Sparkles size={16} /> Start generation
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
