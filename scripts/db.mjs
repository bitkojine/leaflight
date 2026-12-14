import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_members.sql','utf8'))
db.exec(readFileSync('drizzle/0001_portfolio.sql','utf8'))
export const DB={prepare(sql){
 const stmt=db.prepare(sql)
 return {bind(...args){return {
  first:()=>stmt.get(...args),
  all:()=>({results:stmt.all(...args)}),
  run:()=>({meta:stmt.run(...args)})
 }}}
}}

