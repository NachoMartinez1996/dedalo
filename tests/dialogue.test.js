import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,begin,advance,respond,resultFor,validateConversations,answerCost,shuffled} from '../dialogue.js';
import {validate,mergeArchive,demo} from '../core.js';
const sample=()=>({id:'c',title:'Test',speaker:'NPC',intro:'Hola',notes:'',rules:{...defaults(),shuffleQuestions:false,shuffleAnswers:false},endings:{canonical:'Bien',regular:'Regular',bad:'Adiós'},questions:Array.from({length:5},(_,i)=>({id:'q'+i,text:'Pregunta '+i,silence:'¿Hola?',notes:'',answers:['canonical','regular','bad'].map(k=>({id:k,text:k,reply:'Réplica '+k,quality:k,cost:0}))}))});
const play=(c,answers)=>{let s=advance(c,begin(c));for(const a of answers){s=respond(c,s,a);s=advance(c,s)}return s};
test('5 canónicas conservan 5 puntos',()=>{const c=sample(),s=play(c,Array(5).fill('canonical'));assert.equal(s.patience,5);assert.equal(s.result,'canonical')});
test('umbral configurable y final regular',()=>{const c=sample();assert.equal(play(c,['regular','regular','canonical','canonical','canonical']).result,'canonical');c.rules.threshold=4;assert.equal(play(c,['regular','regular','canonical','canonical','canonical']).result,'regular')});
test('mala resta 2; a 0 termina sin preguntas restantes',()=>{const c=sample(),s=play(c,['bad','bad','regular']);assert.equal(s.patience,0);assert.equal(s.result,'bad');assert.equal(s.log.length,3);assert.equal(respond(c,s,'bad'),s)});
test('silencio configurable y réplica',()=>{const c=sample();c.rules.silenceCost=2;const s=respond(c,advance(c,begin(c)),null);assert.equal(s.patience,3);assert.equal(s.reply,'¿Hola?');assert.equal(s.log[0].quality,'silence')});
test('todos los límites de patiencia',()=>{const r=defaults();assert.deepEqual([0,1,2,3,4,5].map(n=>resultFor(r,n)),['bad','regular','regular','canonical','canonical','canonical'])});
test('aleatorización preserva IDs y asociaciones',()=>{const c=sample();c.rules.shuffleQuestions=true;c.rules.shuffleAnswers=true;const s=advance(c,begin(c,()=>0),()=>0);assert.equal(new Set(s.order).size,5);assert.deepEqual([...s.answerOrder].sort(),['bad','canonical','regular']);const reply=respond(c,s,'bad');assert.equal(reply.reply,'Réplica bad');assert.equal(reply.patience,3);assert.deepEqual(shuffled([1,2,3],()=>0).sort(),[1,2,3])});
test('valida archivos previos y nuevos, rechaza reglas inválidas',()=>{const p=demo();delete p.conversations;validate({schema:1,projects:[p]});p.conversations=[sample()];const a={schema:1,projects:[p]};validate(a);assert.equal(mergeArchive({schema:1,projects:[]},a).projects[0].conversations.length,1);p.conversations[0].rules.threshold=6;assert.throws(()=>validate(a));});
test('coste personalizado y rechazo de respuesta desconocida',()=>{const c=sample();assert.equal(answerCost(c.rules,{quality:'other',cost:7}),7);assert.throws(()=>respond(c,advance(c,begin(c)),'missing'));c.questions[0].answers=[];assert.throws(()=>validateConversations([c]))});
test('mapa de relaciones valida referencias y secretos',()=>{const p=demo();p.characters.push({...p.characters[0],id:'extra',title:'Otro'});p.links=[{id:'r',from:'ada',to:'extra',label:'Amistad',secret:true}];validate({schema:1,projects:[p]});p.links[0].to='missing';assert.throws(()=>validate({schema:1,projects:[p]}))})

