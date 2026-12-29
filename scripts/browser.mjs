import assert from 'node:assert/strict';
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { siteBase } from '../site-base.mjs';

const group=process.env.PORTFOLIO_TEST_GROUP ?? 'all';
const root=process.env.PORTFOLIO_REVIEW_URL ?? `http://127.0.0.1:4173${siteBase}`;
const captures=process.env.PORTFOLIO_CAPTURES ?? 'review-captures/repair';
const capture=process.env.PORTFOLIO_CAPTURE!=='0';
const executablePath=process.env.CHROME_PATH ?? '/opt/google/chrome/google-chrome';
if(capture) await mkdir(captures,{recursive:true});
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-features=OverlayScrollbar'],ignoreDefaultArgs:['--hide-scrollbars']});
const projects=['auranr','melofi','unix-shell','portfolio'];
const studies=['sorting','memory','interface','clusters'];
const legacySkills=['Python','Linux','React','NumPy'];
const scenes=['name','ridge','terrain','observation','creation','kerala',...projects,'sorting','r'];
const report={browser:browser.version(),checks:[],failures:[],errors:[],profiles:{},images:[]};
const gpu=(await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo')).gpu;
report.renderer=gpu.auxAttributes?.glRenderer;
const review=root+'?review=1';
const pause=(page,ms=105)=>page.waitForTimeout(ms);

async function check(label,run) {
  try { await run(); report.checks.push(label); console.log('PASS',label); }
  catch(error){ report.failures.push({label,error:String(error),stack:error.stack}); console.error('FAIL',label,error.stack); }
}
function watch(page,label) {
  page.on('pageerror',error=>report.errors.push({label,error:String(error)}));
  page.on('console',m=>{if(m.type()==='error')report.errors.push({label,error:m.text(),url:m.location().url});});
  page.on('response',r=>{if(r.status()>=400)report.errors.push({label,status:r.status(),url:r.url()});});
}
async function shot(page,label) {
  if(!capture) return;
  await page.screenshot({path:captures+'/'+label+'.png',timeout:10000});
  report.images.push(label);
}
async function open(page,hash='',query='') {
  await page.goto(review+query+hash);
  await page.waitForFunction(()=>window.portfolioReview && document.body.classList.contains('interactive'));
  await pause(page,180);
}
function getState(page) {
  return page.evaluate(()=>{
    const s=window.portfolioReview;
    const header=document.querySelector('.header').getBoundingClientRect();
    const hud=document.querySelector('.hud').getBoundingClientRect();
    const stage=document.querySelector('.stage-window').getBoundingClientRect();
    const heading=document.querySelector('.is-live:not(.opening) h2');
    return {position:s.position,scene:s.scene,from:s.from,to:s.to,beat:s.beat,unit:s.unit,
      phase:s.progress,edge:s.edge,tier:s.tier,asset:s.assetReady,draws:s.draws,hash:location.hash,
      chapter:document.querySelector('.chapter.is-live')?.dataset.route,live:document.querySelectorAll('.chapter.is-live').length,
      project:document.querySelector('.project-entry a[aria-current]')?.id,
      selected:document.querySelector('[data-tech][aria-pressed="true"]')?.dataset.tech,
      header:header.bottom,hud:hud.top,stage:[stage.top,stage.bottom],
      heading:heading?.getBoundingClientRect().toJSON(),
      overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,
      focus:document.activeElement?.id};
  });
}
async function seek(page,index,p=.5,ms=130) {
  await page.evaluate(({index,p})=>{
    const d=window.portfolioReview, beat=d.timeline[index];
    scrollTo(0,(beat.start+(beat.end-beat.start)*p)*d.unit);
  },{index,p});
  await pause(page,ms);
}
async function route(page,id) {
  await page.locator(`.header a[href="#${id}"]`).click();
  await pause(page,160);
}
async function flight(page,reverse=false,count=220) {
  return page.evaluate(async({reverse,count})=>{
    const end=document.documentElement.scrollHeight-innerHeight;
    const seen=new Set();
    for(let i=0;i<=count;i++) {
      scrollTo(0,end*(reverse?1-i/count:i/count));
      await new Promise(requestAnimationFrame);
      seen.add(window.portfolioReview.scene);
    }
    return [...seen];
  },{reverse,count});
}
async function measure(page) {
  return page.evaluate(()=>{
    const d=window.portfolioReview,a=[...d.frames].sort((a,b)=>a-b);
    const nav=performance.getEntriesByType('navigation')[0];
    const network=performance.getEntriesByType('resource');
    const pct=q=>a[Math.floor(a.length*q)]??null;
    return {frames:a.length,median:pct(.5),p95:pct(.95),max:a.at(-1)??null,
      over25:a.filter(t=>t>25).length,over100:a.filter(t=>t>100).length,tier:d.tier,
      switches:[...d.tiers],longTasks:[...d.longTasks],draws:d.draws,
      transfer:nav.transferSize+network.reduce((sum,r)=>sum+r.transferSize,0),
      heap:performance.memory?.usedJSHeapSize??null};
  });
}
async function clearMetric(page) {
  await page.evaluate(()=>{window.portfolioReview.frames.length=0;window.portfolioReview.longTasks.length=0;});
}
const allViewports=[[1920,1080],[1440,900],[1427,660],[1366,768],[768,1024],[390,844],[360,800]];
const viewports=group==='all'?allViewports:
  group==='desktop-wide'?allViewports.filter(([w])=>w===1920||w===1440):
  group==='desktop-short'?allViewports.filter(([w])=>w===1427):
  group==='desktop-standard'?allViewports.filter(([w])=>w===1366||w===768):
  group==='mobile'?allViewports.filter(([w])=>w<500):[];
for(const [width,height] of viewports) {
  const label=`${width}x${height}`;
  await check('viewport '+label,async()=>{
    const mobile=width<500;
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1});
    watch(page,label);
    try {
      await open(page);
      const initial=await getState(page);
      assert.notEqual(initial.tier,'Static','motion should start in this viewport');
      assert.equal(initial.stage[0],initial.header);
      assert.ok(initial.stage[1]>initial.hud);
      assert.equal(initial.live,1);
      assert.ok(!initial.overflow);
      await clearMetric(page);
      const forward=await flight(page,false);
      report.profiles[label]={cold:await measure(page)};
      for(const scene of scenes) assert.ok(forward.includes(scene),`forward missed ${scene}`);
      await pause(page,140);
      assert.equal((await getState(page)).chapter,'contact');
      await clearMetric(page);
      const reverse=await flight(page,true);
      report.profiles[label].warm=await measure(page);
      for(const scene of scenes) assert.ok(reverse.includes(scene),`reverse missed ${scene}`);
      await pause(page,140);
      assert.equal((await getState(page)).scene,'name');
      for(const id of ['about','work','skills','contact']){
        await route(page,id);
        const s=await getState(page);
        assert.equal(s.chapter,id);
        assert.equal(s.live,1);
        assert.ok(!s.overflow);
        assert.ok(s.heading.bottom<s.stage[1]&&s.heading.top>=s.header,`${id} heading touches the safe bars`);
        if(mobile||width===1427) await shot(page,label+'-'+id);
      }
      for(const progress of [.67,.75,.84,.95]) {
        await seek(page,1,progress,35);
        const clearance=await page.evaluate(()=>{
          const intro=document.querySelector('.intro'),word=document.querySelector('.name');
          return Number(getComputedStyle(intro).opacity)>.05?intro.getBoundingClientRect().top-word.getBoundingClientRect().bottom:100;
        });
        assert.ok(clearance>=10,`intro copy approaches the moving wordmark (${clearance}px)`);
      }
      await seek(page,3,.96);
      const monogram=await page.locator('.travel-mark').boundingBox();
      assert.ok(monogram && monogram.width<=39,`traveling R was ${monogram?.width}px`);
      await route(page,'about');
      const markers=await page.locator('.map').evaluate(map=>{
        const r=map.querySelector('img').getBoundingClientRect();
        return [...map.querySelectorAll('.place')].map(el=>{
          const pin=el.querySelector('i').getBoundingClientRect();
          return [((pin.x+pin.width/2-r.x)/r.width)*100,((pin.y+pin.height/2-r.y)/r.height)*100];
        });
      });
      assert.equal(markers.length,1);
      assert.ok(Math.abs(markers[0][0]-71.751)<.5 && Math.abs(markers[0][1]-81.846)<.5);
      // Capture every transition at three progress values at the reported problem viewport.
      if(width===1427 || width===390) {
        const timeline=await page.evaluate(()=>window.portfolioReview.timeline);
        for(const [i,beat] of timeline.entries()) {
          if(beat.kind==='hold' || mobile && ![1,3,4,6,8,10,12,18,20].includes(i)) continue;
          for(const p of [.25,.5,.75]) {
            await seek(page,i,p,120);
            await shot(page,`${label}-${i}-${beat.kind}-${p*100}`);
          }
        }
      }
      if(width===1427) {
        for(const [i,beat] of [[2,'ridge'],[7,'creation'],[13,'melofi'],[15,'shell'],[17,'portfolio'],[19,'skills']]) {
          await seek(page,i,.48);
          await shot(page,label+'-'+beat);
        }
      }
    } finally { await page.close(); }
  });
}

