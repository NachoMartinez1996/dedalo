export const QUALITIES={canonical:'Canónica',regular:'Regular',bad:'Mala',other:'Personalizada'};
export const defaults=()=>({initial:5,threshold:3,canonicalCost:0,regularCost:1,badCost:2,silenceCost:1,seconds:0,shuffleQuestions:true,shuffleAnswers:true});
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const str=(v,max=15000)=>typeof v==='string'&&v.length<=max;
const req=(v,m)=>{if(!v)throw Error(m)};
const ids=(a)=>Array.isArray(a)&&a.every(x=>x&&str(x.id,100)&&x.id.length)&&new Set(a.map(x=>x.id)).size===a.length;
export function validateConversations(list){
 req(ids(list)&&list.length<=500,'Conversaciones inválidas.');
 for(const c of list){
  req(str(c.title,160)&&c.title.trim()&&str(c.speaker,160)&&str(c.intro)&&str(c.notes)&&c.rules,'Conversación inválida.');
  const r=c.rules;
  req(int(r.initial,1,1000)&&int(r.threshold,1,r.initial)&&['canonicalCost','regularCost','badCost','silenceCost'].every(k=>int(r[k],0,1000))&&int(r.seconds,0,3600)&&typeof r.shuffleQuestions==='boolean'&&typeof r.shuffleAnswers==='boolean','Reglas de conversación inválidas.');
  req(c.endings&&['canonical','regular','bad'].every(k=>str(c.endings[k])),'Desenlaces inválidos.');
  req(ids(c.questions)&&c.questions.length<=1000,'Preguntas inválidas.');
  for(const q of c.questions){req(str(q.text)&&q.text.trim()&&str(q.silence)&&str(q.notes)&&ids(q.answers)&&q.answers.length>=1&&q.answers.length<=50,'Pregunta inválida.');for(const a of q.answers)req(str(a.text)&&a.text.trim()&&str(a.reply)&&Object.hasOwn(QUALITIES,a.quality)&&int(a.cost,0,1000),'Respuesta inválida.')}
 }
 return list;
}
export const freshConversation=()=>({id:crypto.randomUUID(),title:'',speaker:'',intro:'',notes:'',rules:defaults(),questions:[],endings:{canonical:'',regular:'',bad:''}});
export const freshQuestion=()=>({id:crypto.randomUUID(),text:'',silence:'',notes:'',answers:['canonical','regular','bad'].map(quality=>({id:crypto.randomUUID(),text:'',reply:'',quality,cost:0}))});
export const answerCost=(r,a)=>a.quality==='other'?a.cost:r[a.quality+'Cost'];
export const resultFor=(r,n)=>n<=0?'bad':n>=r.threshold?'canonical':'regular';
export function shuffled(list,random=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function begin(c,random=Math.random){return {patience:c.rules.initial,order:(c.rules.shuffleQuestions?shuffled(c.questions,random):c.questions).map(q=>q.id),index:0,phase:'intro',reply:'',result:null,answerOrder:[],log:[]}}
export function current(c,s){return c.questions.find(q=>q.id===s.order[s.index])}
export function advance(c,s,random=Math.random){
 if(s.phase==='ending'||s.phase==='question')return s;
 const index=s.phase==='reply'?s.index+1:s.index;
 if(s.patience<=0||index>=s.order.length)return {...s,index,phase:'ending',result:resultFor(c.rules,s.patience)};
 const q=c.questions.find(q=>q.id===s.order[index]);return {...s,index,phase:'question',reply:'',answerOrder:(c.rules.shuffleAnswers?shuffled(q.answers,random):q.answers).map(a=>a.id)};
}
export function respond(c,s,id){
 if(s.phase!=='question')return s;
 const q=current(c,s),a=q.answers.find(x=>x.id===id);
 if(id!==null&&!a)throw Error('Respuesta inexistente.');
 const cost=a?answerCost(c.rules,a):c.rules.silenceCost,patience=Math.max(0,s.patience-cost),reply=a?a.reply:q.silence;
 return {...s,patience,phase:'reply',reply,log:[...s.log,{question:q.text,answer:a?.text??'Sin respuesta',quality:a?.quality??'silence',cost,patience,reply}]};
}
export function conversationMarkdown(c){return ['## '+c.title,'Interlocutor: '+c.speaker,c.intro,'Reglas: '+JSON.stringify(c.rules),c.notes,...c.questions.flatMap((q,i)=>['### '+(i+1)+'. '+q.text,...q.answers.map(a=>'- '+QUALITIES[a.quality]+' (−'+answerCost(c.rules,a)+'): '+a.text+'\n  Réplica: '+a.reply),'Silencio: '+q.silence,q.notes]),'### Desenlaces',...['canonical','regular','bad'].map(k=>QUALITIES[k]+': '+c.endings[k])].join('\n\n')}

// Logical reachability of patience outcomes. A positive final score implies that
// every prefix was positive, since costs are nonnegative. Thus a shuffled
// conversation has the same possible endings for every question permutation;
// a question can be first in some permutation. No factorial enumeration needed.
export function auditConversations(list,{budget=300000}={}){
 const report={conversations:list.length,questions:0,answers:0,endings:0,possibleEndings:0,analysed:0,truncated:false,details:[],issues:[]};
 let work=0;
 for(const c of list){
  const r=c.rules,issues=[],possible=new Set(),known=new Set(),total=c.questions.length;
  const issue=(type,text)=>{const entry={type,text:c.title+' · '+text};issues.push(entry);report.issues.push(entry)};
  report.questions+=total;report.answers+=c.questions.reduce((n,q)=>n+q.answers.length,0);report.endings+=3;
  let mask=1n<<BigInt(r.initial),complete=true,reachableQuestions=0;
  if(!total)issue('warning','No tiene preguntas: el desenlace se alcanza inmediatamente.');
  for(let i=0;i<total;i++){
   const q=c.questions[i],reachable=r.shuffleQuestions||mask!==0n;
   if(reachable){
    reachableQuestions++;
    if(!q.silence.trim())issue('warning','Pregunta '+(i+1)+': falta la réplica al silencio.');
    for(let j=0;j<q.answers.length;j++)if(!q.answers[j].reply.trim())issue('warning','Pregunta '+(i+1)+', respuesta '+(j+1)+': falta la réplica.');
   }else issue('warning','Pregunta '+(i+1)+' inalcanzable en el orden fijo: ninguna ruta conserva paciencia.');
   const costs=[...new Set([...q.answers.map(a=>answerCost(r,a)),r.silenceCost])];
   work+=costs.length;
   if(work>budget){complete=false;report.truncated=true;break}
   let next=0n;
   for(const cost of costs){
    if(cost>=r.initial){if(mask)possible.add('bad')}
    else if(mask&((1n<<BigInt(cost+1))-1n))possible.add('bad');
    next|=(mask>>BigInt(cost))&~1n;
   }
   mask=next;
  }
  if(complete){
   const positiveBelow=(1n<<BigInt(r.threshold))-1n;
   if(mask&positiveBelow)possible.add('regular');
   if(mask&~positiveBelow)possible.add('canonical');
   for(const k of ['canonical','regular','bad']){
    if(possible.has(k)){known.add(k);if(!c.endings[k].trim())issue('warning','Desenlace '+QUALITIES[k].toLowerCase()+' alcanzable, pero sin texto.')}
    else issue('info','Desenlace '+QUALITIES[k].toLowerCase()+' inalcanzable con las reglas actuales.');
   }
   report.analysed++;report.possibleEndings+=known.size;
  }else issue('info','Análisis parcial: se alcanzó el límite de cálculo. No se determinó la alcanzabilidad de todos sus desenlaces.');
  report.details.push({id:c.id,title:c.title,questions:total,reachableQuestions:complete?reachableQuestions:null,answers:c.questions.reduce((n,q)=>n+q.answers.length,0),possible:[...known],complete,issues});
 }
 return report;
}
export function conversationAuditMarkdown(report){
 return ['## Coherencia de conversaciones','Conversaciones: '+report.conversations+' · Analizadas: '+report.analysed,'Preguntas: '+report.questions+' · Respuestas: '+report.answers,'Desenlaces alcanzables: '+report.possibleEndings+' de '+report.endings+(report.truncated?' (análisis parcial)':''),'Silencio cuenta como una alternativa adicional por pregunta. El análisis comprueba paciencia y rutas; no decide el canon ni ejecuta mecánicas del juego.',...report.details.flatMap(d=>['### '+d.title,'Preguntas: '+d.questions+' · Alcanzables: '+(d.reachableQuestions??'Sin determinar')+' · Respuestas: '+d.answers,'Desenlaces: '+(d.complete?d.possible.map(k=>QUALITIES[k]).join(', ')||'Ninguno':'Sin determinar'),...d.issues.map(i=>'- '+i.type+': '+i.text)])].join('\n');
}
