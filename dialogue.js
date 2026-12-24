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
