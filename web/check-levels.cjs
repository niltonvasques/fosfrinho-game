// Proves each story level can be finished: explores what a hero can physically reach, first the key with the door shut, then the gate with it open.
const fs=require('fs');const M=eval(fs.readFileSync('src/1-levels.js','utf8')+fs.readFileSync('src/2-world.js','utf8')+';({loadLevel,stepHero,newBody,idle,LEVELS,get LV(){return LV},T})');
function reach(start,goals,open,crates){const LV=M.LV;LV.open=open;LV.broken.fill(crates?1:0);const mv=LV.movers;LV.movers=[];const seen=new Set(),q=[],got={};
 const key=b=>(b.x/20|0)+','+(b.y/20|0)+','+Math.round(b.vy/300)+','+Math.sign(Math.round(b.vx/150))+','+b.jumps+','+(b.ground?1:0)+','+(b.wallT>0?1:0);
 const s=M.newBody(0);s.x=s.sx=start.x;s.y=s.sy=start.y;q.push(s);seen.add(key(s));let n=0;
 while(q.length&&n<260000){const b=q.pop();n++;for(const [k,g] of Object.entries(goals))if(!got[k]&&Math.abs(b.x-g.x)<34&&Math.abs(b.y-24-g.y)<42)got[k]=1;
  if(Object.keys(got).length===Object.keys(goals).length)break;
  for(const mx of [-1,1,0])for(const j of [0,1,2]){const c={...b,pj:j===2?true:false,haz:0,hazT:0};if(j===0)c.pj=false;const i={...M.idle(),mx,jump:j>0,my:mx===0&&j===0?1:0};for(let f=0;f<7;f++)M.stepHero(c,i,1/60);if(c.haz)continue;c.on=null;const k=key(c);if(!seen.has(k)){seen.add(k);q.push(c)}}}
 LV.movers=mv;return {got,n}}
let bad=0;M.LEVELS.forEach((L,n)=>{if(L.vs||(process.argv[2]&&!process.argv[2].includes(n)))return;M.loadLevel(n);const LV=M.LV,g={};if(LV.key)g.KEY=LV.key;LV.torches.forEach((t,i)=>g['torch'+i]={x:t.x,y:t.y-24});LV.items.forEach((t,i)=>g['item'+t.k+'@'+(t.x>>6)+','+(t.y>>6)]=t);
 const a=reach(LV.starts[0],g,false,true),miss=Object.keys(g).filter(k=>!a.got[k]);const from=LV.key||LV.starts[0];const b=reach({x:from.x,y:from.y+30},{GATE:{x:LV.gate.x,y:LV.gate.y-24}},true,true);
 const c=LV.key?reach(LV.starts[0],{GATE:{x:LV.gate.x,y:LV.gate.y-24}},false,true).got.GATE:0;
 console.log(L.name,'| unreachable before door:',miss.join(' ')||'none','| gate after door:',!!b.got.GATE,'| gate skips door:',!!c,'| states',a.n);});
