const {chromium}=require('playwright'), assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await b.newPage({viewport:{width:1024,height:720}})
 page.setDefaultTimeout(9000)
 const errors=[]
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-700));errors.push(m.text())}})
 const click=s=>page.click(s), snap=async path=>{
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  if(await page.evaluate(()=>framing===2)){
   const seamError=await page.evaluate(()=>{
    let gap=0;
    for(const m of footwear.targets){
     const n=m.userData.ankleSegments;if(!n)continue;
     const side=Math.sign(m.parent.position.x),p=m.geometry.attributes.position
     for(let i=0;i<=n;i++){
      const foot=new THREE.Vector3().fromBufferAttribute(p,p.count-1-n+i).applyMatrix4(m.matrixWorld);
      const leg=legPoint(i/n,0,side).applyMatrix4(body.matrixWorld);
      gap=Math.max(gap,foot.distanceTo(leg))
     }
    }
    return gap
   })
   assert.ok(seamError<.001,path+' ankle seam '+seamError)
   const [low,high]=await page.evaluate(()=>{
    const ys=footwear.targets.flatMap(m=>{
     const p=m.geometry.attributes.position,ys=[]
     for(let i=0;i<p.count;i+=10)ys.push(new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).project(camera).y)
     return ys
    })
    return [Math.min(...ys),Math.max(...ys)]
   })
   assert.ok(low>-.98&&high<1.04,path+' feet bounds '+low+' '+high)
  }
  await page.screenshot({path:path+'.png'})
 }
 await page.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 assert.equal(await page.locator('#support,#tipPreview,a[href^="mailto:"],a[href*="x.com"]').count(),0)
 await click('#help');assert.ok(await page.locator('#guide').isVisible());await page.keyboard.press('Escape')
 await click('#materials')
 for(const [kind,count,key] of [['stocking',9,'color'],['skirt',9,'skirt'],['shoe',6,'shoe']]){
  await click('#'+kind+'Tab')
  const rows=page.locator('#'+kind+'Swatches button')
  assert.equal(await rows.count(),count)
  await rows.evaluateAll((els,key)=>els.forEach((el,i)=>{
   el.click()
   if(el.getAttribute('aria-pressed')!=='true'||Number(el.dataset[key])!==i)throw Error(key+i)
  }),key)
  await click('#'+kind+'Wear')
  assert.equal(await page.evaluate(k=>fabric.wear[k],['stocking','skirt','shoe'].indexOf(kind)),false)
  if(kind==='skirt')assert.ok(await page.evaluate(()=>!skirt.visible&&!waistband.visible&&!hemFacing.visible&&!pickable().includes(skirt)&&modalBriefs.visible))
  await click('#'+kind+'Wear')
 }
 await snap('wardrobe');await click('#shoeClose')
 await snap('shoes')
 await click('#materials')
 await click('.outfits button:nth-child(4)')
 await page.keyboard.press('Escape')
 await snap('outfit')
 await click('#materials');await click('#skirtTab');await click('#skirtWear')
 await page.keyboard.press('Escape');await snap('base')
 assert.ok(await page.evaluate(()=>modalBriefs.visible&&pickable().includes(modalBriefs)&&!skirt.visible))
 await page.mouse.move(575,267);await page.mouse.down();await page.mouse.move(630,267)
 assert.ok(await page.evaluate(()=>!!grab?.held));await page.mouse.up()
 await click('#materials');await click('#stockingTab');await click('#stockingWear');await click('#shoeTab');await click('#shoeWear')
 await page.keyboard.press('Escape');await snap('layers')
 await click('#feetLook');await snap('feet')
 assert.ok(await page.evaluate(()=>Math.abs(pitchLimit(-2)+Math.PI/3)<.00001))
 await click('#materials');await click('#stockingTab');await click('[data-color="4"]');await page.keyboard.press('Escape')
 await click('#feetLook');await snap('stocked')
 for(const [id,name] of [[0,'ginkgo'],[1,'butterfly'],[3,'snow'],[5,'star']]){
  await click('#materials');await click('#shoeTab');await click('[data-shoe="'+id+'"]');await page.keyboard.press('Escape');await snap(name)
 }
 await click('#fullLook')
 await click('#materials');await click('#skirtTab');await click('#skirtWear');await click('#shoeTab')
 await click('[data-shoe="4"]');await page.keyboard.press('Escape');await snap('boots')
 await page.setViewportSize({width:390,height:844})
 await click('#materials');await click('#stockingTab');await click('[data-color="6"]')
 await click('#skirtTab');await click('#skirtWear');await click('#skirtWear')
 await click('#shoeTab');await click('[data-shoe="2"]');await click('#shoeClose')
 await snap('mobile')
 assert.deepEqual(errors,[])
 console.log('Wardrobe, visibility, mobile tests passed')
 }finally{await b.close()}
})()