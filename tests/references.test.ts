import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {ACTIONS,DEFAULT_SETTINGS,type Settings} from '../src/lib/model.ts';
import {ARCHETYPES,STRICTNESS,LIBRARY,resolveArchetype,selectReferences,referenceInstructions} from '../src/lib/references.ts';
import {masterPrompt,animationPrompt} from '../src/lib/prompts.ts';
const settings=(patch:Partial<Settings>={}):Settings=>({...DEFAULT_SETTINGS,...patch});
test('all eighteen distinct original style sources and clean preview assets exist',()=>{
  assert.equal(LIBRARY.length,18);assert.equal(new Set(LIBRARY.map(r=>r.file)).size,18);
  for(const r of LIBRARY){assert.ok(existsSync(`public/references/${r.file}`));assert.ok(existsSync(`public/references/${r.original}`));}
});
test('auto matches category, weapon and profession; explicit archetype overrides',()=>{
  assert.equal(resolveArchetype(settings({description:'An archer with a long bow'})),'archer');
  assert.equal(resolveArchetype(settings({description:'A cleric with a staff'})),'caster');
  assert.equal(resolveArchetype(settings({description:'A knight carrying a shield'})),'shield');
  assert.equal(resolveArchetype(settings({kind:'monster',description:'Knight-like monster'})),'monster');
  assert.equal(resolveArchetype(settings({kind:'creature',description:'Wolf'})),'beast');
  assert.equal(resolveArchetype(settings({archetype:'civilian',description:'Knight'})),'civilian');
});
test('visual keyword matching promotes more relevant art within archetype',()=>{
  const refs=selectReferences(settings({archetype:'knight',description:'Gold armor',styleStrictness:'loose'}));
  assert.match(refs[0].file,/ash-vandalier/);
  assert.match(selectReferences(settings({archetype:'shield',description:'Decorated shield',styleStrictness:'loose'}))[0].file,/clint-duelist/);
});
test('style tiers cap inputs, master never sends motion; all selected files exist',()=>{
  for(const a of ARCHETYPES)for(const level of STRICTNESS){
    const s=settings({archetype:a.id,styleStrictness:level.id});
    const max=level.id==='strict'?3:level.id==='balanced'?2:1;
    const master=selectReferences(s);assert.ok(master.length>=1&&master.length<=max);assert.ok(master.every(r=>r.role==='style'));
    for(const act of ACTIONS){const refs=selectReferences(s,act.id);assert.ok(refs.length<=max+1);assert.equal(new Set(refs.map(r=>r.file)).size,refs.length);for(const r of refs)assert.ok(existsSync(`public/references/${r.file}`),r.file);assert.ok(refs.filter(r=>r.role==='motion').length<=1);if(a.id!=='mounted')assert.ok(refs.every(r=>!r.file.startsWith('paladin')));}
  }
});
test('mounted motion only and unsupported categories use honest fallback',()=>{
  const mount=selectReferences(settings({kind:'mounted'}),'run');assert.equal(mount[0].file,'vandal-hearts.jpg');assert.equal(mount[1].file,'paladin-run.png');assert.equal(mount[1].role,'motion');
  const ant=selectReferences(settings({kind:'monster'}),'attack');assert.match(ant[0].file,/death-ant/);assert.match(ant.at(-1)!.file,/death-ant-attack/);
  assert.ok(selectReferences(settings({archetype:'spearman'}),'attack').every(r=>r.role==='style'));
});
test('legacy settings and disabling references are supported',()=>{
  const old=settings();delete old.archetype;delete old.styleStrictness;assert.ok(selectReferences(old).length>0);assert.deepEqual(selectReferences(settings({references:false}),'walk'),[]);
});
test('prompt retains master as image one and correctly enumerates role labels',()=>{
  const s=settings({kind:'mounted'});const refs=selectReferences(s,'run');const prompt=referenceInstructions(refs,true);
  assert.match(prompt,/Image 2: STYLE/);assert.match(prompt,/Image 3: MOTION/);assert.match(masterPrompt(s),/Strict/);assert.match(animationPrompt(s,'run','SE'),/FIRST input/);
  assert.match(referenceInstructions([],false),/No external/);
});
test('curated crops use PNG',()=>{
  for(const ref of LIBRARY.slice(1)){const p=readFileSync(`public/references/${ref.file}`);assert.deepEqual([...p.subarray(0,8)],[137,80,78,71,13,10,26,10]);}
});
