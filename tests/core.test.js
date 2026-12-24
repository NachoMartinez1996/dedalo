import test from 'node:test';import assert from 'node:assert/strict';import {demo,validate,importSummary,extendBibleArchive,start,available,audit,mergeArchive,copyBible,freshProject,apply,matches,valueFor} from '../core.js';
test('demo válida y recorrido condicional con efectos',()=>{const p=demo();validate({schema:1,projects:[p]});let r=start(p);assert.equal(r.scene,'entry');assert.equal(r.state.key,false);const choices=available(p,r);r=choices.find(x=>x.choice.id==='take').next;assert.equal(r.state.key,true);assert.equal(r.scene,'talk');r=available(p,r).find(x=>x.choice.id==='help').next;assert.equal(r.scene,'vault');assert.equal(r.state.trust,1);r=available(p,r)[0].next;assert.equal(r.scene,'end1');assert.equal(available(p,r).length,0)});
test('decisión bloqueada sin llave y desenlace alternativo',()=>{const p=demo(),r=available(p,start(p)).find(x=>x.choice.id==='leave').next;assert.equal(r.state.key,false);assert.equal(available(p,r).find(x=>x.choice.id==='help').next,undefined);assert.equal(available(p,r).find(x=>x.choice.id==='exit').next.scene,'end2')});
test('auditoría diferencia estructura y estados',()=>{const p=demo();let a=audit(p);assert.equal(a.reached,5);assert.equal(a.ends,2);p.scenes.find(s=>s.id==='vault').conditions=[{variable:'trust',op:'gt',value:99}];a=audit(p);assert.equal(a.structural,5);assert.equal(a.reached,3);assert.ok(a.issues.some(x=>x.text.includes('Sin estado alcanzable: Sala')))});
test('estado vital y límite de análisis',()=>{const p=demo();p.variables.find(v=>v.id==='alive').initial=false;assert.ok(audit(p).issues.some(x=>x.text.includes('Ada')));assert.equal(audit(p,1).truncated,true)});
test('copiar biblia conserva referencias y no copia escenas',()=>{const p=demo(),out=copyBible(p,freshProject('Otro'));assert.equal(out.characters.length,1);assert.equal(out.scenes.length,0);assert.notEqual(out.characters[0].alive,p.characters[0].alive);assert.equal(out.variables.find(v=>v.id===out.characters[0].alive).type,'boolean');validate({schema:1,projects:[out]})});
test('importación validada y conflictos preservados',()=>{const p=demo(),a={schema:1,projects:[p]};assert.equal(mergeArchive(a,a).projects.length,1);const b=structuredClone(a);b.projects[0].title='Cambio';assert.equal(mergeArchive(a,b).projects.length,2);b.projects[0].scenes[0].choices[0].target='missing';assert.throws(()=>validate(b))});
test('tipos y consecuencias',()=>{assert.throws(()=>valueFor('number',''));assert.throws(()=>valueFor('boolean','quizás'));assert.equal(apply({a:false},[{variable:'a',op:'toggle'}]).a,true);assert.ok(matches({a:3},[{variable:'a',op:'gte',value:3}]));assert.throws(()=>apply({a:Number.MAX_VALUE},[{variable:'a',op:'add',value:Number.MAX_VALUE}]))});

test('resumen de importación distingue proyectos, escenas y conversaciones',()=>{assert.equal(importSummary({projects:[{scenes:[],conversations:Array(6)},{scenes:[],conversations:Array(6)}]}),'2 proyectos · 0 escenas · 12 conversaciones');assert.equal(importSummary({projects:[{scenes:[{}]}]}),'1 proyecto · 1 escena · 0 conversaciones');assert.equal(importSummary({projects:[{scenes:[],conversations:[{}]}]}),'1 proyecto · 0 escenas · 1 conversación');assert.equal(importSummary({projects:[]}),'0 proyectos · 0 escenas · 0 conversaciones')});

test('ampliar biblia conserva guion y fichas editadas, agrega vínculos y es idempotente',()=>{const p=demo();p.characters[0].notes='Nota propia';const i=structuredClone(p);i.characters[0].notes='Nota nueva';i.characters[0].relationships='Amistad';i.characters.push({...i.characters[0],id:'sec',title:'Secundario',alive:''});i.links=[{id:'link',from:i.characters[0].id,to:'sec',label:'Amigos',secret:false}];i.scenes=[];i.start='';const archive={schema:1,projects:[p]},incoming={schema:1,projects:[i]};const result=extendBibleArchive(archive,incoming);assert.deepEqual(result.projects[0].scenes,p.scenes);assert.equal(result.projects[0].characters[0].notes,'Nota propia');assert.equal(result.projects[0].characters.length,2);assert.equal(result.projects[0].links.length,1);assert.deepEqual(extendBibleArchive(result,incoming),result);assert.throws(()=>extendBibleArchive({schema:1,projects:[]},incoming))});

