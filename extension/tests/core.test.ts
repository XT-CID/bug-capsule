import {describe,it,expect,vi} from 'vitest';import {sanitizeUrl,markdown,jira,linear,capsuleJson,EditHistory,paintRedactions,type Capsule} from '../src/core';import {LicenseClient} from '../src/license';
const cap:Capsule={id:'1',createdAt:'2026-01-01T00:00:00Z',image:'data:image/png;base64,abc',metadata:{url:'https://a.test/p',title:'Page',viewport:'800 × 600',dpr:2,browser:'Chrome',os:'macOS',language:'en',timezone:'UTC',timestamp:'now'},report:{title:'Oops',severity:'High',steps:'Click',expected:'Works',actual:'Crash'},include:{}};
describe('privacy and formatting',()=>{it('strips query and hash by default and can preserve explicitly',()=>{expect(sanitizeUrl('https://x.test/p?a=secret#token')).toBe('https://x.test/p');expect(sanitizeUrl('https://x.test/p?a=secret#token',false)).toContain('secret');});it('formats markdown and Jira/Linear/JSON',()=>{expect(markdown(cap)).toContain('### Environment');expect(jira(cap,'[UI] ')).toContain('[UI] Oops');expect(linear(cap)).toContain('### Expected');expect(JSON.parse(capsuleJson(cap)).image).toContain('base64');});});
describe('edit history and canvas',()=>{it('supports undo redo clear',()=>{const h=new EditHistory();h.push([{x:0,y:0,w:5,h:5,tool:'blackout'}]);expect(h.current.length).toBe(1);h.undo();expect(h.current.length).toBe(0);h.redo();expect(h.current.length).toBe(1);h.clear();expect(h.current.length).toBe(0);});it('paints blackout as an opaque black output rectangle',()=>{const fillRect=vi.fn();let color='';const ctx={canvas:{width:8,height:8},clearRect:vi.fn(),drawImage:vi.fn(),fillRect,set fillStyle(v:string){color=v},get fillStyle(){return color},set strokeStyle(v:string){},set lineWidth(v:number){},set imageSmoothingEnabled(v:boolean){}} as unknown as CanvasRenderingContext2D;paintRedactions(ctx,{} as CanvasImageSource,[{x:2,y:2,w:3,h:3,tool:'blackout'}]);expect(fillRect).toHaveBeenCalledWith(2,2,3,3);expect(color).toBe('#000');});});
describe('license client',()=>{it('verifies activation endpoint and offline seven-day grace',async()=>{const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({valid:true,token:'t'})});let now=100;const c=new LicenseClient('https://api.test',fetcher as any,()=>now);expect((await c.activate('key')).valid).toBe(true);const cache=c.cache('key');expect(c.offlineAllowed(cache)).toBe(true);now+=7*24*60*60*1000+1;expect(c.offlineAllowed(cache)).toBe(false);expect(fetcher.mock.calls[0]![0]).toContain('/v1/license/activate');});});
import {rectsToRatios,ratiosToRects,hostnameFromUrl,upsertDomainPreset,removeDomainPreset,removeDomainPresets,upsertProjectTemplate,removeProjectTemplate,applyTemplate,automaticPresetRects,type ProjectTemplate} from '../src/core';

describe('domain-level redaction presets',()=>{
 const rect={x:100,y:60,w:200,h:120,tool:'blackout' as const};
 it('stores normalized redactions and excludes highlights',()=>{expect(rectsToRatios([rect,{...rect,tool:'highlight'}],1000,600)).toEqual([{xRatio:.1,yRatio:.1,widthRatio:.2,heightRatio:.2,tool:'blackout'}]);});
 it('round-trips relative coordinates across canvas resolutions',()=>{const ratios=rectsToRatios([rect],1000,600);expect(ratiosToRects(ratios,2000,1200)).toEqual([{x:200,y:120,w:400,h:240,tool:'blackout'}]);});
 it('supports hostname-scoped save, read, single and whole-domain deletion',()=>{const host=hostnameFromUrl('https://Shop.Example/path?x=1');const p={id:'p',createdAt:'now',rects:rectsToRatios([rect],1000,600)};let all=upsertDomainPreset({},host,p);expect(all['shop.example']).toHaveLength(1);all=upsertDomainPreset(all,host,{...p,id:'p2'});all=removeDomainPreset(all,host,'p');expect(all[host]).toHaveLength(1);expect(removeDomainPresets(all,host)[host]).toBeUndefined();});
 it('auto-applies once per hostname only for active Pro and converts canvas size',()=>{const stored=rectsToRatios([rect],1000,600);const all={shop: [{id:'p',createdAt:'now',rects:stored}]};expect(automaticPresetRects('shop',undefined,true,all,500,300)).toEqual([{x:50,y:30,w:100,h:60,tool:'blackout'}]);expect(automaticPresetRects('shop','shop',true,all,500,300)).toEqual([]);expect(automaticPresetRects('shop',undefined,false,all,500,300)).toEqual([]);});
});

