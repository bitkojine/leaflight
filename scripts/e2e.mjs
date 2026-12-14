import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.js'
import {DB} from './db.mjs'

const origin='https://bitkojine.github.io'
import {createDemoServer} from './http.mjs'
import {once} from 'node:events'
const server=createDemoServer().listen(0,'127.0.0.1')
await once(server,'listening')
server.unref()
const base='http://127.0.0.1:'+server.address().port+'/api/'
let checks=0
async function hit(route,status,token,body={},options={}){
 const headers={origin,'content-type':'application/json'}
 if(token)headers['X-Leaflight']=token
 const req=new Request(base+route,{method:'POST',headers,body:JSON.stringify(body),...options})
 const res=await fetch(req)
 assert.equal(res.status,status,route+' should return '+status+' but got '+res.status)
 checks++
 if(status===204)return res.headers
 assert.equal(res.headers.get('access-control-allow-origin'),origin)
 assert.match(res.headers.get('cache-control'),/no-store/)
 const value=await res.json()
 if(status>=400)assert.ok(value.error)
 return value
}
const headers=await hit('create',204,null,{}, {method:'OPTIONS',body:undefined})
assert.match(headers.get('access-control-allow-headers'),/X-Leaflight/)
await hit('create',415,null,{}, {method:'GET',body:undefined})
await hit('create',415,null,{}, {headers:{'content-type':'text/plain'}})
await hit('create',403,null,{}, {headers:{origin:'https://example.org','content-type':'application/json'}})
await hit('create',413,null,{}, {body:'a'.repeat(96001)})
await hit('create',400,null,{}, {body:'{'})
for(const body of [null,1,[],false])await hit('create',400,null,body)
for(const token of [null,'bad','a'.repeat(64)])await hit('state',401,token)
const make=async()=> (await hit('create',201)).token
const state=t=>hit('state',200,t)
const owner=await make(), stranger=await make()
const {space}=await state(owner)
await hit('missing',404,owner)
await hit('join',400,null,{space:'bad'})
await hit('join',404,null,{space})
await hit('join',404,null,{space:'f'.repeat(32)})
const brief={title:'New story',story:'A walk in the woods',scope:'8 spreads',age:'4–7',style:'Collage',minimum:900,budget:1600,deadline:'2099-12-01',book:1,examples:true}
for(const patch of [{book:6},{title:' '},{scope:'x'.repeat(71)},{story:''},{style:''},{budget:1},{budget:1.5},{age:''},{minimum:0},{deadline:'2000-01-01'},{deadline:'2099-02-31'},{deadline:'bad'}])await hit('publish',400,owner,{...brief,...patch})
await hit('publish',200,owner,brief)
await hit('publish',409,owner,brief)
const first=await state(owner)
assert.equal(first.brief.title,brief.title)
assert.equal(first.applications.length,3)
await hit('message',403,owner,{id:first.applications[0].id,message:'Hello'})
const join=async()=> (await hit('join',201,null,{space})).token
const a=await join(),b=await join()
assert.equal((await state(a)).applications.length,0)
const image='data:image/jpeg;base64,'+readFileSync('scripts/fixture.jpg').toString('base64')
const offer={artwork:0,name:'Theo',fee:1300,weeks:5,note:'A hand-cut sketch.',sample:image}
for(const patch of [{artwork:7},{fee:0},{weeks:53},{weeks:1.5},{name:''},{note:' '},{sample:'data:image/svg+xml,test'},{sample:'x'.repeat(88001)}])await hit('apply',400,a,{...offer,...patch})
await hit('apply',403,owner,offer)
await hit('publish',403,a,brief)
await hit('apply',200,a,offer)
await hit('apply',409,a,offer)
const [application]=(await state(a)).applications
const {id}=application
assert.equal(application.uploaded,1)
assert.ok(!JSON.stringify(application).includes(image))
assert.equal((await state(owner)).applications.length,4)
assert.deepEqual((await state(b)).applications,[])
for(const t of [a,owner])assert.equal((await hit('sample',200,t,{id})).sample,image)
for(const t of [b,stranger]){
 for(const path of ['sample','attachment','message'])await hit(path,404,t,{id,message:'Hi'})
}
await hit('sample',400,a,{id:'bad'})
await hit('shortlist',403,a,{id,selected:1})
await hit('shortlist',403,b,{id,selected:1})
await hit('shortlist',404,stranger,{id,selected:1})
await hit('shortlist',400,owner,{id,selected:3})
await hit('shortlist',200,owner,{id,selected:1})
assert.equal((await state(a)).applications[0].selected,1)
await hit('message',400,a,{id,message:' '})
await hit('message',400,a,{id,message:'Hello',photo:'bad'})
await hit('message',200,a,{id,message:'Here is a sketch',photo:image})
const picture=(await state(owner)).applications.find(x=>x.id===id).thread[0].image
await hit('attachment',400,a,{id,image:'bad'})
await hit('attachment',404,a,{id,image:'1'.repeat(32)})
await hit('attachment',404,b,{id,image:picture})
assert.equal((await hit('attachment',200,owner,{id,image:picture})).sample,image)
await hit('message',200,owner,{id,message:'Try blue'})
assert.equal((await state(a)).applications[0].thread[1].body,'Try blue')
assert.equal((await state(b)).applications.length,0)
for(let i=2;i<30;i++)await hit('message',200,a,{id,message:'Note '+i})
await hit('message',409,owner,{id,message:'Full'})
for(let i=0;i<7;i++)await join()
await hit('join',429,null,{space})
DB.prepare('UPDATE members SET expires=0 WHERE space=?').bind(space).run()
await hit('state',401,a)
await hit('state',401,owner)
await hit('join',404,null,{space})
server.close()
const down=await worker.fetch(new Request(base+'create',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),{DB:{prepare(){throw Error('internal')}}})
assert.equal(down.status,503)
assert.ok(!(await down.text()).includes('internal'))
console.log('PASS',checks,'HTTP checks plus database outage. No hosted data used.')
