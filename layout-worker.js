// The bundled ELK also contains a standalone worker entry. Select its embedded
// layout factory when it is hosted inside our own diagram worker.
self.document={};
importScripts('./elk.bundled.js','./netlistsvg.bundle.js');
// Retain actual Yosys bit IDs on every pin. Additional ports below mark the cut
// between the displayed neighborhood and the rest of the real netlist.
function neighborhood(mod,focus){
  const cells=mod.cells||{},center=cells[focus];if(!center)throw Error('找不到所选器件。');
  const bitsOf=c=>Object.values(c.connections).flat().filter(b=>typeof b==='number');
  const centerBits=new Set(bitsOf(center)), kept=Object.create(null);kept[focus]=center;
  let size=1;for(const [name,c] of Object.entries(cells)){if(name!==focus&&size<25&&bitsOf(c).some(b=>centerBits.has(b))){kept[name]=c;size++;}}
  const bits=new Set(Object.values(kept).flatMap(bitsOf)),outside=new Map(),ports=Object.create(null),names=Object.create(null),covered=new Set();
  function mark(bit,dir){if(!bits.has(bit))return;const prev=outside.get(bit);outside.set(bit,prev&&prev!==dir?'inout':dir);}
  for(const [name,c] of Object.entries(cells))if(!Object.hasOwn(kept,name))for(const [pin,wire] of Object.entries(c.connections)){
    const dir=c.port_directions?.[pin];for(const b of wire)mark(b,dir==='input'?'output':dir==='output'?'input':'inout');}
  for(const [name,p] of Object.entries(mod.ports||{})){
    if(p.bits.every(b=>bits.has(b))){ports[name]=p;for(const b of p.bits)covered.add(b);}
    else for(const b of p.bits)mark(b,p.direction);}
  for(const [name,n] of Object.entries(mod.netnames||{}))if(n.bits.every(b=>bits.has(b)))names[name]=n;
  for(const [b,direction] of outside)if(!covered.has(b)){let key='boundary_'+b;while(Object.hasOwn(ports,key))key+='_';ports[key]={direction,bits:[b]};}
  return {attributes:{top:1},ports,cells:kept,netnames:names};
}
self.onmessage=async({data})=>{
  try{
    const mod=data.focus?neighborhood(data.module,data.focus):data.module;mod.attributes={...mod.attributes,top:1};
    const skin=netlistsvg.digitalSkin.replace('<s:layoutEngine','<s:layoutEngine org.eclipse.elk.layered.crossingMinimization.strategy="LAYER_SWEEP" org.eclipse.elk.layered.spacing.nodeNodeBetweenLayers="45"');
    const svg=await netlistsvg.render(skin,{modules:{[data.name]:mod}});
    postMessage({svg});
  }catch(e){postMessage({error:e.message||String(e)});}
};
