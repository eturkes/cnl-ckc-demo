import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { holds } from './support/property';
import { pt, plus, sub, unit, normal, dot, norm, origin, rectangle, diskMargin, triangle, bezier, areaSamples, raster, paint } from './support/blind-raster';
import {
  BOUNDS, R6, SAMPLES, FAN_EVIDENCE, slabs, strokeFaults, curveSlabs, massOf, massFaults,
  bandCheck, bandFaults, solidsOf, solidMisses, legalFans, standing, faultKey, beyondClean,
  expectLine, curve, sdf, bounds, along, coverage, gridOf, gridCoverage, alphaOf,
} from '../tools/layout-budget/fidelity.mjs';
import {decodePng} from '../tools/layout-budget/png.mjs';
import type {Point} from './support/blind-raster';

type Primitive = Parameters<typeof sdf>[0];
const pg = (p:Point[]): Primitive => ({kind:'polygon',p});
const disk = (c:Point,r:number): Primitive => ({kind:'disk',c,r});
const stroke = (a:Point,b:Point,h:number) => ({kind:'stroke' as const,a,b,h});
const light = {fg:[31,77,123],bg:[245,236,220]};
const dark = {fg:[207,176,93],bg:[21,29,41]};
const cells = [2,3].flatMap(dpr => [0,.5].map(phase=>({dpr,phase,...(phase===0?light:dark)})));

// Q2: observed error magnitudes, not raw metric values; source geometry independent of the gold.
describe('T1 straight stroke slabs',()=>{
  it('fixes the declared inclusive device-pixel bounds',()=>{
    expect(BOUNDS).toEqual({width:.35,centre:.45,cap:.45,band:1});
    expect(strokeFaults({slabs:[{width:.35,centre:.45}]})).toEqual([]);
    expect(strokeFaults({slabs:[{width:.350001,centre:.450001}]}).join(';')).toMatch(/width.*centre/);
  });
  it.each(cells)('72 CSS px H/V/oblique clean and normal/width controls ($dpr, $phase)',({dpr,phase,fg,bg})=>{
    for(const u of [pt(1,0),pt(0,1),pt(3/5,4/5)]){
      const a=pt(12+phase,12+phase), b=plus(a,u,72*dpr), h=.75*dpr, expected=stroke(a,b,h);
      const width=Math.ceil(b.x+12), height=Math.ceil(b.y+12), n=normal(u);
      const grade=(delta:number,dw:number)=>{
        const img=raster(width,height,origin,rectangle(plus(a,n,delta),plus(b,n,delta),h+dw/2),fg,bg);
        return slabs(img,origin,expected,{t0:4*dpr,t1:68*dpr,slab:8*dpr,fg,bg});
      };
      const clean=grade(0,0);
      expect(clean.slabs).toHaveLength(8);
      expect(strokeFaults(clean)).toEqual([]);
      for(const direction of [-1,1]){
        const shifted=grade(direction,0);
        expect(shifted.slabs.every(s=>s.centre>.75)).toBe(true);
        expect(strokeFaults(shifted).join(';')).toContain('centre');
        const sized=grade(0,direction);
        expect(sized.slabs.every(s=>s.width>.7)).toBe(true);
        expect(strokeFaults(sized).join(';')).toContain('width');
      }
    }
  });
  it('missing stroke and nonfinite centre refuse',()=>{
    const s=stroke(pt(4,10),pt(28,10),1.5);
    const img=raster(32,20,origin,()=>-100,light.fg,light.bg);
    expect(strokeFaults(slabs(img,origin,s,{...light,t0:4,t1:20,slab:8})).join(';')).toContain('width');
    expect(strokeFaults({slabs:[{width:0,centre:Infinity}]}).join(';')).toContain('centre');
  });
  it('translation of crop and geometry keeps the slab readings',()=>{
    holds(fc.property(fc.integer({min:-30,max:30}),fc.integer({min:-30,max:30}),fc.constantFrom(2,3),fc.constantFrom(0,.5),(dx,dy,dpr,phase)=>{
      const a=pt(5,10+phase),b=pt(25,10+phase),h=.75*dpr, delta=pt(dx,dy);
      const img=raster(30,20,origin,rectangle(a,b,h),light.fg,light.bg);
      const at={...light,t0:4,t1:20,slab:8};
      expect(slabs(img,delta,stroke(plus(a,delta),plus(b,delta),h),at)).toEqual(slabs(img,origin,stroke(a,b,h),at));
    }));
  });
});

