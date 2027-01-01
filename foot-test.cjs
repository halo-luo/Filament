const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1024,height:720},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await page.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
  const wait=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  const snap=async name=>{await wait();await page.screenshot({path:name+'.png'})}
  const click=s=>page.click(s,{timeout:5000})
  const view=async(a,p)=>{await page.evaluate(([a,p])=>{
   angle=goalAngle=a;pitch=goalPitch=p;positionCamera()
  },[a,p]);await wait()}
  await click('#materials');await click('#shoeTab');await click('#shoeWear')
  await page.keyboard.press('Escape');await click('#feetLook')
  // Pick an actual, visible stitch by casting back through the projected mesh.
  async function pick(side,u,v){
   const hit=await page.evaluate(([side,u,v])=>{
    const foot=legs[side].foot,attr=foot.cloth.geometry.attributes.position;
    const i=Math.round(v*foot.V)*(foot.U+1)+Math.round(u*foot.U);
    // Cast inside a triangle so camera rounding cannot miss a shared vertex.
    const vertex=k=>new THREE.Vector3().fromBufferAttribute(attr,k);
    const point=vertex(i).add(vertex(i+1)).add(vertex(i+foot.U+2)).multiplyScalar(1/3)
     .applyMatrix4(foot.cloth.matrixWorld).project(camera);
    ray.setFromCamera(point,camera);
    const h=hitCloth(),x=(point.x+1)*innerWidth/2,y=(1-point.y)*innerHeight/2;
    return {x,y,match:h?.object===foot.cloth,uv:h?.uv?.toArray(),inside:x>0&&x<innerWidth&&y>0&&y<innerHeight}
   },[side,u,v])
   assert.ok(hit.match&&hit.inside,'missed '+[side,u,v]+' '+JSON.stringify(hit))
   return hit
  }
  async function start(pt){
   await page.mouse.move(pt.x,pt.y);await page.mouse.down()
   assert.ok(await page.evaluate(()=>grab?.held&&grab.foot),'no foot selected')
  }
  const pull=async(pt,x,y)=>{await page.mouse.move(pt.x+x,pt.y+y,{steps:3});await wait()}
  const atlas=()=>page.evaluate(()=>legs.map(l=>{
   const counts=[0,0],d=l.pen.getImageData(0,0,l.mask.width,l.mask.height).data
   for(let i=0;i<d.length;i+=4)if(d[i]<35)counts[+(i>=legMaskRows*l.mask.width*4)]++
   return counts
  }))
  const clear=async()=>{
   await click('#undoTear');assert.deepEqual(await atlas(),[[0,0],[0,0]])
  }
  const checkSeam=()=>page.evaluate(()=>legs.every(l=>{
   const f=l.foot,p=f.cloth.geometry.attributes.position.array,q=l.cloth.geometry.attributes.position.array
   return q.slice(0,3*(l.U+1)).every((v,i)=>Math.abs(p[f.V*(l.U+1)*3+i]-v)<1e-5)
  }))
  await view(-.45,.39)
  const pt=await pick(1,.46,.36)
  await start(pt);await pull(pt,107,-81)
  await snap('foot-drag')
  assert.ok(await page.evaluate(()=>glove.visible&&grab.held&&grab.nodes.some(n=>Math.hypot(n.dx,n.dy,n.dz)>.055)))
  await page.keyboard.press('1');await page.mouse.up();assert.ok(await page.locator('#unpin').isVisible())
  await click('#unpin')
  await page.waitForFunction(()=>!grab,null,{timeout:12000})
  assert.ok(await page.evaluate(()=>legs[1].foot.rest.every((v,i)=>v===legs[1].foot.cloth.geometry.attributes.position.array[i])))
  await start(pt);await pull(pt,295,-105);await page.mouse.up()
  await snap('foot-tear')
  let damaged=await atlas()
  assert.ok(damaged[1][1]>60&&damaged[1][0]===0&&damaged[0][1]===0,'instep '+JSON.stringify(damaged))
  await click('#materials');await click('#shoeTab');await click('[data-shoe="1"]');await page.keyboard.press('Escape')
  assert.deepEqual(await atlas(),damaged)
  await click('#materials');await click('#shoeWear');await page.keyboard.press('Escape')
  await clear()
  for(const [name,a,p,u,v] of [['toe',-.21,.12,.54,.055],['heel',Math.PI,0,.005,.69],['sole',0,-.88,.99,.29],['ankle',-.25,.05,.5,.97]]){
   await view(a,p)
   const pt=await pick(0,u,v)
   await start(pt);await pull(pt,65,-34)
   assert.ok(await checkSeam(),name+' seam')
   await pull(pt,303,-64);await page.mouse.up()
   await page.waitForFunction(()=>!grab,null,{timeout:12000})
   const mask=await atlas()
   console.log(name,pt.uv,mask)
   assert.ok(mask[0][1]>30&&mask[1][1]===0,name)
   if(name==='ankle')assert.ok(mask[0][0]>30&&await checkSeam())
   if(name==='toe'||name==='ankle')await snap(name+'-tear')
   if(name==='ankle')await click('#repair')
   else await clear()
  }
  assert.deepEqual(await atlas(),[[0,0],[0,0]])
  await click('#materials');await click('#shoeTab');await click('[data-shoe="5"]');await page.keyboard.press('Escape')
  await view(-.45,.18)
  const shoe=await pick(1,.5,.48)
  await start(shoe);await pull(shoe,115,-91);await page.mouse.up()
  await page.waitForFunction(()=>!grab,null,{timeout:12000})
  await click('#materials');await click('[data-shoe="3"]');await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(()=>legs.every(l=>!l.foot)))
  await click('#materials');await click('#shoeWear');await page.keyboard.press('Escape')
  await page.setViewportSize({width:390,height:844})
  await view(0,.30)
  const mobile=await pick(0,.5,.39)
  await page.touchscreen.tap(mobile.x,mobile.y)
  assert.ok(await page.evaluate(()=>grab?.foot&&!grab.held&&!contacts.size))
  await start(mobile);await pull(mobile,114,-62);await page.mouse.up()
  assert.ok((await atlas())[0][1]>30)
  await clear()
  await click('#materials');await click('#stockingTab');await click('#stockingWear')
  await page.keyboard.press('Escape')
  await page.mouse.move(mobile.x,mobile.y);await page.mouse.down()
  assert.ok(await page.evaluate(()=>!grab&&!!orbit))
  await page.mouse.up()
  assert.deepEqual(errors,[])
  console.log('Foot drag, rebound, pin, tear, undo, shoes, ankle continuity and mobile input passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
