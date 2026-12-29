import {validateLinks} from './relations.js';
import {validateConversations,auditConversations} from './dialogue.js';
export const SCHEMA=1;
export const uid=()=>crypto.randomUUID();
export const kinds={linear:'Escena lineal',dialogue:'Diálogo',mission:'Misión / objetivo',environment:'Narrativa ambiental',system:'Evento / mecánica',ending:'Desenlace'};
export const elements={location:'Lugar',faction:'Facción',object:'Objeto',lore:'Trasfondo',mechanic:'Mecánica narrativa',theme:'Tema',secret:'Secreto narrativo',relation:'Relación entre personajes',note:'Nota de autor',fact:'Dato narrativo'};
export const threadTypes={health:'Salud / enfermedad',competition:'Competición / desafío',promise:'Promesa / compromiso',travel:'Viaje / desplazamiento',conflict:'Conflicto interpersonal',mystery:'Misterio / secreto',other:'Otro hilo narrativo'};
export const threadStatuses={pending:'Pendiente de resolución',open:'Deliberadamente abierto',resolved:'Resuelto'};
export const threadLabel=t=>threadTypes[t.kind]||threadTypes.other;
export function threadSummary(p){const threads=p.threads||[];return {total:threads.length,pending:threads.filter(t=>t.status==='pending'),open:threads.filter(t=>t.status==='open'),resolved:threads.filter(t=>t.status==='resolved')};}
export function threadsMarkdown(p){const report=threadSummary(p);return ['## Cabos sueltos narrativos',`Total: ${report.total} · Pendientes: ${report.pending.length} · Abiertos deliberadamente: ${report.open.length} · Resueltos: ${report.resolved.length}`, ...['pending','open','resolved'].flatMap(status=>[`
### ${threadStatuses[status]}`, ...report[status].map(t=>['- **'+t.title+'** ('+threadLabel(t)+')',t.setup&&'  - Planteamiento: '+t.setup,t.resolution&&'  - Desenlace / decisión: '+t.resolution,t.source&&'  - Evidencia: '+t.source,t.characters?.length&&'  - Personajes: '+t.characters.map(id=>p.characters.find(c=>c.id===id)?.title||id).join(', '),t.scenes?.length&&'  - Escenas: '+t.scenes.map(id=>p.scenes.find(s=>s.id===id)?.title||id).join(', ')].filter(Boolean).join('\n'))])].join('\n');}
// Heuristic text search: produces leads for author review, never canonical claims.
const THREAD_PATTERNS={
 health:/\b(enferm\w*|dolor\w*|hospital|m[eé]dic\w*|sangr\w*|veterinari\w*|curar|recuper\w*)\b/i,
 competition:/\b(copa|torneo|campeonat\w*|competici[oó]n|partido|finalista|trofeo)\b/i,
 promise:/\b(promet\w*|promesa\w*|juramento|compromiso|jurar)\b/i,
 travel:/\b(viaje\w*|viajar|vacaciones|partir|regresar|regreso|visitar\w*|destino)\b/i,
 conflict:/\b(pele\w*|discut\w*|enemig\w*|rencor|reconcili\w*|traici[oó]n|amenaz\w*)\b/i,
 mystery:/\b(misteri\w*|secreto\w*|desaparec\w*|investig\w*|averiguar)\b/i
};
export function suggestThreads(p,{limit=40}={}){
 const sources=p.scenes.flatMap(s=>[{text:[s.body,s.objective,s.trigger].filter(Boolean).join(' '),source:'Escena: '+s.title,scenes:[s.id]}]);
 for(const c of p.conversations||[]){sources.push({text:[c.intro,c.notes].filter(Boolean).join(' '),source:'Conversación: '+c.title,scenes:[]});for(const q of c.questions){sources.push({text:q.text+' '+q.notes,source:'Pregunta: '+c.title,scenes:[]});for(const a of q.answers)if(a.reply)sources.push({text:a.reply,source:'Réplica '+a.quality+' (ruta potencialmente alternativa): '+c.title,scenes:[]})}}
 const suggestions=[],seen=new Set();
 for(const src of sources){const sentences=src.text.split(/[.!?;\n]+/).map(s=>s.trim()).filter(s=>s.length>=12);for(const line of sentences){for(const [kind,regex] of Object.entries(THREAD_PATTERNS)){if(!regex.test(line.normalize("NFD").replace(/\p{M}/gu,"")))continue;const normalized=line.toLocaleLowerCase('es').replace(/\s+/g,' ').slice(0,170);const key=kind+'|'+normalized;if(seen.has(key))continue;seen.add(key);if((p.threads||[]).some(t=>t.kind===kind&&(t.setup||'').toLocaleLowerCase('es').includes(normalized.slice(0,75))))continue;suggestions.push({kind,excerpt:line.slice(0,280),source:src.source,scenes:src.scenes});if(suggestions.length>=limit)return suggestions}}}
 return suggestions;
}
export const canonTypes={explicit:'Canon explícito',implicit:'Canon implícito',alternative:'Canon revelado en rutas alternativas',inference:'Inferencia',hypothesis:'Hipótesis',noncanon:'No canónico'};
export const canonHelp={explicit:'Establecido en la obra.',implicit:'Confirmado por el autor, aunque no se explicite en la obra.',alternative:'Información verdadera revelada en acontecimientos o rutas no canónicos.',inference:'Deducción razonable a partir del material existente.',hypothesis:'Posibilidad todavía no confirmada por el autor.',noncanon:'Información que contradice el universo oficial.'};
export const canonLabel=e=>canonTypes[e.canon]||'Sin clasificar';
export function filterBibleElements(p,{canon='',subject='',query=''}={}){const q=query.trim().toLocaleLowerCase('es');return p.elements.filter(e=>(!canon||(canon==='unclassified'?!e.canon:e.canon===canon))&&(!subject||e.subjects?.includes(subject))&&(!q||[e.title,e.notes,e.source||'',canonLabel(e),...(e.subjects||[]).map(id=>p.characters.find(c=>c.id===id)?.title||'')].join(' ').toLocaleLowerCase('es').includes(q)))}
export function elementMarkdown(e,p){return [e.title,canonLabel(e),e.source&&'Fuente: '+e.source,e.subjects?.length&&'Personajes: '+e.subjects.map(id=>p.characters.find(c=>c.id===id)?.title).join(', '),e.notes].filter(Boolean).join('\n')}
// Preserve IDs and links while synchronizing exact labels in relationship summaries.
export function renameCharacterReferences(p,previous,next){
 if(!previous||previous===next)return;
 for(const c of p.characters)c.relationships=c.relationships.split(';').map(part=>part.split('→').map(piece=>{
  const value=piece.trim(),suffix=value.endsWith(' (secreto)')?' (secreto)':'';
  if(value!==previous+suffix)return piece;
  return piece.replace(previous,next);
 }).join('→')).join(';');
}
export function removeCharacterReferences(p,id){for(const e of p.elements)if(e.subjects)e.subjects=e.subjects.filter(x=>x!==id);for(const t of p.threads||[])t.characters=t.characters.filter(x=>x!==id)}
export const ops={eq:'es igual a',ne:'es distinto de',gt:'es mayor que',gte:'es mayor o igual que',lt:'es menor que',lte:'es menor o igual que'};
export const effects={set:'Asignar',add:'Sumar',toggle:'Invertir'};
const isText=(v,n=15000)=>typeof v==='string'&&v.length<=n;
const idOK=s=>isText(s,100)&&s.length>0;
function ensure(ok,m){if(!ok)throw Error(m)}
function unique(items,m){ensure(Array.isArray(items),m);const ids=new Set();for(const x of items){ensure(x&&idOK(x.id)&&!ids.has(x.id),m);ids.add(x.id)}return ids}
export function valueFor(type,value){if(type==='boolean'){if(value===true||value==='true')return true;if(value===false||value==='false')return false;throw Error('Elegí verdadero o falso.')}if(type==='number'){if(typeof value==='string'&&!value.trim())throw Error('Ingresá un número.');const n=Number(value);if(!Number.isFinite(n))throw Error('Ingresá un número válido.');return n}if(type==='text')return String(value);throw Error('Tipo de variable desconocido.')}
const typed=(v,t)=>t==='boolean'?typeof v==='boolean':t==='number'?typeof v==='number'&&Number.isFinite(v):t==='text'&&isText(v,2000);
export function checkRules(rules,vars,mode){ensure(Array.isArray(rules)&&rules.length<=200,'Reglas inválidas.');for(const r of rules){const v=vars.find(v=>v.id===r.variable);ensure(v,'Variable no encontrada.');if(mode==='condition'){ensure(Object.hasOwn(ops,r.op)&&(['eq','ne'].includes(r.op)||v.type==='number'),'Operador no válido para esta variable.');ensure(typed(r.value,v.type),'Valor de condición inválido.')}else{ensure(Object.hasOwn(effects,r.op)&&(r.op==='set'||r.op==='add'&&v.type==='number'||r.op==='toggle'&&v.type==='boolean'),'Consecuencia incompatible con variable.');ensure(r.op==='toggle'||typed(r.value,v.type),'Valor de consecuencia inválido.')}}}
export function validate(a){ensure(a&&a.schema===SCHEMA,'Formato de Dédalo no reconocido.');unique(a.projects,'Proyectos inválidos.');for(const p of a.projects){if(p.conversations!==undefined)validateConversations(p.conversations);ensure(isText(p.title,160)&&p.title.trim()&&isText(p.summary)&&isText(p.world),'Proyecto inválido.');const acts=unique(p.acts,'Actos inválidos.'),chars=unique(p.characters,'Personajes inválidos.'),els=unique(p.elements,'Elementos de universo inválidos.'),vars=unique(p.variables,'Variables inválidas.'),scenes=unique(p.scenes,'Escenas inválidas.');validateLinks(p);if(p.threads!==undefined){unique(p.threads,'Hilos narrativos inválidos.');for(const t of p.threads)ensure(isText(t.title,160)&&t.title.trim()&&Object.hasOwn(threadTypes,t.kind)&&Object.hasOwn(threadStatuses,t.status)&&isText(t.setup)&&isText(t.resolution)&&isText(t.source,2000)&&Array.isArray(t.characters)&&t.characters.every(id=>chars.has(id))&&new Set(t.characters).size===t.characters.length&&Array.isArray(t.scenes)&&t.scenes.every(id=>scenes.has(id))&&new Set(t.scenes).size===t.scenes.length,'Hilo narrativo inválido.');}ensure(p.start===''||scenes.has(p.start),'Escena inicial inexistente.');
for(const x of p.acts)ensure(isText(x.title,160)&&x.title.trim()&&isText(x.notes),'Acto inválido.');
for(const x of p.variables)ensure(isText(x.title,160)&&x.title.trim()&&typed(x.initial,x.type),'Variable inválida.');
for(const x of p.characters)ensure(isText(x.title,160)&&x.title.trim()&&isText(x.role)&&isText(x.voice)&&isText(x.motivation)&&isText(x.relationships)&&isText(x.notes)&&(x.kinshipGender===undefined||['unknown','female','male','neutral'].includes(x.kinshipGender))&&(x.alive===''||p.variables.some(v=>v.id===x.alive&&v.type==='boolean')),'Personaje inválido.');
for(const x of p.elements)ensure(isText(x.title,160)&&x.title.trim()&&Object.hasOwn(elements,x.kind)&&isText(x.notes)&&(x.canon===undefined||x.canon===''||typeof x.canon==='string'&&Object.hasOwn(canonTypes,x.canon))&&(x.source===undefined||isText(x.source,2000))&&(x.subjects===undefined||Array.isArray(x.subjects)&&x.subjects.every(id=>chars.has(id))&&new Set(x.subjects).size===x.subjects.length),'Elemento de universo inválido.');
for(const s of p.scenes){ensure(isText(s.title,160)&&s.title.trim()&&Object.hasOwn(kinds,s.kind)&&(s.act===''||acts.has(s.act))&&isText(s.body)&&isText(s.direction)&&isText(s.objective)&&isText(s.trigger)&&Array.isArray(s.cast)&&s.cast.every(id=>chars.has(id))&&new Set(s.cast).size===s.cast.length,'Escena inválida.');checkRules(s.conditions,p.variables,'condition');checkRules(s.effects,p.variables,'effect');unique(s.choices,'Transiciones inválidas.');for(const c of s.choices){ensure(isText(c.label,240)&&c.label.trim()&&scenes.has(c.target),'Transición inválida o escena de destino ausente.');checkRules(c.conditions,p.variables,'condition');checkRules(c.effects,p.variables,'effect')}}}
return a}
export function freshProject(title){return {id:uid(),title,summary:'',world:'',acts:[],characters:[],elements:[],variables:[],scenes:[],conversations:[],threads:[],start:''}}
export function emptyArchive(){return {schema:SCHEMA,projects:[]}}
export function mergeArchive(a,b){validate(a);validate(b);const out=structuredClone(a);for(const p of b.projects){const old=out.projects.find(x=>x.id===p.id);if(!old)out.projects.push(structuredClone(p));else if(JSON.stringify(old)!==JSON.stringify(p))out.projects.push({...structuredClone(p),id:uid(),title:(p.title.slice(0,145)+' (importado)')})}return validate(out)}
export function copyBible(source,dest){const p=structuredClone(dest),vMap=new Map(),cMap=new Map();for(const v of source.variables){const id=uid();vMap.set(v.id,id);p.variables.push({...structuredClone(v),id})}for(const c of source.characters){const id=uid();cMap.set(c.id,id);p.characters.push({...structuredClone(c),id,alive:vMap.get(c.alive)||''})}if(source.links?.length){p.links??=[];for(const l of source.links)p.links.push({...l,id:uid(),from:cMap.get(l.from),to:cMap.get(l.to)})}for(const e of source.elements)p.elements.push({...structuredClone(e),id:uid(),...(e.subjects?{subjects:e.subjects.map(id=>cMap.get(id))}:{})});if(source.threads?.length){p.threads??=[];for(const t of source.threads)p.threads.push({...structuredClone(t),id:uid(),characters:(t.characters||[]).map(id=>cMap.get(id)).filter(Boolean),scenes:[]})}if(!p.world)p.world=source.world;return p}
export const initialState=p=>Object.fromEntries(p.variables.map(v=>[v.id,v.initial]));
export function matches(state,rules){return rules.every(({variable,op,value})=>{const x=state[variable];switch(op){case'eq':return x===value;case'ne':return x!==value;case'gt':return x>value;case'gte':return x>=value;case'lt':return x<value;case'lte':return x<=value;default:return false}})}
export function apply(state,rules){const next={...state};for(const r of rules){if(r.op==='set')next[r.variable]=r.value;else if(r.op==='toggle')next[r.variable]=!next[r.variable];else if(r.op==='add'){const val=next[r.variable]+r.value;if(!Number.isFinite(val))throw Error('Una consecuencia produjo un número fuera de rango.');next[r.variable]=val}else throw Error('Consecuencia desconocida.')}return next}
export function enter(p,id,state){const s=p.scenes.find(s=>s.id===id);if(!s||!matches(state,s.conditions))return null;return {scene:id,state:apply(state,s.effects)}}
export function available(p,run){const s=p.scenes.find(s=>s.id===run.scene);if(!s||s.kind==='ending')return [];return s.choices.map(c=>{try{if(!matches(run.state,c.conditions))return {choice:c,reason:'No cumple la condición'};const next=enter(p,c.target,apply(run.state,c.effects));return next?{choice:c,next}:{choice:c,reason:'La escena de destino no admite este estado'}}catch(e){return {choice:c,reason:e.message}}})}
export function start(p){return p.start?enter(p,p.start,initialState(p)):null}
export function stateKey(p,run){return JSON.stringify([run.scene,p.variables.map(v=>run.state[v.id])])}
export function audit(p,limit=2500){const structural=new Set(),reached=new Set(),usedChoices=new Set(),ends=new Set(),dead=new Set(),casts=new Set(),issues=[],q=[];let loops=0,processed=0,truncated=false;
const graph=p.start?[p.start]:[];while(graph.length){const id=graph.pop();if(structural.has(id))continue;structural.add(id);const s=p.scenes.find(x=>x.id===id);if(s&&s.kind!=='ending')graph.push(...s.choices.map(c=>c.target))}
if(!p.start)issues.push(p.scenes.length===0&&p.conversations?.length?{type:'info',text:'Proyecto de conversaciones independientes. El análisis de escenas no evalúa sus rutas; usá la simulación de Conversaciones.'}:{type:'error',text:'No hay escena inicial.'});else{try{const first=start(p);if(first)q.push(first);else issues.push({type:'error',text:'La escena inicial no cumple sus condiciones.'})}catch(e){issues.push({type:'error',text:e.message})}}
const seen=new Set(q.map(r=>stateKey(p,r)));for(let i=0;i<q.length&&processed<limit;i++){const r=q[i],s=p.scenes.find(s=>s.id===r.scene);processed++;reached.add(s.id);for(const c of p.characters.filter(c=>s.cast.includes(c.id)&&c.alive&&r.state[c.alive]===false))casts.add(s.title+' · '+c.title);if(s.kind==='ending'){ends.add(s.id);continue}const enabled=available(p,r).filter(x=>x.next);if(!enabled.length)dead.add(s.title);for(const x of enabled){usedChoices.add(s.id+'/'+x.choice.id);const k=stateKey(p,x.next);if(seen.has(k)){loops++;continue}if(q.length>=limit){truncated=true;continue}seen.add(k);q.push(x.next)}}
if(casts.size)for(const s of casts)issues.push({type:'warning',text:'Personaje marcado como no vivo al aparecer: '+s+'. Revisá si es intencional (recuerdo, fantasma, etc.).'});
for(const s of dead)issues.push({type:'warning',text:'Escena sin salida disponible en al menos un estado: '+s});
for(const s of p.scenes){if(!structural.has(s.id))issues.push({type:'error',text:'Sin ruta estructural desde el inicio: '+s.title});else if(!reached.has(s.id))issues.push({type:truncated?'info':'warning',text:(truncated?'No hallada dentro del límite: ':'Sin estado alcanzable: ')+s.title});if(s.kind==='ending'&&s.choices.length)issues.push({type:'warning',text:'Desenlace con transiciones que no se ejecutarán: '+s.title});if(s.kind!=='ending')for(const c of s.choices)if(!usedChoices.has(s.id+'/'+c.id))issues.push({type:'info',text:(truncated?'Transición no observada: ':'Transición no alcanzable: ')+s.title+' → '+c.label})}
if(truncated)issues.push({type:'info',text:'Análisis limitado a '+limit+' estados; no demuestra imposibilidad de las rutas no observadas.'});if(loops)issues.push({type:'info',text:loops+' retornos a un estado ya explorado (pueden ser ciclos o convergencias).'});return {scenes:p.scenes.length,structural:structural.size,reached:reached.size,states:processed,ends:ends.size,characters:p.characters.length,decisions:p.scenes.reduce((n,s)=>n+s.choices.length,0),issues,truncated}}
export function demo(){const p=freshProject('El archivo de la niebla');p.summary='Demostración original y editable: entrá en un archivo abandonado y decidí qué preservar. No pertenece a Atención Hirviendo.';p.world='Una ciudad donde los recuerdos se guardan en cajas de luz.';p.acts=[{id:'act1',title:'Acto I · La entrada',notes:'Introducción y primera decisión.'},{id:'act2',title:'Acto II · La elección',notes:'Consecuencias y desenlaces.'}];p.variables=[{id:'key',title:'Tiene llave',type:'boolean',initial:false},{id:'trust',title:'Confianza',type:'number',initial:0},{id:'alive',title:'Ada está viva',type:'boolean',initial:true}];p.characters=[{id:'ada',title:'Ada',role:'Guardiana del archivo',voice:'Frases cortas y precisas.',motivation:'Proteger los recuerdos.',relationships:'Desconfía de los visitantes.',notes:'Puede acompañar al protagonista.',alive:'alive'}];p.elements=[{id:'e1',title:'Caja de luz',kind:'object',notes:'Contiene un recuerdo.'},{id:'e2',title:'Puerta sellada',kind:'mechanic',notes:'La llave habilita el acceso a la sala.'}];const s=(id,title,kind,act,body,choices,extra={})=>({id,title,kind,act,body,direction:'',objective:'',trigger:'',cast:[],conditions:[],effects:[],choices,...extra});const choice=(id,label,target,conditions=[],effects=[])=>({id,label,target,conditions,effects});p.scenes=[s('entry','Vestíbulo','environment','act1','Una luz se escapa por debajo de una puerta. Sobre una mesa descansan una llave y una carta.',[choice('take','Tomar la llave','talk',[],[{variable:'key',op:'set',value:true}]),choice('leave','Dejar la llave','talk')],{direction:'Sin diálogo. El escenario cuenta la historia.'}),s('talk','Conversación con Ada','dialogue','act1','Ada: No todas las memorias merecen desaparecer. ¿Qué buscás?',[choice('help','Ofrecer ayuda','vault',[{variable:'key',op:'eq',value:true}],[{variable:'trust',op:'add',value:1}]),choice('exit','Marcharse','end2')],{cast:['ada']}),s('vault','Sala de recuerdos','mission','act2','La caja de luz tiembla sobre el pedestal.',[choice('keep','Preservar el recuerdo','end1')],{conditions:[{variable:'key',op:'eq',value:true}],objective:'Elegir el destino de la memoria.'}),s('end1','Memoria preservada','ending','act2','La luz permanece encendida.',[]),s('end2','Regreso a la ciudad','ending','act2','La niebla cubre la entrada.',[])];p.start='entry';return p}