describe('T2 curve slabs and butt ends',()=>{
  const a=pt(12,30), b=pt(92,30), c=pt(52,62), h=2.25;
  const q=curve(a,c,b,h);
  const at={...dark,from:16,to:80,slab:8};
  it('flat quadratic matches independent straight raster; clipped/occluded/exempt slabs do not measure',()=>{
    const straight=curve(a,pt(52,30),b,h);
    const img=raster(104,72,origin,rectangle(a,b,h),dark.fg,dark.bg);
    const clean=curveSlabs(img,origin,straight,[],at);
    expect(clean).toHaveLength(8);
    expect(clean.every(s=>s.measured&&s.width<=.35&&s.centre<=.45)).toBe(true);
    const occluded=curveSlabs(img,origin,straight,[disk(pt(52,30),4)],at);
    expect(occluded.some(s=>s.occluded&&!s.measured)).toBe(true);
    expect(occluded.some(s=>s.measured)).toBe(true);
    const exempt=new Uint8Array(img.width*img.height); exempt[30*img.width+52]=1;
    expect(curveSlabs(img,origin,straight,[],{...at,exempt}).some(s=>s.occluded&&!s.measured)).toBe(true);
    const clipped=raster(80,72,pt(12,32),rectangle(a,b,h),dark.fg,dark.bg);
    const clippedSlabs=curveSlabs(clipped,pt(12,32),straight,[],at);
    expect(clippedSlabs.some(s=>s.clipped&&!s.measured)).toBe(true);
  });
  it('flattening a 16-device-px midpoint bend fails an isolated local slab',()=>{
    const img=raster(104,72,origin,rectangle(a,b,h),dark.fg,dark.bg);
    const read=curveSlabs(img,origin,q,[],at);
    expect(read.some(s=>s.measured&&s.width>.35)).toBe(true);
  });
  it('tight apex radius below half-width + 3 signals irregularity, not zero',()=>{
    const tight=curve(pt(40,12),pt(44,70),pt(48,12),h);
    // At t=.5: |B′|=8, |B″|=232 and perpendicular => radius 64/232 < 5.25.
    // The midpoint arc length lies between 29 and 34 by symmetry and control-polygon bound.
    const img=raster(96,96,origin,()=>-100,dark.fg,dark.bg);
    const read=curveSlabs(img,origin,tight,[],{...dark,from:24,to:40,slab:8});
    expect(read.some(s=>s.irregular&&!s.measured)).toBe(true);
  });
  it('every near-cap sample outside the true end plane stays outside the curve',()=>{
    holds(fc.property(fc.integer({min:12,max:60}),fc.integer({min:2,max:50}),fc.constantFrom(1.5,2.25),fc.constantFrom(-1,1),(chord,bend,half,sign)=>{
      const a0=pt(0,0),b0=pt(chord,0),c0=pt(chord/2,sign*bend),p=curve(a0,c0,b0,half);
      const ends=[[a0,unit(sub(a0,c0))],[b0,unit(sub(b0,c0))]] as const;
      for(const [end,out] of ends) for(const shift of [-.75,0,.75]){
        const p0=plus(plus(end,out,.2),normal(out),half*shift);
        expect(sdf(p,p0.x,p0.y)).toBeGreaterThan(0);
      }
    }));
  });
});

describe('T3 isolated heads',()=>{
  it.each(cells)('7 × 6 CSS triangle mass and centroid, missing and translated ($dpr,$phase)',({dpr,phase,fg,bg})=>{
    const tip=pt(40+phase,40+phase), u=pt(.6,.8), v=normal(u), base=plus(tip,u,-7*dpr);
    const points=[tip,plus(base,v,3*dpr),plus(base,v,-3*dpr)] as [Point,Point,Point];
    const expected=pg(points), window=()=>true;
    const at={gold:[expected],window,fg,bg};
    const clean=massOf(raster(64,64,origin,triangle(...points),fg,bg),origin,at);
    expect(clean.gold).toBeCloseTo(21*dpr*dpr,0);
    expect(clean.mass).toBeGreaterThan(0);
    expect(massFaults('head',clean)).toEqual([]);
    const missing=massOf(raster(64,64,origin,()=>-100,fg,bg),origin,at);
    expect(massFaults('head',missing).join(';')).toContain('head: mass');
    const shifted=points.map(p=>plus(p,u,1)) as [Point,Point,Point];
    const moved=massOf(raster(64,64,origin,triangle(...shifted),fg,bg),origin,at);
    expect(moved.centroid).toBeGreaterThan(.45);
    expect(massFaults('head',moved).join(';')).toContain('head: centroid');
  });
});

describe('T4 isolated dots',()=>{
  it.each(cells)('disk mass and centroid, missing and displaced ($dpr,$phase)',({dpr,phase,fg,bg})=>{
    const c=pt(20+phase,20+phase),r=3*dpr;
    const opts={gold:[disk(c,r)],window:()=>true,fg,bg};
    const grade=(p:Point,radius:number)=>massOf(raster(44,44,origin,diskMargin(p,radius),fg,bg),origin,opts);
    const m=grade(c,r);
    expect(Math.abs(m.gold-Math.PI*r*r)).toBeLessThan(1);
    expect(massFaults('dot',m)).toEqual([]);
    expect(massFaults('dot',grade(plus(c,pt(1,0)),r)).join(';')).toContain('dot: centroid');
    expect(massFaults('dot',grade(c,r-1)).join(';')).toContain('dot: mass');
    const empty=massOf(raster(44,44,origin,()=>-100,fg,bg),origin,opts);
    expect(massFaults('dot',empty).join(';')).toContain('dot: mass');
  });
  it('mass bound is max(1, 10%) and centroid bound inclusive',()=>{
    for(const gold of [4,40]){
      const limit=Math.max(1,gold*.1);
      const m={pixels:100,mass:gold+limit,gold,error:limit,limit,centroid:.45};
      expect(massFaults('dot',m)).toEqual([]);
      expect(massFaults('dot',{...m,error:limit+.001,centroid:.451}).join(';')).toMatch(/mass.*centroid/);
    }
  });
});
