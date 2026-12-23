// Targeted reproduction of an older area-only delivery, without external routing or messages.
const {chromium}=require('playwright-core')
Object.assign(process.env,{QA_RUN:'legacy',VITE_MAP_PROVIDER:'open',VITE_VALHALLA_URL:'https://qa-route.invalid/route'})
require('./sandbox.cjs')('legacy',async f=>{
 const {origin,record,after,customer,base,api}=f
 const eq=(check,expect,actual)=>record('Rider + customer',check,String(expect),actual,expect===actual,'Browser + mock')
 const rider=await f.register('areaonly')
 await f.online(rider)
 const {order,pickupOtp}=await f.checkout(1.2)
 const leg='/delivery/me/orders/'+order._id
 await api(rider,'GET','/delivery/me/nearby')
 await api(rider,'POST',leg+'/accept')
 for(const deliveryStatus of ['Going to Restaurant','Reached Restaurant','Order Picked Up','On the Way','Arrived at Customer']){
   await api(rider,'PATCH',leg,{deliveryStatus,pickupOtp})
 }
 await require('../models/Order').updateOne({_id:order._id},{$unset:{deliveryLocation:1,customerLocation:1},$set:{'customerInfo.address':'Gandhipuram','customerInfo.city':''}})
 const server=await (await import('vite')).createServer({server:{host:'127.0.0.1',port:5199,open:false,hmr:false,watch:null,proxy:{
    '/api':{target:base,changeOrigin:true},'/socket.io':{target:base,ws:true}
  }},logLevel:'error'})
 await server.listen()
 after(()=>server.close())
 const site='http://127.0.0.1:'+server.httpServer.address().port
 const browser=await chromium.launch({channel:'chrome',headless:true})
 after(()=>browser.close())
 const routes=[]
 async function open(token){
   const page=await browser.newPage({viewport:{width:1280,height:840},permissions:['geolocation'],geolocation:{latitude:token===rider?origin.lat:11.06,longitude:token===rider?origin.lng:76.99,accuracy:8}})
   page.setDefaultTimeout(12500)
   await page.addInitScript(({site,token})=>{if(location.origin===site)localStorage.setItem('chefnavi_token',token)},{site,token})
   await page.route('**/*',r=>{
     const url=r.request().url()
     if(url.startsWith(site+'/'))return r.continue()
     if(url.startsWith('https://qa-route.invalid/')&&r.request().method()==='POST')routes.push(r.request().postDataJSON().locations.at(-1))
     return r.abort()
   })
   await page.goto(site,{waitUntil:'domcontentloaded'})
   return page
 }
 const owner=await open(customer)
 await owner.locator('[title="My Profile"]').waitFor()
 const driver=await open(rider)
 await driver.locator('dialog[open]').waitFor()
 const start=driver.getByRole('button',{name:'Start',exact:true}).first()
 eq('Start enabled on legacy area-only order',true,await start.isEnabled())
 const [req]=await Promise.all([driver.waitForResponse(r=>r.url().endsWith('/request-destination')),start.click()])
 eq('Start requests destination from server',200,req.status())
 await driver.getByText(/Pin requested/).first().waitFor()
 const prompt=owner.getByRole('button',{name:'Confirm delivery pin'})
 await prompt.waitFor()
 eq('Customer storefront shows pin request without manual tracking',true,await prompt.isVisible())
 await prompt.click()
 const save=owner.getByRole('button',{name:'Save delivery pin'})
 await save.waitFor()
 eq('Reminder opens the correct order',true,(await owner.locator('.success-banner').first().innerText()).includes(order.orderNumber))
 for(const [field,text] of Object.entries({houseNumber:'22',street:'Market Road',city:'Coimbatore',postalCode:'641006',landmark:'Blue gate'})){
   await owner.locator('.address-fields input[name='+field+']').fill(text)
 }
 eq('Area text alone cannot confirm an entrance',true,await save.isDisabled())
 eq('Rider waits before routing',0,routes.length)
 await owner.getByRole('button',{name:'Select on Map'}).click()
 await owner.getByRole('button',{name:'Use my GPS'}).click()
 await owner.getByText(/11.060000, 76.990000/).waitFor()
 await owner.getByRole('button',{name:'Confirm Delivery Location'}).click()
 const [saved]=await Promise.all([owner.waitForResponse(r=>r.url().endsWith('/destination')&&r.request().method()==='PATCH'),save.click()])
 const answer=await saved.json()
 eq('GPS pin closes the request',false,answer.order?.needsConfirmation)
 await driver.locator('dialog[open]').getByText(/Market Road/).first().waitFor()
 await driver.getByText(/No directions available/).first().waitFor()
 eq('Pending Start requests the saved entrance',true,routes.some(r=>r.lat===11.06&&r.lon===76.99))
 eq('Never request directions to 0,0',false,routes.some(r=>r.lat===0&&r.lon===0))
 eq('No pending requests remain',null,(await api(customer,'GET','/orders/location-requests')).orderNumber)
 console.log('Confirmation HTTP',saved.status(),'pin still needed',answer.order?.needsConfirmation,'outbound route requests intercepted',routes.length)
}).catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
