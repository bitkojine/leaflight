const id=()=>crypto.randomUUID().replaceAll('-','')
const digest=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('')
const valid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)
const binary=x=>x===0||x===1
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const reply=(body,status=200)=>Response.json(body,{status,headers})
const fail=(error,status=400)=>reply({error},status)

const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max
const choice=v=>Number.isInteger(v)&&v>=0&&v<6
const photo=v=>text(v,88000)&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v)
const money=v=>Number.isInteger(v)&&v>0&&v<100000
async function api(request,db,path){
  if(request.method!=='POST'||request.headers.get('content-type')!=='application/json')return fail('Expected JSON',415)
  const origin=request.headers.get('origin')
  if(origin&&origin!==new URL(request.url).origin&&origin!==pages)return fail('Use this demo site',403)
  if(Number(request.headers.get('content-length'))>96000)return fail('Request too large',413)
  const input=await request.json().catch(()=>null)
  if(!input||typeof input!=='object'||Array.isArray(input))return fail('Invalid request')
  const now=Date.now()
  const query=(sql,...values)=>db.prepare(sql).bind(...values)
  const author=space=>query("SELECT book, details, expires FROM members WHERE space=? AND role='author' AND expires>?",space,now).first()
  const create=path==='/api/create'
  if(create||path==='/api/join'){
    const space=create?id():input.space
    if(!valid(space))return fail('Check the invite link')
    await query('DELETE FROM members WHERE digest IN (SELECT digest FROM members WHERE expires<=? LIMIT 128)',now).run()
    const owner=create?{expires:now+3600000}:await author(space)
    if(!owner||(!create&&owner.book==null))return fail('Brief unavailable or expired',404)
    const token=id()+id()
    const result=await query(`INSERT INTO members(digest,space,id,role,expires)
      SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM members WHERE space=?)<13
      AND (SELECT count(*) FROM members WHERE expires>? LIMIT 1)<5000`,
      await digest(token),space,id(),create?'author':'illustrator',owner.expires,space,now).run()
    return result.meta.changes?reply({token},201):fail('Demo capacity reached. Try again later.',429)
  }
  const token=request.headers.get('X-Leaflight')
  if(!token||!/^[a-f0-9]{64}$/.test(token))return fail('Session required',401)
  const me=await query('SELECT id,space,role,expires FROM members WHERE digest=? AND expires>?',await digest(token),now).first()
  if(!me)return fail('Session expired',401)
  const isAuthor=me.role==='author'
  const room=await author(me.space)
  if(!room)return fail('Space expired',401)
  if(path==='/api/publish'){
    if(!isAuthor)return fail('Author only',403)

    if(!choice(input.book))return fail('Choose a story')
    const {title,story,scope,budget,age='4–7 years',style='Open',minimum=1,deadline=''}=input
    if(!text(age,30)||!text(style,35)||!money(minimum)||minimum>budget)return fail('Check age, style and budget range')
    if(deadline!==''&&(typeof deadline!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!Number.isFinite(Date.parse(deadline))||new Date(deadline).toISOString().slice(0,10)!==deadline||Date.parse(deadline)+86400000<now))return fail('Choose a valid future deadline')
    if(!text(title,70)||!text(story,750)||!text(scope,70)||!money(budget))return fail('Check the title, story, scope and budget')
    const r=await query("UPDATE members SET book=?,details=? WHERE id=? AND book IS NULL",input.book,JSON.stringify({title,story,scope,budget,age,style,minimum,deadline}),me.id).run()
    if(!r.meta.changes)return fail('Already published',409)
    if(input.examples===true){
      const samples=[0,1,2].map((n)=>[(input.book+n)%6,Math.round(budget*[.96,.79,1.08][n]),[6,8,5][n]])
      for(const [artwork,fee,weeks] of samples){
        await query("INSERT INTO members(digest,id,space,role,expires,artwork,details) VALUES(?,?,?,'illustrator',?,?,?)",
          id(),id(),me.space,me.expires,artwork,JSON.stringify({example:true,fee,weeks})).run()
      }
    }
  }else if(path==='/api/apply'){
    if(isAuthor)return fail('Illustrators only',403)
    const {artwork,name,note,fee,weeks,sample}=input
    if(room.book==null||!choice(artwork)||!text(name,35)||!text(note,500)||!money(fee)||!Number.isInteger(weeks)||weeks<1||weeks>52)return fail('Check your application details')
    if(sample!=null&&(!text(sample,88000)||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(sample)))return fail('Choose a smaller JPEG or PNG')
    const r=await query("UPDATE members SET artwork=?,details=?,sample=? WHERE id=? AND artwork IS NULL",artwork,JSON.stringify({name,note,fee,weeks}),sample??null,me.id).run()
    if(!r.meta.changes)return fail('Already applied',409)
  }else if(path==='/api/message'||path==='/api/sample'||path==='/api/attachment'){
    if(!valid(input.id))return fail('Choose an application')
    const other=await query("SELECT details, sample, media FROM members WHERE id=? AND space=? AND role='illustrator' AND artwork IS NOT NULL AND (?=1 OR id=?)",input.id,me.space,Number(isAuthor),me.id).first()
    if(!other)return fail('Application unavailable',404)
    if(path==='/api/sample')return reply({sample:other.sample})
    if(path==='/api/attachment'){
      if(!valid(input.image))return fail('Invalid image')
      const sample=JSON.parse(other.media||'{}')[input.image]
      return sample?reply({sample}):fail('Image unavailable',404)
    }
    if(JSON.parse(other.details)?.example)return fail('Example only',403)
    if(!text(input.message,400))return fail('Write a message up to 400 characters')
    const image=input.photo==null?null:id()
    if(image&&!photo(input.photo))return fail('Invalid image')
    const entry=JSON.stringify({by:me.role,body:input.message.trim(),at:now,image})
    const r=await query("UPDATE members SET thread=json_insert(coalesce(thread,'[]'),'$[#]',json(?)),media=CASE WHEN ?=1 THEN json_set(coalesce(media,'{}'),?,?) ELSE media END WHERE id=? AND coalesce(json_array_length(thread),0)<30 AND (?=0 OR length(coalesce(media,''))<265000)",entry,Number(!!image),'$.'+(image||'empty'),input.photo??null,input.id,Number(!!image)).run()
    if(!r.meta.changes)return fail('Conversation limit reached. Try text only or start a new demo',409)
  }else if(path==='/api/shortlist'){
    if(!isAuthor)return fail('Author only',403)
    if(!valid(input.id)||!binary(input.selected))return fail('Invalid selection')
    const r=await query("UPDATE members SET selected=? WHERE space=? AND id=? AND role='illustrator' AND artwork IS NOT NULL",input.selected,me.space,input.id).run()
    if(!r.meta.changes)return fail('Application unavailable',404)
  }else if(path==='/api/state'){
    const rows=await query(`SELECT id,artwork,note,selected,details,thread,sample IS NOT NULL AS uploaded FROM members WHERE space=? AND role='illustrator'
       AND artwork IS NOT NULL AND (?=1 OR id=?) ORDER BY rowid`,me.space,Number(isAuthor),me.id).all()
    return reply({...me,book:room.book,brief:JSON.parse(room.details),applications:rows.results.map(({details,thread,...entry})=>({...entry,...JSON.parse(details),thread:JSON.parse(thread||"[]")}))})
  }else return fail('Unknown action',404)
  return reply({ok:true})
}

const pages='https://bitkojine.github.io'
export default {async fetch(request,env){
  const path=new URL(request.url).pathname
  if(path==='/'&&request.method==='GET')return new Response(env.preview||page,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
  const cors={'Access-Control-Allow-Origin':pages,'Access-Control-Allow-Headers':'Content-Type, X-Leaflight','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'3600'}
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  let r
  try{r=await api(request,env.DB,path)}catch{r=fail('Service unavailable. Refresh to check your session.',503)}
  for(const [key,value] of Object.entries(cors))r.headers.set(key,value)
  return r
}}

