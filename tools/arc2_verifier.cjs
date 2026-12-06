"use strict";
function verifier(){
  function valid(g){return Array.isArray(g)&&g.length>=1&&g.length<=30&&Array.isArray(g[0])&&g[0].length>=1&&g[0].length<=30&&g.every(r=>Array.isArray(r)&&r.length===g[0].length&&r.every(v=>Number.isInteger(v)&&v>=0&&v<=9))}
  function score(truth,s){
    if(!truth||!s||truth.challenge_sha256!==s.challenge_sha256||!/^[a-f0-9]{64}$/.test(truth.challenge_sha256))throw Error("Challenge hash mismatch");
    if(typeof s.model_id!=="string"||!s.model_id||typeof s.model_version!=="string"||!s.model_version)throw Error("Missing model provenance");
    const ids=Object.keys(truth.answers).sort();
    if(!ids.length||JSON.stringify(ids)!==JSON.stringify(Object.keys(s.predictions).sort()))throw Error("Task coverage mismatch");
    let tests=0,correct=0,allCorrect=0,abstained=0;const rows=[];
    for(const id of ids){
      const expected=truth.answers[id],a=s.predictions[id];if(!Array.isArray(expected)||!expected.length||!expected.every(valid)||!Array.isArray(a)||a.length!==expected.length)throw Error("Invalid coverage");
      let hits=0;
      expected.forEach((g,i)=>{const attempts=a[i];if(!Array.isArray(attempts)||attempts.length>2||!attempts.every(valid))throw Error("Invalid attempts");tests++;if(!attempts.length)abstained++;if(attempts.some(p=>p.length===g.length&&p.every((r,y)=>r.length===g[y].length&&r.every((v,x)=>v===g[y][x])))){hits++;correct++}});
      if(hits===expected.length)allCorrect++;rows.push({id,correct:hits,total:expected.length});
    }
    const metrics={};
    for(const k of ["elapsed_ms","input_tokens","output_tokens","api_cost_usd"]){const v=s.metrics?.[k];if(v!=null&&(typeof v!=="number"||!Number.isFinite(v)||v<0))throw Error("Invalid metric");metrics[k]=v??null}
    return {challenge_sha256:truth.challenge_sha256,model_id:s.model_id,model_version:s.model_version,tasks:ids.length,test_grids:tests,correct_grids:correct,all_correct_tasks:allCorrect,abstained_grids:abstained,grid_pass_at_2:correct/tests,task_exact_rate:allCorrect/ids.length,reported_metrics:metrics,metrics_provenance:s.metrics_provenance||"UNVERIFIED_EXTERNAL",rows};
  }return {score};
}
module.exports=verifier();
