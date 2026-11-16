import { readFileSync } from 'node:fs';
import { frameFull } from '../src/network/geometry.ts';
import { normalizePath } from '../tools/layout-probe/shape.ts';
const network=JSON.parse(readFileSync('kb/generated/graph/clinical-network.json','utf8'));
const layout=JSON.parse(readFileSync('kb/generated/graph/clinical-network-layout.json','utf8'));
const nodes=new Map(layout.nodes.map(n=>[n.id,n]));
const fit=frameFull(layout,{width:288,height:320}).zoom;
for(const line of network.lines){
  const source=nodes.get(line.source);const target=nodes.get(line.target);
  const r=['acute-pain','subacute-pain','chronic-pain'].includes(target.id)?9:5;
  const dx=target.x-source.x;const dy=target.y-source.y;const distance=Math.hypot(dx,dy);const zoom=(r+1)/distance;
  if(zoom<fit||zoom>1)continue;
  const a={x:source.x*zoom,y:source.y*zoom};const b={x:target.x*zoom,y:target.y*zoom};
  const d=Math.hypot(b.x-a.x,b.y-a.y);const end={x:b.x-(r+1)*(b.x-a.x)/d,y:b.y-(r+1)*(b.y-a.y)/d};
  const targets=[...new Set(network.lines.filter(l=>l.source===line.source).filter(l=>{const t=nodes.get(l.target);const radius=['acute-pain','subacute-pain','chronic-pain'].includes(t.id)?9:5;return Math.abs(Math.hypot((t.x-source.x)*zoom,(t.y-source.y)*zoom)-radius-1)<=1e-6;}).map(l=>l.target))];
  console.log(JSON.stringify({line:line.id,source:line.source,target:line.target,zoom,fit,start:a,end,targets,shape:normalizePath(a,[{end,control:null}])}));break;
}
