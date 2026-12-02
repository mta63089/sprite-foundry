"use client";
import { type Clip, type Grid, validateGrid } from "@/lib/model";
import {
  atlas,
  download,
  fileName,
  loadImage,
  pngBlob,
  sliceClip,
} from "@/lib/sprites";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
type Props = {
  clip?: Clip;
  master: string | null;
  masterPixels: number;
  flipped: boolean;
  onFlip: () => void;
  onChange: (c: Clip) => void;
  busy: boolean;
  name: string;
};
export default function Preview({
  clip,
  master,
  masterPixels,
  flipped,
  onFlip,
  onChange,
  busy,
  name,
}: Props) {
  const [result, setResult] = useState<{
    image: string;
    grid: Grid;
    pixels: number;
    frames: HTMLCanvasElement[];
    warnings: string[];
  } | null>(null);
  const [error, setError] = useState("");
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  const image = clip?.image,
    grid = clip?.grid,
    pixels = clip?.pixels,
    source = clip?.source,
    reviewWarnings = clip?.reviewWarnings,
    action = clip?.action;
  useEffect(() => {
    if (!image || !grid || !pixels || !source) return;
    let canceled = false;
    sliceClip({ image, grid, pixels, source, reviewWarnings, action } as Clip)
      .then((r) => {
        if (!canceled) {
          setResult({ ...r, image, grid, pixels });
          setError("");
        }
      })
      .catch((e) => {
        if (!canceled) {
          setResult(null);
          setError(String(e));
        }
      });
    return () => {
      canceled = true;
    };
  }, [image, grid, pixels, source, reviewWarnings, action]);
  const frames =
    result &&
    result.image === image &&
    result.grid === grid &&
    result.pixels === pixels
      ? result.frames
      : undefined;
  const count = frames?.length ?? 0,
    current = Math.min(frame, Math.max(0, count - 1)),
    fps = clip?.fps ?? 12,
    loop = clip?.loop ?? true;
  const running = playing && (loop || current < count - 1);
  useEffect(() => {
    if (!running || count < 2) return;
    const id = window.setInterval(
      () =>
        setFrame((f) => (loop ? (f + 1) % count : Math.min(f + 1, count - 1))),
      1000 / fps,
    );
    return () => window.clearInterval(id);
  }, [running, count, fps, loop]);
  useEffect(() => {
    const c = canvas.current,
      f = frames?.[current];
    if (!c || !f) return;
    c.width = f.width;
    c.height = f.height;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f, 0, 0);
    }
  }, [frames, current]);
  function changeGrid(next: Partial<Grid>) {
    if (!clip) return;
    const g = { ...clip.grid, ...next };
    g.count = Math.min(g.count, g.cols * g.rows, 64);
    if (validateGrid(g)) onChange({ ...clip, grid: g });
  }
  async function downloadSheet() {
    if (!frames) return;
    try {
      download(
        await pngBlob(atlas(frames)),
        `${fileName(name)}-${clip?.action ?? "sprite"}-source.png`,
      );
    } catch (e) {
      setError(String(e));
    }
  }
  useEffect(() => {
    if (!master || clip) return;
    let canceled = false;
    loadImage(master)
      .then((img) => {
        const c = canvas.current;
        if (!c || canceled) return;
        c.width = masterPixels;
        c.height = masterPixels;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        const ratio = Math.min(
            masterPixels / img.naturalWidth,
            masterPixels / img.naturalHeight,
          ),
          w = Math.round(img.naturalWidth * ratio),
          h = Math.round(img.naturalHeight * ratio);
        ctx.drawImage(
          img,
          Math.round((masterPixels - w) / 2),
          Math.round((masterPixels - h) / 2),
          w,
          h,
        );
      })
      .catch((e) => {
        if (!canceled) setError(String(e));
      });
    return () => {
      canceled = true;
    };
  }, [master, clip, masterPixels]);
  const previewLabel = clip
    ? "Animation preview"
    : master
      ? "Character master"
      : "Character canvas";
  return (
    <section className='relative min-w-0' aria-label='Character preview'>
      <div className='relative isolate flex min-h-80 flex-col items-center justify-center overflow-hidden lg:min-h-104'>
        <div className='pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[75%] max-w-90 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/6' />
        <div className='pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[58%] max-w-69 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/6' />
        <span className='absolute top-1 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium tracking-[.13em] text-muted uppercase'>
          {previewLabel}
        </span>
        <div className='absolute top-0 right-0 flex flex-col gap-1'>
          <button
            className='icon-button'
            aria-label='Zoom in'
            title='Zoom in'
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
          >
            <Plus size={17} />
          </button>
          <button
            className='icon-button'
            aria-label='Zoom out'
            title='Zoom out'
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          >
            <Minus size={17} />
          </button>
          <button
            className='icon-button'
            aria-label='Reset view'
            title='Reset view'
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <Maximize2 size={15} />
          </button>
        </div>
        <div
          className='absolute inset-x-0 top-[53%] -z-10 mx-auto h-6 w-32 rounded-[100%] bg-ink/8 blur-md'
          style={{
            transform: `translate(${pan.x}px,${pan.y + 108}px) scale(${zoom})`,
          }}
        />
        <div
          className={`relative flex h-64 w-full max-w-80 touch-none select-none items-center justify-center sm:h-76 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
            setDragging(true);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d)
              setPan({
                x: Math.max(-160, Math.min(160, d.px + e.clientX - d.x)),
                y: Math.max(-100, Math.min(100, d.py + e.clientY - d.y)),
              });
          }}
          onPointerUp={() => {
            drag.current = null;
            setDragging(false);
          }}
          onPointerCancel={() => {
            drag.current = null;
            setDragging(false);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
            setDragging(false);
          }}
        >
          <div
            className='pointer-events-none relative flex h-full w-full items-center justify-center'
            style={{
              transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})`,
            }}
          >
            <div
              className='flex h-full w-full items-center justify-center transition-transform duration-300 motion-reduce:transition-none'
              style={{ transform: flipped ? "scaleX(-1)" : "scaleX(1)" }}
            >
              {frames ? (
                <canvas
                  ref={canvas}
                  className='pixel aspect-square w-full max-w-72 object-contain'
                  aria-label={`Animation frame ${current + 1}`}
                />
              ) : clip && !error ? (
                <div className='animate-pulse text-xs text-muted'>
                  Reading frames…
                </div>
              ) : master ? (
                <canvas
                  ref={canvas}
                  className='pixel aspect-square w-full max-w-72 object-contain'
                  aria-label='Generated master character at game resolution'
                />
              ) : (
                <div className='text-center text-muted'>
                  <span className='block text-4xl font-light'>✳</span>
                  <span className='mt-4 block text-xs'>
                    Your character appears here
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        <button
          className='icon-button mt-1 size-12 rounded-full bg-white/65 shadow-sm transition-all hover:scale-105 hover:bg-white'
          title='Reverse facing'
          aria-label='Reverse facing'
          aria-pressed={flipped}
          onClick={onFlip}
        >
          {flipped ? <ArrowRight size={24} /> : <ArrowLeft size={24} />}
        </button>
        <span className='mt-2 text-[10px] text-muted'>
          {flipped ? "Facing left" : "Facing right"}
        </span>
      </div>
      {clip && (
        <div className='mt-3 space-y-3'>
          <div className='flex flex-wrap items-center justify-center gap-2 text-xs'>
            <button
              className='icon-button rounded-full bg-ink text-white hover:bg-ink/80'
              disabled={!count}
              aria-label={running ? "Pause" : "Play"}
              onClick={() => {
                if (!loop && current === count - 1) {
                  setFrame(0);
                  setPlaying(true);
                } else setPlaying(!running);
              }}
            >
              {running ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button
              className='icon-button'
              aria-label='Restart'
              onClick={() => {
                setFrame(0);
                setPlaying(true);
              }}
            >
              <RotateCcw size={15} />
            </button>
            <input
              type='range'
              aria-label='Frame'
              className='min-w-16 max-w-48 flex-1 accent-ink'
              min={0}
              max={Math.max(0, count - 1)}
              value={current}
              disabled={!count}
              onChange={(e) => {
                setPlaying(false);
                setFrame(+e.target.value);
              }}
            />
            <span className='font-mono text-[10px] tabular-nums text-muted'>
              {count ? `${current + 1}/${count}` : "—"}
            </span>
            <label className='flex items-center gap-1 text-muted'>
              <input
                className='w-10 rounded-md bg-white/60 px-1.5 py-2 text-center text-ink'
                aria-label='Frames per second'
                type='number'
                min={1}
                max={30}
                value={fps}
                disabled={busy}
                onChange={(e) =>
                  onChange({
                    ...clip,
                    fps: Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                  })
                }
              />{" "}
              fps
            </label>
          </div>
          <div className='flex flex-wrap justify-center gap-4 text-[11px] text-muted'>
            <button
              className='flex items-center gap-1 hover:text-ink'
              onClick={() => setTimelineOpen((v) => !v)}
              aria-expanded={timelineOpen}
            >
              Frames{" "}
              <ChevronDown
                size={13}
                className={timelineOpen ? "rotate-180" : ""}
              />
            </button>
            <button
              className='flex items-center gap-1 hover:text-ink'
              onClick={() => setSheetOpen((v) => !v)}
              aria-expanded={sheetOpen}
            >
              <ImageIcon size={13} /> Sheet & settings{" "}
              <ChevronDown
                size={13}
                className={sheetOpen ? "rotate-180" : ""}
              />
            </button>
          </div>
          {timelineOpen && frames && (
            <div className='scrollbar flex gap-1 overflow-x-auto pb-2'>
              {frames.map((f, i) => (
                <button
                  key={i}
                  aria-label={`Select frame ${i + 1}`}
                  className={`shrink-0 rounded-lg p-1 ${current === i ? "bg-white ring-1 ring-ink/30" : "hover:bg-white/60"}`}
                  onClick={() => {
                    setFrame(i);
                    setPlaying(false);
                  }}
                >
                  <img src={f.toDataURL()} className='pixel size-14' alt='' />
                  <span className='block text-center font-mono text-[10px] text-muted'>
                    {i + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
          {result?.warnings.length && frames ? (
            <p className='text-center text-[11px] text-[#885d32]'>
              {result.warnings.length} frame checks need review · open Sheet &
              settings
            </p>
          ) : null}
          {sheetOpen && (
            <div className='rounded-2xl bg-white/55 p-4 text-xs'>
              <div className='relative mx-auto mb-4 w-fit max-w-full overflow-hidden rounded-lg checker'>
                <img
                  src={clip.image}
                  alt='Source sprite sheet'
                  className='pixel block max-h-64 max-w-full'
                />
                <div
                  className='pointer-events-none absolute grid'
                  style={{
                    left: `${clip.grid.left}%`,
                    top: `${clip.grid.top}%`,
                    right: `${clip.grid.right}%`,
                    bottom: `${clip.grid.bottom}%`,
                    gridTemplateColumns: `repeat(${clip.grid.cols},1fr)`,
                    gridTemplateRows: `repeat(${clip.grid.rows},1fr)`,
                  }}
                >
                  {Array.from(
                    { length: clip.grid.cols * clip.grid.rows },
                    (_, i) => (
                      <div key={i} className='border border-[#8880b3]/50' />
                    ),
                  )}
                </div>
              </div>
              <div className='grid grid-cols-3 gap-2'>
                {(
                  [
                    "cols",
                    "rows",
                    "count",
                    "left",
                    "top",
                    "right",
                    "bottom",
                  ] as const
                ).map((k) => (
                  <label key={k} className='label capitalize'>
                    {k}
                    {["left", "top", "right", "bottom"].includes(k) ? " %" : ""}
                    <input
                      type='number'
                      className='field mt-1'
                      min={["cols", "rows", "count"].includes(k) ? 1 : 0}
                      max={
                        k === "count"
                          ? 64
                          : ["cols", "rows"].includes(k)
                            ? 16
                            : 89
                      }
                      disabled={busy}
                      value={clip.grid[k]}
                      onChange={(e) =>
                        changeGrid({ [k]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
                <label className='label'>
                  Alignment
                  <select
                    className='field mt-1'
                    disabled={busy}
                    value={clip.grid.align}
                    onChange={(e) =>
                      changeGrid({ align: e.target.value as Grid["align"] })
                    }
                  >
                    <option value='cell'>Cell</option>
                    <option value='ground'>Ground</option>
                  </select>
                </label>
                <label className='label'>
                  Cell size
                  <select
                    className='field mt-1'
                    disabled={busy}
                    value={clip.pixels}
                    onChange={(e) =>
                      onChange({ ...clip, pixels: +e.target.value })
                    }
                  >
                    {[64, 96, 128, 160, 192, 256].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className='mt-3 flex flex-wrap items-center gap-3'>
                <label className='flex items-center gap-2'>
                  <input
                    type='checkbox'
                    checked={loop}
                    disabled={busy}
                    onChange={(e) =>
                      onChange({ ...clip, loop: e.target.checked })
                    }
                  />{" "}
                  Loop
                </label>
                <button
                  className='subtle-button'
                  disabled={!frames}
                  onClick={downloadSheet}
                >
                  <Download size={13} /> Source atlas
                </button>
              </div>
              {clip.events?.map((event, i) => (
                <label key={i} className='mt-3 flex items-center gap-2'>
                  {event.name} event frame{" "}
                  <input
                    className='field w-20'
                    type='number'
                    min={1}
                    max={clip.grid.count}
                    disabled={busy}
                    value={event.frame + 1}
                    onChange={(e) =>
                      onChange({
                        ...clip,
                        events: clip.events?.map((v, j) =>
                          j === i
                            ? {
                                ...v,
                                frame: Math.max(
                                  0,
                                  Math.min(
                                    clip.grid.count - 1,
                                    (Number(e.target.value) || 1) - 1,
                                  ),
                                ),
                              }
                            : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              {frames &&
                result?.warnings.map((w) => (
                  <p key={w} className='mt-2 text-[#885d32]'>
                    {w}
                  </p>
                ))}
            </div>
          )}
        </div>
      )}
      {error && (
        <p role='alert' className='mt-2 text-xs text-red-700'>
          {error}
        </p>
      )}
    </section>
  );
}
