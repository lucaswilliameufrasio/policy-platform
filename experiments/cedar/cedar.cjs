const c=require('@cedar-policy/cedar-wasm/nodejs'), assert=require('node:assert/strict')
const now=()=>performance.now()
const request=(id,context={prod:false},act='read')=>({
 principal:{type:'User',id:'lucas'},action:{type:'Action',id:act},
 resource:{type:'Tool',id:String(id)},entities:[],context})
function check(result){
 assert.equal(result.type,'success',JSON.stringify(result.errors))
 return result.response
}
const block='forbid(principal,action,resource) when {context.prod};'
const permit='permit(principal,action == Action::"read",resource);'
for(const ctx of [{prod:true},{prod:false},{},{prod:'false'}]){
 for(const guard of [block,'forbid(principal,action,resource) when {!(context has prod) || context.prod != false};']){
 const r=check(c.isAuthorized({...request(0,ctx),policies:{staticPolicies:permit+guard}}))
 console.log('prod',ctx,guard===block?'plain':'guarded',r.decision,r.diagnostics.errors.length)
 }}
const uid=(type,id)=>({type,id:String(id)})
for(const depth of [1,10,100,300,1000]){
 const entities=Array.from({length:depth+1},(_,i)=>({uid:i?uid('Group',i):uid('User','lucas'),attrs:{},parents:i<depth?[uid('Group',i+1)]:[]}))
 const call={...request(0),entities,policies:{staticPolicies:`permit(principal in Group::"${depth}",action,resource);`}}
 let t=now(),r=c.isAuthorized(call)
 console.log('chain',depth,r.type,r.response?.decision,now()-t)
}
for(const n of [1,10,100,1000,10000,30000]){
 const rules=Array.from({length:n},(_,i)=>`permit(principal,action == Action::"read",resource == Tool::"${i}");`)
 const queries=Array.from({length:120},(_,i)=>({...request((i*73)%n,{prod:i%4===1},i%4===2?'write':'read'),preparsedPolicySetId:'all'}))
 queries.forEach((q,i)=>{if(i%4===3){q.resource.id='unknown'}})
 for(const mode of ['all','slice']){
 const size=mode==='all'?n:100
 let bytes=0
 const t=now()
 for(let j=0;j<n;j+=size){
 const policies={staticPolicies:rules.slice(j,j+size).join('\n')+block}
 bytes+=policies.staticPolicies.length
 assert.equal(c.preparsePolicySet(String(j/size),policies).type,'success')
 }
 const build=now()-t
 const times=[]
 for(let round=-1;round<3;round++){
 for(const [i,q] of queries.entries()){
 const start=now()
 const idx=Number(q.resource.id)
 q.preparsedPolicySetId=String(Number.isInteger(idx)?Math.floor(idx/size):0)
 const result=c.statefulIsAuthorized(q)
 const dt=now()-start
 const r=result?check(result):null
 assert.equal(r?.decision??'deny',i%4===0?'allow':'deny')
 if(round>=0){times.push(dt)}
 }}
 times.sort((a,b)=>a-b)
 console.log(JSON.stringify({n,mode,build,bytes,p50:times[180],p95:times[342],p99:times[356],rss:process.memoryUsage().rss/1048576}))
 }}
