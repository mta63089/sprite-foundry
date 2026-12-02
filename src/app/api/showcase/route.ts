import { NextResponse } from 'next/server';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { WORLDS, getWorld, SAMPLE_VERSION, type Sample, type WorldId } from '@/lib/catalog';
import { showcasePrompt } from '@/lib/prompts';
import { appendReferences, checkOrigin, createImage } from '@/lib/image-server';
import { selectReferences } from '@/lib/references';
import { DEFAULT_SETTINGS } from '@/lib/model';
export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';
const dir = () => path.join(process.cwd(), '.sprite-foundry', 'showcase');
const valid = (id: unknown): id is WorldId => WORLDS.some(w => w.id === id);
async function readSample(id: WorldId): Promise<Sample | null> { try {
    const s = JSON.parse(await readFile(path.join(dir(), `${id}.json`), 'utf8')) as Sample;
    await readFile(path.join(dir(), `${id}-${s.updated}.png`));
    return s;
}
catch {
    return null;
} }
export async function GET(req: Request) { const id = new URL(req.url).searchParams.get('id'); if (id) {
    if (!valid(id))
        return new Response('Not found', { status: 404 });
    const s = await readSample(id);
    if (!s)
        return new Response('Not found', { status: 404 });
    return new Response(new Uint8Array(await readFile(path.join(dir(), `${id}-${s.updated}.png`))), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } });
} return NextResponse.json({ samples: (await Promise.all(WORLDS.map(w => readSample(w.id)))).filter(Boolean), configured: !!process.env.OPENAI_API_KEY, autoBuild: process.env.SPRITE_FOUNDRY_AUTO_SHOWCASE === '1' }); }
let active = false;
export async function POST(req: Request) {
    if (!checkOrigin(req))
        return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
    if (active)
        return NextResponse.json({ error: 'Showcase generation already running.' }, { status: 429 });
    active = true;
    try {
        const raw = await req.text();
        if (raw.length > 5000)
            return NextResponse.json({ error: 'Request too large.' }, { status: 413 });
        const b = JSON.parse(raw);
        if (!valid(b?.id) || typeof b.revision !== 'string' || b.revision.length > 1500 || typeof b.replace !== 'boolean')
            return NextResponse.json({ error: 'Invalid showcase settings.' }, { status: 400 });
        const existing = await readSample(b.id);
        if (existing && !b.replace)
            return NextResponse.json(existing);
        const form = new FormData();
        await appendReferences(form, selectReferences({ ...DEFAULT_SETTINGS, style: undefined, styleStrictness: 'balanced' }));
        const { image } = await createImage({ form, prompt: showcasePrompt(getWorld(b.id), b.revision), size: '1536x1024', quality: 'high' });
        await mkdir(dir(), { recursive: true });
        const updated = Date.now(), s: Sample = { id: b.id, revision: b.revision, updated, version: SAMPLE_VERSION, url: `/api/showcase?id=${b.id}&v=${updated}` };
        await writeFile(path.join(dir(), `${b.id}-${updated}.png`), Buffer.from(image.split(',')[1], 'base64'));
        const temp = path.join(dir(), `${b.id}.${updated}.tmp`);
        await writeFile(temp, JSON.stringify(s));
        await rename(temp, path.join(dir(), `${b.id}.json`));
        return NextResponse.json(s);
    }
    catch (e) {
        return NextResponse.json({ error: e instanceof Error ? e.message : 'Showcase generation failed.' }, { status: 502 });
    }
    finally {
        active = false;
    }
}
