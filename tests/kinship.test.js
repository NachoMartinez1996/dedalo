import test from 'node:test';
import assert from 'node:assert/strict';
import {inferKinship,personRelationship,templateLabel} from '../kinship.js';
import {validate} from '../core.js';
const character=(id,title,kinshipGender='unknown')=>({id,title,kinshipGender,role:'',voice:'',motivation:'',relationships:'',notes:'',alive:''});
const link=(id,from,to,kind,secret=false)=>({id,from,to,kind,secret,label:templateLabel(kind)});
function family(){
 const p={id:'family',title:'Atención Hirviendo (prueba aislada)',summary:'',world:'',acts:[],variables:[],elements:[],scenes:[],start:'',characters:[
  character('patrick','Patrick Stein','male'),character('franco','Franco','male'),character('maria','María','female'),character('son','Hijo mayor de Patrick','male')
 ],links:[link('l1','patrick','franco','sibling'),link('l2','maria','patrick','spouse'),link('l3','patrick','son','parent')]};
 return p;
}
const result=(p,from,to,type)=>inferKinship(p).find(x=>x.from===from&&x.to===to&&x.type===type);
test('Franco es tío del hijo de Patrick y María es cuñada de Franco',()=>{
 const p=family();validate({schema:1,projects:[p]});
 assert.equal(result(p,'franco','son','uncle')?.label,'tío de Hijo mayor de Patrick');
 assert.equal(result(p,'son','franco','niece')?.label,'sobrino de Franco');
 assert.equal(result(p,'maria','franco','inlawSibling')?.label,'cuñada de Franco');
 assert.equal(result(p,'franco','maria','inlawSibling')?.label,'cuñado de María');
 assert.deepEqual(result(p,'maria','franco','inlawSibling').sources,['l1','l2']);
});
test('No atribuye maternidad, padrastros ni parentesco desde pareja no casada',()=>{
 const p=family();assert.equal(result(p,'maria','son','parent'),undefined);
 p.links.find(x=>x.id==='l2').kind='partner';
 assert.equal(result(p,'maria','franco','inlawSibling'),undefined);
 assert.equal(result(p,'maria','patrick','partner'),undefined); // directo no se duplica
});
test('La reversibilidad permite eliminar inferencias tras quitar una premisa',()=>{
 const p=family();const before=JSON.stringify(p);assert.ok(result(p,'maria','franco','inlawSibling'));
 assert.equal(JSON.stringify(p),before);
 p.links=p.links.filter(x=>x.id!=='l1');assert.equal(result(p,'maria','franco','inlawSibling'),undefined);
 assert.equal(result(p,'franco','son','uncle'),undefined);
});
test('No infiere parentescos a partir de etiquetas libres ni nombres',()=>{
 const p=family();p.links=[{id:'legacy',from:'patrick',to:'franco',label:'Son hermanos',secret:false}];
 assert.deepEqual(inferKinship(p),[]);
 p.characters.find(x=>x.id==='maria').kinshipGender='unknown';
 assert.equal(templateLabel('spouse','unknown'),'cónyuge de');
});
test('Grandes familias: abuelos, primos, hermanos con un progenitor común',()=>{
 const p=family();
 p.characters.push(character('father','Padre de Patrick','male'),character('cousin','Hija de Franco','female'),character('sister','Hermana del hijo','female'));
 p.links.push(link('l4','father','patrick','parent'),link('l5','franco','cousin','parent'),link('l6','patrick','sister','parent'));
 assert.equal(result(p,'father','son','grandparent')?.label,'abuelo de Hijo mayor de Patrick');
 assert.equal(result(p,'son','father','grandchild')?.label,'nieto de Padre de Patrick');
 assert.equal(result(p,'son','cousin','cousin')?.label,'primo de Hija de Franco');
 assert.equal(result(p,'sister','son','sibling')?.label,'hermana de Hijo mayor de Patrick');
});
test('No trata los vínculos fraternales como transitivos',()=>{
 const p=family();p.characters.push(character('other','Otra persona'));p.links=[link('a','patrick','franco','sibling'),link('b','franco','other','sibling')];
 assert.equal(result(p,'patrick','other','sibling'),undefined);
});
test('Secreto: cualquier premisa secreta vuelve secreto al parentesco derivado',()=>{
 const p=family();p.links.find(x=>x.id==='l1').secret=true;
 assert.equal(result(p,'maria','franco','inlawSibling')?.secret,true);
 assert.equal(result(p,'franco','son','uncle')?.secret,true);
 assert.match(result(p,'franco','son','uncle')?.explanation,/Patrick Stein/);
});
test('Validación compatible con archivos anteriores y rechazo de tipos desconocidos',()=>{
 const p=family();const a={schema:1,projects:[p]};assert.equal(validate(a),a);
 delete p.links[0].kind;delete p.characters[0].kinshipGender;assert.equal(validate(a),a);
 p.links[0].kind='inventado';assert.throws(()=>validate(a),/Relación inválida/);
});
test('Las deducciones no duplican las relaciones explícitas',()=>{
 const p=family();assert.equal(personRelationship(p,'patrick','franco').filter(x=>x.type==='sibling').length,0);
 assert.equal(personRelationship(p,'maria','patrick').filter(x=>x.type==='spouse').length,0);
});