// Also supports existing archives predating the conversation editor.
export function importSummary(archive){const projects=archive.projects.length,scenes=archive.projects.reduce((n,p)=>n+p.scenes.length,0),conversations=archive.projects.reduce((n,p)=>n+(p.conversations??[]).length,0);return `${projects} ${projects===1?'proyecto':'proyectos'} · ${scenes} ${scenes===1?'escena':'escenas'} · ${conversations} ${conversations===1?'conversación':'conversaciones'}`;}

/** Extend only the narrative bible of projects with matching IDs without replacing existing edits. */
export function extendBibleArchive(current,incoming){
 validate(current);validate(incoming);const result=structuredClone(current);
 if(!incoming.projects.length||incoming.projects.some(p=>!result.projects.some(x=>x.id===p.id)))throw Error('La ampliación requiere proyectos existentes con los mismos identificadores.');
 for(const source of incoming.projects){
  const dest=result.projects.find(x=>x.id===source.id),map=new Map();
  for(const c of source.characters){
   // Match existing IDs first; a unique exact name is safe for manually added characters.
   const named=dest.characters.filter(d=>d.title.trim().toLocaleLowerCase('es')===c.title.trim().toLocaleLowerCase('es'));
   let existing=dest.characters.find(d=>d.id===c.id)||(named.length===1?named[0]:null);
   if(!existing){existing=structuredClone(c);if(!dest.variables.some(v=>v.id===existing.alive&&v.type==='boolean'))existing.alive='';dest.characters.push(existing)}
   else for(const k of ['role','voice','motivation','relationships','notes'])if(!existing[k].trim())existing[k]=c[k];
   map.set(c.id,existing.id);
  }
  for(const e of source.elements){
   const incoming={...structuredClone(e),...(e.subjects?{subjects:[...new Set(e.subjects.map(id=>map.get(id)).filter(Boolean))]}:{})};
   const existing=dest.elements.find(d=>d.id===e.id)||dest.elements.find(d=>d.title===e.title&&d.kind===e.kind);
   if(!existing)dest.elements.push(incoming);
   else if(existing.title===e.title&&existing.notes===e.notes&&existing.kind===e.kind){
    for(const k of ['canon','source'])if(!existing[k]&&incoming[k])existing[k]=incoming[k];
    if(!existing.subjects?.length&&incoming.subjects?.length)existing.subjects=incoming.subjects;
   }
  }
  if(source.threads?.length){dest.threads??=[];for(const t of source.threads){const incoming={...structuredClone(t),characters:(t.characters||[]).map(id=>map.get(id)).filter(Boolean),scenes:(t.scenes||[]).filter(id=>dest.scenes.some(s=>s.id===id))};const existing=dest.threads.find(d=>d.id===t.id)||dest.threads.find(d=>d.title===t.title&&d.kind===t.kind);if(!existing)dest.threads.push(incoming);}}
  if(source.links?.length){dest.links??=[];for(const l of source.links){const from=map.get(l.from),to=map.get(l.to);if(!from||!to||from===to)continue;if(dest.links.some(x=>x.id===l.id||x.from===from&&x.to===to&&x.label===l.label&&x.secret===l.secret))continue;dest.links.push({...structuredClone(l),from,to})}}
 }
 return validate(result);
}

export function auditProject(p){return {scenes:p.scenes.length||!(p.conversations||[]).length?audit(p):null,conversations:(p.conversations||[]).length?auditConversations(p.conversations):null,characters:p.characters.length,threads:threadSummary(p)}}
