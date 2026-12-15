const assert=require('node:assert/strict')
const now=()=>performance.now()
let seed=42
function random(n){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return Math.floor(seed*n/4294967296)
}
// Synthetic packed IR: contiguous per tenant/tool, role, environment mask,
// action, effect. Global deny must survive every partition.
function run(n,k){
 const t=now(), groups=n/k
 const rules=new Uint32Array(n*4)
 for(let i=0;i<n;i++){
 const p=i*4
 rules[p]=i%k
 rules[p+1]=1
 rules[p+2]=1
 rules[p+3]=(i%k)%13===12?2:1
 }
 const build=now()-t
 const queries=Array.from({length:3000},(_,i)=>{
 const group=random(groups),role=random(k)
 return [group,role,i%4===2?2:1,i%4===1?2:1,i%4===3]
 })
 for(const method of ['scan','tool','role']){
 if(method==='scan'&&n>1000000){continue}
 const candidates=method==='scan'?n:method==='tool'?k:1
 const count=Math.min(3000,Math.max(100,Math.floor(3e7/candidates)))
 const times=[]
 for(let round=-1;round<3;round++){
 for(let i=0;i<count;i++){
 const [g,role,action,env,missing]=queries[i]
 const start=now()
 const first=method==='scan'?0:g*k+(method==='role'?role:0)
 let permit=false,deny=missing||env===2
 for(let j=first;j<first+candidates;j++){
 const p=j*4
 if(rules[p]===role && rules[p+1]===action && (rules[p+2]&env) && j>=g*k && j<(g+1)*k){
 if(rules[p+3]===2){deny=true}else{permit=true}
 }}
 const ok=permit&&!deny
 const dt=now()-start
 assert.equal(ok,i%4===0&&role%13!==12)
 if(round>=0){times.push(dt)}
 }}
 times.sort((a,b)=>a-b)
 console.log(JSON.stringify({n,k,method,build,count:times.length,p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],MB:rules.byteLength/1e6}))
 }}
for(const n of [1,100,10000,1000000,10000000,50000000]){
 run(n,Math.min(n,100))
}
for(const k of [1000,10000,100000,1000000]){
 run(1000000,k)
}
// Deterministic concurrent interleaving: read all, then commit all.
for(const burst of [1,10,100,1000,10000]){
 let balance=10000
 const requests=Array.from({length:burst},()=>250)
 const accepted=requests.filter(cost=>balance>=cost)
 for(const cost of accepted){balance-=cost}
 let reserved=10000
 for(const cost of requests){if(reserved>=cost){reserved-=cost}}
 console.log('budget',burst,'naive',10000-balance,'atomic',10000-reserved)
}
for(const ttl of [1,5,60,300]){
 let stale=0
 for(let ms=0;ms<300000;ms+=10){
 if(ms>=100&&ms<ttl*1000){stale++}
 }
 console.log('ttl',ttl,'stale',stale)
}
