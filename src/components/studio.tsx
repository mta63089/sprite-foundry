"use client";
import {
  ACTIONS,
  CANONICAL_DIRECTION,
  actionInfo,
  canonicalClip,
  defaultGrid,
  frameCount,
  generationPlan,
  keyFor,
  missingName,
  newProject,
  sampleProject,
  type Action,
  type Clip,
  type Project,
  type Settings,
} from "@/lib/model";
import { exportProject, loadImage, readFileData } from "@/lib/sprites";
import { deleteProject, listProjects, saveProject } from "@/lib/storage";
import { STYLES, getStyle, type StyleId } from "@/lib/styles";
import {
  ArrowDownToLine,
  ArrowUpRight,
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
import Preview from "./preview";

type ConceptMode = "name" | "description" | "both";
async function request<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data as T;
}
const makeProject = () => {
  const p = newProject();
  return { ...p, settings: { ...p.settings, style: "classic" as const } };
};
export default function Studio() {
  const [project, setProject] = useState<Project>(makeProject);
  const [library, setLibrary] = useState<Project[]>([]);
  const [action, setAction] = useState<Action>("idle");
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"projects" | "settings" | "all" | null>(
    null,
  );
  const [exporting, setExporting] = useState(false);
  const [stopRequested, setStopRequested] = useState(false);
  const [dropOver, setDropOver] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const current = useRef(project);
  const busyRef = useRef(false);
  const stop = useRef(false);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const masterInput = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let ignore = false;
    listProjects()
      .then((p) => {
        if (!ignore)
          setLibrary((old) => [
            ...old,
            ...p.filter(
              (item) => !old.some((existing) => existing.id === item.id),
            ),
          ]);
      })
      .catch(() => {
        if (!ignore)
          setNotice(
            "Browser storage is unavailable. Export your work before closing.",
          );
      });
    return () => {
      ignore = true;
    };
  }, []);
  function commit(p: Project) {
    const next = { ...p, updated: Date.now() };
    current.current = next;
    setProject(next);
    if (next.id !== "sample") {
      setLibrary((old) => [next, ...old.filter((x) => x.id !== next.id)]);
      saveQueue.current = saveQueue.current
        .catch(() => {})
        .then(() => saveProject(next))
        .catch(() =>
          setNotice("Could not save locally. Export your work before closing."),
        );
    }
  }
  function load(p: Project) {
    if (busyRef.current) return;
    current.current = p;
    setProject(p);
    setAction(ACTIONS.find((a) => canonicalClip(p, a.id))?.id ?? "idle");
    setFlipped(false);
    setPreviewVersion((v) => v + 1);
    setDialog(null);
    setError("");
    setNotice("");
  }
  function create() {
    if (busyRef.current) return;
    load(makeProject());
  }
  function editable() {
    const p = current.current;
    return p.id === "sample" ? { ...p, id: crypto.randomUUID() } : p;
  }
  function editSettings(patch: Partial<Settings>) {
    if (busyRef.current) return;
    const p = editable();
    commit({ ...p, settings: { ...p.settings, ...patch } });
  }
  const s = project.settings,
    style = getStyle(s.style),
    clip = canonicalClip(project, action),
    plan = generationPlan(project),
    clipCount = ACTIONS.filter((a) => canonicalClip(project, a.id)).length;
  const disabled = !!busy || exporting;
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
    const p = editable(),
      settings = p.settings;
    const result = await request<
      Pick<Settings, "name" | "description" | "kind">
    >("/api/concept", {
      mode,
      name: missingName(settings) ? "" : settings.name,
      description: settings.description,
      style: getStyle(settings.style).id,
      kind: settings.kind,
    });
    commit({
      ...p,
      settings: {
        ...settings,
        ...(mode !== "description" ? { name: result.name } : {}),
        ...(mode !== "name"
          ? {
              description: result.description,
              kind: result.kind,
              archetype: "auto" as const,
            }
          : {}),
      },
    });
  }
  async function generateText(mode: ConceptMode) {
    if (
      !start(
        mode === "name" ? "Naming your character" : "Writing character concept",
      )
    )
      return;
    try {
      await concept(mode);
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function master() {
    const p = editable();
    const { image } = await request<{ image: string }>("/api/generate", {
      type: "master",
      settings: p.settings,
    });
    commit({ ...p, master: image, clips: {} });
    setPreviewVersion((v) => v + 1);
  }
  async function generateCharacter() {
    const p = current.current;
    if (!p.settings.description.trim()) {
      setError("Add a description or use the generate icon beside it.");
      return;
    }
    if (
      Object.keys(p.clips).length &&
      !window.confirm(
        "Create a new character master? Existing animation sheets will be replaced only after the new master succeeds.",
      )
    )
      return;
    if (!start("Designing your character")) return;
    try {
      await master();
      setNotice("Character ready. Pick an animation to bring it to life.");
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function generateClip(a: Action) {
    const p = editable();
    if (!p.master) throw new Error("Create or import a character first.");
    const { image } = await request<{ image: string }>("/api/generate", {
      type: "clip",
      settings: p.settings,
      master: p.master,
      action: a,
      direction: CANONICAL_DIRECTION,
    });
    const info = actionInfo(a);
    const c: Clip = {
      action: a,
      direction: CANONICAL_DIRECTION,
      image,
      grid: defaultGrid(frameCount(a, p.settings.density)),
      fps: info.fps,
      loop: info.loop,
      source: "generated",
      pixels: p.settings.pixels,
      updated: Date.now(),
    };
    commit({
      ...p,
      clips: { ...p.clips, [keyFor(a, CANONICAL_DIRECTION)]: c },
    });
    setPreviewVersion((v) => v + 1);
  }
  async function generateOne() {
    if (!start(`Animating ${actionInfo(action).label.toLowerCase()}`)) return;
    try {
      await generateClip(action);
      setNotice("Animation saved.");
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
  }
  async function generateAll() {
    if (!start("Starting character build")) return;
    setDialog(null);
    try {
      const initial = current.current,
        hasDescription = !!initial.settings.description.trim(),
        hasName = !missingName(initial.settings);
      if (!hasName || !hasDescription) {
        setBusy("Creating character concept");
        await concept(
          hasDescription ? "name" : hasName ? "description" : "both",
        );
      }
      if (stop.current) return;
      if (!current.current.master) {
        setBusy("Designing character master");
        await master();
      }
      const pending = generationPlan(current.current).actions;
      for (const [i, a] of pending.entries()) {
        if (stop.current) break;
        setBusy(
          `Animating ${actionInfo(a).label.toLowerCase()} · ${i + 1}/${pending.length}`,
        );
        setAction(a);
        await generateClip(a);
      }
      setNotice(
        stop.current
          ? "Stopped. Completed work is saved."
          : "Character and all animations are ready.",
      );
    } catch (e) {
      setError(
        `${e instanceof Error ? e.message : String(e)} Completed work is saved; Generate all resumes missing items.`,
      );
    } finally {
      if (stop.current) setNotice("Stopped. Completed work is saved.");
      finish();
    }
  }
  function updateClip(c: Clip) {
    if (busyRef.current) return;
    const p = editable();
    commit({ ...p, clips: { ...p.clips, [keyFor(c.action, c.direction)]: c } });
  }
  async function importImage(file: File | undefined, isMaster: boolean) {
    if (!file || disabled) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8_000_000
    ) {
      setError("Use PNG, JPEG or WebP under 8 MB.");
      return;
    }
    if (
      isMaster &&
      Object.keys(current.current.clips).length &&
      !window.confirm("Replace master and clear existing clips?")
    )
      return;
    if (!start("Importing image")) return;
    try {
      const image = await readFileData(file);
      await loadImage(image);
      const p = editable();
      if (isMaster) commit({ ...p, master: image, clips: {} });
      else {
        const a = actionInfo(action);
        const c: Clip = {
          action,
          direction: CANONICAL_DIRECTION,
          image,
          grid: defaultGrid(frameCount(action, p.settings.density)),
          fps: a.fps,
          loop: a.loop,
          source: "imported",
          pixels: p.settings.pixels,
          updated: Date.now(),
        };
        commit({
          ...p,
          clips: { ...p.clips, [keyFor(action, CANONICAL_DIRECTION)]: c },
        });
      }
      setPreviewVersion((v) => v + 1);
      setDialog(null);
      setNotice(
        isMaster
          ? "Character imported."
          : "Sheet imported. Open Sheet & settings to adjust the grid.",
      );
    } catch (e) {
      fail(e);
    } finally {
      finish();
    }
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
  function chooseStyle(id: StyleId) {
    editSettings({ style: id, styleStrictness: "strict", references: true });
  }
  function removeClip() {
    const c = canonicalClip(current.current, action);
    if (!c || !window.confirm("Remove this animation?")) return;
    const p = editable(),
      clips = { ...p.clips };
    delete clips[keyFor(action, "E")];
    delete clips[keyFor(action, "SE")];
    commit({ ...p, clips });
    setPreviewVersion((v) => v + 1);
    setDialog(null);
  }
  return (
    <main className='mx-auto min-h-screen max-w-380 px-5 pb-10 sm:px-9 lg:px-12'>
      <header className='flex flex-wrap items-center justify-between gap-4 py-6 sm:py-8'>
        <div className='flex items-center gap-3'>
          <span className='flex size-10 items-center justify-center rounded-[14px] bg-ink text-[#e0d9ff]'>
            <ScanLine size={24} strokeWidth={2.5} />
          </span>
          <span className='text-[21px] font-black tracking-[-.07em]'>
            spritefoundry<span className='text-[#8b79bd]'>.</span>
          </span>
        </div>
        <nav className='flex items-center gap-2'>
          <button
            className='subtle-button'
            disabled={disabled}
            onClick={() => setDialog("projects")}
          >
            <FolderOpen size={16} />
            <span className='hidden sm:inline'>Projects</span>
          </button>
          <button
            className='subtle-button'
            disabled={disabled}
            onClick={create}
          >
            <Plus size={16} />
            <span className='hidden sm:inline'>New</span>
          </button>
          <button
            className='dark-button'
            disabled={
              disabled ||
              (!Object.keys(project.clips).length && !project.master)
            }
            onClick={doExport}
          >
            {exporting ? (
              <LoaderCircle className='animate-spin' size={16} />
            ) : (
              <ArrowDownToLine size={16} />
            )}{" "}
            Export
          </button>
        </nav>
      </header>
      <div className='flex flex-wrap items-end justify-between gap-4 pt-4 pb-7 sm:pt-8'>
        <div>
          <p className='eyebrow mb-2'>Character studio / 01</p>
          <h1 className='text-[clamp(2.6rem,6vw,5rem)] leading-[.92] font-medium tracking-[-.085em]'>
            Make a character<span className='text-[#9382bf]'>.</span>
          </h1>
        </div>
        <button
          className='subtle-button'
          aria-label='Advanced settings'
          disabled={disabled}
          onClick={() => setDialog("settings")}
        >
          <Settings2 size={17} /> Settings
        </button>
      </div>
      <section
        className={`relative rounded-[2rem] bg-stage p-5 transition-shadow duration-300 sm:p-8 ${dropOver ? "ring-2 ring-[#a495d1] ring-offset-4" : ""}`}
        onDragOver={(e) => {
          if (
            !disabled &&
            e.dataTransfer.types.includes("application/x-sprite-style")
          ) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            setDropOver(true);
          }
        }}
        onDragLeave={(e) => {
          if (
            !(e.relatedTarget instanceof Node) ||
            !e.currentTarget.contains(e.relatedTarget)
          )
            setDropOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDropOver(false);
          const value = e.dataTransfer.getData("application/x-sprite-style");
          if (!disabled && STYLES.some((x) => x.id === value))
            chooseStyle(value as StyleId);
        }}
      >
        <div className='grid items-start gap-8 lg:grid-cols-[168px_minmax(0,1fr)_minmax(235px,285px)] lg:gap-6 xl:gap-10'>
          <aside className='min-w-0'>
            <p className='eyebrow mb-3'>01 / Art direction</p>
            <h2 className='mb-4 text-base font-semibold tracking-tight'>
              Find your style
            </h2>
            <div className='grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3'>
              {STYLES.map((p) => (
                <button
                  key={p.id}
                  draggable={!disabled}
                  disabled={disabled}
                  aria-pressed={style.id === p.id}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-sprite-style", p.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => chooseStyle(p.id)}
                  className={`group relative overflow-hidden rounded-2xl p-2 text-left transition-all duration-300 hover:-translate-y-1 ${style.id === p.id ? "bg-white/80 shadow-sm ring-1 ring-ink/25" : "bg-white/25 hover:bg-white/60"}`}
                >
                  <div
                    className='relative flex h-20 items-center justify-center rounded-xl lg:h-24'
                    style={{ backgroundColor: p.color }}
                  >
                    <img
                      draggable={false}
                      src={p.image}
                      alt=''
                      className='pixel h-16 max-w-full object-contain transition-transform duration-300 group-hover:scale-110 lg:h-20'
                    />
                    {style.id === p.id && (
                      <span className='absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-white'>
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <span className='mt-2 block text-[12px] font-semibold'>
                    {p.name}
                  </span>
                  <span className='hidden text-[10px] text-muted sm:block'>
                    {p.caption}
                  </span>
                </button>
              ))}
            </div>
            <p className='mt-3 hidden text-[10px] leading-relaxed text-muted lg:block'>
              Select or drag a style onto the canvas. Samples from your
              reference pack.
            </p>
          </aside>
          <div className='min-w-0'>
            <Preview
              key={`${previewVersion}-${action}`}
              clip={clip}
              master={project.master}
              sampleImage={style.image}
              flipped={flipped}
              onFlip={() => setFlipped((v) => !v)}
              onChange={updateClip}
              busy={disabled}
              name={s.name}
            />
            <div className='mt-5 flex flex-wrap justify-center gap-1.5'>
              {ACTIONS.map((a) => (
                <button
                  key={a.id}
                  aria-pressed={action === a.id}
                  onClick={() => setAction(a.id)}
                  disabled={disabled}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold transition-colors ${action === a.id ? "bg-ink text-white" : "bg-white/35 text-muted hover:bg-white hover:text-ink"}`}
                >
                  {canonicalClip(project, a.id) && (
                    <span
                      className={`size-1.5 rounded-full ${action === a.id ? "bg-[#d8ceff]" : "bg-[#789b78]"}`}
                    />
                  )}{" "}
                  {a.label}
                </button>
              ))}
            </div>
            <button
              className='mx-auto mt-3 flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-white/60'
              disabled={disabled || !project.master || !s.description.trim()}
              onClick={generateOne}
            >
              <Sparkles size={15} />
              {clip ? "Regenerate" : "Generate"}{" "}
              {actionInfo(action).label.toLowerCase()}
            </button>
          </div>
          <aside className='min-w-0 pt-0 lg:pt-1'>
            <p className='eyebrow mb-3'>02 / Identity</p>
            <div className='flex items-center justify-between gap-2'>
              <label className='text-xs text-muted' htmlFor='character-name'>
                Name
              </label>
              <button
                className='icon-button'
                title='Generate name'
                aria-label='Generate name'
                disabled={disabled}
                onClick={() => generateText("name")}
              >
                <Sparkles size={17} />
              </button>
            </div>
            <input
              id='character-name'
              className='w-full border-b border-ink/15 bg-transparent pb-3 text-2xl font-semibold tracking-[-.045em] outline-none placeholder:text-ink/35 focus:border-ink'
              placeholder='Untitled character'
              maxLength={100}
              disabled={disabled}
              value={missingName(s) ? "" : s.name}
              onChange={(e) => editSettings({ name: e.target.value })}
            />
            <div className='mt-7 flex items-center justify-between'>
              <label htmlFor='description' className='text-xs text-muted'>
                Description
              </label>
              <button
                className='icon-button'
                title='Generate description'
                aria-label='Generate description'
                disabled={disabled}
                onClick={() => generateText("description")}
              >
                <Sparkles size={17} />
              </button>
            </div>
            <textarea
              id='description'
              className='min-h-40 w-full resize-y rounded-2xl bg-white/45 p-3.5 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted/70 focus:bg-white/80'
              placeholder='A wandering knight, a forest creature, a battle-worn mage…'
              maxLength={2500}
              disabled={disabled}
              value={s.description}
              onChange={(e) => editSettings({ description: e.target.value })}
            />
            <div className='mt-4 flex flex-wrap gap-1.5'>
              {(["human", "monster", "creature", "mounted"] as const).map(
                (kind) => (
                  <button
                    key={kind}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-medium capitalize ${s.kind === kind ? "bg-white text-ink ring-1 ring-ink/20" : "text-muted hover:bg-white/60"}`}
                    aria-pressed={s.kind === kind}
                    disabled={disabled}
                    onClick={() => editSettings({ kind, archetype: "auto" })}
                  >
                    {kind === "human" ? "Humanoid" : kind}
                  </button>
                ),
              )}
            </div>
            <div className='mt-7 space-y-2'>
              <button
                className='dark-button w-full py-3.5'
                disabled={disabled || !s.description.trim()}
                onClick={generateCharacter}
              >
                <Sparkles size={17} />
                {project.master ? "Regenerate character" : "Generate character"}
              </button>
              <button
                className='flex w-full items-center justify-center gap-2 rounded-full bg-white/75 px-4 py-3 text-sm font-semibold transition-colors hover:bg-white'
                disabled={
                  disabled ||
                  (!plan.text && !plan.master && !plan.actions.length)
                }
                onClick={() => setDialog("all")}
              >
                <Sparkles size={16} /> Generate all <ArrowUpRight size={15} />
              </button>
              <p className='pt-1 text-center text-[10px] leading-relaxed text-muted'>
                {clipCount}/8 animations · both facings included
              </p>
            </div>
          </aside>
        </div>
        {busy && (
          <div
            className='mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white/70 px-4 py-3 text-xs'
            role='status'
          >
            <LoaderCircle size={17} className='animate-spin' />
            <span className='flex-1 font-medium'>{busy}</span>
            <button
              className='subtle-button text-[11px]'
              disabled={stopRequested}
              onClick={() => {
                stop.current = true;
                setStopRequested(true);
              }}
            >
              {stopRequested ? "Stopping after request…" : "Stop after request"}
            </button>
          </div>
        )}
      </section>
      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`mt-4 text-sm ${error ? "text-red-700" : "text-muted"}`}
        >
          {error || notice}
        </p>
      )}
      <footer className='flex flex-wrap items-center justify-between gap-2 pt-5 text-[11px] text-muted'>
        <span>Made for pixels. Built for movement.</span>
        <span>Local workspace · PNG + JSON export</span>
      </footer>
      <input
        ref={masterInput}
        type='file'
        hidden
        accept='image/png,image/jpeg,image/webp'
        onChange={(e) => {
          void importImage(e.target.files?.[0], true);
          e.target.value = "";
        }}
      />
      <input
        ref={sheetInput}
        type='file'
        hidden
        accept='image/png,image/jpeg,image/webp'
        onChange={(e) => {
          void importImage(e.target.files?.[0], false);
          e.target.value = "";
        }}
      />
      {dialog && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-sm'
          onClick={() => setDialog(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setDialog(null);
          }}
        >
          <section
            className='enter max-h-[90dvh] w-full max-w-md overflow-auto rounded-3xl bg-paper p-6 shadow-xl'
            role='dialog'
            aria-modal='true'
            aria-label={dialog === "all" ? "Generate all" : dialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className='mb-5 flex items-center justify-between'>
              <h2 className='text-2xl font-semibold tracking-tight'>
                {dialog === "projects"
                  ? "Your projects"
                  : dialog === "settings"
                    ? "Studio settings"
                    : "Generate all"}
              </h2>
              <button
                className='icon-button'
                aria-label='Close'
                onClick={() => setDialog(null)}
              >
                <X size={20} />
              </button>
            </div>
            {dialog === "all" && (
              <>
                <p className='text-sm leading-relaxed text-muted'>
                  Complete the missing parts of this character.{" "}
                  {plan.master && clipCount
                    ? "A new master will replace the existing demo or imported clips after it succeeds."
                    : "Existing artwork and animations will be retained."}{" "}
                  Each image is a separate paid API request.
                </p>
                <div className='my-5 space-y-2 rounded-2xl bg-stage p-4 text-sm'>
                  <div className='flex justify-between'>
                    <span>Character concept</span>
                    <strong>
                      {plan.text} text{" "}
                      {plan.text === 1 ? "request" : "requests"}
                    </strong>
                  </div>
                  <div className='flex justify-between'>
                    <span>Character master</span>
                    <strong>{plan.master}</strong>
                  </div>
                  <div className='flex justify-between'>
                    <span>Animations</span>
                    <strong>{plan.actions.length}</strong>
                  </div>
                  <div className='border-t border-ink/10 pt-3 text-lg font-semibold'>
                    Up to {plan.master + plan.actions.length} image requests
                  </div>
                  <p className='text-xs text-muted'>
                    {plan.master
                      ? "Includes all eight actions after a new master. "
                      : " "}
                    Both facings use the same artwork. No automatic retries.
                  </p>
                </div>
                <button
                  className='dark-button w-full'
                  disabled={disabled}
                  onClick={generateAll}
                >
                  <Sparkles size={17} /> Start generation
                </button>
              </>
            )}
            {dialog === "projects" && (
              <div className='space-y-2'>
                <button className='dark-button mb-2 w-full' onClick={create}>
                  <Plus size={16} /> New character
                </button>
                <button
                  className='project-row'
                  onClick={() => load(sampleProject())}
                >
                  <span>Royal lancer · animation demo</span>
                  <ArrowUpRight size={15} />
                </button>
                {library.map((p) => (
                  <div className='flex gap-1' key={p.id}>
                    <button
                      className='project-row flex-1'
                      onClick={() => load(p)}
                    >
                      <span className='truncate'>
                        {p.settings.name || "Untitled character"}
                      </span>
                      <span className='shrink-0 text-[10px] text-muted'>
                        {ACTIONS.filter((a) => canonicalClip(p, a.id)).length}{" "}
                        clips
                      </span>
                    </button>
                    <button
                      className='icon-button'
                      aria-label={`Delete ${p.settings.name}`}
                      onClick={async () => {
                        if (!window.confirm("Delete this local project?"))
                          return;
                        try {
                          await saveQueue.current;
                          await deleteProject(p.id);
                          setLibrary((old) => old.filter((x) => x.id !== p.id));
                          if (current.current.id === p.id) create();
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
              <div className='space-y-4 text-sm'>
                <label className='label'>
                  Output resolution
                  <select
                    className='field mt-1'
                    value={s.pixels}
                    onChange={(e) =>
                      editSettings({
                        pixels: +e.target.value as Settings["pixels"],
                      })
                    }
                  >
                    {[64, 96, 128, 192].map((x) => (
                      <option key={x} value={x}>
                        {x} × {x}
                      </option>
                    ))}
                  </select>
                </label>
                <label className='label'>
                  Render quality
                  <select
                    className='field mt-1'
                    value={s.quality}
                    onChange={(e) =>
                      editSettings({
                        quality: e.target.value as Settings["quality"],
                      })
                    }
                  >
                    <option value='low'>Draft</option>
                    <option value='medium'>Balanced</option>
                    <option value='high'>High</option>
                  </select>
                </label>
                <label className='label'>
                  Frame count
                  <select
                    className='field mt-1'
                    value={s.density}
                    onChange={(e) =>
                      editSettings({
                        density: e.target.value as Settings["density"],
                      })
                    }
                  >
                    <option value='fluid'>Fluid · 8–16 frames</option>
                    <option value='standard'>Standard · 8 frames</option>
                  </select>
                </label>
                <label className='label'>
                  Palette (optional)
                  <input
                    className='field mt-1'
                    maxLength={300}
                    value={s.palette}
                    onChange={(e) => editSettings({ palette: e.target.value })}
                    placeholder='Colors and materials'
                  />
                </label>
                <details>
                  <summary className='flex cursor-pointer items-center gap-2 text-xs font-semibold'>
                    Asset management <ChevronDown size={14} />
                  </summary>
                  <div className='mt-3 flex flex-wrap gap-2'>
                    <button
                      className='subtle-button'
                      onClick={() => masterInput.current?.click()}
                    >
                      <Upload size={15} /> Import master
                    </button>
                    <button
                      className='subtle-button'
                      onClick={() => sheetInput.current?.click()}
                    >
                      <Upload size={15} /> Import {action}
                    </button>
                    {clip && (
                      <button className='subtle-button' onClick={removeClip}>
                        <Trash2 size={15} /> Remove {action}
                      </button>
                    )}
                  </div>
                </details>
                <p className='text-xs leading-relaxed text-muted'>
                  Styles and settings apply to future generation. To change an
                  existing character, regenerate its master. A left-facing
                  sprite is always a horizontal mirror; asymmetric equipment
                  will also be mirrored.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