test('categorías narrativas independientes, archivos anteriores y filtros',async()=>{
 const {canonTypes,canonLabel,filterBibleElements,elementMarkdown}=await import('../core.js');
 const p=demo();const a={schema:1,projects:[p]};validate(a);
 assert.equal(canonLabel(p.elements[0]),'Sin clasificar');
 for(const [canon,label] of Object.entries(canonTypes)){
  p.elements.push({id:canon,title:'Dato '+label,kind:'fact',notes:'Fuente de ejemplo',canon,source:'Capítulo 2',subjects:['ada']});
 }
 validate(a);assert.equal(filterBibleElements(p,{canon:'unclassified'}).length,2);
 assert.equal(filterBibleElements(p,{canon:'alternative',subject:'ada',query:'CAPÍTULO'}).length,1);
 assert.equal(filterBibleElements(p,{subject:'ada'}).length,6);
 assert.match(elementMarkdown(p.elements.at(-1),p),/No canónico\nFuente: Capítulo 2\nPersonajes: Ada/);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(a))),a);
 for(const changes of [{canon:'inventado'},{canon:['explicit']},{source:42},{subjects:['no-existe']},{subjects:['ada','ada']}]){
  const bad=structuredClone(a);Object.assign(bad.projects[0].elements.at(-1),changes);assert.throws(()=>validate(bad))
 }
});
test('datos clasificados conservan asociaciones en copia, ampliación y eliminación',async()=>{
 const {removeCharacterReferences}=await import('../core.js');
 const p=demo();const e={id:'fact',title:'Dato',kind:'fact',notes:'Texto',canon:'alternative',source:'Ruta B',subjects:['ada']};p.elements.push(e);
 const out=copyBible(p,freshProject('Copia'));validate({schema:1,projects:[out]});const copied=out.elements.find(e=>e.title==='Dato');assert.equal(copied.canon,'alternative');assert.equal(copied.source,'Ruta B');assert.deepEqual(copied.subjects,[out.characters[0].id]);
 const dest=structuredClone(p);dest.characters[0].id='ada-otra';for(const s of dest.scenes)s.cast=s.cast.map(()=> 'ada-otra');dest.elements=dest.elements.filter(e=>e.id!=='fact');const current={schema:1,projects:[dest]},incoming={schema:1,projects:[p]};const merged=extendBibleArchive(current,incoming);
 const f=merged.projects[0].elements.find(e=>e.id==='fact');assert.deepEqual(f.subjects,['ada-otra']);assert.deepEqual(extendBibleArchive(merged,incoming),merged);
 f.notes='Nota propia';f.canon='hypothesis';assert.deepEqual(extendBibleArchive(merged,incoming),merged);
 const q=merged.projects[0];removeCharacterReferences(q,'ada-otra');assert.deepEqual(f.subjects,[]);
 const matching=structuredClone(p);delete matching.elements.at(-1).canon;delete matching.elements.at(-1).source;delete matching.elements.at(-1).subjects;
 const upgraded=extendBibleArchive({schema:1,projects:[matching]},incoming);assert.deepEqual(upgraded.projects[0].elements.at(-1),e)
});

test('mapa: nodos contenidos y sin superposición para repartos y focos numerosos',async()=>{
 const {relationLayout,RELATION_BOX,wrapRelationTitle}=await import('../relations.js');
 const {width:bw,height:bh}=RELATION_BOX;
 for(const n of [1,2,3,6,11,25,38,101])for(const focus of ['', '0']){
  const ids=Array.from({length:n},(_,i)=>String(i));const {width,height,positions}=relationLayout(ids,focus);assert.equal(positions.size,n);
  const pos=[...positions.values()];for(let i=0;i<pos.length;i++){const [x,y]=pos[i];assert.ok(x-bw/2>=0&&x+bw/2<=width&&y-bh/2>=0&&y+bh/2<=height);for(let j=i+1;j<pos.length;j++)assert.ok(Math.abs(x-pos[j][0])>=bw||Math.abs(y-pos[j][1])>=bh,'solapamiento')}
 }
 const lines=wrapRelationTitle('Duque Carlos de los Santos y Venerables Capibaras');assert.equal(lines.join(' '),'Duque Carlos de los Santos y Venerables Capibaras');assert.ok(lines.length<=3);assert.ok(wrapRelationTitle('x'.repeat(160)).at(-1).endsWith('…'))
});
test('paginación: 66 registros sin pérdidas ni duplicados, filtros y página fuera de rango',async()=>{
 const {pageSlice}=await import('../components/lists.js');const all=Array.from({length:66},(_,i)=>i);const slices=Array.from({length:6},(_,i)=>pageSlice(all,i));assert.deepEqual(slices.flatMap(p=>p.items),all);assert.equal(slices.at(-1).end,66);assert.equal(pageSlice([1,2],5).index,0);assert.deepEqual(pageSlice([],0),{total:1,index:0,items:[],start:0,end:0});
});

test('renombrar ficha mantiene identidad y sincroniza etiquetas exactas sin cambiar diálogos',async()=>{
 const {renameCharacterReferences}=await import('../core.js');
 const p=demo();p.characters[0].relationships='Amistad → Ada; Ada → Vecino (secreto); Amistad → Adalberto; Ana → Ada (secreto)';
 const scene=JSON.stringify(p.scenes);p.characters[0].title='Ada nueva';renameCharacterReferences(p,'Ada','Ada nueva');
 assert.equal(p.characters[0].relationships,'Amistad → Ada nueva; Ada nueva → Vecino (secreto); Amistad → Adalberto; Ana → Ada nueva (secreto)');
 assert.equal(JSON.stringify(p.scenes),scene);assert.equal(p.characters[0].id,'ada');
});
