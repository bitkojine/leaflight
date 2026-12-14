import assert from 'node:assert/strict'
import worker from '../worker/index.js'
import {DB} from './db.mjs'
const call=async(action,token,body={},status=200)=>{
 const r=await worker.fetch(new Request('https://example.test/api/'+action,{method:'POST',headers:{'content-type':'application/json',...(token?{'X-Leaflight':token}:{})},body:JSON.stringify(body)}),{DB})
 const data=await r.json()
 assert.equal(r.status,status,action+' expected '+status+' got '+r.status)
 return data
}
const make=async(action,body)=>(await call(action,null,body,201)).token
const author=await make('create'), other=await make('create')
const state=t=>call('state',t)
const {space}=await state(author)
await call('join',null,{space},404)
await call('state',null,{},401)
const brief={book:1,title:'Example',scope:'8 spreads',budget:2000,story:'A walk in the woods'}
const proposal={artwork:1,note:'Paper cutouts',name:'Pia',fee:1600,weeks:5}
await call('publish',author,brief)
const a=await make('join',{space}), b=await make('join',{space})
assert.equal((await state(a)).book,1)
await call('publish',a,{book:0},403)
await call('apply',author,{artwork:1,note:1},403)
await call('apply',a,proposal)
await call('apply',a,proposal,409)
const [item]=(await state(author)).applications
assert.equal(item.artwork,1)
assert.deepEqual((await state(a)).applications,[item])
assert.deepEqual((await call('state',b,{role:'author',id:item.id})).applications,[])
assert.deepEqual((await state(other)).applications,[])
await call('shortlist',other,{id:item.id,selected:1},404)
await call('shortlist',a,{id:item.id,selected:1},403)
await call('shortlist',b,{id:item.id,selected:1},403)
await call('shortlist',author,{id:item.id,selected:1})
assert.equal((await state(a)).applications[0].selected,1)
await call('apply',b,{...proposal,artwork:0})
assert.equal((await state(b)).applications.length,1)
assert.notEqual((await state(b)).applications[0].id,item.id)
assert.equal((await state(author)).applications.length,2)
await call('shortlist',author,{id:item.id,selected:0})
assert.equal((await state(a)).applications[0].selected,0)
DB.prepare('UPDATE members SET expires=0 WHERE space=?').bind(space).run()
await call('state',author,{},401)
await call('state',a,{},401)
await call('join',null,{space},404)
console.log('PASS: four isolated credentials, two spaces, scoped reads/writes, duplicate, expiry, shortlist and undo')