if(group==='all'||group==='interaction') {
const page=await browser.newPage({viewport:{width:1427,height:660},permissions:['clipboard-read','clipboard-write']});
page.setDefaultTimeout(8000);
page.setDefaultNavigationTimeout(9000);
watch(page,'interaction');
await open(page,'#work');
await check('chapter links, project selection, skill controls, keyboard and case focus',async()=>{
  assert.equal((await getState(page)).scene,'auranr');
  const old=(await getState(page)).position;
  for(const slug of projects.slice(1)){
    const link=page.locator('#open-'+slug);
    await link.hover();
    await page.waitForFunction(slug=>document.querySelector('#open-'+slug)?.hasAttribute('aria-current'),slug);
    assert.equal((await getState(page)).scene,'auranr');
    assert.equal((await getState(page)).position,old);
  }
  await page.mouse.move(10,125);
  await page.waitForFunction(()=>document.querySelector('#open-auranr')?.hasAttribute('aria-current'));
  await page.locator('#open-unix-shell').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal((await getState(page)).focus,'open-portfolio');
  await page.waitForFunction(()=>document.querySelector('#open-portfolio')?.hasAttribute('aria-current'));
  await page.locator('#open-melofi').click();
  await page.waitForURL('**/work/melofi/');
  await page.getByRole('link',{name:'← Selected work'}).click();
  await page.waitForURL(url=>url.hash==='#work-melofi');
  await page.waitForFunction(()=>document.activeElement?.id==='open-melofi'&&window.portfolioReview.scene==='melofi');
  await route(page,'skills');
  const galleryOffset=()=>page.locator('.skills-reel').evaluate(reel=>new DOMMatrixReadOnly(getComputedStyle(reel).transform).m41);
  await seek(page,19,.02);
  const start=await galleryOffset();
  await seek(page,19,.98);
  const end=await galleryOffset();
  assert.ok(end<start);
  await page.getByRole('button',{name:'Python',exact:true}).focus();
  await page.waitForFunction(()=>{
    const button=document.activeElement;
    if(button?.dataset.tech!=='Python')return false;
    const plain=button.querySelector('span').getBoundingClientRect();
    const dots=button.querySelector('b').getBoundingClientRect();
    const view=button.closest('.skills-view').getBoundingClientRect();
    return Math.abs(dots.width-plain.width)<2&&plain.left>=view.left&&plain.right<=view.right;
  });
  await page.keyboard.press('Home');
  await page.waitForFunction(()=>scrollY===0);
  // Chromium can coalesce a second navigation key into an active native
  // PageDown animation. Check each keyboard action after its own scroll ends.
  await page.evaluate(()=>{
    window.pageDownEnded=false;
    function settled() {
      if(scrollY===0) return;
      window.pageDownEnded=true;
      document.removeEventListener('scrollend',settled);
    }
    document.addEventListener('scrollend',settled);
  });
  await page.keyboard.press('PageDown');
  await page.waitForFunction(()=>window.pageDownEnded&&window.portfolioReview.position>.35);
  await page.keyboard.press('End');
  await page.waitForFunction(()=>window.portfolioReview.scene==='r');
  await route(page,'contact');
  await page.getByRole('button',{name:'Copy email'}).click();
  await page.getByRole('status').getByText('Email copied.').waitFor();
});

await check('single artwork ownership, reversible handoff, drag, fling and idle scheduler',async()=>{
  await open(page,'#work');
  for(const progress of [.16,.37,.57,.78,.96,.78,.57,.37,.16]) {
    await seek(page,10,progress,150);
    const ownership=await page.evaluate(()=>{
      const work=document.querySelector('.work');
      const stage=document.querySelector('.stage-window').getBoundingClientRect();
      const title=work.querySelector('h2').getBoundingClientRect();
      const visible=[...work.querySelectorAll('.poster')].filter(img=>{
        const css=getComputedStyle(img);
        return img.getClientRects().length&&css.visibility==='visible'&&Number(css.opacity)>.01;
      });
      return {
        layered:work.parentElement.matches('.stage-window'),
        canvas:document.body.classList.contains('work-art-live'),
        copies:visible.length,links:work.querySelectorAll('.project-entry a').length,
        fits:title.top>=stage.top&&title.bottom<=stage.bottom,
      };
    });
    assert.deepEqual(ownership,{layered:true,canvas:true,copies:0,links:4,fits:true},'handoff '+progress);
  }
  await seek(page,10,.5,280);
  const first=capture?await page.screenshot():null;
  await seek(page,10,.84);
  await seek(page,10,.5);
  if(first) assert.ok(first.equals(await page.screenshot()),'midpoint renders differently after reversal');
  await page.evaluate(()=>scrollTo(0,0));
  await pause(page,190);
  const viewport=await page.evaluate(()=>[innerWidth,innerHeight,document.documentElement.clientWidth]);
  assert.ok(viewport[0]>viewport[2],'native scrollbar is not rendered in this browser configuration');
  const x=(viewport[0]+viewport[2])/2;
  const thumb=await page.evaluate(()=>{const gutter=innerWidth-document.documentElement.clientWidth;return gutter+(innerHeight-gutter*2)*innerHeight/document.documentElement.scrollHeight/2;});
  await page.mouse.move(x,thumb);
  await page.mouse.down();
  await page.mouse.move(x,viewport[1]*.62,{steps:15});
  await page.mouse.up();
  await pause(page,280);
  assert.ok((await getState(page)).position>3,'drag did not advance the native scroll rail');
  await page.mouse.wheel(0,15000);
  await pause(page,450);
  assert.equal((await getState(page)).chapter,'contact');
  await shot(page,'fast-fling');
  const awayFromSignature=await page.locator('.closing-mark').evaluate(mark=>{
    const box=mark.getBoundingClientRect(),stage=mark.closest('.stage-window').getBoundingClientRect();
    return [stage.right-40,Math.max(stage.top+8,box.top-165)];
  });
  await page.mouse.move(...awayFromSignature);
  await pause(page,120);
  assert.equal(await page.locator('body.canvas-r').count(),0);
  const name=await page.locator('.closing-mark').boundingBox();
  await page.mouse.move(name.x+name.width*.15,name.y+name.height*.5);
  await page.waitForFunction(()=>document.body.classList.contains('canvas-r'));
  await pause(page,1000);
  assert.equal(await page.evaluate(()=>window.portfolioReview.torch),true);
  const last=(await getState(page)).draws;
  await pause(page,360);
  assert.equal((await getState(page)).draws,last,'rendering should stop at rest');
  await shot(page,'idle-cursor');
  await page.mouse.move(...awayFromSignature);
  await page.waitForFunction(()=>!document.body.classList.contains('canvas-r'));
});

await check('wordmark collision settles and scroll does not create an impulse',async()=>{
  await open(page);
  await pause(page,1100);
  const word=await page.locator('.name').boundingBox();
  const x=word.x+word.width*.055,y=word.y+word.height*.46;
  await page.mouse.move(x-27,y);
  await page.waitForFunction(()=>window.portfolioReview.titleMotion);
  await pause(page,65);
  await page.mouse.move(x+10,y);
  await page.waitForFunction(()=>window.portfolioReview.titleMotion);
  await pause(page,930);
  assert.equal(await page.evaluate(()=>window.portfolioReview.titleMotion),false);
  await page.mouse.wheel(0,20);
  await pause(page,140);
  assert.equal(await page.evaluate(()=>window.portfolioReview.titleMotion),false);
});

await check('resize mid-morph, intermediate refresh and direct study/project URLs',async()=>{
  await open(page);
  assert.equal(await page.evaluate(()=>{
    const beat=window.portfolioReview.timeline.find(b=>b.kind==='wormhole');
    return +(beat.end-beat.start).toFixed(2);
  }),2.79);
  let firstBackground;
  for(const progress of [.28,.60,.28]){
    await seek(page,4,progress);
    await page.waitForFunction(()=>window.portfolioReview.wormhole&&Math.abs(window.portfolioReview.cameraLag)<.001);
    const background=await page.evaluate(()=>{
      const stage=getComputedStyle(document.querySelector('.stage'));
      return [stage.backgroundColor,stage.backgroundImage];
    });
    assert.equal(background[1],'none');
    if(!firstBackground) firstBackground=background[0];
    else if(progress>.5) assert.equal(background[0],'rgb(4, 4, 4)');
    else assert.equal(background[0],firstBackground);
  }
  for(const progress of [.44,.76,.34]){
    await seek(page,8,progress);
    await page.waitForFunction(()=>window.portfolioReview.collapse);
  }
  await open(page,'#work');
  await seek(page,10,.38);
  const before=(await getState(page)).position;
  await page.setViewportSize({width:1024,height:768});
  await pause(page,190);
  assert.ok(Math.abs((await getState(page)).position-before)<.04);
  await page.reload();
  await pause(page,350);
  assert.ok(Math.abs((await getState(page)).position-before)<.04);
  for(const id of [...projects.map(x=>'work-'+x),...studies.map(x=>'skill-'+x)]){
    await page.goto(review+'#'+id);
    await pause(page,135);
    await page.reload();
    if(id.startsWith('skill-')) {
      const name=legacySkills[studies.indexOf(id.slice(6))];
      await page.waitForFunction(name=>document.querySelector('[data-tech][aria-pressed="true"]')?.dataset.tech===name,name);
    } else await page.waitForFunction(id=>window.portfolioReview.scene===id.slice(5),id);
  }
  for(const id of projects){
    const response=await page.goto(root+'work/'+id+'/');
    assert.equal(response.status(),200);
    await page.getByRole('heading',{name:'Validation'}).waitFor();
  }
});

await check('mobile swipe and native vertical touch travel',async()=>{
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  watch(phone,'touch');
  try {
    await open(phone,'#work');
    const client=await phone.context().newCDPSession(phone);
    const move=async (x,y,dx,dy)=>{
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for(let i=1;i<=7;i++){
        await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/7,y:y+dy*i/7}]});
        await pause(phone,25);
      }
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await pause(phone,360);
    };
    const art=await phone.locator('.project-art').boundingBox();
    assert.ok(art.y+art.height<846);
    await move(Math.min(art.x+art.width-25,295),art.y+art.height*.4,-130,0);
    assert.equal((await getState(phone)).scene,'melofi');
    const before=(await getState(phone)).position;
    await move(277,714,0,-560);
    assert.ok((await getState(phone)).position>before+.23);
  } finally { await phone.close(); }
});

