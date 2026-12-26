#!/usr/bin/env node
'use strict';
// Self-contained read-only map search. Requires only the Node standard library.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const fold = s => String(s).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/[βγζθτ]/g, c => ({β:'beta',γ:'gamma',ζ:'zeta',θ:'theta',τ:'tau'})[c])
  .replace(/[^\p{L}\d+]/gu,'');
const unique = list => [...new Set(list)];
const clean = o => Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined));
function group(records) {
  const groups = new Map();
  for (const {path:story, ...obj} of records) {
    const key = JSON.stringify(obj);
    if (!groups.has(key)) groups.set(key,{...obj,paths:[]});
    groups.get(key).paths.push(story);
  }
  return [...groups.values()].map(g=>({...g,paths:unique(g.paths)}));
}
function distance(s,t) {
  let a = Array.from({length:t.length+1},(_,i)=>i);
  for (const c of s) {
    const b=[a[0]+1];
    for(let i=0;i<t.length;i++) b.push(Math.min(b[i]+1,a[i+1]+1,a[i]+(c!==t[i])));
    a=b;
  }
  return a[t.length];
}
function pick(input, options, kind) {
  const q=fold(input||'');
  if(!q) throw Error('Specify a '+kind+'.');
  const hits=options.filter(k=>fold(k)===q);
  if(!hits.length) hits.push(...options.filter(k=>fold(k).includes(q)));
  if(hits.length===1) return hits[0];
  if(hits.length) throw Error('Ambiguous '+kind+' "'+input+'". Matches: '+hits.slice(0,20).join(', ')+(hits.length>20?' …':''));
  const close=options.map(k=>[distance(q,fold(k)),k]).sort((a,b)=>a[0]-b[0]).slice(0,4);
  throw Error('No matching '+kind+' for "'+input+'". Check: '+close.map(a=>a[1]).join(', '));
}
function parse(argv) {
  const o={args:[]}, flags=['hidden','carriage','allow-unknown','known-only','help'];
  const values=['renown','chapter','turns','limit','from','path','region','type','how','shop','at','avoid','unlocked','visited','locked','posthouses','part'];
  for(let i=0;i<argv.length;i++){
    const v=argv[i];
    if(!v.startsWith('--')) {o.args.push(v);continue;}
    const k=v.slice(2);
    if(flags.includes(k)) o[k]=true;
    else if(values.includes(k) && argv[i+1] && !argv[i+1].startsWith('--')) o[k]=argv[++i];
    else throw Error('Unknown option or missing value: '+v);
    if(['renown','chapter','turns','limit','part'].includes(k)){
      if(!/^\d+$/.test(o[k]) || !Number.isSafeInteger(+o[k]) || (+o[k]===0 && !['renown','turns'].includes(k)))
        throw Error('Invalid value for '+v);
      o[k]=Number(o[k]);
    }
  }
  if(o.part && o.part>3) throw Error('Use --part 1, 2 or 3.');
  o.cmd=o.args.shift();
  return o;
}
function bearing(a,b) {
  const degrees=Math.atan2((b.x-a.x)*1.3646,a.y-b.y)*180/Math.PI;
  return ['N','NE','E','SE','S','SW','W','NW'][(Math.round(degrees/45)+8)%8];
}
function chapterOK(note,num,gate=false) {
  if(num==null || !note) return true;
  const m=note.match(/chapter\s+(\d+)(?:\s*[-–]\s*(\d+)|(\+))?/i);
  if(!m) return true;
  return num>=+m[1] && ((gate||m[3])?true:num<=+(m[2]||m[1]));
}
function tradeRows(P) {
  return Object.entries(P).flatMap(([place,p])=>(p.exchanges||[]).map(t=>({place,...t})));
}
function gateInfo(p,story) {
  const v=p.paths[story];
  if(!v) return 'path absent';
  if(v.access==='Unusable') return 'unusable';
  return [v.access,v.renown_required && 'Renown '+v.renown_required].filter(Boolean).join(', ');
}
function status(P,name,story,o) {
  const v=P[name].paths[story];
  if(!v) return 'absent from this path';
  if(v.access==='Unusable') return 'unusable';
  if(o.avoidSet.has(name)) return 'excluded';
  if(o['known-only'] && P[name].reveal_unknown && !o.unlocked.has(name)) return 'reveal unknown';
  if(o.renown!=null && v.renown_required>o.renown) return 'requires renown '+v.renown_required;
  if(!chapterOK(v.access,o.chapter,true)) return 'access '+v.access;
  return '';
}
function graph(d,o) {
  const adj=d.nodes.map(()=>[]);
  for (const r of d.roads) {
    if(r.kind!=='road' && !(o.hidden && r.kind==='hidden_path')) continue;
    const add=(a,b)=>adj[a].push({to:b,kind:r.kind,reset:!!r.starts_new_turn});
    if(['both','a_to_b'].includes(r.direction)) add(r.a,r.b);
    if(['both','b_to_a'].includes(r.direction)) add(r.b,r.a);
  }
  if(o.carriage||o.posthouses){
    const places=unique(d.carriages.flatMap(c=>[c.a,c.b]));
    const open=o.posthouses?o.posthouses.split(',').map(p=>pick(p,places,'posthouse')):places;
    for(const name of open) o.unlocked.add(name);
    for(const c of d.carriages) if(open.includes(c.a)&&open.includes(c.b)) {
      const i=d.places[c.a].node, j=d.places[c.b].node;
      adj[i].push({to:j,kind:'carriage',gold:c.gold});
      adj[j].push({to:i,kind:'carriage',gold:c.gold});
    }
  }
  return adj;
}
const maxUnlocksToAsk=2;

