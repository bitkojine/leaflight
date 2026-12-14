import {createServer} from 'node:http'
import worker from '../worker/index.js'
import {DB} from './db.mjs'
const port=Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||3000)
createServer(async(req,res)=>{
 let body=''
 for await(const piece of req)body+=piece
 const r=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:body||undefined}),{DB})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(port,'127.0.0.1')
