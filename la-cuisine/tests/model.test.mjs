import test from 'node:test';import assert from 'node:assert/strict';
import {OBJECTS,ZONES,MISSIONS,newRound,getObjects,check,snap,getZone} from '../model.js';
test('Tous les objets et toutes les consignes ont une destination valide',()=>{assert.equal(OBJECTS.length,36);assert.equal(getObjects(1).length,20);for(const m of MISSIONS){const z=getZone(m.zone);assert.ok(z,m.id);assert.equal(check(m,{object:m.object,x:z.point[0],y:z.point[1]},{frigo:true,four:true}),'correct',m.id);const choice=snap(...z.point);assert.equal(check(m,{object:m.object,x:choice.point[0],y:choice.point[1]},{frigo:true,four:true}),'correct',m.id);}});
test('Dix objets distincts par partie, avec des séries variées',()=>{const seen=new Set();for(let i=0;i<30;i++){const r=newRound();assert.equal(r.length,10);assert.equal(new Set(r.map(m=>m.object)).size,10);seen.add(r.map(m=>m.id).join(','));}assert.ok(seen.size>1);});
test('Prépositions variées : neuf relations, aucune répétition consécutive ni objet repris',()=>{
 for(const level of [1,2]){
  const seen=new Set();
  for(let i=0;i<300;i++){
   const r=newRound(Math.random,level);
   const labels=r.map(m=>getZone(m.zone).label);
   const relation=label=>['derrière','devant','sous','sur','dans','entre','à côté','à gauche','à droite'].find(part=>label.startsWith(part));
   const relations=labels.map(relation);
   assert.equal(new Set(relations).size,9,'les neuf types de relations sont représentés');
   assert.equal(new Set(r.map(m=>m.object)).size,r.length,'un seul placement par objet');
   for(let j=1;j<r.length;j++)assert.notEqual(relations[j],relations[j-1],'préposition répétée : '+relations[j]);
   assert.ok(r.some(m=>m.zone==='fenetre'));
   assert.ok(r.some(m=>m.zone==='plante-four-entre'));
   assert.ok(r.some(m=>m.zone==='panier-dans'));
   assert.ok(r.some(m=>m.zone==='panier-devant'));
   seen.add(r.map(m=>m.id).join(','));
  }
  assert.ok(seen.size>20,'les séries changent réellement entre deux parties');
 }
});
test('Restrictions de lieu : évier seulement dans ; four dans, devant ou sur',()=>{assert.deepEqual(ZONES.filter(z=>z.id.startsWith('four-')).map(z=>z.id),['four-dans','four-devant','four-sur']);assert.deepEqual(ZONES.filter(z=>z.label.includes('évier')).map(z=>z.id),['evier']);assert.equal(ZONES.filter(z=>/^frigo-[hb][gd]$/.test(z.id)).length,4);});
test('Mauvais objet, mauvais lieu et porte fermée sont refusés',()=>{const m=MISSIONS.find(m=>m.zone==='frigo-hg'),p={object:m.object,x:.17,y:.327};assert.equal(check(m,p,{frigo:false}),'closed');assert.equal(check(m,{...p,object:'chat'},{frigo:true}),'incorrect');assert.equal(check(m,{...p,x:.275},{frigo:true}),'incorrect');assert.equal(check(m,null,{frigo:true}),'missing');});
test('La marge inclut la zone complète, sans confondre gauche et droite du frigo',()=>{const m=MISSIONS.find(m=>m.zone==='frigo-hg');assert.equal(check(m,{object:m.object,x:.135,y:.22},{frigo:true}),'correct');assert.equal(check(m,{object:m.object,x:.28,y:.22},{frigo:true}),'incorrect');});
test('Chaque série travaille devant, derrière la fenêtre et entre la plante et le four',()=>{for(let i=0;i<100;i++){const r=newRound();assert.ok(r.some(m=>m.zone==='fenetre'&&m.object==='oiseau'));assert.ok(r.some(m=>m.zone==='plante-four-entre'));assert.ok(r.some(m=>getZone(m.zone).label.startsWith('devant ')));}const z=getZone('plante-four-entre');assert.equal(check(MISSIONS.find(m=>m.zone===z.id),{object:'souris',x:z.point[0],y:z.point[1]},{}),'correct');});
test('Deux niveaux cumulatifs : 20 puis 36 objets, avec tous les nouveaux aliments exercés',()=>{const expected=['kiwi','mangue','papaye','citron','abricot','peche','riz','pates','frites','yaourt','glace','poisson','chips','soupe','raisin','pizza'];assert.deepEqual(OBJECTS.filter(o=>o.level===2).map(o=>o.id),expected);assert.equal(getObjects(2).length,36);for(let i=0;i<100;i++){const a=newRound(Math.random,1),b=newRound(Math.random,2);assert.ok(a.every(m=>getObjects(1).some(o=>o.id===m.object)));assert.ok(b.filter(m=>expected.includes(m.object)).length===16);assert.equal(b.length,25);assert.equal(new Set(b.map(m=>m.object)).size,25);for(const r of[a,b]){assert.ok(r.some(m=>m.zone==='panier-dans'));assert.ok(r.some(m=>m.zone==='panier-devant'));}}for(const id of expected)assert.ok(MISSIONS.some(m=>m.object===id));});
test('Intérieur du panier et devant le panier sont deux destinations distinctes',()=>{const inside=MISSIONS.find(m=>m.object==='pomme'&&m.zone==='panier-dans'),front=MISSIONS.find(m=>m.object==='pomme'&&m.zone==='panier-devant');for(const m of[inside,front]){const z=getZone(m.zone);assert.equal(check(m,{object:'pomme',x:z.point[0],y:z.point[1]},{}),'correct');}const f=getZone(front.zone);assert.equal(check(inside,{object:'pomme',x:f.point[0],y:f.point[1]},{}),'incorrect');});
test('Assiette sur le four : toute la surface et ses bords sont acceptés',()=>{const m=MISSIONS.find(m=>m.id==='assiette-four-sur');for(const[x,y]of[[.78,.345],[.66,.32],[.89,.31],[.68,.24],[.85,.35]]){const z=snap(x,y);assert.ok(z);assert.equal(check(m,{object:'assiette',x:z.point[0],y:z.point[1],input:{x,y}},{four:true}),'correct',`${x},${y}`);}for(const[x,y]of[[.775,.45],[.78,.685],[.56,.72]])assert.equal(check(m,{object:'assiette',x,y},{four:true}),'incorrect');});
test('Une marge reste valide quand le placement se cale sur une destination voisine',()=>{const m=MISSIONS.find(m=>m.zone==='four-dans');assert.equal(check(m,{object:m.object,x:.78,y:.302,input:{x:.78,y:.36}},{four:true}),'correct');assert.equal(check(m,{object:m.object,x:.775,y:.45,input:{x:.56,y:.72}},{four:true}),'incorrect','le calage ne remplace pas le véritable geste');});
test('Les zones du mobilier et les quatre quadrants du frigo ont une marge',()=>{for(const id of['evier','table-sur','chaise-gauche-sur','panier-dans','four-dans']){const m=MISSIONS.find(m=>m.zone===id),z=getZone(id);assert.equal(check(m,{object:m.object,x:z.bounds[0]-.01,y:z.point[1]},{four:true,frigo:true}),'correct',id);}const m=MISSIONS.find(m=>m.zone==='frigo-hg');assert.equal(check(m,{object:m.object,x:.125,y:.32},{frigo:true}),'correct');assert.equal(check(m,{object:m.object,x:.275,y:.327},{frigo:true}),'incorrect');});
