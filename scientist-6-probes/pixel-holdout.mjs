// Untimed synthetic functional probe: Canvas 2D vs separate WebGL2 area sampler, plus DOM-composited labels.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root=process.argv[2];
const ff=readFileSync(join(root,'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')).toString('base64');
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 const geom=await page.evaluate(()=>{
  const W=240,H=244;const cn=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
  const ctx=cn().getContext('2d',{willReadFrequently:true}),gl=cn().getContext('webgl2',{antialias:false,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL2 unavailable');
  const dbg=gl.getExtension('WEBGL_debug_renderer_info'),backend=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'not exposed';
  const vs='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(2.*p-1.,0.,1.);}';
  const fs='#version 300 es\nprecision highp float; uniform vec2 o,u;uniform float L,w,h;uniform int kind;uniform vec3 fg,bg;out vec4 color;float d(vec2 p){vec2 v=p-o;float x=dot(v,u),y=abs(dot(v,vec2(-u.y,u.x)));if(kind==0)return max(max(-x,x-L),y-w*.5);if(kind==1)return max(-x,(x/L+y/w-1.)/length(vec2(1./L,1./w)));return length(v)-w;}void main(){vec2 p=vec2(gl_FragCoord.x,h-gl_FragCoord.y);float dist=d(p),a=0.;if(dist < -1.)a=1.;else if(dist<=1.){for(int i=0;i<8;i++)for(int j=0;j<8;j++)if(d(p+(vec2(i,j)+.5)/8.-.5)<=0.)a+=1./64.;}color=vec4(mix(bg,fg,a),1.);}';
  const sh=(t,s)=>{let p=gl.createShader(t);gl.shaderSource(p,s);gl.compileShader(p);if(!gl.getShaderParameter(p,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(p));return p}; const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);gl.disable(gl.DITHER);gl.viewport(0,0,W,H);
  const loc=k=>gl.getUniformLocation(pr,k);const at=(x,y)=>4*(y*W+x),rgb=a=>'rgb('+a.join(' ')+')';
  const fit=(mode,dpr,phase,theme,ux,uy,kind)=>{
   const L=(kind===1?7:72)*dpr,w=(kind===0?1.5:kind===1?3:5)*dpr,ox=15+phase,oy=15+phase,nx=-uy,ny=ux;
   const bg=theme===0?[238,241,244]:[13,17,22],fg=kind===2?(theme===0?[180,25,162]:[213,70,206]):(theme===0?[120,131,143]:[92,102,114]);
   ctx.fillStyle=rgb(bg);ctx.fillRect(0,0,W,H);ctx.beginPath();ctx.strokeStyle=ctx.fillStyle=rgb(fg);ctx.lineWidth=w;
   if(kind===0){ctx.moveTo(ox,oy);ctx.lineTo(ox+ux*L,oy+uy*L);ctx.stroke()}else if(kind===1){ctx.moveTo(ox+nx*w,oy+ny*w);ctx.lineTo(ox+L*ux,oy+L*uy);ctx.lineTo(ox-nx*w,oy-ny*w);ctx.fill()}else {ctx.arc(ox,oy,w,0,2*Math.PI);ctx.fill()}
   const ref=ctx.getImageData(0,0,W,H).data,fc=[...fg];if(mode==='colour')fc[0]+=2;
   let sx=0,sy=0,sw=w;if(mode==='shift-normal'){sx=-nx;sy=-ny} else if(mode==='shift-tangent'){sx=-ux;sy=-uy} else if(mode==='shift-xy'){sx=Math.SQRT1_2;sy=-Math.SQRT1_2} else if(mode==='stale'){sx=-2.5;sy=-1.5} else if(mode==='width')sw-=1;
   gl.uniform2f(loc('o'),ox+sx,oy+sy);gl.uniform2f(loc('u'),ux,uy);gl.uniform1f(loc('L'),L);gl.uniform1f(loc('w'),sw);gl.uniform1f(loc('h'),H);gl.uniform1i(loc('kind'),kind);gl.uniform3fv(loc('fg'),(mode==='omit'?bg:fc).map(v=>v/255));gl.uniform3fv(loc('bg'),bg.map(v=>v/255));gl.drawArrays(gl.TRIANGLES,0,3);
   const got=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,got); if(gl.getError()!==gl.NO_ERROR)throw Error('readback error');
   const dir=fg.map((v,i)=>v-bg[i]),den=dir.reduce((a,v)=>a+v*v,0); const alpha=(p,i)=>Math.max(0,Math.min(1,dir.reduce((s,c,j)=>s+(p[i+j]-bg[j])*c,0)/den));
   const core={both:0,diff:0,bad:false}, sums=()=>({m:0,x:0,y:0}),A=sums(),B=sums(), bins=Array.from({length:8},()=>[sums(),sums()]);
   const caps=[[0,0],[0,0]];let mxCore=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=at(x,y),j=at(x,H-1-y),X=x+.5-ox,Y=y+.5-oy,t=X*ux+Y*uy,n=X*nx+Y*ny;
    const dist=kind===0?Math.max(-t,t-L,Math.abs(n)-w*.5):kind===1?Math.max(-t,(t/L+Math.abs(n)/w-1)/Math.hypot(1/L,1/w)):Math.hypot(X,Y)-w;
    if(Math.abs(dist)>1){for(let k=0;k<3;k++)mxCore=Math.max(mxCore,Math.abs(ref[i+k]-got[j+k]))}
    const a=alpha(ref,i),b=alpha(got,j);if(!a&&!b)continue;
    A.m+=a; A.x+=a*X; A.y+=a*Y; B.m+=b; B.x+=b*X; B.y+=b*Y;
    if(kind===0&&Math.abs(n)<=w*.5+3)for(const [ci,at] of [[0,0],[1,L]])if(t>=at-3&&t<at+3){caps[ci][0]+=a;caps[ci][1]+=b} if(kind===0){const bi=Math.floor((t/dpr-4)/8);if(bi>=0&&bi<8&&Math.abs(n)<=w/2+3){bins[bi][0].m+=a;bins[bi][1].m+=b;bins[bi][0].x+=a*n;bins[bi][1].x+=b*n}}
   }
   const centroid=B.m?Math.hypot(B.x/B.m-A.x/A.m,B.y/B.m-A.y/A.m):Number.POSITIVE_INFINITY;
   const cap=kind===0?Math.max(...caps.map(([a,b],i)=>{const [nearRef,nearGot]=bins[i?7:0];return Math.abs(a/(nearRef.m/(8*dpr))-b/(nearGot.m/(8*dpr)))})):0;return {core:mxCore,centroid,cap,area:Math.abs(B.m-A.m),areaFraction:Math.abs(B.m-A.m)/A.m,width:kind===0?Math.max(...bins.map(([a,b])=>Math.abs(a.m-b.m)/(8*dpr))):0,normal:kind===0?Math.max(...bins.map(([a,b])=>b.m?Math.abs(a.x/a.m-b.x/b.m):Infinity)):0,wrongArea:Math.abs(A.m-B.m)>Math.max(1,.10*A.m),nonempty:A.m>0&&B.m>0};
  };
  const checks=['core','centroid','areaFraction','width','normal','cap'],summary={};
  for(const mode of ['clean','shift-normal','shift-tangent','width','colour','omit','stale','shift-xy']){
   const a={n:0,pass:0,named:{},worst:{},min:{}};
   for(let R=1;R<=3;R++)for(const phase of [.25,.75])for(let t=0;t<=1;t++)for(const U of [[.6,.8],[12/13,5/13],[Math.SQRT1_2,Math.SQRT1_2]])for(let k=0;k<3;k++){
    if(mode!=='clean'&&((mode==='width'||mode==='shift-normal'||mode==='shift-tangent')&&k!==0||mode==='omit'&&k!==1||mode==='colour'&&k!==2))continue;
    const h=fit(mode,R,phase,t,...U,k);a.n++; const why=[]; if(h.core>1)why.push('core'); if(!h.nonempty)why.push('empty'); if(k!==0&&h.centroid>.45)why.push('centroid');if(h.cap>.45)why.push('cap'); if(h.wrongArea)why.push('mass'); if(h.width>.35)why.push('width');if(h.normal>.45)why.push('normal'); if(!why.length)a.pass++;for(const p of why)a.named[p]=(a.named[p]??0)+1;for(const p of checks){const v=h[p];if(Number.isFinite(v)){a.worst[p]=Math.max(v,a.worst[p]??0);a.min[p]=Math.min(v,a.min[p]??Infinity)}}
   }summary[mode]=a;
  }
  return {backend,w:W,h:H,samples:64,summary};
 }); console.log('geometry='+JSON.stringify(geom));await page.close();
 const labels=[];for(const r of [1,2,3]){const ctx=await browser.newContext({viewport:{width:480,height:100},deviceScaleFactor:r});const p=await ctx.newPage(); const css=160,ht=100;
  for(const dark of [false,true]){
   await p.setContent('<body style="margin:0"><div id="h" style="position:relative;width:480px;height:100px"></div></body>');
   await p.evaluate(async ({r,dark,ff})=>{const f=new FontFace('ProbeAtkinson','url(data:font/woff2;base64,'+ff+')',{weight:'100 900'});document.fonts.add(await f.load());const bg=dark?'#0d1116':'#eef1f4',fg=dark?'#f2f4f7':'#171b21';
    function cv(i){const c=document.createElement('canvas');c.width=160*r;c.height=100*r;c.style.cssText='position:absolute;top:0;left:'+160*i+'px;width:160px;height:100px';document.getElementById('h').append(c);const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);return x}
    for(let i=0;i<3;i++){const b=cv(i);b.fillStyle=bg;b.fillRect(0,0,160,100);const x=i===2?cv(i):b;x.font='600 13px "ProbeAtkinson"';x.textAlign='center';x.textBaseline='alphabetic';x.textRendering='geometricPrecision';x.lineJoin='round';x.lineWidth=6;x.strokeStyle=bg;x.fillStyle=fg;for(let j=0;j<4;j++){const X=80+(.125+j*.125)/r,Y=17+j*17+(.125*j)/r; x.strokeText('opioid therapy',X,Y);x.fillText('opioid therapy',X,Y)}}
   },{r,dark,ff});await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));const png=await p.screenshot({animations:'disabled',scale:'device'});
   const out=await p.evaluate(async ({b64,css,ht,r})=>{const im=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());const c=new OffscreenCanvas(im.width,im.height),g=c.getContext('2d');g.drawImage(im,0,0);const ds=[0,1,2].map((j)=>g.getImageData(j*css*r,0,css*r,ht*r).data);const diff=(a,b)=>{let count=0,max=0;const hist={};for(let i=0;i<a.length;i+=4){const m=Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])));if(m){count++;max=Math.max(max,m);hist[m]=(hist[m]??0)+1}}return {count,max,hist}};return {aa:diff(ds[0],ds[1]),split:diff(ds[0],ds[2])}}, {b64:png.toString('base64'),css,ht,r}); labels.push({r,dark,...out});
  }await ctx.close();} console.log('labels='+JSON.stringify(labels));
}finally{await browser.close()}