describe('custom project templates',()=>{
 const t:ProjectTemplate={id:'checkout',name:'Web Checkout',format:'linear',titlePrefix:'[Checkout] ',severity:'High',customSections:'### Store\nStaging',stepsScaffold:'1. Open checkout'};
 it('supports template create/update/delete',()=>{let all=upsertProjectTemplate([],t);expect(all).toHaveLength(1);all=upsertProjectTemplate(all,{...t,name:'Checkout v2'});expect(all[0]?.name).toBe('Checkout v2');expect(removeProjectTemplate(all,t.id)).toEqual([]);});
 it('applies prefix, severity, output format and scaffold without overwriting hand-written steps',()=>{const existing={...cap,report:{...cap.report,steps:'My careful steps'}};const applied=applyTemplate(existing,t);expect(applied.report.title).toBe('[Checkout] Oops');expect(applied.report.severity).toBe('High');expect(applied.report.steps).toBe('My careful steps');expect(applied.projectTemplate?.format).toBe('linear');expect(applyTemplate({...existing,report:{...existing.report,steps:''}},t).report.steps).toBe(t.stepsScaffold);});
 it('renders template prefix and custom block in GitHub, Jira, Linear, and JSON',()=>{const c=applyTemplate(cap,t);expect(markdown(c)).toContain('## [Checkout] Oops');expect(markdown(c)).toContain('### Store');expect(jira(c)).toContain('[Checkout] Oops');expect(jira(c)).toContain('### Store');expect(linear(c)).toContain('[Checkout] Oops');expect(linear(c)).toContain('Staging');const parsed=JSON.parse(capsuleJson(c));expect(parsed.report.title).toBe('[Checkout] Oops');expect(parsed.projectTemplate.customSections).toContain('Staging');});
});

import {pointerToImagePoint,selectionRect,isUsableSelection,SelectionDraft} from '../src/selection';

describe('drag selection preview geometry',()=>{
 const bounds={left:100,top:50,width:400,height:200};
 it('normalizes all four drag directions',()=>{
  const start={x:30,y:40};
  expect(selectionRect(start,{x:130,y:140},'pixelate')).toEqual({x:30,y:40,w:100,h:100,tool:'pixelate'});
  expect(selectionRect({x:130,y:40},{x:30,y:140},'blackout')).toEqual({x:30,y:40,w:100,h:100,tool:'blackout'});
  expect(selectionRect({x:30,y:140},{x:130,y:40},'highlight')).toEqual({x:30,y:40,w:100,h:100,tool:'highlight'});
  expect(selectionRect({x:130,y:140},start,'blackout')).toEqual({x:30,y:40,w:100,h:100,tool:'blackout'});
 });
 it('maps CSS-scaled pointer positions to intrinsic image pixels and clamps edges',()=>{
  expect(pointerToImagePoint(300,150,bounds,800,400)).toEqual({x:400,y:200});
  expect(pointerToImagePoint(50,300,bounds,800,400)).toEqual({x:0,y:400});
  expect(pointerToImagePoint(600,0,bounds,800,400)).toEqual({x:800,y:0});
 });
 it('cancels a draft without committing it and ignores mismatched pointers',()=>{
  const draft=new SelectionDraft();draft.begin({x:5,y:5},7,'highlight');expect(draft.update(8,{x:50,y:50})).toBe(false);expect(draft.preview).toEqual({x:5,y:5,w:0,h:0,tool:'highlight'});draft.update(7,{x:30,y:30});draft.cancel();expect(draft.active).toBe(false);expect(draft.preview).toBeUndefined();expect(draft.commit(7,{x:40,y:40})).toBeUndefined();
 });
 it('commits on pointerup even if pointer capture was lost first',()=>{
  const draft=new SelectionDraft();draft.begin({x:10,y:10},3,'blackout');draft.update(3,{x:60,y:40});
  // lostpointercapture is intentionally not a draft cancellation: the physical up may follow on window.
  expect(draft.commit(3,{x:110,y:90})).toEqual({x:10,y:10,w:100,h:80,tool:'blackout'});
 });
 it('supports rapid tool changes between independent drags',()=>{
  const draft=new SelectionDraft();draft.begin({x:0,y:0},1,'pixelate');expect(draft.commit(1,{x:20,y:20})?.tool).toBe('pixelate');
  draft.begin({x:30,y:30},2,'blackout');expect(draft.commit(2,{x:50,y:50})?.tool).toBe('blackout');
  draft.begin({x:60,y:60},3,'highlight');expect(draft.commit(3,{x:80,y:80})?.tool).toBe('highlight');
 });
 it('rejects tiny accidental selections',()=>{
  expect(isUsableSelection(selectionRect({x:2,y:2},{x:5,y:10},'pixelate'))).toBe(false);
  expect(isUsableSelection(selectionRect({x:2,y:2},{x:6,y:6},'pixelate'))).toBe(true);
 });
 it('keeps a temporary preview out of committed annotations and PNG painting',()=>{
  const history=new EditHistory(),preview=selectionRect({x:1,y:1},{x:20,y:20},'blackout');
  // Preview geometry is a transient value; only the explicit push below commits it.
  expect(history.current).toEqual([]);
  const fillRect=vi.fn();let color='';
  const ctx={canvas:{width:40,height:40},clearRect:vi.fn(),drawImage:vi.fn(),fillRect,set fillStyle(v:string){color=v},get fillStyle(){return color},set strokeStyle(v:string){},set lineWidth(v:number){},set imageSmoothingEnabled(v:boolean){}} as unknown as CanvasRenderingContext2D;
  paintRedactions(ctx,{} as CanvasImageSource,history.current);
  expect(fillRect).not.toHaveBeenCalled();
  expect(history.current).toEqual([]);
  history.push([...history.current,preview]);
  expect(history.current).toEqual([preview]);
 });
});

