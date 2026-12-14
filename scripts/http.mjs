import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import worker from '../worker/index.js'
import {DB} from './db.mjs'
export const createDemoServer=()=>createServer(async(req,res)=>{
 if(req.url==='/artwork.webp'){res.setHeader('content-type','image/webp');res.end(readFileSync('artwork.webp'));return}
 const parts=[]
 for await(const piece of req)parts.push(piece)
 const body=Buffer.concat(parts).toString()
 const r=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:body||undefined}),{DB,preview:readFileSync('index.html','utf8')})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
})
