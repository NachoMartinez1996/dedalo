// Parentescos calculados a partir de relaciones tipificadas y confirmadas.
// No se deducen parentescos de etiquetas libres ni de nombres propios.
export const KINDS={
 custom:'Relación libre (sin deducción)',
 parent:'Progenitor/a de',
 sibling:'Hermano/a de',
 spouse:'Cónyuge de',
 partner:'Pareja de'
};
export const GENDERS={unknown:'Sin especificar',female:'Femenino',male:'Masculino',neutral:'Neutro'};
const genders={male:{child:'hijo',parent:'padre',sibling:'hermano',grandparent:'abuelo',grandchild:'nieto',uncle:'tío',niece:'sobrino',cousin:'primo',inlawSibling:'cuñado',inlawParent:'suegro',inlawChild:'yerno',spouse:'esposo',partner:'pareja'},female:{child:'hija',parent:'madre',sibling:'hermana',grandparent:'abuela',grandchild:'nieta',uncle:'tía',niece:'sobrina',cousin:'prima',inlawSibling:'cuñada',inlawParent:'suegra',inlawChild:'nuera',spouse:'esposa',partner:'pareja'},neutral:{child:'hije',parent:'progenitor/a',sibling:'hermane',grandparent:'abuelo/a',grandchild:'nieto/a',uncle:'tío/a',niece:'sobrino/a',cousin:'primo/a',inlawSibling:'cuñado/a',inlawParent:'suegro/a',inlawChild:'yerno/nuera',spouse:'cónyuge',partner:'pareja'}};
const neutral=genders.neutral;
const name=(chars,id)=>chars.get(id)?.title||id;
const personType=(chars,id,type)=>((genders[chars.get(id)?.kinshipGender]||neutral)[type]||type);
export const templateLabel=(kind,gender='unknown')=>({
 custom:'Relación entre personajes',
 parent:(genders[gender]||neutral).parent+' de',
 sibling:(genders[gender]||neutral).sibling+' de',
 spouse:(genders[gender]||neutral).spouse+' de',
 partner:'Pareja de'
}[kind]||'Relación entre personajes');
export function inferKinship(p){
 const chars=new Map(p.characters.map(c=>[c.id,c]));
 const direct=(p.links||[]).filter(l=>l.kind&&l.kind!=='custom'&&Object.hasOwn(KINDS,l.kind));
 const statements=new Map(),derived=new Map();
 const key=(a,b,t)=>a+'|'+b+'|'+t;
 // Cada evidencia conserva las relaciones que la justifican y su condición de secreto.
 function add(a,b,t,sources,secret=false){
  if(a===b||!chars.has(a)||!chars.has(b))return false;
  const k=key(a,b,t),ids=[...new Set(sources)].sort();
  const r={from:a,to:b,type:t,secret:!!secret,sources:ids,derived:ids.length>1};
  const old=statements.get(k);
  if(!old||old.secret&&!r.secret||old.sources.length>ids.length)statements.set(k,r);
  return !old;
 }
 for(const l of direct){
  const src=[l.id],secret=l.secret;
  if(l.kind==='parent'){add(l.from,l.to,'parent',src,secret);add(l.to,l.from,'child',src,secret)}
  if(l.kind==='sibling'||l.kind==='spouse'||l.kind==='partner'){
   add(l.from,l.to,l.kind,src,secret);add(l.to,l.from,l.kind,src,secret);
  }
 }
 const rel=(type)=>[...statements.values()].filter(r=>r.type===type);
 const compose=(r,s)=>({sources:[...new Set([...r.sources,...s.sources])],secret:r.secret||s.secret});
 // Compartir un progenitor permite constatar hermandad; no determina si es plena o media.
 const parents=rel('parent');
 for(const a of parents)for(const b of parents)if(a.from===b.from&&a.to!==b.to){
  const x=compose(a,b);add(a.to,b.to,'sibling',x.sources,x.secret);
 }
 // Abuelo/a, nieto/a (dos generaciones).
 for(const a of parents)for(const b of parents)if(a.to===b.from&&a.from!==b.to){
  const x=compose(a,b);add(a.from,b.to,'grandparent',x.sources,x.secret);add(b.to,a.from,'grandchild',x.sources,x.secret);
 }
 // Tíos/sobrinos: hermanas/os de un progenitor.
 for(const a of rel('sibling'))for(const b of parents)if(a.to===b.from){
  const x=compose(a,b);add(a.from,b.to,'uncle',x.sources,x.secret);add(b.to,a.from,'niece',x.sources,x.secret);
 }
 // Primos: descendientes de dos hermanos.
 for(const a of rel('sibling'))for(const b of parents)if(b.from===a.from)for(const c of parents)if(c.from===a.to){
  const x=compose(compose(a,b),c);add(b.to,c.to,'cousin',x.sources,x.secret);
 }
 // Cuñados/as: hermanos/as de un cónyuge o cónyuges de un hermano/a.
 for(const a of rel('spouse'))for(const b of rel('sibling')){
  if(a.to===b.from){const x=compose(a,b);add(a.from,b.to,'inlawSibling',x.sources,x.secret);add(b.to,a.from,'inlawSibling',x.sources,x.secret)}
  if(a.from===b.from){const x=compose(a,b);add(a.to,b.to,'inlawSibling',x.sources,x.secret);add(b.to,a.to,'inlawSibling',x.sources,x.secret)}
 }
 // Suegros y yernos/nueras: solamente matrimonios explícitos.
 for(const a of rel('spouse'))for(const b of parents)if(a.to===b.to){
  const x=compose(a,b);add(b.from,a.from,'inlawParent',x.sources,x.secret);add(a.from,b.from,'inlawChild',x.sources,x.secret);
 }
 // Se descartan derivaciones que ya son vínculos tipificados explícitos del mismo tipo.
 const explicit=new Set();
 for(const l of direct){
  const record=(a,b,t)=>explicit.add(key(a,b,t));
  if(l.kind==='parent'){record(l.from,l.to,'parent');record(l.to,l.from,'child')}
  else{record(l.from,l.to,l.kind);record(l.to,l.from,l.kind)}
 }
 for(const [k,r] of statements)if(!explicit.has(k))derived.set(k,r);
 const label=r=>personType(chars,r.from,r.type)+' de '+name(chars,r.to);
 const sourceLabel=r=>r.sources.map(id=>{const l=(p.links||[]).find(x=>x.id===id);return l?name(chars,l.from)+' — '+(l.label||KINDS[l.kind])+' — '+name(chars,l.to):''}).filter(Boolean);
 return [...derived.values()].map(r=>({...r,label:label(r),explanation:sourceLabel(r).join(' + ')}))
   .sort((a,b)=>name(chars,a.from).localeCompare(name(chars,b.from),'es')||name(chars,a.to).localeCompare(name(chars,b.to),'es')||a.label.localeCompare(b.label,'es'));
}
export function personRelationship(p,from,to){
 return inferKinship(p).filter(r=>r.from===from&&r.to===to);
}