describe('redaction rendering regression coverage',()=>{
 it('paints highlight with a translucent interior and Retina-adaptive high-contrast edges',()=>{
  const fills:Array<{style:string;rect:number[]}>=[],strokes:Array<{style:string;width:number;rect:number[]}>=[];
  let fill='',stroke='',lineWidth=0,smoothing=true;
  const ctx={canvas:{width:3000,height:2000},clearRect:vi.fn(),drawImage:vi.fn(),
   fillRect:(...rect:number[])=>fills.push({style:fill,rect}),strokeRect:(...rect:number[])=>strokes.push({style:stroke,width:lineWidth,rect}),
   set fillStyle(v:string){fill=v},get fillStyle(){return fill},set strokeStyle(v:string){stroke=v},get strokeStyle(){return stroke},
   set lineWidth(v:number){lineWidth=v},get lineWidth(){return lineWidth},set imageSmoothingEnabled(v:boolean){smoothing=v},get imageSmoothingEnabled(){return smoothing}} as unknown as CanvasRenderingContext2D;
  const drawImage=ctx.drawImage as unknown as ReturnType<typeof vi.fn>;
  const makeCanvas=vi.spyOn(document,'createElement').mockImplementation(((tag:string)=>{
   if(tag==='canvas')return {width:0,height:0,getContext:()=>({set imageSmoothingEnabled(v:boolean){smoothing=v},drawImage})} as unknown as HTMLCanvasElement;
   return document.createElementNS('http://www.w3.org/1999/xhtml',tag) as HTMLElement;
  }) as typeof document.createElement);
  const highlight={x:250,y:1000,w:600,h:150,tool:'highlight' as const};
  paintRedactions(ctx,{} as CanvasImageSource,[
   {x:250,y:200,w:600,h:150,tool:'blackout'},
   {x:250,y:600,w:600,h:150,tool:'pixelate'},highlight,
  ]);
  expect(fills).toContainEqual({style:'rgba(250, 204, 21, 0.24)',rect:[250,1000,600,150]});
  expect(strokes).toEqual([
   {style:'rgba(17, 24, 39, 0.92)',width:12,rect:[250,1000,600,150]},
   {style:'#f59e0b',width:8,rect:[250,1000,600,150]},
  ]);
  expect(drawImage).toHaveBeenCalled();expect(smoothing).toBe(true);
  makeCanvas.mockRestore();
 });
 it('keeps highlight in undo/redo history and paints the PNG source from the active state',()=>{
  const history=new EditHistory(),highlight={x:10,y:10,w:30,h:20,tool:'highlight' as const};
  history.push([highlight]);expect(history.current).toEqual([highlight]);
  expect(history.undo()).toEqual([]);expect(history.redo()).toEqual([highlight]);
  const fillRect=vi.fn();let fill='';
  const ctx={canvas:{width:80,height:60},clearRect:vi.fn(),drawImage:vi.fn(),fillRect,strokeRect:vi.fn(),
   set fillStyle(v:string){fill=v},get fillStyle(){return fill},set strokeStyle(v:string){},set lineWidth(v:number){},set imageSmoothingEnabled(v:boolean){}} as unknown as CanvasRenderingContext2D;
  paintRedactions(ctx,{} as CanvasImageSource,history.current);
  expect(fillRect).toHaveBeenCalledWith(10,10,30,20);expect(fill).toBe('rgba(250, 204, 21, 0.24)');
 });
 it('maps Retina-sized source pixels through a smaller scrolled/offset CSS canvas without DPR multiplication',()=>{
  const cssBounds={left:37,top:119,width:900,height:562.5};
  expect(pointerToImagePoint(487,400.25,cssBounds,2560,1600)).toEqual({x:1280,y:800});
  expect(pointerToImagePoint(937,681.5,cssBounds,2560,1600)).toEqual({x:2560,y:1600});
 });
});