await page.close();
}

if(group==='all'||group==='fallback') for(const kind of ['no-js','reduced-motion','no-webgl','context-loss','slow-data']) await check('fallback '+kind,async()=>{
  const p=await browser.newPage({viewport:{width:1366,height:768},javaScriptEnabled:kind!=='no-js',reducedMotion:kind==='reduced-motion'?'reduce':'no-preference'});
  watch(p,kind);
  try {
    if(kind==='no-webgl') await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:get.apply(this,[type,...args]);};
    });
    if(kind==='slow-data') await p.route('**/*-tone.webp',r=>r.fulfill({status:503,body:'Intentional artwork source outage'}));
    await p.goto(review+'#work-melofi');
    await p.locator('#open-melofi').waitFor({state:'visible',timeout:6000});
    if(kind==='context-loss'){
      await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await p.waitForFunction(()=>window.portfolioReview.tier==='Static');
    }
    if(kind==='reduced-motion') {
      assert.ok(await p.locator('body.static').count());
      await p.locator('.motion-menu summary').click();
      await p.getByRole('button',{name:'Replay opening'}).click();
      await p.waitForFunction(()=>window.portfolioReview.scene==='name');
      assert.ok(await p.locator('body.timeline').count());
      await p.locator('.header [href="#work"]').click();
    }
    if(kind!=='no-js') await p.waitForFunction(()=>document.querySelector('#open-melofi').getBoundingClientRect().top>=0);
    await p.locator('#open-melofi').click();
    await p.waitForURL('**/work/melofi/');
  } finally { await p.close(); }
});

if(capture){
  report.gzipJs=0;
  for(const file of await readdir('dist/assets')) if(file.endsWith('.js')) report.gzipJs+=gzipSync(await readFile('dist/assets/'+file)).byteLength;
  await writeFile(captures+(group==='all'?'/results.json':`/results-${group}.json`),JSON.stringify(report,null,2)+'\n');
}
await browser.close();
const unexpected=report.errors.filter(item=>item.label!=='slow-data');
console.log(`${report.checks.length} checks passed, ${report.failures.length} failed, ${unexpected.length} unexpected browser errors`);
if(report.failures.length||unexpected.length) process.exitCode=1;
