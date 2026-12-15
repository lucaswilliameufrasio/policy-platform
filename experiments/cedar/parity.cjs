const c=require('@cedar-policy/cedar-wasm/nodejs'), assert=require('node:assert/strict')
const uid=(type,id)=>({type,id})
const base=`permit(principal in Group::"dev",action == Action::"read",resource);
permit(principal in Group::"ops",action,resource);
forbid(principal,action,resource) when {context.tenant != resource.tenant};
forbid(principal,action,resource) when {context.revoked};
forbid(principal,action,resource) when {context.prod && !(principal in Group::"ops")};`
const principal=uid('User','a'),resource=uid('Tool','logs')
for(const [mode,policy] of [['full',base],['lostGlobal',base.split('forbid')[0]],['untyped',base]]){
 assert.equal(c.preparsePolicySet(mode,{staticPolicies:policy}).type,'success')
 let cases=0,allows=0,wrongAllow=0,wrongDeny=0,errors=0
 for(const groups of [[],['dev'],['ops'],['dev','ops']]){
 for(const act of ['read','write']){
 for(const tenant of ['a','b',undefined]){
 for(const prod of [true,false,undefined,'false']){
 for(const revoked of [true,false,undefined,'false']){
 const context=JSON.parse(JSON.stringify({tenant,prod,revoked}))
 const valid=typeof tenant==='string'&&typeof prod==='boolean'&&typeof revoked==='boolean'
 const expected=valid&&tenant==='a'&&!revoked&&(groups.includes('ops')||(!prod&&groups.includes('dev')&&act==='read'))
 const entities=[{uid:principal,attrs:{},parents:groups.map(g=>uid('Group',g))},{uid:resource,attrs:{tenant:'a'},parents:[]}]
 let ok=false
 if(valid||mode==='untyped'){
 const result=c.statefulIsAuthorized({principal,resource,action:uid('Action',act),context,entities,preparsedPolicySetId:mode})
 assert.equal(result.type,'success')
 errors+=Number(result.response.diagnostics.errors.length>0)
 ok=result.response.decision==='allow'
 }
 cases++;allows+=Number(ok);wrongAllow+=Number(ok&&!expected);wrongDeny+=Number(!ok&&expected)
 }}}}}
 console.log({mode,cases,allows,wrongAllow,wrongDeny,errors})
 if(mode==='full'){assert.equal(wrongAllow+wrongDeny,0)}
}
