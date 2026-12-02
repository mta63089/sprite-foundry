"use client";
import {
  PALETTES,
  WORLDS,
  getPalette,
  getWorld,
  type PaletteId,
  type Sample,
  type WorldId,
} from "@/lib/catalog";
import type { Settings } from "@/lib/model";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { useRef } from "react";
export default function Catalog({
  settings,
  samples,
  busy,
  onPalette,
  onWorld,
  onBuild,
  onRevise,
}: {
  settings: Settings;
  samples: Sample[];
  busy: boolean;
  onPalette: (id: PaletteId) => void;
  onWorld: (id: WorldId) => void;
  onBuild: () => void;
  onRevise: (id: WorldId) => void;
}) {
  const rail = useRef<HTMLDivElement>(null),
    worldRail = useRef<HTMLDivElement>(null);
  const selected = getPalette(settings.paletteId),
    world = getWorld(settings.world);
  const scroll = (ref: typeof rail, dir: number) =>
    ref.current?.scrollBy({
      left: dir * (ref.current.clientWidth * 0.7),
      behavior: "smooth",
    });
  return (
    <section className='space-y-8'>
      <div>
        <div className='mb-3 flex items-center justify-between'>
          <div>
            <p className='eyebrow'>01 / Colour direction</p>
            <h2 className='mt-1 text-xl font-semibold tracking-tight'>
              Choose a palette.
            </h2>
          </div>
          <div className='flex'>
            <button
              className='icon-button'
              aria-label='Previous palettes'
              onClick={() => scroll(rail, -1)}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              className='icon-button'
              aria-label='More palettes'
              onClick={() => scroll(rail, 1)}
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div
          ref={rail}
          className='scrollbar flex snap-x gap-3 overflow-x-auto px-2 pt-2 pb-3 scroll-px-2'
        >
          {PALETTES.map((p) => (
            <button
              key={p.id}
              disabled={busy}
              aria-pressed={selected.id === p.id}
              onClick={() => onPalette(p.id)}
              className={`group w-40 shrink-0 snap-start rounded-xl p-1.5 text-left transition ${selected.id === p.id ? "bg-white ring-2 ring-ink" : "hover:bg-white"}`}
            >
              <div className='flex h-14 overflow-hidden rounded-lg'>
                {p.colors.map((c) => (
                  <span
                    key={c}
                    className='flex-1 transition-all duration-300 group-hover:flex-auto'
                    style={{ background: c }}
                  />
                ))}
              </div>
              <span className='flex items-center justify-between px-1 py-2 text-xs font-medium'>
                {p.name}
                {selected.id === p.id && <Check size={14} />}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className='mb-3 flex flex-wrap items-end justify-between gap-2'>
          <div>
            <p className='eyebrow'>02 / World building</p>
            <h2 className='mt-1 text-xl font-semibold tracking-tight'>
              Choose a world.
            </h2>
          </div>
          <div className='flex items-center gap-1'>
            {samples.length < WORLDS.length && (
              <button
                className='subtle-button'
                disabled={busy}
                onClick={onBuild}
              >
                <Sparkles size={15} /> Create showcase (
                {WORLDS.length - samples.length})
              </button>
            )}
            <button
              className='icon-button'
              aria-label='Previous worlds'
              onClick={() => scroll(worldRail, -1)}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              className='icon-button'
              aria-label='More worlds'
              onClick={() => scroll(worldRail, 1)}
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div
          ref={worldRail}
          className='scrollbar flex snap-x gap-3 overflow-x-auto px-2 pt-2 pb-3 scroll-px-2'
        >
          {WORLDS.map((w) => {
            const sample = samples.find((s) => s.id === w.id);
            return (
              <div
                key={w.id}
                className={`w-60 shrink-0 snap-start overflow-hidden rounded-2xl transition ${world.id === w.id ? "bg-white ring-2 ring-ink" : "bg-white/50 hover:bg-white"}`}
              >
                <button
                  disabled={busy}
                  className='block w-full text-left'
                  aria-pressed={world.id === w.id}
                  onClick={() => onWorld(w.id)}
                >
                  <div className='flex h-32 items-center justify-center bg-linear-to-br from-white/20 to-ink/5 px-2'>
                    {sample ? (
                      <img
                        src={sample.url}
                        alt={`Original generated characters from ${w.name}`}
                        className='pixel h-full w-full object-contain'
                      />
                    ) : (
                      <div className='flex flex-col items-center gap-2 text-muted'>
                        <ImageIcon size={24} strokeWidth={1} />
                        <span className='text-[10px]'>
                          Showcase not generated
                        </span>
                      </div>
                    )}
                  </div>
                  <div className='px-3 pt-3'>
                    <span className='flex justify-between font-semibold'>
                      {w.name}
                      {world.id === w.id && <Check size={15} />}
                    </span>
                    <p className='mt-1 text-xs text-muted'>{w.tagline}</p>
                  </div>
                </button>
                <div className='flex items-center justify-between px-3 py-2'>
                  <span className='text-[10px] text-muted'>
                    {sample ? "Original sample" : "Awaiting sample"}
                  </span>
                  <button
                    className='subtle-button p-1'
                    disabled={busy}
                    onClick={() => onRevise(w.id)}
                    title={sample ? "Revise sample" : "Generate sample"}
                    aria-label={`${sample ? "Revise" : "Generate"} ${w.name} sample`}
                  >
                    <Sparkles size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className='mt-2 max-w-3xl text-xs leading-relaxed text-muted'>
          {world.prompt}
        </p>
      </div>
    </section>
  );
}
