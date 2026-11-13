import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../../tools/browser.mjs';
const fail = (message) => { throw new Error(message); };
const shots=process.argv[2]; if(shots) mkdirSync(shots,{recursive:true});
const browser=await launch(fail), output=[];
try {
  for(const viewport of [{width:1152,height:660},{width:343,height:440}]) {
    const page=await browser.newPage({viewport}); const errors=[]; page.on('pageerror',(e)=>errors.push(e.message));
    await page.goto('http://127.0.0.1:5341/spike/builder-41/');
    await page.waitForFunction('window.__ready===true',undefined,{timeout:120000});
    await page.evaluate('window.__spike.set(1,"all")');
    const all=await page.evaluate('window.__spike.read()');
    const deltas=all.nodeBoxes.map((b)=>({ id:b.id, dw:Math.abs(b.w-(b.expected.width+4*all.zoom)), dh:Math.abs(b.h-(b.expected.height+4*all.zoom)) }));
    const pass=deltas.filter((d)=>d.dw<=2&&d.dh<=2).length;
    console.error(`browser: ${viewport.width} labels measured`);
    const row={viewport, font:await page.evaluate('window.__spike.data.font'), l4:{count:deltas.length,pass,share:pass/deltas.length,maxDw:Math.max(...deltas.map((d)=>d.dw)),maxDh:Math.max(...deltas.map((d)=>d.dh)),worst:deltas.sort((a,b)=>Math.max(b.dw,b.dh)-Math.max(a.dw,a.dh)).slice(0,5)},readings:[], errors};
    for(const multiplier of [1,1.5,2,4]) {
      await page.evaluate(`window.__spike.set(${multiplier},"normal")`);
      const ordinary=await page.evaluate('window.__spike.read()');
      if(shots && (multiplier===1 || multiplier===2&&viewport.width===1152)) await page.screenshot({path:join(shots,`${viewport.width}-${multiplier}x.png`)});
      await page.evaluate(`window.__spike.set(${multiplier},"forced")`);
      const forced=await page.evaluate('window.__spike.read()');
      await page.evaluate(`window.__spike.set(${multiplier},"loops")`);
      const loops=await page.evaluate('window.__spike.read()');
      const summary=({nodeBoxes,loopBoxes,...s})=>s;
      row.readings.push({multiplier,ordinary:summary(ordinary),forced:summary(forced),loops:summary(loops)});
      writeFileSync(new URL('./browser-report.json',import.meta.url),JSON.stringify([...output,row],null,2));
      console.error(`browser: ${viewport.width} ${multiplier}x node/forced/loop readings saved`);
    }
    // Positive controls exercise the same geometry code: co-locate two visible labels;
    // a 10 px predicted-width perturbation must fail the dimension predicate.
    row.controls=await page.evaluate(`(async()=>{ const s=window.__spike; await s.set(1,'all'); const r=s.read(); const a=r.nodeBoxes[0]; const b={...r.nodeBoxes[1],x1:a.x1,x2:a.x2,y1:a.y1,y2:a.y2}; return { overlapDetected:s.overlaps([a,b]).count===1, widthPerturbationRefused:Math.abs(a.intrinsicWidth-(a.expected.width+10))>2 }; })()`);
    output.push(row); console.log(JSON.stringify({viewport,l4:row.l4,readings:row.readings.map((r)=>({multiplier:r.multiplier,zoom:r.ordinary.zoom,shown:r.ordinary.shown,share:r.ordinary.share,overlaps:r.ordinary.nodeOverlaps.count,forcedLabels:r.forced.forcedTotal,forcedOverlaps:r.forced.nodeOverlaps.count,loopLabels:r.loops.loopLabels,loopOverlaps:r.loops.loopOverlaps.count,withLoopsOverlaps:r.loops.allOverlaps.count})),controls:row.controls,errors}));
    await page.close();
  }
} finally { await browser.close(); }
writeFileSync(new URL('./browser-report.json',import.meta.url),JSON.stringify(output,null,2));
if(output.some((r)=>r.errors.length || r.l4.share<.99 || r.readings.some((x)=>x.ordinary.nodeOverlaps.count!==0) || !r.controls.overlapDetected || !r.controls.widthPerturbationRefused)) process.exitCode=1;
