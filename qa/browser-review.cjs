// Run from project root using node qa/browser-review.cjs
const {chromium}=require('playwright-core')
const crypto=require('node:crypto')
const bcrypt=require('bcryptjs')
process.env.QA_RUN='ui'
require('./sandbox.cjs')('ui',async f=>{
  const {base,out,admin:a,record,after,api}=f
  let area='Accounts'
  const eq=(label,expected,actual,mode='Browser')=>record(area,label,String(expected),actual,expected===actual,mode)
  for(const path of ['/auth/google','/auth/truecaller','/otp/firebase']){
    eq(path+' rejects missing token',400,(await api(null,'POST',path,{},0)).http,'Validation')
  }
  const password=crypto.randomUUID()
  const auth={name:'Demo',email:'buyer@example.test',phone:'9876543221',password}
  const {token}=await api(null,'POST','/auth/register',auth,201)
  const {restaurantToken,payload}=await f.checkout(4,false)
  const hash=await bcrypt.hash(password,8)
  const User=require('../models/User')
  await User.updateMany({role:{$in:['admin','restaurant']}},{$set:{passwordHash:hash}})
  const Dish=require('../models/Dish')
  const seed=await Dish.findByIdAndUpdate(payload.items[0].dishId,{image:'/chefnavi-logo.jpg',name:'Veg Rice',isVeg:true,category:'Signature Bowls'},{new:true})
  const drink={name:'Pepper Soup',image:'/chefnavi-logo.jpg',description:'Hot and spicy',restaurant:seed.restaurant,category:'Asian Fusion',slug:'soup',price:60,isSpicy:true}
  await Dish.create(drink)
  await api(a,'POST','/admin/categories',{name:'Dosa Corner',slug:'dosacorner'},201)
  await api(a,'POST','/admin/coupons',{code:'DEMO10',discountPercent:10,minOrderAmount:1},201)
  const {createServer}=await import('vite')
  const server=await createServer({server:{host:'127.0.0.1',port:5199,open:false,hmr:false,watch:null,proxy:{
    '/api':{target:base,changeOrigin:true},'/socket.io':{target:base,ws:true}
  }},logLevel:'error'})
  await server.listen()
  after(()=>server.close())
  const site='http://127.0.0.1:'+server.httpServer.address().port
  const browser=await chromium.launch({channel:'chrome',headless:true})
  after(()=>browser.close())
  const errors=[]
  let page
  const desktop={width:1366,height:850},phone={width:390,height:844}
  const open=async (viewport=desktop)=>{
    page=await browser.newPage({viewport,hasTouch:viewport===phone,isMobile:viewport===phone})
    await page.route('**/*',r=>r.request().url().startsWith(site+'/')?r.continue():r.abort())
    page.on('pageerror',e=>errors.push(e.name))
    page.setDefaultTimeout(5500)
    await page.goto(site,{waitUntil:'domcontentloaded'})
    await page.locator('.dish-card').first().waitFor()
  }
  const L=s=>page.locator(s)
  const B=(name,exact=true)=>page.getByRole('button',{name,exact}).first()
  const shot=async name=>page.screenshot({path:out+'/shots/'+name+'.png',animations:'disabled'})
  const pause=async(ms=400)=>page.waitForTimeout(ms)
  const check=async (label,fn)=>{
    try{await fn()}catch(e){console.log('Incomplete:',label,e.message.slice(0,200));await shot('incomplete-'+label);throw e}
  }
  const login=async email=>{
    await B('Sign In').click()
    await L('.modal input[type=email]').fill(email)
    await L('.modal input[type=password]').fill(password)
    await L('.modal button[type=submit]').click()
    await L('.modal').waitFor({state:'hidden'})
  }
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
  area='Storefront'
  await open()
  await check('browse',async()=>{
    eq('Desktop storefront width overflow (px)',0,await overflow())
    eq('Publish admin-created Dosa Corner category',true,(await L('.category-pills').innerText()).includes('Dosa Corner'))
    eq('Keyboard access to dish detail from card',true,await L('.dish-title').first().evaluate(n=>!!n.closest('a,button,[tabindex="0"]')||!!n.parentElement.querySelector('a,button[aria-label*="detail"]')))
    await L('.nav-actions [title^=Toggle]').click()
    await page.reload({waitUntil:'domcontentloaded'})
    await L('.dish-card').first().waitFor()
    eq('Dark theme survives reload',true,await L('html').evaluate(n=>n.classList.contains('dark')))
    await L('.nav-actions [title^=Toggle]').click()
    await L('.nav-search input').fill('Soup')
    await pause(600)
    eq('Text search','Pepper Soup',(await L('.dish-title').allTextContents()).join())
    await L('.nav-search input').fill('')
    await B('Signature Bowls').click()
    await pause(600)
    eq('Category filter','Veg Rice',(await L('.dish-title').allTextContents()).join())
    await B('All').click()
    await L('.filter-controls .toggle-chip').first().click()
    await pause(600)
    eq('Veg only','Veg Rice',(await L('.dish-title').allTextContents()).join())
    await L('.filter-controls .toggle-chip').last().click()
    await pause(600)
    eq('Empty results include filter reset',true,await L('main .empty-state button').isVisible())
    await L('main .empty-state button').click()
    await L('.sort-select').selectOption('price_asc')
    await pause(600)
    eq('Sort cheapest first','Pepper Soup',await L('.dish-title').first().innerText())
    await shot('storefront')
  })
  await check('support',async()=>{
    await B('Contact').click()
    await L('.modal input').first().fill('Demo')
    await L('.modal input[type=email]').fill(auth.email)
    await L('.modal textarea').fill('Test message')
    const requests=[]
    const log=r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()==='POST')requests.push(r.method())}
    page.on('request',log)
    await B('Send Message').click()
    await page.getByText(/message has been sent/).waitFor()
    await shot('support')
    await L('.modal').waitFor({state:'hidden'})
    page.off('request',log)
    eq('Contact success sends a network request',true,requests.length>0)
  })
  await check('customer',async()=>{
    await login(auth.email)
    eq('Password sign-in from navbar',true,await L('[title="My Profile"]').isVisible())
    await L('[title="My Profile"]').click()
    await page.getByPlaceholder('Street / Flat No.').fill('22 Market Road')
    await page.getByPlaceholder('City',{exact:true}).fill('Coimbatore')
    await B('+ Add Address').click()
    await pause()
    const addr=(await api(token,'GET','/customer/addresses')).addresses[0]
    eq('Saved address stored from profile','22 Market Road',addr?.street)
    eq('Saved address includes matching local PIN',true,!!addr?.pincode?.startsWith('641'))
    await L('.modal .close-btn').first().click()
    await L('.dish-title').filter({hasText:'Veg Rice'}).first().click()
    await B('Add to Basket',false).click()
    await B('Increase quantity').click()
    eq('Quantity increment','2',await L('.cart-badge').innerText())
    await B('Decrease quantity').click()
    await page.reload({waitUntil:'domcontentloaded'})
    await L('[title="My Profile"]').waitFor()
    eq('Cart after decrement and reload','1',await L('.cart-badge').innerText())
    await B('Offers').click()
    eq('Show active admin coupon DEMO10',true,(await L('.modal').innerText()).includes('DEMO10'))
    await B('Copy & Go to Cart').click()
    await L('.promo-row input').fill('DEMO10')
    await L('.promo-row button').click()
    await pause()
    eq('Promo applied in basket (₹120 less 10%, fee and tax)',true,(await L('.summary-line.total').innerText()).includes('₹153'))
    await B('Proceed to Checkout',false).click()
    eq('Reuse saved street at checkout',true,await L('#checkout-form').evaluate(form=>form.innerText.includes('22 Market Road')||Array.from(form.elements).some(el=>el.value==='22 Market Road')))
    eq('Checkout exposes a map or GPS control',true,!!await L('.address-picker button,.delivery-pin-map,.leaflet-container').count())
    await L('#checkout-form select').selectOption('COD')
    const fields=L('.address-fields input')
    const parts=['22','Market Road','Coimbatore','Tamil Nadu','641006','Blue gate']
    for(let i=0;i<parts.length;i++)await fields.nth(i).fill(parts[i])
    await shot('checkout')
    const [res]=await Promise.all([page.waitForResponse(r=>r.url()===site+'/api/orders'&&r.request().method()==='POST'),B('Place Order',false).click()])
    const order=(await res.json()).order
    eq('Place COD order from typed address',201,res.status(),'Browser + mock')
    eq('Order retains door, street and landmark',true,['22','Market Road','Blue gate'].every(x=>order.customerInfo.address.includes(x)))
    eq('Unresolved address cannot silently lead to 0,0',false,order.deliveryLocation.coordinates.join(',')==='0,0','Browser + mock')
    await L('.modal').getByRole('button',{name:'Track Order'}).click()
    await pause()
    eq('Open last order immediately after purchase',true,(await L('.modal').innerText()).includes(order.orderNumber))
    eq('Order history has cancel control while Placed',true,await B('Cancel',false).isVisible())
    await shot('tracked')
    await api(restaurantToken,'PATCH','/restaurants/me/orders/'+order._id,{status:'Preparing'})
    await page.getByText('Preparing',{exact:true}).first().waitFor({timeout:11000})
    eq('Kitchen update reaches customer tracking',true,(await L('.modal').innerText()).includes('Preparing'))
    await page.close()
  })
  area='Mobile'
  await open(phone)
  await check('mobile',async()=>{
    await shot('mobile')
    eq('Mobile storefront width overflow (px)',0,await overflow())
    for(const selector of ['.nav-search input','.nav-actions button:has-text("Partners")','.nav-actions button:has-text("Sign In")']){
      eq('Reachable on mobile • '+selector,true,await L(selector).first().evaluate(n=>{
        const r=n.getBoundingClientRect();return r.width>0&&r.x>=0&&r.right<=window.innerWidth+1
      }))
    }
    await L('.dish-card .btn-primary').first().click()
    eq('Guest sees basket or sign-in prompt after adding',true,await L('button[aria-label=Cart],.modal').first().isVisible())
    await login(auth.email)
    eq('Signed-in mobile navbar overflow (px)',0,await overflow())
    eq('Entire cart button fits in 390px width',true,await L('[aria-label=Cart]').evaluate(n=>n.getBoundingClientRect().right<=390))
    await shot('mobile-login')
    const tapVisible=async locator=>{
      await locator.waitFor()
      await pause(600)
      const b=await locator.boundingBox()
      await page.touchscreen.tap(Math.min(b.x+b.width/2,phone.width-10),Math.min(b.y+b.height/2,phone.height-5))
      await pause()
    }
    await tapVisible(L('button[aria-label=Cart]'))
    const bounds=async locator=>locator.evaluate(el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      return {x,y,width,height,innerWidth,innerHeight,screenHeight:visualViewport.height,bottom:Math.round(y+height)}
    })
    const button=B('Proceed to Checkout',false)
    const b=await bounds(button)
    console.log('Mobile checkout bounds',b)
    record(area,'Checkout button bottom inside visible screen','≤ '+phone.height+' px',b.bottom+' px',b.bottom<=phone.height,'Browser')
    await shot('mobile-basket')
    await tapVisible(button)
    eq('Reach checkout by touch',true,await L('#checkout-form').isVisible())
    if(await L('#checkout-form').isVisible()){
      eq('Mobile checkout width overflow (px)',0,await overflow())
      const submit=await bounds(B('Place Order',false))
      record(area,'Place Order button bottom inside visible screen','≤ '+phone.height+' px',submit.bottom+' px',submit.bottom<=phone.height,'Browser')
      await shot('mobile-checkout')
    }
    await page.close()
  })
  const partnerLogin=async(role,email,pass)=>{
    await B('Partners').click()
    await B(role+' Partner',false).click()
    await L('.modal form input[type=email]').fill(email)
    await L('.modal form input[type=password]').fill(pass)
    await L('.modal form button[type=submit]').first().click()
  }
  for(const role of ['Restaurant','Admin']){
    area=role
    await open()
    await check(role,async()=>{
      if(role==='Restaurant')await partnerLogin(role,'shop4@example.test',password)
      else await login('admin@example.test')
      await L('.admin-nav-btn').first().waitFor()
      const tabs=L('.admin-nav-btn')
      eq('Login and open '+role+' panel',role==='Restaurant'?4:9,await tabs.count())
      for(let i=0;i<await tabs.count();i++){
        const tab=tabs.nth(i)
        const label=await tab.locator('span').last().innerText()
        await tab.click()
        await pause(250)
        eq('Select tab • '+label,true,(await tab.getAttribute('class')).includes('active')&&(await L('.admin-main').innerText()).length>10&&!await L('.error-banner').isVisible())
        if(i===1){
          await shot(role+'-tab')
          if(role==='Admin')eq('Admin new dish form includes branch',true,/restaurant|branch/i.test(await L('.admin-main form').first().innerText()))
        }
      }
      await page.setViewportSize(phone)
      await tabs.first().click()
      await pause()
      await shot(role+'-narrow')
      eq('Narrow '+role+' dashboard width overflow (px)',0,await overflow())
      await page.reload({waitUntil:'domcontentloaded'})
      await pause(1100)
      eq('Role-specific dashboard restored after refresh',true,await L('.admin-shell').isVisible())
      if(role==='Admin'){
        const dash=B('Admin',false)
        if(await dash.isVisible())await dash.click()
        eq('Admin button returns to dashboard after reload',true,await L('.admin-shell').isVisible())
      }
      else eq('Kitchen link after reload',true,await B('Kitchen',false).isVisible()||await L('.admin-shell').isVisible())
      await page.close()
    })
  }
  area='Delivery'
  await f.register('mobilelogin')
  await open()
  await check('rider',async()=>{
    await partnerLogin('Delivery','mobilelogin@example.test','Only-for-tests-93')
    await L('.gps-status').waitFor()
    eq('Delivery partner signs in via partner portal',true,await L('.gps-status').isVisible())
    for(const label of ['Nearby','Active','History','Earnings','Profile']){
      const tab=L('.rider-tabs button').filter({hasText:label})
      await tab.click()
      eq('Rider tab • '+label,'true',await tab.getAttribute('aria-pressed'))
    }
    await page.close()
  })
  area='Storefront'
  await open()
  await check('specials',async()=>{
    await L('.nav-item').filter({hasText:'Specials'}).first().hover()
    const choice=L('.nav-dropdown-item').filter({hasText:'Top Rated'})
    if(!await choice.isVisible())await B('Specials',false).click()
    await choice.click()
    await pause(650)
    eq('Top Rated 4.8+ excludes both 4.7 dishes',0,await L('.dish-card').count())
    await page.close()
  })
  area='Checkout'
  await api(a,'POST','/admin/coupons',{code:'NAVI15',discountPercent:15,minOrderAmount:499,maxDiscount:500,isActive:true},201)
  const applied=await api(token,'POST','/orders/quote',{items:[{dishId:seed._id,quantity:5-1},{dishId:(await Dish.findOne({slug:'soup'}))._id,quantity:1}],promoCode:'NAVI15'})
  eq('NAVI15 on ₹540 with advertised free delivery',482,applied.total,'API')
  area='Browser'
  eq('Uncaught browser exceptions',0,errors.length)
}).catch(err=>{console.error(err.message.slice(0,350),err.stack?.split('\n').filter(s=>s.includes('.cjs:')).slice(0,2));process.exitCode=1})
