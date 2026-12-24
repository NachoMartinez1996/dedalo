// Presentation state only; never changes project data.
const pages=new Map(),opened=new Set();
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
export function clearPage(key){pages.delete(key)}
export function pageSlice(items,page=0,size=12){
 const total=Math.max(1,Math.ceil(items.length/size)),index=Math.max(0,Math.min(total-1,page));
 return {total,index,items:items.slice(index*size,(index+1)*size),start:items.length?index*size+1:0,end:Math.min(items.length,(index+1)*size)};
}
export function collapseCard(title,meta,contents,key,cls='item-card'){
 const d=el('details',undefined,cls+' disclosure-card'),s=el('summary'),name=el('span',title,'disclosure-title');
 s.append(name);if(meta)s.append(typeof meta==='string'?el('span',meta,'disclosure-meta'):meta);
 const body=el('div',undefined,'disclosure-body');body.append(...contents);d.append(s,body);
 d.open=opened.has(key);d.addEventListener('toggle',()=>{if(d.open)opened.add(key);else opened.delete(key)});return d;
}
export function pageList(root,items,make,key,{size=12,empty='Sin registros.'}={}){
 function draw(){
  root.replaceChildren();const page=pageSlice(items,pages.get(key)||0,size);pages.set(key,page.index);
  if(!items.length){root.append(el('p',empty,'empty'));return}
  const bar=()=>{const row=el('div',undefined,'list-pagination');row.setAttribute('aria-label','Paginación');
   const makeButton=(title,offset,disabled)=>{const b=el('button',title);b.type='button';b.disabled=disabled;b.onclick=()=>{pages.set(key,page.index+offset);draw();root.scrollIntoView({block:'nearest'});root.querySelector('.list-pagination button:not([disabled])')?.focus({preventScroll:true})};return b};
   const label=el('span',page.start+'–'+page.end+' de '+items.length+' · Página '+(page.index+1)+'/'+page.total,'muted');label.setAttribute('role','status');
   row.append(makeButton('Anterior',-1,page.index===0),label,makeButton('Siguiente',1,page.index===page.total-1));return row};
  if(page.total>1)root.append(bar());const list=el('div',undefined,'disclosure-list');
  for(const entry of page.items)list.append(make(entry));root.append(list);if(page.total>1)root.append(bar());
 }
 draw();
}
