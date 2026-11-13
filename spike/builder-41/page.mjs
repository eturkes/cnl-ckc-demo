import cytoscape from 'cytoscape';
const data = await (await fetch('./layout-a.json')).json();
await document.fonts.load(`${data.font.weight} ${data.font.px}px "Atkinson Hyperlegible Next"`);
const pains = new Set(data.painRow.map((n) => n.id));
const byId = new Map(data.nodes.map((n) => [n.id, n]));
const cy = cytoscape({ container: document.getElementById('canvas'), elements: [...data.nodes.map((n) => ({ data: { id: n.id }, position: n.position, classes: pains.has(n.id) ? 'pain' : '' })), ...data.lines.map((e) => ({ data: e }))], style: [
  { selector:'node', style: { width:8, height:8, 'background-color':'#396a72', label:'', color:'#20363b', 'font-family':'Atkinson Hyperlegible Next', 'font-weight': data.font.weight, 'font-size':data.font.px, 'text-wrap':'wrap', 'text-max-width':999999, 'text-valign':'center', 'text-halign':'center', 'text-outline-color':'#fff', 'text-outline-width':0 } },
  { selector:'node.pain', style:{ 'background-color':'#956200', width:18,height:18 } },
  { selector:'edge', style:{ width:1, 'line-color':'#b6c2c5', 'target-arrow-color':'#b6c2c5', 'target-arrow-shape':'triangle', 'arrow-scale':0.7, 'curve-style':'bezier', 'font-family':'Atkinson Hyperlegible Next', 'font-weight': data.font.weight, 'font-size':data.font.px, 'text-wrap':'wrap', 'text-max-width':999999, color:'#20363b', 'text-background-color':'#fff', 'text-background-opacity':1 } },
], layout:{ name:'preset' }, minZoom:0.000001, maxZoom:100, autounselectify:true, autoungrabify:true, motionBlur:false });
cy.fit(cy.nodes(), 24);
const fitZoom = cy.zoom(), fitPan = { ...cy.pan() };
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const forced = new Set(cy.getElementById('acute-pain').closedNeighborhood().nodes().map((n) => n.id()));
let activeMode = 'normal';
const styleLabels = () => {
  const z = cy.zoom(), mode = activeMode;
  cy.batch(() => {
    cy.nodes().forEach((n) => { const own = byId.get(n.id()); n.style({ label: mode==='all' || own.revealZoom <= z || mode==='forced' && forced.has(n.id()) ? own.label.text : '', 'font-size': data.font.px/z }); });
    cy.edges().forEach((e) => e.style({ label: mode==='loops' && e.isLoop() ? e.data('verb') : '', 'font-size': data.font.px/z }));
  });
  const shown = cy.nodes().filter((n) => n.style('label') !== '').length;
  document.getElementById('status').textContent = `${shown} of ${data.nodes.length} concept labels; ${(z/fitZoom).toFixed(1)}× fit; zoom ${z.toFixed(4)}`;
};
cy.on('zoom', styleLabels);
const set = async (multiplier = 1, mode = 'normal') => {
  activeMode = mode;
  cy.zoom(fitZoom * multiplier); cy.pan({ x: cy.width()/2 - (cy.width()/2-fitPan.x)*multiplier, y: cy.height()/2 - (cy.height()/2-fitPan.y)*multiplier });
  styleLabels();
  await nextFrame();
};
const boxes = (elements) => elements.filter((e) => e.style('label') !== '').map((e) => {
  e.boundingBox({ includeLabels:true, useCache:false });
  const b = e._private.labelBounds.main;
  const z = cy.zoom(), pan = cy.pan();
  return { id:e.id(), kind:e.isNode()?'node':'loop', x1:b.x1*z+pan.x, x2:b.x2*z+pan.x, y1:b.y1*z+pan.y, y2:b.y2*z+pan.y, w:b.w*z, h:b.h*z, intrinsicWidth:e._private.rstyle.labelWidth*z, intrinsicHeight:e._private.rstyle.labelHeight*z, expected:e.isNode()?byId.get(e.id()).label:undefined };
});
const overlaps = (items) => {
  let count = 0; const pairs = [];
  for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++) {
    const a=items[i], b=items[j];
    if (Math.min(a.x2,b.x2)>Math.max(a.x1,b.x1)+0.0001 && Math.min(a.y2,b.y2)>Math.max(a.y1,b.y1)+0.0001) { count++; if(pairs.length<5) pairs.push([a.id,b.id]); }
  }
  return { count,pairs };
};
const read = () => {
  const nodeBoxes=boxes(cy.nodes()), loopBoxes=boxes(cy.edges().filter((e)=>e.isLoop()));
  return { zoom:cy.zoom(), total:data.nodes.length, shown:nodeBoxes.length, share:nodeBoxes.length/data.nodes.length, forcedTotal:forced.size, nodeOverlaps:overlaps(nodeBoxes), loopLabels:loopBoxes.length, loopOverlaps:overlaps(loopBoxes), allOverlaps:overlaps([...nodeBoxes,...loopBoxes]), nodeBoxes, loopBoxes };
};
window.__spike = { cy, data, set, read, fitZoom, overlaps };
await set(); window.__ready=true;
