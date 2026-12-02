import { NextResponse } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ACTIONS,frameCount, type Settings, type Action, type Direction } from '@/lib/model';
import { animationPrompt, masterPrompt } from '@/lib/prompts';
import { STYLES } from '@/lib/styles';
import { ARCHETYPES, STRICTNESS, selectReferences, referenceInstructions } from '@/lib/references';
export const runtime = 'nodejs';
export const maxDuration = 300;
const MAX_BODY=12_000_000;
let active=false;
function validSettings(s:unknown):s is Settings {
  if(!s||typeof s!=='object')return false;
  const x=s as Settings;
  return typeof x.name==='string'&&x.name.length<=100&&typeof x.description==='string'&&x.description.trim().length>0&&x.description.length<=2500&&['human','monster','mounted','creature'].includes(x.kind)&&[64,96,128,192].includes(x.pixels)&&['low','medium','high'].includes(x.quality)&&['standard','fluid'].includes(x.density)&&typeof x.palette==='string'&&x.palette.length<=300&&typeof x.references==='boolean'&&(x.archetype===undefined||ARCHETYPES.some(a=>a.id===x.archetype))&&(x.styleStrictness===undefined||STRICTNESS.some(a=>a.id===x.styleStrictness))&&(x.style===undefined||STYLES.some(a=>a.id===x.style));
}
async function reference(form:FormData,name:string) {
  const data=await readFile(path.join(process.cwd(),'public','references',name));
  form.append('image[]',new Blob([new Uint8Array(data)],{type:name.endsWith('.jpg')?'image/jpeg':'image/png'}),name);
}
export async function POST(req:Request) {
  // Local-first, one paid image request at a time. Do not expose publicly without authentication.
  const origin=req.headers.get('origin');
  const host=req.headers.get('host');
  if(origin){try{if(new URL(origin).host!==host)return NextResponse.json({error:'Cross-origin requests are not allowed.'},{status:403});}catch{return NextResponse.json({error:'Invalid origin.'},{status:403});}}
  if(!process.env.OPENAI_API_KEY)return NextResponse.json({error:'Add OPENAI_API_KEY to .env.local and restart the server.'},{status:503});
  if(active)return NextResponse.json({error:'Another generation is running.'},{status:429});
  active=true;
  try {
    if(Number(req.headers.get('content-length'))>MAX_BODY)return NextResponse.json({error:'Request too large.'},{status:413});
    const raw=await req.text();
    if(raw.length>MAX_BODY)return NextResponse.json({error:'Request too large.'},{status:413});
    let body;try{body=JSON.parse(raw);}catch{return NextResponse.json({error:'Invalid JSON.'},{status:400});}
    if(!body||!validSettings(body.settings)||!['master','clip'].includes(body.type))return NextResponse.json({error:'Invalid generation settings. A character description is required.'},{status:400});
    const s:Settings=body.settings;
    const isClip=body.type==='clip';
    const action=body.action as Action,direction=body.direction as Direction;
    const form=new FormData();
    if(isClip){
      if(!ACTIONS.some(a=>a.id===action)||direction!=='E'||typeof body.master!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.master))return NextResponse.json({error:'Generate a master character and select a valid action first.'},{status:400});
      const match=body.master.match(/^data:(image\/(png|jpeg|webp));base64,(.+)$/)!;
      const bytes=Buffer.from(match[3],'base64');
      if(bytes.length>8_000_000)return NextResponse.json({error:'Master image exceeds 8 MB.'},{status:413});
      form.append('image[]',new Blob([new Uint8Array(bytes)],{type:match[1]}),`master.${match[2]}`);
    }
    const refs=selectReferences(s,isClip?action:undefined);
    for(const ref of refs)await reference(form,ref.file);
    const count=isClip?frameCount(action,s.density):1;
    const size=!isClip?'1024x1024':count===8?'1536x768':count===12?'1536x1152':'1536x1536';
    const fields={model:process.env.OPENAI_IMAGE_MODEL||'gpt-image-2.6-flare',prompt:`${isClip?animationPrompt(s,action,direction):masterPrompt(s)}\n${referenceInstructions(refs,isClip)}`,size,quality:s.quality,background:'transparent',output_format:'png',n:'1'};
    for(const [k,v] of Object.entries(fields))form.append(k,v);
    const editing=form.has('image[]');
    const response=await fetch(`https://api.openai.com/v1/images/${editing?'edits':'generations'}`,{method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,...(!editing?{'Content-Type':'application/json'}:{})},body:editing?form:JSON.stringify({...fields,n:1}),signal:AbortSignal.timeout(280_000),cache:'no-store'});
    const result=await response.json();
    if(!response.ok)return NextResponse.json({error:result.error?.message||`Image API returned ${response.status}.`},{status:response.status>=400&&response.status<600?response.status:502});
    if(!result.data?.[0]?.b64_json)return NextResponse.json({error:'Image API returned no image data.'},{status:502});
    return NextResponse.json({image:`data:image/png;base64,${result.data[0].b64_json}`,usage:result.usage??null});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Generation failed.'},{status:500});}finally{active=false;}
}
