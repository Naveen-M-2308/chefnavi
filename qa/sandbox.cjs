// Launch only in a dedicated test process. The fixture starts a new ephemeral MongoDB.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const out = require('./route-log.cjs')
const secret = () => crypto.randomBytes(32).toString('hex')
Object.assign(process.env,{
  JWT_SECRET:secret(), DELIVERY_OTP_SECRET:secret(), SMTP_USER:'qa@example.test', SMTP_PASS:secret(),
  VONAGE_API_KEY:'mock', VONAGE_API_SECRET:secret(), RAZORPAY_KEY_ID:'rzp_test_local', RAZORPAY_KEY_SECRET:secret(),
  VITE_GOOGLE_MAPS_API_KEY:'', VITE_GOOGLE_CLIENT_ID:'', GOOGLE_CLIENT_ID:'', PHOTON_URL:'https://photon.invalid',
  VALHALLA_URL:'https://valhalla.invalid/route', MONGO_URI:'', MONGODB_URI:''
})
const sim = {amount:0,refunds:0,mail:0,geo:'none',queries:[]}
require('nodemailer').createTransport=()=>({sendMail:async()=>{sim.mail++}})
require('razorpay')
require.cache[require.resolve('razorpay')].exports = class {
  orders={create:async p=>{sim.amount=p.amount;return {...p,id:'order_LOCAL'}}}
  payments={fetch:async id=>({id,amount:sim.amount,status:'captured',currency:'INR',order_id:'order_LOCAL'}),refund:async()=>{sim.refunds++}}
}
const nativeFetch = global.fetch
global.fetch=async (url,opts)=>{
  const u=new URL(url)
  if(u.hostname==='127.0.0.1'||u.hostname==='localhost') return nativeFetch(url,opts)
  if(u.hostname==='rest.nexmo.com')return Response.json({messages:[{status:'0'}]})
  if(u.hostname==='photon.invalid')return Response.json({features:[{geometry:{coordinates:[76.99,11.06]},properties:{street:'Market Road',city:'Coimbatore'}}]})
  if(u.hostname==='valhalla.invalid')return Response.json({trip:{status:0,legs:[]}})
  if(u.hostname==='nominatim.openstreetmap.org'){
    sim.queries.push(u.searchParams.get('q'))
    return Response.json(sim.geo==='none'?[]:[{lat:'11.02',lon:'76.96'}])
  }
  throw Error('Unexpected external request blocked')
}
const fixture = require('../tests/fixture')
const rows=[]
async function execute(name,run){
  const clean=[]
  const record=(area,check,expected,actual,ok,method='API')=>{
    const item={area,check,expected,actual:String(actual),result:ok?'Pass':'Fail',method}
    rows.push(item)
    if(!ok) console.log(item.check,'->',item.actual)
  }
  try {
    const f=await fixture.setup({after:fn=>clean.push(fn)})
    await run({...fixture,...f,record,sim,out,after:fn=>clean.push(fn)})
  } finally {
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(rows,null,2))
    console.log(name,rows.length,'checks,',rows.filter(x=>x.result==='Fail').length,'findings')
    for (const close of clean.reverse()) await close()
  }
}
module.exports=execute