// A state records the position and the number of moves already made this turn.
// used=0 means the previous turn has ended (also true before the trip).
const order=(a,b)=>a.turn-b.turn||a.gold-b.gold||a.steps-b.steps||a.used-b.used;
// A reveal is permanent along one route. Keep distinct arrivals after a detour
// to a reveal source, even at the same junction and movement phase.
function shortestPaths(d,adj,o,blocked,gates,target) {
  const n=d.nodes, cap=d.rules.nodes_per_turn, P=d.places;
  const start=P[o.from].node;
  const grants=n.map(()=>0n), requires=[];
  // Each bit represents one destination granted by any of its sources.
  for(const [index,id] of gates.entries()) {
    const bit=1n << BigInt(index);
    requires[id]=bit;
    for(const source of P[n[id].name].becomes_visible_from) grants[source.node]|=bit;
  }
  const phases=BigInt(cap+1);
  const states=n.map(()=>new Map()), best=[], q=[];
  function offer(v) {
    v.reveals=(v.prev?.reveals ?? 0n) | grants[v.id];
    v.key=v.reveals * phases + BigInt(v.used);
    const old=states[v.id].get(v.key);
    if(old && order(old,v)<=0) return;
    states[v.id].set(v.key,v);
    let lo=0,hi=q.length;
    while(lo<hi) {const mid=(lo+hi)>>1; if(order(q[mid],v)>0)lo=mid+1; else hi=mid;}
    q.splice(lo,0,v);
  }
  offer({id:start,turn:0,used:0,gold:0,steps:0});
  while(q.length){
    const at=q.pop();
    if(at!==states[at.id].get(at.key)) continue;
    best[at.id] ??= at;
    if(at.id===target) break;
    for(const edge of adj[at.id]){
      if(blocked[edge.to] || (requires[edge.to] && !(at.reveals & requires[edge.to]))) continue;
      const ride=edge.kind==='carriage', fresh=!at.used || (!ride && (at.used>=cap || edge.reset));
      offer({id:edge.to,turn:at.turn+Number(fresh),used:ride?0:(fresh?1:at.used+1),
        gold:at.gold+(edge.gold||0),steps:at.steps+1,prev:at,edge});
    }
  }
  return best;
}

