export function validateLinks(p){
 if(p.links===undefined)return;
 const ids=new Set(p.characters.map(c=>c.id)),seen=new Set();
 if(!Array.isArray(p.links)||p.links.length>500)throw Error('Relaciones inválidas.');
 for(const l of p.links){if(!l||typeof l.id!=='string'||!l.id||seen.has(l.id)||!ids.has(l.from)||!ids.has(l.to)||l.from===l.to||typeof l.label!=='string'||!l.label.trim()||l.label.length>240||typeof l.secret!=='boolean')throw Error('Relación inválida.');seen.add(l.id)}
}
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const svg=(tag,attrs,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e};
export function renderLinks(p,change,confirmAction){
 const root=document.getElementById('relation-map');root.replaceChildren();const links=p.links||[],chars=p.characters;
 const known=new Map(chars.map(c=>[c.id,c]));
 const filterLabel=el('label','Explorar relaciones de');const filter=el('select');
 const all=el('option','Todo el reparto (lista completa)');all.value='';filter.append(all);
 for(const c of [...chars].sort((a,b)=>a.title.localeCompare(b.title,'es'))){const o=el('option',c.title);o.value=c.id;filter.append(o)}
 if(chars.length>18)filter.value=chars.find(c=>links.some(l=>l.from===c.id||l.to===c.id))?.id||'';
 filterLabel.append(filter);root.append(filterLabel);const canvas=el('div');root.append(canvas);
 function draw(){
  canvas.replaceChildren();const focus=filter.value,visibleLinks=focus?links.filter(l=>l.from===focus||l.to===focus):links;
  const connected=new Set(visibleLinks.flatMap(l=>[l.from,l.to]));if(focus)connected.add(focus);
  const shown=focus?chars.filter(c=>connected.has(c.id)):chars;
  canvas.append(el('p',shown.length+' de '+chars.length+' fichas · '+visibleLinks.length+' vínculos'));
  if(shown.length&&shown.length<=25){
   const w=760,h=Math.max(360,shown.length*38),map=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Mapa de relaciones; las líneas discontinuas representan secretos.'});
   const pos=new Map();const outer=shown.filter(c=>c.id!==focus);if(focus)pos.set(focus,[w/2,h/2]);
   outer.forEach((c,i)=>{const a=2*Math.PI*i/outer.length-Math.PI/2;pos.set(c.id,[w/2+(w/2-125)*Math.cos(a),h/2+(h/2-35)*Math.sin(a)])});
   for(const l of visibleLinks){const [x1,y1]=pos.get(l.from),[x2,y2]=pos.get(l.to);const line=svg('line',{x1,y1,x2,y2,stroke:'currentColor','stroke-opacity':'.6','stroke-width':2,...(l.secret?{'stroke-dasharray':'6 4'}:{})});line.append(svg('title',{},l.label));map.append(line)}
   for(const c of shown){const [x,y]=pos.get(c.id),g=svg('g',{});g.append(svg('title',{},c.title),svg('rect',{x:x-112,y:y-17,width:224,height:34,rx:7,stroke:c.id===focus?'#69b99d':'#628494','stroke-width':c.id===focus?3:1}));g.append(svg('text',{x,y:y+4,'text-anchor':'middle','font-size':13,fill:'currentColor'},c.title.length>30?c.title.slice(0,28)+'…':c.title));map.append(g)}
   const wrap=el('div');wrap.className='relation-scroll';wrap.append(map);canvas.append(wrap);
  }else if(shown.length>25)canvas.append(el('p','Elegí un personaje para dibujar sus vínculos directos. El reparto completo y sus relaciones están debajo.'));
  if(!visibleLinks.length)canvas.append(el('p','Por ahora no tiene vínculos registrados.'));
  const names=el('details');names.append(el('summary','Fichas del mapa ('+shown.length+')'));for(const c of shown)names.append(el('p',c.title+' · '+c.role));canvas.append(names);
  for(const l of visibleLinks){const row=el('div');row.className='state-row';row.append(el('span',known.get(l.from).title+' → '+known.get(l.to).title+' · '+l.label+(l.secret?' (secreto)':'')));const b=el('button','Quitar');b.type='button';b.onclick=async()=>{if(await confirmAction('¿Eliminar esta relación?'))change(p=>p.links=p.links.filter(x=>x.id!==l.id))};row.append(b);canvas.append(row)}
 }
 filter.onchange=draw;draw();
 if(p.characters.length<2){root.append(el('p','Creá al menos dos personajes para vincularlos.'));return}
 const form=el('form');form.className='form-grid';const select=(title)=>{const l=el('label',title),s=el('select');for(const c of p.characters){const o=el('option',c.title);o.value=c.id;s.append(o)}l.append(s);form.append(l);return s};const from=select('Personaje'),to=select('Se relaciona con');to.selectedIndex=1;const l=el('label','Relación'),label=el('input');label.required=true;label.maxLength=240;l.append(label);form.append(l);const sl=el('label','Secreto narrativo'),secret=el('input');secret.type='checkbox';sl.append(secret);form.append(sl);const b=el('button','Añadir vínculo');b.type='submit';form.append(b);const error=el('p');error.setAttribute('role','status');form.append(error);form.onsubmit=e=>{e.preventDefault();try{if(from.value===to.value)throw Error('Elegí dos personajes diferentes.');change(p=>{p.links??=[];p.links.push({id:crypto.randomUUID(),from:from.value,to:to.value,label:label.value.trim(),secret:secret.checked})})}catch(e){error.textContent=e.message}};root.append(form)
}
