import {OBJECTS,ZONES,MISSIONS} from './data.js?v=4';
export {OBJECTS,ZONES,MISSIONS};
export const getObject=id=>OBJECTS.find(o=>o.id===id);
export const getObjects=(level=1)=>OBJECTS.filter(o=>(o.level||1)<=level);
export const getZone=id=>ZONES.find(z=>z.id===id);
export function shuffle(list,random=Math.random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// A position is identified by its main spatial relation: all four quadrants
// "dans le frigo" share "dans", and all "devant" positions share "devant".
export function missionRelation(mission){
 const label=getZone(mission.zone).label.toLowerCase();
 for(const [prefix,relation] of [
  ['derrière','derrière'],['devant','devant'],['sous','sous'],
  ['sur','sur'],['dans','dans'],['entre','entre'],
  ['à côté','à côté'],['à gauche','à gauche'],['à droite','à droite']
 ])if(label.startsWith(prefix))return relation;
 throw new Error('Préposition inconnue pour '+mission.id);
}
function distributeMissions(missions,random){
 const remaining=shuffle(missions,random),result=[];
 while(remaining.length){
  const previous=result.length?missionRelation(result.at(-1)):null;
  const counts=new Map();
  for(const m of remaining){const rel=missionRelation(m);counts.set(rel,(counts.get(rel)||0)+1);}
  const recent=result.slice(-3),choices=[];
  for(let i=0;i<remaining.length;i++){
   const candidate=remaining[i],relation=missionRelation(candidate);
   if(relation===previous)continue;
   const after=new Map(counts),n=remaining.length-1;
   after.set(relation,after.get(relation)-1);
   // A category cannot outnumber the other categories that separate it.
   // The just-used category needs one separator before it can reappear.
   const possible=[...after].every(([cat,count])=>count<=n-count+(cat===relation?0:1));
   if(!possible)continue;
   const gap=recent.some(m=>missionRelation(m)===relation);
   const zoneRepeated=recent.some(m=>m.zone===candidate.zone);
   const useCount=result.filter(m=>missionRelation(m)===relation).length;
   // Spread rare positions among the common "sur/dans/devant" questions.
   const weight=(gap?-3:5)+(counts.get(relation)||0)*1.6-useCount*.13-(zoneRepeated?1.5:0)+random()*2;
   choices.push({i,weight});
  }
  if(!choices.length)return null;
  choices.sort((a,b)=>b.weight-a.weight);
  result.push(remaining.splice(choices[0].i,1)[0]);
 }
 return result;
}
export function newRound(random=Math.random,level=1){
 const count=level===2?25:10,objects=getObjects(level);
 const allowed=new Set(objects.map(o=>o.id));
 const missions=MISSIONS.filter(m=>allowed.has(m.object));
 const selected=[],used=new Set(),relationCount=new Map(),zoneCount=new Map();
 const add=mission=>{
  if(!mission||used.has(mission.object))return false;
  selected.push(mission);used.add(mission.object);
  const rel=missionRelation(mission);
  relationCount.set(rel,(relationCount.get(rel)||0)+1);
  zoneCount.set(mission.zone,(zoneCount.get(mission.zone)||0)+1);
  return true;
 };
 const pick=(predicate,preferred=()=>true)=>{
  const options=shuffle(missions.filter(m=>!used.has(m.object)&&predicate(m)),random);
  const matching=options.filter(preferred);
  const choice=(matching.length?matching:options)[0];
  if(!add(choice))throw new Error('Aucune consigne valide disponible');
  return choice;
 };
 // Required furniture tasks. Reserve the rare-position objects before
 // choosing the much more numerous "dans / sur / devant" tasks.
 pick(m=>m.zone==='fenetre');
 pick(m=>m.zone==='plante-four-entre',m=>m.object==='pomme'||m.object==='orange');
 pick(m=>m.zone==='frigo-devant',m=>m.object==='tomates');
 pick(m=>m.zone==='panier-dans',m=>level===2?getObject(m.object).level===2:['salade','fromage','banane'].includes(m.object));
 pick(m=>m.zone==='panier-devant',m=>level===2?getObject(m.object).level===2:['salade','fromage','banane'].includes(m.object));
 // Ensure under / beside / left / right appear, too. With the window,
 // between, in, on and in-front tasks this exercises nine relations.
 pick(m=>missionRelation(m)==='sous',m=>m.object==='souris');
 pick(m=>missionRelation(m)==='à côté',m=>m.object==='poire');
 pick(m=>missionRelation(m)==='à gauche',m=>m.object==='chat');
 pick(m=>missionRelation(m)==='à droite',m=>m.object==='tortue');
 pick(m=>missionRelation(m)==='sur',m=>level===2?getObject(m.object).level===2:true);
 const bestForObject=object=>{
  const options=shuffle(missions.filter(m=>m.object===object.id),random);
  options.sort((a,b)=>{
   const score=m=>3*(relationCount.get(missionRelation(m))||0)+.6*(zoneCount.get(m.zone)||0);
   return score(a)-score(b);
  });
  return options[0];
 };
 // Level 2 always includes all sixteen new food items; fill the rest with
 // different original objects, just as in the existing activities.
 if(level===2){
  for(const obj of shuffle(objects.filter(o=>o.level===2&&!used.has(o.id)),random))add(bestForObject(obj));
 }
 for(const obj of shuffle(objects.filter(o=>!used.has(o.id)),random)){
  if(selected.length>=count)break;
  add(bestForObject(obj));
 }
 if(selected.length!==count||new Set(selected.map(m=>m.object)).size!==count)throw new Error('Série incomplète');
 const arranged=distributeMissions(selected,random);
 if(!arranged)throw new Error('Impossible de répartir les prépositions');
 return arranged;
}
export function contains(zone,x,y){const [l,t,r,b]=zone.bounds;return x>=l&&x<=r&&y>=t&&y<=b;}
export function accepts(zone,x,y){
 // These are acceptance margins, not additional destinations. Near an edge,
 // either neighbouring zone can be reasonable; deep inside another zone cannot.
 let mx=.025,my=.03;
 if(/^frigo-[hb][gd]$/.test(zone.id)){mx=.012;my=.025;}
 if(zone.id==='four-sur'){mx=.035;my=.045;}
 if(zone.id==='four-devant'||zone.id==='frigo-devant')my=.04;
 if(zone.id.startsWith('panier-')){mx=.018;my=.014;}
 const [l,t,r,b]=zone.bounds;
 let top=t-my,bottom=b+my;
 if(zone.id==='table-sous'||zone.id==='chaises-entre')bottom=.985;
 if(zone.id==='table-devant')top=.965;
 return Number.isFinite(x)&&Number.isFinite(y)&&x>=Math.max(0,l-mx)&&x<=Math.min(1,r+mx)&&y>=Math.max(0,top)&&y<=Math.min(1,bottom);
}
export function check(mission,placement,doors){
 if(!placement)return 'missing';
 const zone=getZone(mission.zone);
 if(zone.door&&!doors[zone.door])return 'closed';
 // Validate the learner's actual tap/drop, so snapping towards a neighbour
 // never turns a reasonable border placement into an error.
 const input=placement.input||placement;
 return placement.object===mission.object&&accepts(zone,input.x,input.y)?'correct':'incorrect';
}
export function snap(x,y){
 // A tap chooses a generous destination. The object is seated on its surface.
 const matches=ZONES.filter(z=>accepts(z,x,y));
 return matches.length?matches.sort((a,b)=>Math.hypot((x-a.point[0])*1672/941,y-a.point[1])-Math.hypot((x-b.point[0])*1672/941,y-b.point[1]))[0]:null;
}