function travel(d,adj,o,story,target) {
  const {nodes,places}=d;
  const blocked=nodes.map(x=>x.name && status(places,x.name,story,o));
  const start=places[o.from].node;
  if(blocked[start]) return {error:o.from+' is '+blocked[start]};
  const needsReveal=nodes.map(({name})=>{
    if(!name || o.unlocked.has(name)) return false;
    const p=places[name];
    if(o.locked.has(name)) return true;
    if(p.becomes_visible_from.some(src=>o.visited.has(src.node))) return false;
    if(p.reveal_unknown && o['allow-unknown']) return false;
    return p.reveal_unknown || p.becomes_visible_from.length>0 || p.revealed_by.length>0;
  });

  function missing(state) {
    const route=[], seen=new Set(), pending=[];
    for(let v=state;v;v=v.prev) route.push(v.id);
    for(const id of route.reverse()) {
      if(needsReveal[id] && !seen.has(id)) {
        const sources=places[nodes[id].name].becomes_visible_from;
        if(!sources.some(src=>seen.has(src.node))) pending.push(id);
      }
      seen.add(id);
    }
    return pending;
  }

  // Start with a lower bound. Only track prerequisites violated by a candidate
  // path. Once the shortest candidate is valid, no valid path can beat it.
  const cache=new Map();
  function find(id,gates) {
    const key=gates.join(',');
    if(!cache.has(key)) cache.set(key,shortestPaths(d,adj,o,blocked,gates,target));
    return cache.get(key)[id];
  }
  function routeTo(id) {
    const gates=[];
    let shortcut;
    while(true) {
      const state=find(id,gates);
      if(!state || (o.turns!=null && state.turn>o.turns)) return {shortcut,overLimit:!!state};
      const pending=missing(state);
      if(!pending.length) return {state,shortcut};
      const locked=pending.find(node=>o.locked.has(nodes[node].name));
      const shorterQuestion=shortcut?.places.length>maxUnlocksToAsk && pending.length<=maxUnlocksToAsk;
      if(locked===undefined && (!shortcut || shorterQuestion)) {
        shortcut={travelTurns:state.turn,places:pending.map(node=>nodes[node].name)};
      }
      const gate=locked ?? pending[0];
      // A talk/performance or an undocumented reveal cannot be earned by walking.
      if(!places[nodes[gate].name].becomes_visible_from.length && id===gate) return {shortcut};
      gates.push(gate);
    }
  }
  return {routeTo};
}
function itinerary(d,story,state,detail) {
  const route=[],gates=[],unknown=[],special=[],legs=[];
  for(let v=state;v.prev;v=v.prev) legs.push(v);
  for(const v of legs.reverse()){
    const n=d.nodes[v.id], from=d.nodes[v.prev.id], p=d.places[n.name];
    if(p) {
      const gate=gateInfo(p,story);
      if(gate) gates.push(n.name+' ('+gate+')');
      if(p.reveal_unknown) unknown.push(n.name);
      for(const r of p.revealed_by) if(r.paths.includes(story)) special.push(n.name+' via '+(r.npc||'Leda performance')+' at '+r.at);
    }
    const ride=v.edge.kind==='carriage';
    const prefix=ride?'Carriage '+v.edge.gold+'g':(v.edge.kind==='hidden_path'?'Hidden ':'')+bearing(from,n);
    if(detail) (route[v.turn-1]??=[]).push(prefix+' → '+(n.name||'junction #'+n.id));
  }
  return clean({travelTurns:state.turn,actionTurn:state.turn+(state.used?0:1),edges:state.steps,
    gold:state.gold||undefined,viaHidden:legs.some(v=>v.edge.kind==='hidden_path')||undefined,
    access:gates.length?gates:undefined,unknownReveal:unknown.length?unknown:undefined,
    recordedRevealActions:special.length?special:undefined,
    turns:detail?route.map((s,i)=>[i+1,...s]):undefined});
}

