"use strict";
const fs=require("node:fs"),crypto=require("node:crypto"),cp=require("node:child_process"),os=require("node:os"),path=require("node:path");
const E=require("./arc2_engine.cjs"),V=require("./arc2_verifier.cjs");
const SOURCES={
  arc1:{repo:"fchollet/ARC-AGI",commit:"399030444e0ab0cc8b4e199870fb20b863846f34",license:"Apache-2.0",training:400,evaluation:400},
  arc2:{repo:"arcprize/ARC-AGI-2",commit:"f3283f727488ad98fe575ea6a5ac981e4a188e49",license:"Apache-2.0",training:1000,evaluation:120}
};
const hash=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");
function read(p){if(fs.statSync(p).size>64*1024*1024)throw Error("JSON exceeds 64 MiB");return JSON.parse(fs.readFileSync(p,"utf8"))}
function write(p,v){fs.writeFileSync(p,JSON.stringify(v,null,2)+"\n",{flag:"wx",mode:0o600})}
function git(root,...args){return cp.execFileSync("git",["-C",root,...args],{encoding:"utf8",maxBuffer:16*1024*1024})}
function prepare(dataset,root,split,limit,challengePath,truthPath){
  const source=SOURCES[dataset];if(!Object.hasOwn(SOURCES,dataset)||!["training","evaluation"].includes(split)||!/^[1-9]\d*$/.test(limit)||Number(limit)>source[split])throw Error("Invalid dataset/split/limit");
  if(path.resolve(challengePath)===path.resolve(truthPath)||fs.existsSync(challengePath)||fs.existsSync(truthPath))throw Error("Outputs must be separate new files");
  if(git(root,"rev-parse","HEAD").trim()!==source.commit)throw Error("Dataset commit mismatch; checkout pinned upstream revision");
  const paths=git(root,"ls-tree","-r","--name-only",source.commit,"data/"+split).trim().split("\n").filter(x=>/^data\/(training|evaluation)\/[a-f0-9]{8}\.json$/.test(x)).sort();
  if(paths.length!==source[split])throw Error("Unexpected upstream split count: "+paths.length);
  const tasks={},answers={},blobs={};
  for(const p of paths.slice(0,Number(limit))){const id=p.split("/").pop().slice(0,-5),raw=JSON.parse(git(root,"show",source.commit+":"+p));tasks[id]=E.task(raw,true);answers[id]=raw.test.map(x=>E.grid(x.output));blobs[id]=git(root,"rev-parse",source.commit+":"+p).trim()}
  const payload={schema:"kyron.arc.challenge.v1",dataset,source,split,selection:"lexicographic prefix",blobs,tasks};
  const challenge_sha256=hash(payload),truthPayload={schema:"kyron.arc.truth.v1",challenge_sha256,answers};
  write(challengePath,{...payload,challenge_sha256});
  write(truthPath,{...truthPayload,truth_sha256:hash(truthPayload)});
}
function challengeAt(p){
  const {challenge_sha256,...payload}=read(p);
  if(payload.schema!=="kyron.arc.challenge.v1"||hash(payload)!==challenge_sha256)throw Error("Challenge integrity mismatch");
  if(!payload.tasks||!Object.keys(payload.tasks).length||Object.keys(payload.tasks).length>1000)throw Error("Invalid task count");
  for(const [id,t] of Object.entries(payload.tasks)){
    if(!/^[a-f0-9]{8}$/.test(id))throw Error("Invalid task ID");
    if(t.test.some(x=>Object.hasOwn(x,"output")))throw Error("Test labels in challenge");
    E.task(t);
  }
  return {challenge_sha256,payload};
}
function predict(p,mode,out){
  const {challenge_sha256,payload}=challengeAt(p);
  if(!["baseline","composed"].includes(mode))throw Error("Unknown mode");
  const start=process.hrtime.bigint(),predictions={},details={};
  for(const id of Object.keys(payload.tasks).sort()){
    const task=E.task(payload.tasks[id]),r=E.solve(task,mode);
    predictions[id]=task.test.map((_,i)=>r.candidates.map(c=>c.grids[i]));
    details[id]={programs_tried:r.programsTried,training_matches:r.trainingMatches,rules:r.candidates.map(c=>c.rule),status:r.status};
  }
  write(out,{schema:"kyron.arc.predictions.v1",challenge_sha256,model_id:"symbolic-"+mode,model_version:E.version,metrics:{elapsed_ms:Number(process.hrtime.bigint()-start)/1e6,input_tokens:0,output_tokens:0,api_cost_usd:0},metrics_provenance:"LOCAL_MEASUREMENT_NO_PROVIDER_CALLS",runtime:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model},predictions,details});
}
function compare(truthPath,paths){
  const {truth_sha256,...truth}=read(truthPath);
  if(truth.schema!=="kyron.arc.truth.v1"||hash(truth)!==truth_sha256)throw Error("Truth integrity mismatch");
  return {schema:"kyron.arc.comparison.v1",truth_sha256,results:paths.map(p=>{
    const submission=read(p),both=V.score(truth,submission);
    const first=Object.fromEntries(Object.entries(submission.predictions).map(([id,tests])=>[id,tests.map(a=>a.slice(0,1))]));
    const one=V.score(truth,{...submission,predictions:first});
    return {...both,grid_pass_at_1:one.grid_pass_at_2,task_exact_rate_at_1:one.task_exact_rate};
  })};
}
const [cmd,...args]=process.argv.slice(2);
try{
  if(cmd==="prepare"&&args.length===6)prepare(...args);
  else if(cmd==="predict"&&args.length===3)predict(...args);
  else if(cmd==="compare"&&args.length>=2)console.log(JSON.stringify(compare(args[0],args.slice(1)),null,2));
  else throw Error("Usage: prepare <arc1|arc2> <checkout> <training|evaluation> <limit> <challenge.json> <truth.json> | predict <challenge.json> <baseline|composed> <predictions.json> | compare <truth.json> <predictions.json> [...]");
}catch(e){console.error("BLOCK:",e.message);process.exitCode=1}
