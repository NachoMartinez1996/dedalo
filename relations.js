import {KINDS,templateLabel,inferKinship} from './kinship.js';
export function validateLinks(p){
 if(p.links===undefined)return;
 const ids=new Set(p.characters.map(c=>c.id)),seen=new Set();
 if(!Array.isArray(p.links)||p.links.length>500)throw Error('Relaciones inválidas.');
 for(const l of p.links){if(!l||typeof l.id!=='string'||!l.id||seen.has(l.id)||!ids.has(l.from)||!ids.has(l.to)||l.from===l.to||typeof l.label!=='string'||!l.label.trim()||l.label.length>240||typeof l.secret!=='boolean'||(l.kind!==undefined&&!Object.hasOwn(KINDS,l.kind)))throw Error('Relación inválida.');seen.add(l.id)}
}
import {pageList} from './components/lists.js';
export const RELATION_BOX={width:264,height:76,gapX:28,gapY:20,pad:20};
export function relationLayout(ids,focus=''){
 const {width:bw,height:bh,gapX,gapY,pad}=RELATION_BOX,positions=new Map();
 const outer=ids.filter(id=>id!==focus);
 if(focus&&ids.includes(focus)){
  const rows=Math.max(1,Math.ceil(outer.length/2)),w=3*bw+2*gapX+2*pad,h=rows*bh+(rows-1)*gapY+2*pad;
  positions.set(focus,[w/2,h/2]);
  const left=outer.slice(0,rows),right=outer.slice(rows);
  for(const [side,items] of [[0,left],[1,right]])items.forEach((id,i)=>positions.set(id,[side?w-pad-bw/2:pad+bw/2,(h-(items.length*bh+Math.max(0,items.length-1)*gapY))/2+bh/2+i*(bh+gapY)]));
  return {width:w,height:h,positions};
 }
 const cols=Math.min(3,Math.max(1,ids.length)),rows=Math.max(1,Math.ceil(ids.length/cols)),w=cols*bw+(cols-1)*gapX+2*pad,h=rows*bh+(rows-1)*gapY+2*pad;
 ids.forEach((id,i)=>positions.set(id,[pad+bw/2+(i%cols)*(bw+gapX),pad+bh/2+Math.floor(i/cols)*(bh+gapY)]));
 return {width:w,height:h,positions};
}
export function wrapRelationTitle(title,max=23,maxLines=3){
 const tokens=title.trim().split(/\s+/).flatMap(word=>{const arr=Array.from(word);if(arr.length<=max)return [word];const chunks=[];for(let i=0;i<arr.length;i+=max)chunks.push(arr.slice(i,i+max).join(''));return chunks});
 const lines=[];for(const token of tokens){const last=lines.at(-1);if(last&&Array.from(last+' '+token).length<=max)lines[lines.length-1]=last+' '+token;else lines.push(token)}
 if(lines.length<=maxLines)return lines;return [...lines.slice(0,maxLines-1),Array.from(lines[maxLines-1]).slice(0,max-1).join('')+'…'];
}
const focusByProject=new Map(),openByProject=new Map(),derivedByProject=new Map();
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const svg=(tag,attrs,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e};
function details(p,key,title){const d=el('details');d.className='sub-disclosure';d.append(el('summary',title));const id=p.id+':'+key;d.open=openByProject.get(id)||false;d.ontoggle=()=>openByProject.set(id,d.open);return d}
export function renderLinks(p,change,confirmAction){
 const root=document.getElementById('relation-map');root.replaceChildren();const links=p.links||[],chars=p.characters,derived=inferKinship(p);
 let editLink=()=>{};
 const derivedToggle=el('label',' Mostrar parentescos deducidos');derivedToggle.className='check';
 const showDerived=el('input');showDerived.type='checkbox';showDerived.checked=derivedByProject.get(p.id)!==false;
 derivedToggle.prepend(showDerived);root.append(derivedToggle);
 const known=new Map(chars.map(c=>[c.id,c]));
 const filterLabel=el('label','Explorar relaciones de');const filter=el('select');
 const all=el('option','Todo el reparto (lista completa)');all.value='';filter.append(all);
 for(const c of [...chars].sort((a,b)=>a.title.localeCompare(b.title,'es'))){const o=el('option',c.title);o.value=c.id;filter.append(o)}
 const remembered=focusByProject.get(p.id);filter.value=remembered!==undefined&&(remembered===''||known.has(remembered))?remembered:chars.length>18?chars.find(c=>links.some(l=>l.from===c.id||l.to===c.id))?.id||'':'';
 filterLabel.append(filter);root.append(filterLabel);const canvas=el('div');root.append(canvas);
 function draw(){
  canvas.replaceChildren();const focus=filter.value,visibleLinks=focus?links.filter(l=>l.from===focus||l.to===focus):links;
  const visibleDerived=showDerived.checked?(focus?derived.filter(l=>l.from===focus||l.to===focus):derived):[];
  focusByProject.set(p.id,focus);
  const connected=new Set([...visibleLinks,...visibleDerived].flatMap(l=>[l.from,l.to]));if(focus)connected.add(focus);
  const shown=focus?chars.filter(c=>connected.has(c.id)):chars;
  canvas.append(el('p',shown.length+' de '+chars.length+' fichas · '+visibleLinks.length+' vínculos guardados · '+visibleDerived.length+' deducidos'));
  if(visibleDerived.length)canvas.append(el('p','Líneas punteadas: parentescos deducidos. No se agregan al archivo como hechos declarados.','muted'));
  if(shown.length&&(focus||shown.length<=25)){
   const {width:w,height:h,positions:pos}=relationLayout(shown.map(c=>c.id),focus),{width:bw,height:bh}=RELATION_BOX;
   const map=svg('svg',{viewBox:'0 0 '+w+' '+h,width:w,height:h,role:'img','aria-label':'Mapa de relaciones; las líneas discontinuas representan secretos.'});
   for(const l of visibleLinks){const [x1,y1]=pos.get(l.from),[x2,y2]=pos.get(l.to);const line=svg('line',{x1,y1,x2,y2,stroke:'currentColor','stroke-opacity':'.6','stroke-width':2,...(l.secret?{'stroke-dasharray':'6 4'}:{})});line.append(svg('title',{},l.label));map.append(line)}
   for(const l of visibleDerived){const [x1,y1]=pos.get(l.from),[x2,y2]=pos.get(l.to);const line=svg('line',{x1,y1,x2,y2,stroke:'#68bba8','stroke-opacity':'.75','stroke-width':2,'stroke-dasharray':'2 6'});line.append(svg('title',{},l.label+' · Deducido por: '+l.explanation+(l.secret?' · Secreto narrativo':'')));map.append(line)}
   for(const c of shown){const [x,y]=pos.get(c.id),g=svg('g',{});g.append(svg('title',{},c.title),svg('rect',{x:x-bw/2,y:y-bh/2,width:bw,height:bh,rx:8,stroke:c.id===focus?'#69b99d':'#628494','stroke-width':c.id===focus?3:1}));const lines=wrapRelationTitle(c.title);const text=svg('text',{x,y:y-(lines.length-1)*8+4,'text-anchor':'middle','font-size':12,fill:'currentColor'});lines.forEach((line,i)=>text.append(svg('tspan',{x,dy:i?16:0},line)));g.append(text);map.append(g)}
   const wrap=el('div');wrap.className='relation-scroll';wrap.tabIndex=0;wrap.setAttribute('aria-label','Mapa desplazable');wrap.append(map);canvas.append(wrap);
  }else if(shown.length>25)canvas.append(el('p','Elegí un personaje para dibujar sus vínculos directos. El reparto completo y sus relaciones están debajo.'));
  if(!visibleLinks.length)canvas.append(el('p','Por ahora no tiene vínculos registrados.'));
  const names=details(p,'names','Fichas del mapa ('+shown.length+')'),nameList=el('div');names.append(nameList);pageList(nameList,shown,c=>el('p',c.title+' · '+c.role),p.id+':map-names:'+focus);canvas.append(names);
  const relations=details(p,'links','Vínculos ('+visibleLinks.length+')'),linkList=el('div');relations.append(linkList);pageList(linkList,visibleLinks,l=>{const row=el('div');row.className='state-row';row.append(el('span',known.get(l.from).title+' → '+known.get(l.to).title+' · '+l.label+(l.secret?' (secreto)':'')));const edit=el('button','Editar');edit.type='button';edit.onclick=()=>editLink(l);row.append(edit);const b=el('button','Quitar');b.type='button';b.onclick=async()=>{if(await confirmAction('¿Eliminar esta relación?'))change(p=>p.links=p.links.filter(x=>x.id!==l.id))};row.append(b);return row},p.id+':map-links:'+focus,{empty:'Sin vínculos.'});canvas.append(relations);
  if(showDerived.checked){const inferredSection=details(p,'inferred','Parentescos deducidos ('+visibleDerived.length+')'),inferredList=el('div');inferredSection.append(el('p','Cada parentesco se justifica mediante vínculos guardados. Revisá el árbol antes de usarlo en el guion. Los vínculos secretos generan deducciones también secretas.','muted'));pageList(inferredList,visibleDerived,r=>{const row=el('div');row.className='inferred-relation';row.append(el('strong',r.label));row.append(el('p','Deducido a partir de: '+r.explanation+(r.secret?' · Secreto narrativo':''),'muted'));return row},p.id+':map-inferred:'+focus,{empty:'No hay parentescos deducibles con los vínculos tipificados actuales.'});inferredSection.append(inferredList);canvas.append(inferredSection)}
 }
 showDerived.onchange=()=>{derivedByProject.set(p.id,showDerived.checked);draw()};filter.onchange=draw;draw();
 if(p.characters.length<2){root.append(el('p','Creá al menos dos personajes para vincularlos.'));return}
 const add=details(p,'add','Añadir o editar vínculo'),form=el('form');form.className='form-grid';
 let editingId='';
 const select=(title)=>{const l=el('label',title),s=el('select');for(const c of p.characters){const o=el('option',c.title);o.value=c.id;s.append(o)}l.append(s);form.append(l);return s};
 const from=select('Personaje'),to=select('Se relaciona con');to.selectedIndex=1;
 const typeLabel=el('label','Tipo de relación'),kind=el('select');
 for(const [id,text] of Object.entries(KINDS)){const option=el('option',text);option.value=id;kind.append(option)}
 typeLabel.append(kind);form.append(typeLabel);
 const l=el('label','Descripción del vínculo'),label=el('input');label.required=true;label.maxLength=240;l.append(label);form.append(l);
 const sl=el('label','Secreto narrativo'),secret=el('input');secret.type='checkbox';sl.append(secret);form.append(sl);
 const buttons=el('div');buttons.className='actions';const b=el('button','Añadir vínculo');b.type='submit';buttons.append(b);
 const cancel=el('button','Cancelar edición');cancel.type='button';cancel.hidden=true;buttons.append(cancel);form.append(buttons);
 const error=el('p');error.setAttribute('role','status');form.append(error);
 const reset=()=>{editingId='';from.selectedIndex=0;to.selectedIndex=1;kind.value='custom';label.value='';secret.checked=false;b.textContent='Añadir vínculo';cancel.hidden=true;error.textContent=''};
 kind.onchange=()=>{const defaultText=templateLabel(kind.value,known.get(from.value)?.kinshipGender||'unknown');if(!label.value.trim()||Object.values(KINDS).includes(label.value.trim())||label.dataset.generated==='true'){label.value=defaultText;label.dataset.generated='true'}};
 label.oninput=()=>{label.dataset.generated='false'};
 from.onchange=()=>{if(label.dataset.generated==='true')label.value=templateLabel(kind.value,known.get(from.value)?.kinshipGender||'unknown')};
 editLink=link=>{editingId=link.id;from.value=link.from;to.value=link.to;kind.value=link.kind||'custom';label.value=link.label;label.dataset.generated='false';secret.checked=link.secret;b.textContent='Guardar cambios';cancel.hidden=false;add.open=true;error.textContent='';add.scrollIntoView({block:'nearest'})};
 cancel.onclick=()=>{reset();label.dataset.generated='false'};
 form.onsubmit=e=>{e.preventDefault();try{if(from.value===to.value)throw Error('Elegí dos personajes diferentes.');if(!label.value.trim())throw Error('Describí el vínculo.');const record={id:editingId||crypto.randomUUID(),from:from.value,to:to.value,label:label.value.trim(),kind:kind.value,secret:secret.checked};change(p=>{p.links??=[];const index=p.links.findIndex(x=>x.id===record.id);if(index<0)p.links.push(record);else p.links.splice(index,1,record)})}catch(e){error.textContent=e.message}};
 add.append(el('p','Para obtener deducciones automáticas, elegí un parentesco específico. Los vínculos antiguos y las relaciones libres se conservan, pero no generan parentescos sin confirmar.','muted'),form);root.append(add)
}