function consult(d,argv) {
  const o=parse(argv), {cmd,args}=o, term=args.join(' ');
  const {places:P,items:I,nodes:N}=d, names=Object.keys(P), items=Object.keys(I), stories=d.meta.paths;
  const paths=o.path?[pick(o.path,stories,'story path')]:stories;
  const place=s=>pick(s,names,'place');
  const kinds=unique(Object.values(P).flatMap(p=>Object.values(p.paths).flatMap(v=>v.types)));
  const vendors=unique(Object.values(P).flatMap(p=>(p.shops||[]).map(r=>r.shop)));
  if(o.help||!cmd) return {commands:['search NAME','item ITEM','uses INGREDIENT','place PLACE','reveal PLACE','route START END','near PLACE','list','shop VENDOR','rules [TERM or M/D]'],
    filters:['--path NAME','--chapter N','--renown N','--part N (chests)','--region NAME','--type TYPE','--at PLACE','--shop VENDOR','--how METHOD','--from PLACE','--turns N','--avoid A,B','--unlocked A,B','--visited A,B','--locked A,B','--known-only','--hidden','--carriage','--posthouses A,B','--allow-unknown','--limit N'],
    stories,kinds,vendors};
  if(cmd==='rules'){
    if(!term) return d.rules;
    const dates=d.rules.bonus_days.filter(x=>[x.day,x.spots].some(s=>fold(s).includes(fold(term)))||
      [x.part_1_1449,x.part_2_1450].some(a=>a.includes(term)));
    return dates.length?{bonusMaterials:d.rules.bonus_day_materials,bonusDays:dates}: {message:'No bonus-day match. Run rules without a term for the full rules.'};
  }
  if(cmd==='search'){
    const match=ls=>ls.filter(k=>fold(k).includes(fold(term)));
    if(!fold(term)) throw Error('Give part of an item, place, region, NPC, vendor or quest name.');
    const actions=names.flatMap(target=>P[target].revealed_by.map(r=>({target,...r})))
      .filter(x=>[x.at,x.npc,x.method,x.target].some(k=>k&&fold(k).includes(fold(term)))&&x.paths.some(p=>paths.includes(p)));
    const conditions=group(Object.entries(I).flatMap(([item,rs])=>rs.filter(r=>[r.condition,r.note].some(x=>x&&fold(x).includes(fold(term)))&&paths.includes(r.path)).map(r=>({item,...r}))));
    return {items:match(items),places:match(names),regions:match(unique(names.map(k=>P[k].region))),types:match(kinds),shops:match(vendors),actions,conditions};
  }
  if(!['item','uses','near','route','list','place','reveal','shop'].includes(cmd)) throw Error('Unknown command. Run --help.');
  if(cmd==='route') {
    if(args.length!==2) throw Error('Give a start and end. Quote each multi-word place.');
    o.from=args[0];
  }
  if(cmd==='near'){o.from=term; o.turns??=2;}
  if(cmd==='shop') o.shop=term||o.shop;
  if(cmd==='list'&&term) throw Error('Use list --type TYPE or list --region REGION.');
  if(o.from!=null) o.from=place(o.from);
  if(o.turns!=null&&!o.from) throw Error('Supply an origin for --turns.');
  if(o.shop) o.shop=pick(o.shop,vendors,'shop');
  if(o.at) o.at=place(o.at);
  if(o.region) o.region=pick(o.region,unique(names.map(k=>P[k].region)),'region');
  if(o.type) o.type=pick(o.type,kinds,'place type');
  if(o.how) o.how=pick(o.how,unique(Object.values(I).flat().map(r=>r.how)),'source type');
  if(o.how&&o.shop&&o.how!=='buy') throw Error('A shop filter requires buy.');
  const placeList=value=>value?value.split(',').map(place):[];
  o.avoidSet=new Set(placeList(o.avoid));
  const visited=placeList(o.visited);
  o.visited=new Set(visited.map(name=>P[name].node));
  o.unlocked=new Set([...placeList(o.unlocked),...visited,o.from]);
  o.locked=new Set(placeList(o.locked));
  const target=cmd==='route'?place(args[1]):['place','reveal'].includes(cmd)?place(term):null;
  const item=['item','uses'].includes(cmd)?pick(term,items,'item'):null;
  const adj=o.from?graph(d,o):null, trades=tradeRows(P);
  for(const name of o.locked) {
    if(o.unlocked.has(name)) throw Error(name+' cannot be both locked and unlocked.');
  }
  const output=[],excluded=[],failures=[],checks=[];
  const selected=cmd==='uses'?trades.filter(r=>r.cost.some(c=>c.item===item)):
    cmd==='item'?I[item]:cmd==='shop'?names.flatMap(place=>(P[place].shops||[]).map(r=>({place,...r}))):
    target?[{place:target}]:names.map(place=>({place}));
  function eligible(r){
    const req=(r.note||'').match(/renown\s+(\d+)/i);
    return chapterOK(r.note||r.when,o.chapter) && (!req||o.renown==null||o.renown>=+req[1]);
  }
  function stock(r){
    return clean({item:r.item,shop:r.shop,stock:r.stock,gold:r.gold,note:r.note||undefined});
  }
  for(const story of paths){
    const reach=adj?travel(d,adj,o,story,P[target]?.node):null;
    if(reach?.error){failures.push({path:story,reason:reach.error});continue;}
    const allows=r=>!r.paths||r.paths.includes(story);
    for(const r of selected){
      if(r.path && r.path!==story || !allows(r) || !eligible(r)) continue;
      const name=r.place, p=P[name], v=p.paths[story], n=N[p.node];
      const problem=status(P,name,story,o);
      if(problem){
        if(target) failures.push({path:story,reason:name+' '+problem});
        continue;
      }
      if(o.region&&o.region!==p.region || o.type&&!v.types.includes(o.type) || o.at&&o.at!==name) continue;
      if(o.shop && r.shop!==o.shop && !['place','list','near'].includes(cmd)) continue;
      if(o.how && r.how!==o.how) continue;
      if(cmd==='near'&&name===o.from) continue;
      let shops;
      if(cmd==='near'||cmd==='list') {
        shops=unique((p.shops||[]).filter(r=>allows(r)&&eligible(r)).map(s=>s.shop));
        if(o.shop&&!shops.includes(o.shop)) continue;
      }
      if(cmd==='item' && r.how==='chest' && o.part && !v.chests?.['Part '+o.part]?.includes(item)) continue;
      const {state,shortcut,overLimit}=reach?.routeTo(p.node) || {};
      if(shortcut && (!state || shortcut.travelTurns<state.turn)) {
        checks.push({destination:name,path:story,...shortcut});
      }
      if(reach&&!state){
        if(overLimit && !shortcut) continue;
        const reason=shortcut?'Conditional route requires prior unlocks: '+shortcut.places.join(', '):'No route under selected travel rules';
        if(target) failures.push({path:story,reason});
        if(item) excluded.push({place:name,path:story,reason});
        continue;
      }
      const row=clean({path:story,place:name,region:p.region,gate:gateInfo(p,story)||undefined,
        unknownReveal:p.reveal_unknown||undefined,
        trip:state?itinerary(d,story,state,!!target):undefined});
      if(cmd==='item'){
        const {place:unused,path:ignored,...source}=r;
        if(r.how==='chest'){
          source.chestParts=Object.entries(v.chests||{}).filter(([,xs])=>xs.includes(item)).map(([k])=>k);
        }
        if(r.how==='exchange'){
          const match=p.exchanges.find(t=>t.item===item && t.when===r.when && JSON.stringify(t.cost)===JSON.stringify(r.cost));
          source.stock=match?.stock;
          source.pathUnspecified=true;
        }
        if(v.recommended_level) source.recommendedLevel=v.recommended_level;
        Object.assign(row,source);
      } else if(cmd==='uses'){
        Object.assign(row,r,{pathUnspecified:true});
      } else if(cmd==='shop'){
        Object.assign(row,stock(r));
      } else if(cmd==='reveal'||cmd==='place'){
        row.position={x:n.x,y:n.y,node:n.id};
        row.actions=p.revealed_by.filter(allows).map(({paths,...action})=>action);
        row.visibleFrom=p.becomes_visible_from.map(x=>{
          const src=N[x.node];
          return clean({from:src.name||'junction #'+src.id,directionFromTarget:bearing(n,src),
            x:src.x,y:src.y,blocked:src.name?status(P,src.name,story,o)||undefined:undefined});
        });
        row.revealsHere=names.flatMap(t=>P[t].revealed_by.filter(x=>allows(x)&&x.at===name)
          .map(x=>clean({target:t,method:x.method,npc:x.npc})));
        if(p.notes) row.notes=p.notes;
        if(cmd==='place'){
          row.details={...v};
          if(v.chests&&o.part) row.details.chests=Object.fromEntries(Object.entries(v.chests).filter(([a])=>a==='Part '+o.part));
          const shops=(p.shops||[]).filter(r=>allows(r)&&eligible(r)&&(!o.shop||r.shop===o.shop)).map(stock);
          if(shops.length) row.shops=shops;
          const exchanges=(p.exchanges||[]).filter(eligible);
          if(exchanges.length) row.exchanges=exchanges;
          const links=d.carriages.filter(x=>[x.a,x.b].includes(name)).map(x=>({to:x.a===name?x.b:x.a,gold:x.gold}));
          if(links.length) row.carriages=links;
          row.url=p.url;
        }
      } else if(cmd==='near'||cmd==='list') {
        row.types=v.types;
        if(v.recommended_level) row.level=v.recommended_level;
        if(v.gather) row.gather=v.gather;
        if(v.farm) row.farm=v.farm;
        if(v.mounts) row.mounts=v.mounts;
        if(shops.length) row.shops=shops;
      }
      output.push(row);
    }
  }
  const matches=group(output).sort((a,b)=>
    (a.trip?.travelTurns||0)-(b.trip?.travelTurns||0) ||
    Number(!!a.unknownReveal)-Number(!!b.unknownReveal) ||
    (a.trip?.edges||0)-(b.trip?.edges||0) ||
    Number(!!b.guaranteed_first_search)-Number(!!a.guaranteed_first_search) ||
    (b.percent||0)-(a.percent||0) || a.place.localeCompare(b.place));
  // Ask about one competitive shortcut, never every location in a list.
  const unlockCheck=checks.filter(check=>check.places.length<=maxUnlocksToAsk &&
    (!matches.length || check.travelTurns<matches[0].trip.travelTurns))
    .sort((a,b)=>a.travelTurns-b.travelTurns || a.places.length-b.places.length)[0];
  return clean({query:cmd,unlockCheck,item:item||undefined,origin:o.from,stories:paths,
    transport:adj?{hiddenPaths:!!o.hidden,carriage:o.posthouses||!!o.carriage,water:false}:undefined,
    count:matches.length,results:o.limit?matches.slice(0,o.limit):matches,
    truncated:matches.length>o.limit||undefined,
    unavailable:failures.length?group(failures):undefined,
    disconnected:excluded.length?group(excluded):undefined});
}
module.exports={consult,group,tradeRows,fold};
if(require.main===module){
  try {
    const d=read('data/fortunes-weave-map.json');
    const result=consult(d,process.argv.slice(2));
    console.log(JSON.stringify(result));
  } catch(e) { console.error(e.message); process.exitCode=2; }
}