test('auditoría de conversaciones alcanza los tres desenlaces y cuenta preguntas/respuestas',async()=>{
 const {auditConversations,conversationAuditMarkdown}=await import('../dialogue.js');
 const c=sample(),a=auditConversations([c]);assert.equal(a.conversations,1);assert.equal(a.questions,5);assert.equal(a.answers,15);assert.equal(a.possibleEndings,3);assert.deepEqual(new Set(a.details[0].possible),new Set(['canonical','regular','bad']));assert.equal(a.details[0].reachableQuestions,5);assert.match(conversationAuditMarkdown(a),/Desenlaces alcanzables: 3 de 3/);
});
test('auditoría: orden fijo, silencio, extremos, preguntas vacías y análisis parcial',async()=>{
 const {auditConversations}=await import('../dialogue.js');
 const c=sample();c.rules.initial=1;c.rules.threshold=1;c.rules.canonicalCost=1;c.rules.regularCost=1;c.rules.badCost=1;c.rules.silenceCost=1;
 let a=auditConversations([c]);assert.deepEqual(a.details[0].possible,['bad']);assert.equal(a.details[0].reachableQuestions,1);assert.ok(a.issues.some(x=>x.text.includes('inalcanzable en el orden fijo')));
 c.rules.shuffleQuestions=true;a=auditConversations([c]);assert.equal(a.details[0].reachableQuestions,5);assert.deepEqual(a.details[0].possible,['bad']);
 c.endings.bad='';assert.ok(auditConversations([c]).issues.some(x=>x.text.includes('sin texto')));
 c.questions=[];a=auditConversations([c]);assert.deepEqual(a.details[0].possible,['canonical']);assert.ok(a.issues.some(x=>x.text.includes('No tiene preguntas')));
 a=auditConversations([sample()],{budget:1});assert.equal(a.truncated,true);assert.equal(a.details[0].complete,false);
});
test('auditoría de paciencia coincide con simulaciones exhaustivas y permutaciones cortas',async()=>{
 const {auditConversations}=await import('../dialogue.js');
 function perms(xs){return xs.length<=1?[xs]:xs.flatMap((x,i)=>perms(xs.filter((_,j)=>i!==j)).map(r=>[x,...r]))}
 function outcomes(c){const out=new Set();function visit(s){if(s.phase==='ending'){out.add(s.result);return}for(const a of [...s.answerOrder,null])visit(advance(c,respond(c,s,a)))}visit(advance(c,begin(c)));return out}
 for(let seed=0;seed<12;seed++){
  const c=sample();c.questions=c.questions.slice(0,3);c.rules.initial=1+seed%6;c.rules.threshold=1+seed%c.rules.initial;c.rules.silenceCost=seed%4;
  c.questions.forEach((q,i)=>q.answers.forEach((a,j)=>{a.quality='other';a.cost=(seed+i*2+j)%5}));
  const all=new Set();for(const order of perms(c.questions)){const test={...c,questions:order};for(const end of outcomes(test))all.add(end)}
  assert.deepEqual(new Set(auditConversations([c]).details[0].possible),outcomes(c));
  c.rules.shuffleQuestions=true;assert.deepEqual(new Set(auditConversations([c]).details[0].possible),all)
 }
});
test('coherencia detecta proyectos de conversaciones, mixtos y escenas sin exigir un inicio al diálogo',async()=>{
 const {auditProject,freshProject}=await import('../core.js');const p=freshProject('Conversaciones');p.conversations=[sample()];let a=auditProject(p);assert.equal(a.scenes,null);assert.equal(a.conversations.possibleEndings,3);
 const mixed=demo();mixed.conversations=p.conversations;a=auditProject(mixed);assert.ok(a.scenes.reached>0);assert.equal(a.conversations.conversations,1);
 a=auditProject(demo());assert.equal(a.conversations,null);assert.ok(a.scenes.reached>0);
});
