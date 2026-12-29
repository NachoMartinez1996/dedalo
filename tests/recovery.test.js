import test from 'node:test';
import assert from 'node:assert/strict';
import {ArchiveStore,ARCHIVE_KEY,withDraft,readDraft,removeDraft,resolveDraft,exportArchive,validateRecovery,mergeRecovered,replaceRecovered,sealBackup,checkBackup} from '../recovery.js';
import {demo,freshProject} from '../core.js';
import {freshConversation,freshQuestion} from '../dialogue.js';
function fake(values={}){const m=new Map(Object.entries(values));return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem(k,v){if(this.fail)throw Error('QuotaExceededError');m.set(k,v)},removeItem:k=>m.delete(k)}}
const base=()=>({schema:1,projects:[demo()]});
const scene=p=>({...structuredClone(p.scenes[0]),body:'Borrador de prueba'});
const convo=()=>({...freshConversation(),questions:[freshQuestion()],intro:'Borrador incompleto'});
test('migra ambos espacios de borrador sin borrar originales, incluso preguntas incompletas',()=>{
 const a=base(),p=a.projects[0],s=scene(p),c=convo(),sk='dedalo:scene-draft:v1:'+p.id,ck='dedalo:conversation-draft:'+p.id;
 const f=fake({[ARCHIVE_KEY]:JSON.stringify(a),[sk]:JSON.stringify({pid:p.id,scene:s}),[ck]:JSON.stringify(c)});
 const store=new ArchiveStore(f,demo);
 assert.equal(readDraft(store.archive,'scene',p.id).value.body,s.body);assert.deepEqual(readDraft(store.archive,'conversation',p.id).value,c);assert.ok(f.getItem(sk));assert.ok(f.getItem(ck));
 store.write(removeDraft(structuredClone(store.archive),'scene',p.id));assert.equal(readDraft(new ArchiveStore(f,demo).archive,'scene',p.id),null);
});
test('el archivo y los borradores se aplican atómicamente; cuota conserva ambos registros previos',()=>{
 const f=fake(),store=new ArchiveStore(f,demo),p=store.archive.projects[0],d=scene(p);
 store.write(withDraft(store.archive,'scene',p.id,d));const oldRaw=f.getItem(ARCHIVE_KEY);
 const next=removeDraft(structuredClone(store.archive),'scene',p.id);next.projects[0].scenes[0]=d;f.fail=true;
 assert.throws(()=>store.write(next));assert.equal(f.getItem(ARCHIVE_KEY),oldRaw);assert.ok(readDraft(new ArchiveStore(f,demo).archive,'scene',p.id));assert.notEqual(store.archive.projects[0].scenes[0].body,d.body);
 f.fail=false;store.write(next);const restored=new ArchiveStore(f,demo);assert.equal(restored.archive.projects[0].scenes[0].body,d.body);assert.equal(readDraft(restored.archive,'scene',p.id),null);
});
test('pestañas con otro archivo no pueden sobreescribir cambios, aunque sean ajenos al borrador',()=>{
 const f=fake(),one=new ArchiveStore(f,demo),two=new ArchiveStore(f,demo),p=one.archive.projects[0];
 one.write(withDraft(one.archive,'scene',p.id,scene(p)));const raw=f.getItem(ARCHIVE_KEY);
 assert.throws(()=>two.write(two.archive),/otra pestaña/);assert.equal(f.getItem(ARCHIVE_KEY),raw);
});
test('archivo inválido permanece intacto, rescate incluye texto original y recuperación explícita lo preserva',()=>{
 const f=fake({[ARCHIVE_KEY]:'{"broken":'}),store=new ArchiveStore(f,demo);assert.ok(store.blocked);
 assert.throws(()=>store.write(base()));assert.equal(f.getItem(ARCHIVE_KEY),'{"broken":');assert.equal(store.rescue().records[0].raw,'{"broken":');
 store.write({...base(),drafts:[]},{recover:true});assert.ok(!store.blocked);assert.equal(f.getItem(f.key(1)),'{"broken":');
});
test('un borrador dañado no oculta proyectos y queda en un registro de rescate sin alterar disco',()=>{
 const a=base(),p=a.projects[0];a.drafts=[{type:'scene',pid:p.id,value:{id:'x'},updatedAt:''}];const raw=JSON.stringify(a),f=fake({[ARCHIVE_KEY]:raw}),store=new ArchiveStore(f,demo);
 assert.ok(store.blocked);assert.equal(store.archive.projects[0].id,p.id);assert.equal(store.archive.recoveryRaw.length,1);assert.equal(f.getItem(ARCHIVE_KEY),raw);
});
test('copia íntegra incluye los dos borradores y rechaza corrupción del contenido',async()=>{
 const a=base(),p=a.projects[0],s=withDraft(withDraft(a,'scene',p.id,scene(p)),'conversation',p.id,convo());
 const value=await sealBackup(s);const verified=await checkBackup(value);assert.equal(verified.drafts.length,2);
 value.drafts[0].value.body='alterado';await assert.rejects(checkBackup(value),/integridad/);
 const old=await checkBackup(a);assert.equal(old.projects[0].id,p.id);
});
test('combinar y reemplazar preservan borradores en conflicto con sus proyectos',()=>{
 const a=base(),p=a.projects[0],one=withDraft(a,'scene',p.id,scene(p));
 const two=withDraft(a,'scene',p.id,{...scene(p),body:'Otra versión'});
 const merged=mergeRecovered(one,two);assert.equal(merged.projects.length,2);assert.equal(merged.drafts.length,2);assert.equal(new Set(merged.drafts.map(d=>d.pid)).size,2);
 const replaced=replaceRecovered(one,{schema:1,projects:[freshProject('Otro libro')]});assert.equal(replaced.projects.length,2);assert.equal(replaced.drafts.length,1);
 assert.equal(exportArchive(merged,p.id).drafts.length,1);
 assert.throws(()=>validateRecovery({...a,drafts:[{...one.drafts[0],pid:'no existe'}]}),/sin proyecto/);
});
test('recuperar sobre una versión cambiada crea escena independiente y conserva transiciones propias',()=>{
 const a=base(),p=a.projects[0],d=scene(p);d.choices=[{id:'back',label:'Volver',target:d.id,conditions:[],effects:[]}];
 const current=withDraft(a,'scene',p.id,d);current.projects[0].scenes[0].body='Otra versión guardada';
 const result=resolveDraft(current,'scene',p.id,d);assert.ok(result.conflicted);assert.notEqual(result.saved.id,d.id);assert.equal(result.saved.choices[0].target,result.saved.id);
});
test('borrador numérico de diálogo incompleto se conserva y se restaura',()=>{
 const a=base(),p=a.projects[0],c=convo();c.rules.initial=null;
 const next=withDraft(a,'conversation',p.id,c);assert.equal(validateRecovery(JSON.parse(JSON.stringify(next))).drafts[0].value.rules.initial,null);
});

test('si falta únicamente la clave principal, el marcador impide crear un archivo falso',()=>{
 const f=fake(),first=new ArchiveStore(f,demo);assert.equal(first.archive.projects.length,1);f.removeItem(ARCHIVE_KEY);
 const second=new ArchiveStore(f,demo);assert.ok(second.blocked);assert.equal(second.archive.projects.length,0);assert.equal(f.getItem(ARCHIVE_KEY),null);
});
