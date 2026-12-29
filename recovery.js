import {validate,emptyArchive,uid,kinds,ops,effects} from './core.js';
import {QUALITIES} from './dialogue.js';

export const ARCHIVE_KEY='dedalo:archive:v1';
const MARKER='dedalo:archive-marker:v1';
const SCENE_PREFIX='dedalo:scene-draft:v1:', CONVERSATION_PREFIX='dedalo:conversation-draft:';
const TYPES=['scene','conversation'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string';
const id=x=>text(x)&&x.length>0&&x.length<=100;
const texts=(obj,keys)=>object(obj)&&keys.every(k=>text(obj[k]));
const array=(x,fn)=>Array.isArray(x)&&x.every(fn);
const number=x=>x===null||typeof x==='number'&&Number.isFinite(x);
const rules=x=>array(x,r=>object(r)&&id(r.variable)&&Object.hasOwn({...ops,...effects},r.op)&&(['string','number','boolean'].includes(typeof r.value)||r.value===null||r.op==='toggle'&&r.value===undefined));
const choice=x=>texts(x,['label','target'])&&id(x.id)&&rules(x.conditions)&&rules(x.effects);
// Drafts may be unfinished (empty titles, questions, transitions, numeric fields).
// Validate their structural shape without forcing them to be complete projects.
export function validDraft(type,x){
 if(type==='scene')return texts(x,['title','kind','act','body','direction','objective','trigger'])&&id(x.id)&&Object.hasOwn(kinds,x.kind)&&array(x.cast,id)&&rules(x.conditions)&&rules(x.effects)&&array(x.choices,choice);
 return type==='conversation'&&texts(x,['title','speaker','intro','notes'])&&id(x.id)&&object(x.rules)&&['initial','threshold','canonicalCost','regularCost','badCost','silenceCost','seconds'].every(k=>number(x.rules[k]))&&['shuffleQuestions','shuffleAnswers'].every(k=>typeof x.rules[k]==='boolean')&&texts(x.endings,['canonical','regular','bad'])&&array(x.questions,q=>texts(q,['text','silence','notes'])&&id(q.id)&&array(q.answers,a=>texts(a,['text','reply','quality'])&&id(a.id)&&Object.hasOwn(QUALITIES,a.quality)&&number(a.cost)));
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const draftSlot=(d,type,pid)=>d.type===type&&d.pid===pid;
const storedRecord=(p,type,draftId)=>(type==='scene'?p.scenes:p.conversations||[]).find(x=>x.id===draftId)||null;
export function validateRecovery(a){
 validate(a);
 if(a.drafts!==undefined){
  if(!Array.isArray(a.drafts))throw Error('Lista de borradores inválida.');
  const slots=new Set();
  for(const d of a.drafts){
   if(!object(d)||!TYPES.includes(d.type)||!a.projects.some(p=>p.id===d.pid)||!validDraft(d.type,d.value)||!(d.base===undefined||d.base===null||validDraft(d.type,d.base)&&d.base.id===d.value.id)||typeof d.updatedAt!=='string')throw Error('Borrador inválido o sin proyecto.');
   const slot=JSON.stringify([d.pid,d.type]);if(slots.has(slot))throw Error('Dos borradores en el mismo espacio de recuperación.');slots.add(slot);
  }
 }
 if(a.recoveryRaw!==undefined&&(!Array.isArray(a.recoveryRaw)||!a.recoveryRaw.every(r=>texts(r,['key','raw']))))throw Error('Registros de rescate inválidos.');
 return a;
}
export const readDraft=(a,type,pid)=>a.drafts?.find(d=>draftSlot(d,type,pid))||null;
export function withDraft(a,type,pid,value,now=new Date().toISOString()){
 const out=structuredClone(a),p=out.projects.find(p=>p.id===pid);if(!p||!validDraft(type,value))throw Error('Borrador inválido.');
 out.drafts??=[];const old=readDraft(out,type,pid);
 if(old&&old.value.id!==value.id)throw Error('Recuperá o descartá el borrador anterior.');
 const base=old?old.base:structuredClone(storedRecord(p,type,value.id));
 const d={type,pid,value:structuredClone(value),updatedAt:now};if(base!==undefined)d.base=base;
 out.drafts=out.drafts.filter(x=>!draftSlot(x,type,pid));out.drafts.push(d);return out;
}
export function removeDraft(a,type,pid){a.drafts=(a.drafts||[]).filter(d=>!draftSlot(d,type,pid));return a}
export function resolveDraft(a,type,pid,value){
 const p=a.projects.find(p=>p.id===pid),d=readDraft(a,type,pid),current=storedRecord(p,type,value.id);
 // A legacy draft has no known base. If a committed version now exists and
 // differs from the draft, recover it as a new record rather than overwriting.
 const conflicted=!!(d&&d.value.id===value.id&&(current!==null||d.base!=null)&&!equal(d.base,current)&&!equal(value,current));
 const saved=structuredClone(value);
 if(conflicted){const old=saved.id;saved.id=uid();if(type==='scene')for(const c of saved.choices)if(c.target===old)c.target=saved.id}
 return {saved,conflicted};
}
function legacyKeys(storage){const list=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&(k.startsWith(SCENE_PREFIX)||k.startsWith(CONVERSATION_PREFIX)))list.push(k)}return list}
export function migrateLegacy(a,storage){
 if(a.drafts!==undefined)return a;
 const next=structuredClone(a);next.drafts=[];next.recoveryRaw??=[];
 for(const key of legacyKeys(storage)){
  const raw=storage.getItem(key);if(raw===null)continue;
  const type=key.startsWith(SCENE_PREFIX)?'scene':'conversation',pid=key.slice((type==='scene'?SCENE_PREFIX:CONVERSATION_PREFIX).length);
  try{const parsed=JSON.parse(raw),value=type==='scene'?parsed?.scene:parsed;
   if(!next.projects.some(p=>p.id===pid)||type==='scene'&&parsed?.pid!==pid||!validDraft(type,value))throw Error('Borrador antiguo inválido');
   next.drafts.push({type,pid,value,updatedAt:'',/* no known base */});
  }catch{next.recoveryRaw.push({key,raw})}
 }
 return validateRecovery(next);
}
export function exportArchive(a,pid=null){
 validateRecovery(a);const {integrity,...copy}=structuredClone(a);return {...copy,projects:structuredClone(a.projects.filter(p=>!pid||p.id===pid)),drafts:structuredClone((a.drafts||[]).filter(d=>!pid||d.pid===pid)),recoveryRaw:pid?[]:structuredClone(a.recoveryRaw||[]),backup:{version:1,createdAt:new Date().toISOString()}};
}
export function mergeRecovered(a,b){
 validateRecovery(a);validateRecovery(b);
 const out=structuredClone(a);out.drafts??=[];out.recoveryRaw??=[];
 for(const p of b.projects){
  const old=out.projects.find(x=>x.id===p.id),incoming=(b.drafts||[]).filter(d=>d.pid===p.id);
  const conflict=old&&(!equal(old,p)||incoming.some(d=>{const existing=readDraft(out,d.type,p.id);return existing&&(!equal(existing.value,d.value)||!equal(existing.base,d.base))}));
  const dest=conflict?uid():p.id;
  if(!old||conflict)out.projects.push({...structuredClone(p),id:dest,...(conflict?{title:p.title.slice(0,145)+' (importado)'}:{})});
  for(const d of incoming)if(!readDraft(out,d.type,dest))out.drafts.push({...structuredClone(d),pid:dest});
 }
 for(const r of b.recoveryRaw||[])if(!out.recoveryRaw.some(x=>equal(x,r)))out.recoveryRaw.push(structuredClone(r));
 return validateRecovery(out);
}
export function replaceRecovered(current,incoming){
 // Replace only the committed inventory. Keep local projects holding drafts
 // in separate copies where necessary, including when absent from the import.
 const protectedProjects=current.projects.filter(p=>current.drafts?.some(d=>d.pid===p.id));
 const protectedIds=new Set(protectedProjects.map(p=>p.id));
 return mergeRecovered({...structuredClone(incoming),drafts:structuredClone(incoming.drafts||[])},{schema:1,projects:structuredClone(protectedProjects),drafts:structuredClone((current.drafts||[]).filter(d=>protectedIds.has(d.pid))),recoveryRaw:structuredClone(current.recoveryRaw||[])});
}
export class ArchiveStore{
 constructor(storage,demoFactory){this.storage=storage;this.expected=null;this.rawKnown=false;this.blocked=false;this.error='';this.archive=emptyArchive();this.archive.drafts=[];
  try{
   this.expected=storage.getItem(ARCHIVE_KEY);this.rawKnown=true;
   if(this.expected===null&&(legacyKeys(storage).length||storage.getItem(MARKER)||storage.getItem('dedalo:project:v1')))throw Error('Falta el archivo principal y quedaron borradores anteriores. Conservá una copia de rescate.');
   let initial;
   if(this.expected===null)initial={schema:1,projects:[demoFactory()]};
   else {
    const parsed=validate(JSON.parse(this.expected));
    try{initial=validateRecovery(parsed)}catch(e){
     const recovered={...structuredClone(parsed),drafts:[],recoveryRaw:[]};
     if(parsed.drafts!==undefined&&!Array.isArray(parsed.drafts))recovered.recoveryRaw.push({key:'inventario-de-borradores-anterior',raw:JSON.stringify(parsed.drafts)});
     for(const d of Array.isArray(parsed.drafts)?parsed.drafts:[]){
      try{validateRecovery({...recovered,drafts:[...recovered.drafts,d]});recovered.drafts.push(structuredClone(d))}catch{recovered.recoveryRaw.push({key:'borrador-incompleto',raw:JSON.stringify(d)})}
     }
     if(parsed.recoveryRaw!==undefined)recovered.recoveryRaw.push({key:'inventario-de-rescate-anterior',raw:JSON.stringify(parsed.recoveryRaw)});
     this.archive=validateRecovery(recovered);throw Error('Hay datos de borradores dañados. Se recuperaron los registros legibles sin modificar el archivo original. '+e.message);
    }
   }
   this.archive=migrateLegacy(initial,storage);
   if(this.expected===null||initial!==this.archive)this.write(this.archive);
  }catch(e){this.blocked=!this.rawKnown||this.expected!==null&&!this.validRaw()||this.expected===null&&this.archive.projects.length===0;this.error=e.message}
 }
 validRaw(){try{validateRecovery(JSON.parse(this.expected));return true}catch{return false}}
 write(next,{recover=false}={}){
  validateRecovery(next);
  try{
   if(!this.rawKnown)throw Error('No se pudo leer el almacenamiento original.');
   if(this.storage.getItem(ARCHIVE_KEY)!==this.expected)throw Error('El archivo cambió en otra pestaña. Exportá tus borradores y volvé a abrir Dédalo.');
   if(this.blocked&&!recover)throw Error('El archivo original no pudo abrirse. Exportá el rescate e importá una copia válida.');
   if(this.blocked&&recover&&this.expected!==null){
    const key='dedalo:recovery:raw:'+uid();this.storage.setItem(key,this.expected);
    if(this.storage.getItem(key)!==this.expected)throw Error('No se pudo preservar el archivo averiado.');
   }
   const raw=JSON.stringify(next);this.storage.setItem(ARCHIVE_KEY,raw);
   if(this.storage.getItem(ARCHIVE_KEY)!==raw)throw Error('No se confirmó la escritura local.');
   this.expected=raw;this.archive=next;this.blocked=false;this.error='';try{this.storage.setItem(MARKER,'1')}catch{}return next;
  }catch(e){this.error=e.message;throw e}
 }
 hasRawRecovery(){try{for(let i=0;i<this.storage.length;i++)if(this.storage.key(i)?.startsWith('dedalo:recovery:raw:'))return true}catch{}return false}
 rescue(){
  const records=[];try{for(let i=0;i<this.storage.length;i++){const key=this.storage.key(i);if(key?.startsWith('dedalo:')&&(key===ARCHIVE_KEY||key.startsWith(SCENE_PREFIX)||key.startsWith(CONVERSATION_PREFIX)||key.startsWith('dedalo:recovery:raw:'))){const raw=this.storage.getItem(key);if(raw!==null)records.push({key,raw})}}}catch{}
  if(this.rawKnown&&this.expected!==null&&!records.some(r=>r.key===ARCHIVE_KEY&&r.raw===this.expected))records.push({key:ARCHIVE_KEY,raw:this.expected});
  return {format:'dedalo-rescate',createdAt:new Date().toISOString(),archive:this.archive,records};
 }
}

export async function sealBackup(archive,pid=null){
 const value=exportArchive(archive,pid);
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return {...value,integrity:{algorithm:'SHA-256',sha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')}};
}
export async function checkBackup(value){
 validateRecovery(value);
 if(value.integrity!==undefined){
  const {integrity,...payload}=value;
  if(integrity?.algorithm!=='SHA-256'||typeof integrity.sha256!=='string')throw Error('Control de integridad no reconocido.');
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload))),actual=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==integrity.sha256)throw Error('La copia no supera la comprobación de integridad. No se modificó el archivo actual.');
  return payload;
 }
 return value;
}
