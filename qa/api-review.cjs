// Run from project root with node qa/api-review.cjs
const crypto=require('node:crypto')
const fs=require('node:fs')
process.env.QA_RUN='api'
require('./sandbox.cjs')('api',async f=>{
  const {sim,out,base,admin:a,customer:c,origin,deliveryLocation:loc,record}=f
  const routes=['GET /api/health']
  for(const name of ['auth','otp','dish','order','admin','restaurant','delivery','map','customer','razorpay']){
    const prefix={dish:'dishes',order:'orders',restaurant:'restaurants',map:'maps',razorpay:''}[name]??name
    for(const layer of require('../routes/'+name+'Routes').stack) if(layer.route)
      for(const p of [].concat(layer.route.path)) for(const m of Object.keys(layer.route.methods))
        routes.push(m.toUpperCase()+' /api'+(prefix?'/'+prefix:'')+p.replace(/\/$/,''))
  }
  fs.writeFileSync(out+'/inventory.json',JSON.stringify(routes))
  let area='Accounts'
  const request=(t,m,p,b)=>f.api(t,m,p,b,0)
  const get=(t,p)=>request(t,'GET',p)
  const eq=(check,expected,actual,method)=>record(area,check,String(expected),actual,expected===actual,method)
  const http=async (label,token,method,path,payload,status=200,mode)=>{
    const response=await request(token,method,path,payload)
    eq(label,status,response.http,mode)
    return response
  }
  const customer={name:'Demo',email:'testqa@example.test',password:crypto.randomUUID()}
  eq('API health','ok',(await get(null,'/health')).status)
  await http('Reject short password',null,'POST','/auth/register',{...customer,password:'tiny'},400)
  const signed=await http('Create customer',null,'POST','/auth/register',customer,201)
  await http('Prevent duplicate registration',null,'POST','/auth/register',customer,409)
  await http('Email and password login',null,'POST','/auth/login',customer)
  eq('Restore session',customer.name,(await get(signed.token,'/auth/me')).user?.name)
  const ac='/admin/customers/'+signed.user.id
  await http('Suspend customer',a,'PATCH',ac,{isActive:false})
  await http('Block suspended login',null,'POST','/auth/login',customer,403)
  await http('Reactivate customer',a,'PATCH',ac,{isActive:true})
  for(const mode of ['email','phone']){
    const p=mode==='email'?'/otp/email/':'/otp/'
    const info={[mode]:mode==='email'?'qa-login@example.test':'9876543212'}
    await http('Generate '+mode+' OTP',null,'POST',p+'send',info,200,'Simulated')
    const code=await require('../models/OTPVerification').findOne(info)
    eq('Sign in with '+mode+' OTP',true,!!(await request(null,'POST',p+'verify',{...info,otp:code?.otp})).token,'Simulated')
  }
  area='Customer'
  eq('Update profile','QA Customer',(await request(c,'PUT','/customer/profile',{name:'QA Customer',phone:'9898989898'})).user?.name)
  const addr={street:'22 Market Road',city:loc.city,pincode:loc.postalCode,phone:'9898989898',isDefault:true}
  const home=(await http('Add default address',c,'POST','/customer/addresses',addr,201)).address
  const addrList=async()=>(await get(c,'/customer/addresses')).addresses
  eq('Load default address',home._id,(await addrList())[0]._id)
  await http('Reject incomplete new default',c,'POST','/customer/addresses',{...addr,street:''},400)
  eq('Retain old default after failed save',1,(await addrList()).filter(x=>x.isDefault).length)
  await request(c,'DELETE','/customer/addresses/'+home._id)
  eq('Remove address',0,(await addrList()).length)
  area='Restaurant'
  const shop={...customer,email:'restqa@example.test',ownerName:'QA owner',restaurantName:'QA kitchen',address:'22 QA Road',city:loc.city,phone:addr.phone}
  const added=await http('Partner registration',null,'POST','/restaurants/register',shop,201)
  const rid=added.restaurant._id
  const pp='/admin/partners/'+added.user.id
  await http('Login blocked pending approval',null,'POST','/auth/login',shop,403)
  eq('Pending approval queue',1,(await get(a,'/admin/pending-partners')).pendingPartners.length)
  await http('Approve restaurant',a,'PATCH',pp+'/approve')
  const t=(await http('Owner login after approval',null,'POST','/auth/login',shop)).token
  const rejected=await request(null,'POST','/restaurants/register',{...shop,email:'rejectqa@example.test'})
  await http('Archive rejected registration',a,'DELETE','/admin/partners/'+rejected.user.id+'/reject')
  eq('Public restaurant list excludes rejected accounts',1,(await get(null,'/restaurants')).restaurants.length)
  const dish={name:'Rice Special',slug:'rice-qa',image:'/chefnavi-logo.jpg',description:'Rice',price:120,category:'Lunch',isVeg:true,isSpicy:true,isFeatured:true}
  const md='/restaurants/me/dishes'
  const id=(await http('Create restaurant dish',t,'POST',md,dish,201)).dish._id
  eq('Restaurant menu',1,(await get(t,md)).dishes.length)
  eq('Restaurant public detail includes menu',id,(await get(null,'/restaurants/'+rid)).dishes[0]._id)
  const body={items:[{dishId:id,quantity:1}],customerInfo:{name:'QA',phone:addr.phone},deliveryLocation:loc,paymentMethod:'COD'}
  const buy=(extra={})=>request(c,'POST','/orders',{...body,...extra})
  const first=await buy()
  eq('Block sale before pickup GPS is set',409,first.http)
  if(first.order){
    const k='/restaurants/me/orders/'+first.order._id
    await http('Kitchen accepts order',t,'PATCH',k,{status:'Preparing'})
    await http('Ready blocked until kitchen adds GPS',t,'PATCH',k,{status:'Out for Delivery'},409)
    const stats=await get(a,'/admin/dashboard')
    area='Admin'
    eq('Money collected with one unpaid COD order (dashboard revenue)',0,stats.stats.totalRevenue)
  }
  area='Restaurant'
  await http('Save entrance and close restaurant',t,'PUT','/restaurants/me/profile',{pickupLocation:origin,isOpen:false})
  eq('Hide or label closed kitchen in dish results',true,(await get(null,'/dishes')).dishes.every(x=>x.restaurant!==rid||x.isOpen===false))
  eq('Block checkout while kitchen closed',409,(await buy()).http)
  await request(t,'PUT','/restaurants/me/profile',{isOpen:true})
  await http('Mark item sold out',t,'PUT',md+'/'+id,{inStock:false})
  eq('Hide sold-out item in menu',0,(await get(null,'/dishes')).count)
  eq('Reject sold-out item in existing cart',409,(await buy()).http)
  await request(t,'PUT',md+'/'+id,{inStock:true})
  await http('Restaurant analytics',t,'GET','/restaurants/me/dashboard')
  await http('Incoming orders',t,'GET','/restaurants/me/orders')
  area='Menu'
  const loose=await http('Admin creates menu item',a,'POST','/dishes',{...dish,name:'Chai',slug:'chai',price:40,isVeg:false},201)
  const lid=loose.dish._id
  eq('Do not publish dishes without a branch',false,(await get(null,'/dishes')).dishes.some(x=>x._id===lid))
  eq('Cart with branchless item is blocked',400,(await buy({items:[{dishId:lid,quantity:1}]})).http)
  eq('Admin assigns branch',rid,(await request(a,'PUT','/dishes/'+lid,{restaurant:rid})).dish?.restaurant)
  eq('Dish detail by ID','Chai',(await get(null,'/dishes/'+lid)).dish.name)
  eq('Search + veg + spicy + featured + category',1,(await get(null,'/dishes?search=rice&veg=true&spicy=true&featured=true&category=Lunch')).count)
  eq('Price ascending',40,(await get(null,'/dishes?sort=price_asc')).dishes[0].price)
  eq('Price descending',120,(await get(null,'/dishes?sort=price_desc')).dishes[0].price)
  await http('Admin removes menu item',a,'DELETE','/dishes/'+lid)
  area='Checkout'
  const quote=await request(c,'POST','/orders/quote',body)
  eq('₹120 + ₹40 delivery + ₹6 tax',166,quote.total)
  eq('Free delivery above ₹499',630,(await request(c,'POST','/orders/quote',{...body,items:[{dishId:id,quantity:5}]})).total)
  eq('Reject zero quantity',400,(await buy({items:[{dishId:id,quantity:0}]})).http)
  eq('Reject unusable phone',400,(await buy({customerInfo:{name:'QA',phone:'1'}})).http)
  eq('Missing address returns validation error',400,(await buy({deliveryLocation:null})).http)
  eq('Unconfirmed coordinates rejected',400,(await buy({deliveryLocation:{...loc,confirmed:false}})).http)
  eq('Out-of-range longitude rejected',400,(await buy({deliveryLocation:{...loc,coordinates:[181,11]}})).http,'Simulated')
  const manual={...loc,coordinates:undefined}
  const none=await buy({deliveryLocation:manual})
  eq('No geocode result needs correction before dispatch','blocked',none.order?.deliveryLocation?.coordinates.join(',')||'blocked','Simulated')
  sim.geo='city'
  const city=await buy({deliveryLocation:manual})
  eq('City-only match requires explicit entrance confirmation','blocked',city.order?.deliveryLocation?.coordinates.join(',')||'blocked','Simulated')
  if(city.order) eq('Customer can correct approximate auto-pin',200,(await request(c,'PATCH','/orders/'+city.order._id+'/destination',{deliveryLocation:loc})).http,'Simulated')
  eq('Check full address in fallback query',true,sim.queries.some(q=>q.includes(loc.street)),'Simulated')
  eq('Reject distant out-of-service drop (Chennai from Coimbatore)',409,(await buy({deliveryLocation:{...loc,coordinates:[80.27,13.08],city:'Chennai',postalCode:'600001'}})).http)
  const retry={...body,clientOrderId:crypto.randomUUID()}
  const one=await buy(retry),two=await buy(retry)
  eq('Retry same COD checkout creates one order',1,new Set([one.order?._id,two.order?._id].filter(Boolean)).size)
  await http('Reject online order without payment',c,'POST','/orders',{...body,paymentMethod:'UPI'},402)
  const track='/orders/track/'+one.order.orderNumber
  await http('Owner can track placed order',c,'GET',track)
  await http('Guest cannot view account order',null,'GET',track,null,403)
  await http('Second customer cannot view account order',signed.token,'GET',track,null,403)
  const reviews={restaurantId:rid,dishId:id,orderId:one.order._id,rating:5,comment:'QA'}
  area='Customer'
  eq('Review requires delivery',false,(await request(c,'POST','/customer/reviews',reviews)).http===201)
  eq('Reject duplicate same-item review',false,(await request(c,'POST','/customer/reviews',reviews)).http===201)
  const before=(await get(a,'/admin/payments')).summary.totalPending
  await http('Cancel newly placed order',c,'PATCH','/customer/orders/'+one.order._id+'/cancel')
  area='Admin'
  eq('Remove cancelled COD from pending amount',166,before-(await get(a,'/admin/payments')).summary.totalPending)
  await http('Admin updates kitchen status',a,'PATCH','/orders/'+two.order._id+'/status',{status:'Preparing'})
  await http('Preparing order cannot be cancelled by buyer',c,'PATCH','/customer/orders/'+two.order._id+'/cancel',null,400)
  await request(c,'DELETE','/customer/orders')
  const visible=(await get(c,'/orders/my')).orders.map(x=>x._id)
  eq('Clear history retains active orders only',true,visible.includes(two.order._id)&&!visible.includes(one.order._id))
  area='Payments'
  const online={...body,paymentMethod:'UPI',expectedTotal:166}
  const pay=await request(c,'POST','/create-order',online)
  eq('Mock payment intent in paise',16600,pay.amount,'Simulated')
  const proof={razorpayOrder:pay.order_id,paymentId:'pay_LOCAL'}
  proof.signature=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(proof.razorpayOrder+'|'+proof.paymentId).digest('hex')
  const verified=await request(c,'POST','/verify-payment',{razorpay_order_id:pay.order_id,razorpay_payment_id:proof.paymentId,razorpay_signature:proof.signature})
  eq('Mock gateway callback',true,verified.success,'Simulated')
  const paid=await buy({...online,...proof})
  eq('Captured amount matched to online order','Paid',paid.order?.paymentStatus,'Simulated')
  const cancelled=await request(c,'PATCH','/customer/orders/'+paid.order._id+'/cancel')
  eq('Paid cancellation requests refund or stays pending',true,sim.refunds>0||cancelled.order?.paymentStatus!=='Refunded','Simulated')
  eq('Refund status matches simulated provider','0 refunded',''+(await get(a,'/admin/payments')).summary.totalRefunded+' refunded','Simulated')
  area='Admin'
  for(const r of ['customers','dishes','orders','dispatch','payments','dashboard'])await http('Open '+r,a,'GET','/admin/'+r)
  for(const [r,obj,field,update] of [
    ['restaurants',{name:'QA outlet',branchCode:'QA-R',address:addr.street,phone:addr.phone},'name','Outlet B'],
    ['delivery-partners',{name:'QA rider',phone:'9200000012'},'name','Rider B'],
    ['categories',{name:'QA category',slug:'qa-cat'},'name','Category B'],
    ['coupons',{code:'TESTME',discountPercent:10},'discountPercent',15]
  ]){
    const p='/admin/'+r
    const row=(await http('Create '+r,a,'POST',p,obj,201)).item
    if(row){
      eq('Read '+r,true,(await get(a,p)).items.some(x=>x._id===row._id))
      eq('Update '+r,update,(await request(a,'PUT',p+'/'+row._id,{[field]:update})).item?.[field])
      await request(a,'DELETE',p+'/'+row._id)
      eq('Delete '+r,false,(await get(a,p)).items.some(x=>x._id===row._id))
    }
  }
  for(const [file,magic] of [['excel','PK'],['pdf','%PDF']]){
    const fileData=await fetch(base+'/api/admin/orders/export/'+file,{headers:{Authorization:'Bearer '+a}})
    const buffer=Buffer.from(await fileData.arrayBuffer())
    eq('Export '+file+' file header',magic,buffer.subarray(0,magic.length).toString())
  }
  await http('Owner removes own dish',t,'DELETE',md+'/'+id)
  area='Maps'
  eq('Address lookup parses place','Market Road',(await request(c,'POST','/maps/search',{q:'Market Road'})).places?.[0]?.street,'Simulated')
  eq('Routing request forwarded',0,(await request(c,'POST','/maps/route',{costing:'motor_scooter',locations:[{lat:11.02,lon:76.96},{lat:11.06,lon:76.99}]})).trip?.status,'Simulated')
  area='Delivery'
  const rider=await f.register('qacycle')
  const dp='/delivery/me'
  await http('Load rider profile',rider,'GET',dp+'/profile')
  await http('Update rider zone',rider,'PUT',dp+'/profile',{zone:'North'})
  eq('Rider zone saved','North',(await get(rider,dp+'/profile')).partner?.zone)
  await f.online(rider)
  const {order,pickupOtp}=await f.checkout(2)
  const op=dp+'/orders/'+order._id
  eq('Order API distinguishes kitchen ready from dispatched using main status','Ready for Pickup',(await get(c,'/orders/track/'+order.orderNumber)).order?.status)
  eq('Nearby list contains ready order',true,(await get(rider,dp+'/nearby')).availableOrders.some(x=>x._id===order._id))
  await http('Self accept',rider,'POST',op+'/accept')
  await http('Order-specific GPS update',rider,'PATCH',op+'/location',{...origin,timestamp:Date.now()})
  const stage=deliveryStatus=>request(rider,'PATCH',op,{deliveryStatus,pickupOtp})
  await stage('Going to Restaurant')
  await stage('Reached Restaurant')
  eq('Correct pickup OTP advances order','Order Picked Up',(await stage('Order Picked Up')).order?.deliveryStatus)
  await stage('On the Way')
  // Simulate an older order with only an area, preserving the workflow under test.
  await require('../models/Order').updateOne({_id:order._id},{$unset:{deliveryLocation:1,customerLocation:1},$set:{'customerInfo.address':'Gandhipuram','customerInfo.city':''}})
  await http('Rider asks for missing entrance',rider,'POST',op+'/request-destination')
  eq('Customer request queue',order.orderNumber,(await get(c,'/orders/location-requests')).orderNumber)
  const arrival=await stage('Arrived at Customer')
  eq('Require destination or exception before arrival',409,arrival.http)
  await http('Owner confirms missing entrance',c,'PATCH','/orders/'+order._id+'/destination',{deliveryLocation:loc})
  eq('Rider gets corrected address','22',(await get(rider,dp+'/active')).order?.deliveryLocation?.houseNumber)
  eq('Confirmation clears request',null,(await get(c,'/orders/location-requests')).orderNumber)
  for(const r of ['history','earnings','dashboard']) await http('Rider '+r,rider,'GET',dp+'/'+r)
  const r2=await f.register('qacycle2')
  await f.online(r2)
  const op2=dp+'/orders/'+(await f.checkout(3)).order._id
  await get(r2,dp+'/nearby')
  await http('Accept second offer before release',r2,'POST',op2+'/accept')
  await http('Rider releases before pickup',r2,'POST',op2+'/reject',{reason:'Bike repair'})
}).catch(err=>{console.error(err.message,err.stack?.split('\n')[1]);process.exitCode=1})
