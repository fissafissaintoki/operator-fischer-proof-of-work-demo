"use strict";
const E=require("../tools/arc2_engine.cjs"),V=require("../tools/arc2_verifier.cjs");
function regression(E,V){
  let n=0;function check(v,name){if(!v)throw Error("FAIL "+name);n++}function reject(fn,name){let ok=false;try{fn()}catch{ok=true}check(ok,name)}
  const sample={train:[{input:[[0,0,0],[0,1,2],[0,0,3]],output:[[0,1],[3,2]]},{input:[[0,0,0],[0,4,5],[0,0,6]],output:[[0,4],[6,5]]}],test:[{input:[[0,0,0],[0,7,8],[0,0,9]],output:[[0,7],[9,8]]}]};
  const result=E.solve(sample);
  check(result.candidates.some(c=>JSON.stringify(c.grids[0])==="[[0,7],[9,8]]"),"composition");
  check(E.solve(sample,"baseline").candidates.length===0,"baseline");
  const changed=JSON.parse(JSON.stringify(sample));changed.test[0].output=[[9]];
  check(JSON.stringify(result)===JSON.stringify(E.solve(changed)),"no label leakage");
  const r={train:[{input:[[1,2]],output:[[3,4]]},{input:[[2,1]],output:[[4,3]]}],test:[{input:[[1,2,1]]}]};
  check(E.solve(r).candidates.some(c=>JSON.stringify(c.grids[0])==="[[3,4,3]]"),"recolor");
  reject(()=>E.task({train:[],test:[{input:[[1]]}]}),"empty train");
  reject(()=>E.grid([[0],[1,2]]),"ragged");
  reject(()=>E.grid([[true]]),"bool");
  reject(()=>E.grid([["<img>"]]),"injection");
  reject(()=>E.grid([[10]]),"color");
  reject(()=>E.grid([Array(31).fill(0)]),"width");
  reject(()=>E.bundle(JSON.parse('{"__proto__":{}}')),"malicious id");
  check(E.bundle({b:sample,a:sample})[0][0]==="a","bundle sort");
  check(result.status==="TRAIN_FIT_NOT_VERIFIED","release blocked");
  const a=E.solve({train:[{input:[[1]],output:[[1]]}],test:[{input:[[1,2],[3,4]]}]}).candidates;
  check(a.length===2&&JSON.stringify(a[0].grids)!==JSON.stringify(a[1].grids),"distinct attempts");
  const h="a".repeat(64),t={challenge_sha256:h,answers:{x:[[[1]],[[2]]]}},s={challenge_sha256:h,model_id:"test",model_version:"1",predictions:{x:[[[[1]]],[[[9]],[[2]]]]}};
  check(V.score(t,s).grid_pass_at_2===1,"exact pass2");
  reject(()=>V.score(t,{...s,challenge_sha256:"b".repeat(64)}),"hash binding");
  reject(()=>V.score(t,{...s,predictions:{}}),"missing task");
  const tooMany={...s,predictions:{x:[[[[1]],[[2]],[[3]]],[]]}};
  reject(()=>V.score(t,tooMany),"three attempts");
  check(V.score(t,{...s,predictions:{x:[[],[]]}}).abstained_grids===2,"abstention");
  return n;
}
console.log("Regression assertions PASS:",regression(E,V));
