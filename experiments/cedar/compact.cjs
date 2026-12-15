const c=require('@cedar-policy/cedar-wasm/nodejs'),assert=require('node:assert/strict')
const now=()=>performance.now()
const globalDeny='forbid(principal,action,resource) when {!(context has prod) || context.prod != false};'
function bench(name,text,n,rounds){
 const start=now()
 assert.equal(c.preparsePolicySet(name,{staticPolicies:text+globalDeny}).type,'success')
 const build=now()-start
 const times=[]
 for(let i=-12;i<rounds;i++){
 const kind=(i+12)%4
 const id=kind===3?n:((i+12)*7919)%n
 const resource={type:'Tool',id:String(id)}
 const req={principal:{type:'User',id:'lucas'},resource,action:{type:'Action',id:kind===2?'write':'read'},context:{prod:kind===1},preparsedPolicySetId:name,entities:[]}
 const t=now()
 if(name==='group'){
 req.entities=[{uid:resource,attrs:{},parents:catalog[id]?[{type:'Set',id:'readable'}]:[]}]
 }
 const r=c.statefulIsAuthorized(req)
 const dt=now()-t
 assert.equal(r.response.decision,kind===0?'allow':'deny')
 assert.equal(r.response.diagnostics.errors.length,0)
 if(i>=0){times.push(dt)}
 }
 times.sort((a,b)=>a-b)
 console.log({name,n,rounds,build,p50:times[Math.floor(rounds*.5)],p95:times[Math.floor(rounds*.95)],p99:times[Math.floor(rounds*.99)],rss:process.memoryUsage().rss/1048576})
}
const catalog=new Uint8Array(100000000).fill(1)
for(const n of [30000,100000,100000000]){
 catalog[n]=0
 bench('group','permit(principal,action == Action::"read",resource in Set::"readable");',n,1200)
 catalog[n]=1
}
bench('flat',Array.from({length:100000},(_,i)=>`permit(principal,action == Action::"read",resource == Tool::"${i}");`).join('\n'),100000,100)
