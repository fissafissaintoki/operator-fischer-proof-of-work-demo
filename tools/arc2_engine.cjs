"use strict";
function engine(){
  "use strict";
  const version="0.1.0", equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function grid(g){
    if(!Array.isArray(g)||g.length<1||g.length>30||!Array.isArray(g[0])||g[0].length<1||g[0].length>30)throw Error("Invalid grid dimensions");
    return g.map(r=>{if(!Array.isArray(r)||r.length!==g[0].length||r.some(v=>!Number.isInteger(v)||v<0||v>9))throw Error("Invalid grid cell or shape");return r.slice()});
  }
  function task(x,labels=false){
    if(!x||!Array.isArray(x.train)||x.train.length<1||x.train.length>10||!Array.isArray(x.test)||x.test.length<1||x.test.length>3)throw Error("Invalid example count");
    return {train:x.train.map(e=>({input:grid(e.input),output:grid(e.output)})),test:x.test.map(e=>{if(Object.hasOwn(e,"output"))grid(e.output);else if(labels)throw Error("Missing test answer");return {input:grid(e.input)}})};
  }
  function bundle(x){
    if(x&&Object.hasOwn(x,"train"))return [["task",task(x)]];
    if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Expected task or task map");
    const keys=Object.keys(x).sort();
    if(!keys.length||keys.length>1000||keys.some(k=>!(/^[a-zA-Z0-9_.-]{1,100}$/).test(k)||["__proto__","constructor","prototype"].includes(k)))throw Error("Invalid task map");
    return keys.map(k=>[k,task(x[k])]);
  }
  const transpose=g=>g[0].map((_,c)=>g.map(r=>r[c]));
  const rot=g=>transpose(g).map(r=>r.reverse());
  function crop(g,p){
    let r0=g.length,c0=g[0].length,r1=-1,c1=-1;
    g.forEach((row,r)=>row.forEach((v,c)=>{if(p(v)){r0=Math.min(r0,r);c0=Math.min(c0,c);r1=Math.max(r1,r);c1=Math.max(c1,c)}}));
    return r1<0?null:g.slice(r0,r1+1).map(r=>r.slice(c0,c1+1));
  }
  function components(g){
    const seen=new Set(),out=[];
    for(let r=0;r<g.length;r++)for(let c=0;c<g[0].length;c++){
      const v=g[r][c],key=r*g[0].length+c;if(!v||seen.has(key))continue;
      const todo=[[r,c]],cells=[];seen.add(key);
      while(todo.length){const [y,x]=todo.pop();cells.push([y,x]);for(const [dy,dx] of [[1,0],[-1,0],[0,1],[0,-1]]){const ny=y+dy,nx=x+dx,k=ny*g[0].length+nx;if(ny>=0&&ny<g.length&&nx>=0&&nx<g[0].length&&g[ny][nx]===v&&!seen.has(k)){seen.add(k);todo.push([ny,nx])}}}
      out.push({color:v,cells});
    }return out;
  }
  function largest(g){
    const cs=components(g).sort((a,b)=>b.cells.length-a.cells.length);
    if(!cs.length||(cs.length>1&&cs[0].cells.length===cs[1].cells.length))return null;
    const o=cs[0],rs=o.cells.map(p=>p[0]),xs=o.cells.map(p=>p[1]),r=Math.min(...rs),c=Math.min(...xs);
    const a=Array.from({length:Math.max(...rs)-r+1},()=>Array(Math.max(...xs)-c+1).fill(0));
    o.cells.forEach(([y,x])=>a[y-r][x-c]=o.color);return a;
  }
  function bg(g){
    const counts=Array(10).fill(0);
    g.forEach((row,r)=>row.forEach((v,c)=>{if(r===0||c===0||r===g.length-1||c===row.length-1)counts[v]++}));
    const max=Math.max(...counts);return counts.filter(v=>v===max).length===1?counts.indexOf(max):null;
  }
  const ops=[["identity",g=>g],["rotate90",rot],["rotate180",g=>rot(rot(g))],["flipH",g=>g.map(r=>r.slice().reverse())],["flipV",g=>g.slice().reverse()],["cropNonZero",g=>crop(g,v=>v!==0)||[[0]]],["rotate270",g=>rot(rot(rot(g)))],["transpose",transpose],["largest4Component",largest],["cropBackground",g=>{const b=bg(g);return b===null?null:crop(g,v=>v!==b)}],...Array.from({length:10},(_,i)=>["bboxColor"+i,g=>crop(g,v=>v===i)])];
  function apply(g,p){for(const i of p){if(!g)return null;g=ops[i][1](g)}return g}
  function palette(xs,ys){
    const m=new Map();for(let i=0;i<xs.length;i++){const a=xs[i],b=ys[i];if(!a||a.length!==b.length||a[0].length!==b[0].length)return null;for(let r=0;r<a.length;r++)for(let c=0;c<a[0].length;c++){const x=a[r][c],y=b[r][c];if(m.has(x)&&m.get(x)!==y)return null;m.set(x,y)}}return m;
  }
  function solve(raw,mode="composed"){
    if(!["baseline","composed"].includes(mode))throw Error("Unknown mode");
    const t=task(raw),programs=ops.slice(0,mode==="baseline"?6:ops.length).map((_,i)=>[i]);
    if(mode==="composed")for(let i=1;i<ops.length;i++)for(let j=1;j<ops.length;j++)programs.push([i,j]);
    const ys=t.train.map(e=>e.output),matches=[];
    for(const p of programs){
      const xs=t.train.map(e=>apply(e.input,p));if(xs.some(g=>!g))continue;
      const name=p.map(i=>ops[i][0]).join(" -> "),cost=p.filter(i=>i!==0).length;
      if(xs.every((g,i)=>equal(g,ys[i])))matches.push({p,name,cost,m:null});
      if(mode==="composed"&&p.length===1){const m=palette(xs,ys);if(m&&[...m].some(([a,b])=>a!==b))matches.push({p,name:name+" -> recolor "+JSON.stringify([...m]),cost:cost+1,m})}
    }
    matches.sort((a,b)=>a.cost-b.cost||(a.name<b.name?-1:a.name>b.name?1:0));
    const seen=new Set(),candidates=[];
    for(const h of matches){
      const grids=t.test.map(e=>{const g=apply(e.input,h.p);return g&&h.m?g.map(r=>r.map(v=>h.m.has(v)?h.m.get(v):v)):g});
      if(grids.some(g=>!g))continue;const k=JSON.stringify(grids);if(seen.has(k))continue;seen.add(k);candidates.push({rule:h.name,complexity:h.cost,grids});
      if(candidates.length===(mode==="baseline"?1:2))break;
    }
    return {version,mode,programsTried:programs.length,trainingMatches:matches.length,candidates,status:candidates.length?"TRAIN_FIT_NOT_VERIFIED":"ABSTAIN",notes:t.train.map(e=>({objectCount4:components(e.input).length,borderBackground:bg(e.input)}))};
  }
  return {version,grid,task,bundle,solve};
}
module.exports=engine();
