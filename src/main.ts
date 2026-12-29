import { ArtCursor, artCursorMotion } from './art-cursor';
import { ProjectPreview } from './project-preview';
import { makeRenderer, TIERS, type Rect, type Projection, type Tier } from './renderer';
import { makeWordmark, skillsWordmark, wordmarkSpec, wordmarkSvg, type Wordmark } from './wordmark';
import { heroCursorRadius, heroParticles } from './hero-particles';
import { scatterSkills, skillDepth, skillDepths, skillDotImage, type SkillPlacement } from './skills-field';
import { skyline } from './skyline';
import { ChapterFrame, ChapterPlate, chapterMotion } from './chapter-motion';
import { ParticlePointer, PointerSpring, SurfacePointer } from './pointer-spring';
import {
  aboutEntrance, beatAt, blackHoleEntrance, chapterOf, cinematicDamping, cinematicPacing, cinematicProgress, clamp, ease, fragment, mix, projectIndex, projects, ramp, stop,
  sizeSkillTravel, skillsEntrance, skillsExit, skillTravel, spaceEntrance, studies, studyIndex, timeline, travel, workEntrance, type Chapter, type Scene,
} from './timeline';

const body=document.body;
const query=<T extends HTMLElement=HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const all=<T extends HTMLElement=HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const canvas=query<HTMLCanvasElement>('.field');
const stage=query('.stage');
const windowEl=query('.stage-window');
const artCursor=new ArtCursor(body);
const chapters=all<HTMLElement>('.chapter');
const nav=all<HTMLAnchorElement>('.header nav a');
const navBounds=nav.map(()=>[0,0]);
let underlineTimer=0;
const brand=query<HTMLImageElement>('.home-mark img');
const travelMark=query<HTMLImageElement>('.travel-mark');
const ridge=query<HTMLImageElement>('.mountain img');
const name=query('.name');
const nameImage=query<HTMLImageElement>('.name img');
const about=query('.about');
const map=query('.map');
const place=query('.place');
const closing=query('.closing-mark');
const sections=new Map(chapters.map(section=>[section.id,section]));
const hud=query('.hud');
const next=query<HTMLAnchorElement>('#next-chapter');
const observation=query<HTMLImageElement>('.observation img');
const observationStory=query('.story.observation');
const creationStory=query('.story.creation');
const blackHoleStill=query<HTMLImageElement>('.creation img');
const work=query('.work');
const projectEntries=all<HTMLElement>('.project-entry');
const projectArt=query('.project-art');
const projectIndexEl=query('.project-index');
const projectDescriptions=all<HTMLElement>('.project-descriptions p');
const projectPosters=all<HTMLImageElement>('.project-art img');
const projectPreview=new ProjectPreview();
const projectTitles=all<HTMLElement>('.project-title');
const caseLinks=all<HTMLAnchorElement>('[data-case]');
const skillAnchors=all<HTMLElement>('[data-study]');
const techButtons=all<HTMLButtonElement>('[data-tech]');
const skills=query('.skills');
const skillView=query('.skills-view');
const skillReel=query('.skills-reel');
const skillHeadline=query('#skills-title');
const typeMetrics=document.createElement('canvas').getContext('2d');
const themeMeta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const skillWords=all<HTMLElement>('.skill-word');
const skillPrints=all<HTMLImageElement>('.skill-print');
const headingGrid=skillsWordmark();
skillHeadline.classList.add('has-dot-heading');
skillHeadline.style.setProperty('--skills-title-ratio',String(headingGrid.aspect));
skillHeadline.style.setProperty('--skills-dot-heading',`url('data:image/svg+xml,${encodeURIComponent(wordmarkSvg(headingGrid,'#F4F4F0'))}')`);
const legacySkills=['Python','Linux','React','NumPy'];
const quality=query<HTMLSelectElement>('#quality');
const status=query('#motion-status');
const motion=query<HTMLDetailsElement>('.motion-menu');
const chapterIds: Chapter[]=['top','about','work','skills','contact'];
const narrow=matchMedia('(max-width: 850px)');
const fits=matchMedia('(min-width: 320px) and (min-height: 540px)');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const hover=matchMedia('(hover: hover) and (pointer: fine)');
const entry=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
const baseTier=(): Tier=>narrow.matches?1:2;

type MutableRect=[number,number,number,number];
const rectangle=(): MutableRect=>[0,0,1,1];
const rects={mountain:rectangle(),map:rectangle(),poster:rectangle(),closing:rectangle(),brand:rectangle(),observation:rectangle(),blackHole:rectangle(),skillsTitle:rectangle()};
const horizon=rectangle();
const skillParticleRect=rectangle();
const flyingRidge=rectangle();
const approachingPlanet=rectangle();
const word=rectangle();
const oldWord=rectangle();
const moon: [number,number,number]=[0,0,0];
const chapterFrame=new ChapterFrame();
let mapEntered=0;
const projection: Projection={from:'',to:'',a:rects.mountain,b:rects.mountain,progress:0,dark:false,time:0,sun:false,sunOpacity:0,moon};
const places=new Map<string,number>();
const targets=new Map<string,{ element: HTMLElement; anchor: HTMLElement }>();
const rail=document.createElement('div');
rail.className='scroll-stops';
rail.setAttribute('aria-hidden','true');
stage.after(rail);
for(const element of [...chapters,...projectEntries,...skillAnchors]) {
  const anchor=document.createElement('span');
  element.dataset.route=element.id;
  targets.set(element.id,{element,anchor});
  rail.append(anchor);
}
const assetUrls=new Map<string,HTMLImageElement>();
for(const [i,id] of projects.entries()) assetUrls.set(id,projectPosters[i]);
assetUrls.set('mountain',ridge);
assetUrls.set('kerala',query('.map>img'));
assetUrls.set('observation',observation);
const review=import.meta.env.DEV || location.search.includes('review=1')?{
  frames:[] as number[],tiers:[] as string[],longTasks:[] as number[],draws:0,
  position:0,progress:0,cameraProgress:0,cameraLag:0,starTravel:0,starTrail:0,starVisibility:0,skillsWarp:0,stage:0,beat:'',scene:'',from:'',to:'',tier:'Static',
  edge:0,unit:0, timeline,assetReady:0,cinema:false,collapse:false,torch:false,wormhole:false,titleMotion:false,heroGrid:undefined as {columns:number;rows:number;capRows:number;stroke:number;count:number;stacked:boolean;pitch:number} | undefined,
}:undefined;
if(review) {
  Object.defineProperty(window,'portfolioReview',{value:review});
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver(entries=>{
      for(const task of entries.getEntries()) if(review.longTasks.length<200) review.longTasks.push(task.duration);
    }).observe({type:'longtask'});
  }
}

let engine: ReturnType<typeof makeRenderer> | undefined;
let failed=false, staged=false, tier:Tier=0, autoTier=baseTier();
const introLength=heroParticles.entrance.duration;
const wordSlots=['intro-a','intro-b'] as const;
let wordmark=makeWordmark(wordmarkSpec(innerWidth,innerHeight));
let wordSlot=0;
let priorWordmark:{mark:Wordmark; slot:number; time:number} | undefined;
let fallbackWordmark='';
let introStart=-1, introDone=false, resolveStart=-1, resolveFrom=0, lastAmbient=0;
let ambientInterval=32, ambientTimer=0;
let selectedTech: HTMLButtonElement | undefined;
let hoveredTech: HTMLButtonElement | undefined, focusedTech: HTMLButtonElement | undefined;
let previewTech: HTMLButtonElement | undefined, previewPrint: HTMLImageElement | undefined;
let skillPlaces: SkillPlacement[]=[];
let localInkX=0, localInkY=0, inkQuiet=0;
const skillInkKeys=new WeakMap<HTMLButtonElement,string>();
let skillOffset=0, skillOverflow=0, skillMovingEnd=skillTravel.end;
let choice='Auto', unit=innerHeight, width=innerWidth, height=innerHeight, top=0, gutter=0;
let staticSpaceStart=Infinity;
let position=0, lastY=-1, raf=0, dirty=true, resize=true, resizeTo: number | undefined;
let currentChapter: Chapter | undefined, activeRoute='top', activeProject=-1;
let hoveredProject=-1, focusedProject=-1;
let restoreAnchor: {id:string;position:number} | undefined;
let scrollUnsettled=false;
let artClock=0, artFrame=0;
let cameraPosition=0, cameraReset=true, scrollDirection=0, scrollSpeed=0;
let returnFocus: string | undefined;
const hoverSpring=new PointerSpring();
const titleSpring=new SurfacePointer();
const particlePointer=new ParticlePointer();
let pointerX=NaN, pointerY=NaN, torchActive=false;
let lastActive=0, intervalStart=0, samples=0, slow=0, stalled=0, badWindows=0, tierTime=0;
let pointWindow=-1, canvasDirty=false, effectsReduced=false;
let prewarmedGeometry: typeof engine;
const warmed=new Set<string>();
const css=new Map<string,string>();
const shellProperties=new Set([
  '--travel','--brand','--chrome-reveal','--opening-arrow','--nav-x','--nav-width','--nav-line','--nav-dots',
  '--flight-background','--flight-ink','--moon-x','--moon-y',
]);
function style(name: string,value: string) {
  if(css.get(name)===value) return;
  css.set(name,value);
  (shellProperties.has(name)?body:windowEl).style.setProperty(name,value);
}
function setChrome(dark:boolean) {
  body.classList.toggle('header-dark',dark);
  body.classList.toggle('footer-dark',dark);
  const color=dark?'#0C0C0C':'#F7F7F3';
  if(themeMeta&&themeMeta.content!==color) themeMeta.content=color;
}
function saved(key: string,value?: string) {
  try {
    if(value!==undefined) sessionStorage.setItem(key,value);
    return sessionStorage.getItem(key);
  } catch { return null; }
}
function schedule(invalidate=true) {
  dirty ||= invalidate;
  if(ambientTimer){clearTimeout(ambientTimer);ambientTimer=0;}
  if(!raf && !document.hidden) raf=requestAnimationFrame(frame);
}
function scheduleAmbient(now:number) {
  if(raf||ambientTimer||!lastAmbient||document.hidden) return;
  ambientTimer=window.setTimeout(()=>{
    ambientTimer=0;
    schedule();
  },Math.max(1,lastAmbient+ambientInterval-now));
}
function setTorch(active:boolean) {
  if(torchActive===active) return;
  torchActive=active;
  schedule();
}
function hideCursor() {
  artCursor.hide();
  setTorch(false);
  windowEl.classList.remove('art-cursor-active');
}
function jumpScroll(y: number) {
  cameraReset=true;
  window.scrollTo({top:y,behavior:'instant'});
}
function fitRect(target: MutableRect,node: HTMLElement, origin: DOMRect) {
  const r=node.getBoundingClientRect();
  target[0]=r.left-origin.left; target[1]=r.top-origin.top; target[2]=r.width; target[3]=r.height;
}
function contain(rect: MutableRect,aspect: number) {
  const width=Math.min(rect[2],rect[3]*aspect);
  const height=width/aspect;
  rect[0]+=(rect[2]-width)/2;
  rect[1]+=(rect[3]-height)/2;
  rect[2]=width;
  rect[3]=height;
}
function measureProjectTitles() {
  const scales=projectTitles.map(title=>{
    const regular=title.firstElementChild as HTMLElement;
    const dots=title.lastElementChild as HTMLElement;
    return regular.offsetWidth/Math.max(1,dots.offsetWidth);
  });
  projectTitles.forEach((title,i)=>title.style.setProperty('--pixel-scale',String(scales[i])));
}
function underline(chapter:Chapter,travel=false){
  const bounds=navBounds[chapterIds.indexOf(chapter)-1];
  if(bounds){
    style('--nav-x',bounds[0]+'px');
    style('--nav-width',bounds[1]+'px');
  }
  const dotted=Boolean(bounds&&travel&&!reduce.matches);
  style('--nav-line',bounds&&!dotted?'1':'0');
  style('--nav-dots',dotted?'1':'0');
  if(underlineTimer) clearTimeout(underlineTimer);
  if(dotted) underlineTimer=window.setTimeout(()=>underline(chapter),270);
}
function measureWordmark(w:number,h:number) {
  const spec=wordmarkSpec(w,h);
  const changed=spec.key!==wordmark.key;
  if(changed){
    const now=performance.now();
    const canBlend=staged&&!reduce.matches&&name.style.visibility!=='hidden'&&engine?.ready(wordSlots[wordSlot]);
    if(canBlend){
      // Keep the dominant buffer when several resize events arrive together.
      if(!priorWordmark||now-priorWordmark.time>=heroParticles.grid.resizeBlend*500){
        priorWordmark={mark:wordmark,slot:wordSlot,time:now};
        wordSlot=1-wordSlot;
      }
    }else priorWordmark=undefined;
    wordmark=makeWordmark(spec);
  }
  if(engine&&!reduce.matches){
    const id=wordSlots[wordSlot];
    if(changed||!engine.ready(id)) engine.setLettering(id,wordmark.points);
  }else if(fallbackWordmark!==wordmark.key){
    fallbackWordmark=wordmark.key;
    name.querySelector('source')?.remove();
    nameImage.width=wordmark.columns;
    nameImage.height=wordmark.rows;
    nameImage.src='data:image/svg+xml,'+encodeURIComponent(wordmarkSvg(wordmark));
  }
  style('--hero-aspect',String(wordmark.aspect));
}

function measure() {
  resize=false;
  measureProjectTitles();
  if(staged) {
    nav.forEach((link,i)=>{navBounds[i][0]=link.offsetLeft;navBounds[i][1]=link.offsetWidth;});
    if(currentChapter) underline(currentChapter);
    const previousAt=resizeTo??scrollY/unit;
    const previousEnd=skillTravel.end;
    const previousMovingEnd=skillMovingEnd;
    const rect=windowEl.getBoundingClientRect();
    unit=stage.clientHeight;
    width=Math.max(1,windowEl.clientWidth);
    height=Math.max(1,windowEl.clientHeight);
    measureWordmark(width,height);
    top=windowEl.offsetTop;
    gutter=brand.getBoundingClientRect().left-rect.left;
    measureSkills();
    skillMovingEnd=skillTravel.start+skillOverflow/((narrow.matches?1.48:1.70)*unit);
    sizeSkillTravel(skillMovingEnd-skillTravel.start+.18);
    if(previousAt>=skillTravel.start&&Math.abs(previousMovingEnd-skillMovingEnd)>.0001){
      if(previousAt<=previousMovingEnd){
        const fraction=clamp((previousAt-skillTravel.start)/Math.max(.001,previousMovingEnd-skillTravel.start));
        resizeTo=mix(skillTravel.start,skillMovingEnd,fraction);
      }else if(previousAt<previousEnd){
        resizeTo=skillMovingEnd+(previousAt-previousMovingEnd);
      }else{
        resizeTo=previousAt+skillTravel.end-previousEnd;
      }
      if(restoreAnchor) restoreAnchor.position=resizeTo;
    }
    style('--travel',`${Math.round(unit*travel)}px`);
    for(const [id,{anchor}] of targets) {
      const at=restoreAnchor?.id===id?restoreAnchor.position:stop(id)??0;
      anchor.style.top=`${Math.round(at*unit)}px`;
    }
    fitRect(rects.mountain,ridge.parentElement!,rect);
    // The opening art is positioned from its real bottom edge, even before fonts load.
    if(!rects.mountain[3]) rects.mountain[3]=rects.mountain[2]*720/1280;
    // Test the full lunar footprint against the same responsive crop the renderer uses.
    const [ridgeX,ridgeY,ridgeWidth,ridgeHeight]=rects.mountain;
    const radius=Math.min(width,height)*(width<850?.096:.094);
    const x=width*(width<850?.65:.688);
    let y=height*(width<850?.62:.33);
    for(let i=-8;i<=8;i++){
      const offset=i*radius/8;
      const column=Math.round(clamp((x+offset-ridgeX)/ridgeWidth)*(skyline.length-1));
      const above=ridgeY+ridgeHeight*skyline[column]-Math.sqrt(Math.max(0,radius**2-offset**2));
      y=Math.min(y,above-(width<850?25:33));
    }
    moon[0]=x;moon[1]=Math.max(radius+16,y);moon[2]=radius;
    style('--moon-x',`${moon[0]}px`);
    style('--moon-y',`${moon[1]}px`);
    style('--moon-size',`${radius*2}px`);
    fitRect(rects.map,map,rect);
    fitRect(rects.poster,projectArt,rect);
    contain(rects.poster,16/9);
    fitRect(rects.closing,closing,rect);
    fitRect(rects.brand,brand,query('.header').getBoundingClientRect());
    // The planet's layout box stays fixed while its paint transform is animated.
    rects.observation[0]=observation.offsetLeft;
    rects.observation[1]=observation.offsetTop;
    rects.observation[2]=observation.offsetWidth;
    rects.observation[3]=observation.offsetHeight;
    fitRect(rects.blackHole,blackHoleStill,rect);
    engine?.resize(width,height,tier);
    if(resizeTo!==undefined) {
      jumpScroll(resizeTo*unit);
      resizeTo=undefined;
    }
  } else {
    measureWordmark(innerWidth,innerHeight);
    places.clear();
    staticSpaceStart=observationStory.getBoundingClientRect().top+scrollY;
    for(const element of [...chapters,...projectEntries,...skillAnchors]) places.set(element.id,element.getBoundingClientRect().top+scrollY);
    measureSkills();
  }
}
function prepareSkillInk(button:HTMLButtonElement) {
  const label=button.firstElementChild as HTMLElement;
  const dotted=button.lastElementChild as HTMLElement;
  const style=getComputedStyle(label);
  const w=label.offsetWidth,h=label.offsetHeight,x=label.offsetLeft,y=label.offsetTop;
  const font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const key=`${w}/${h}/${x}/${y}/${font}`;
  if(skillInkKeys.get(button)===key) return;
  const image=skillDotImage(button.dataset.tech??'',w,h,font,style.letterSpacing,parseFloat(style.fontSize));
  if(!image) return;
  skillInkKeys.set(button,key);
  dotted.classList.add('has-dot-mask');
  dotted.style.setProperty('--skill-mask',`url('data:image/svg+xml,${encodeURIComponent(image)}')`);
  dotted.style.setProperty('--skill-mask-x',x+'px');
  dotted.style.setProperty('--skill-mask-y',y+'px');
  dotted.style.setProperty('--skill-mask-w',w+'px');
  dotted.style.setProperty('--skill-mask-h',h+'px');
}
function measureSkills() {
  const w=staged?width:skillView.clientWidth;
  const h=staged?height:innerHeight;
  const maxSize=Math.min(117,w*(w<640?.135:.093),h*.184);
  const headingWidth=Math.min(w*(w<640?.88:.86),maxSize*1.65*headingGrid.aspect);
  const headingHeight=headingWidth/headingGrid.aspect;
  const heading={x:w*(w<640?.07:.09),y:h*.19,width:headingWidth,height:headingHeight,speed:1};
  rects.skillsTitle[0]=heading.x;rects.skillsTitle[1]=heading.y;
  rects.skillsTitle[2]=heading.width;rects.skillsTitle[3]=heading.height;
  skillReel.style.setProperty('--skills-title-width',headingWidth+'px');
  skillReel.style.setProperty('--skills-title-x',heading.x+'px');
  skillReel.style.setProperty('--skills-title-y',heading.y+'px');
  const depths=skillWords.map((word,i)=>{
    const depth=skillDepths[skillDepth(i)];
    const weight=Math.min(900,depth.weight+(i%4)*10);
    let size=Math.max(22,maxSize*depth.size*(.83+(i*17%9)*.020));
    if(typeMetrics){
      typeMetrics.font=`${weight} ${size}px "Big Shoulders Skills"`;
      const length=typeMetrics.measureText(techButtons[i].dataset.tech??'').width;
      if(length>w*.78) size*=w*.78/length;
    }
    word.style.setProperty('--skill-size',size+'px');
    word.style.setProperty('--skill-weight',String(weight));
    word.style.setProperty('--skill-ink',depth.ink);
    word.style.setProperty('--skill-speed',String(staged&&!reduce.matches?depth.speed:1));
    return depth;
  });
  const dimensions=techButtons.map((button,i)=>{
    const label=button.firstElementChild as HTMLElement;
    const pixels=button.lastElementChild as HTMLElement;
    return {width:button.offsetWidth,height:button.offsetHeight,speed:reduce.matches?1:depths[i].speed,
      ratio:pixels.offsetWidth?label.offsetWidth/pixels.offsetWidth:1};
  });
  for(const [i,button] of techButtons.entries()) button.style.setProperty('--pixel-scale',String(dimensions[i].ratio));
  if(previewTech) prepareSkillInk(previewTech);
  if(!staged) return;
  const field=scatterSkills(w,h,heading,dimensions);
  skillPlaces=field.locations;
  skillOverflow=field.travel;
  const farRight=Math.max(w,...skillPlaces.map(place=>place.x+place.width+w*.08));
  skillReel.style.setProperty('--skills-track-width',farRight+'px');
  for(const [i,word] of skillWords.entries()){
    word.style.setProperty('--skill-x',skillPlaces[i].x+'px');
    word.style.setProperty('--skill-y',skillPlaces[i].y+'px');
  }
  updateSkillPrint(skillOffset);
}
function updateSkillPrint(distance:number) {
  if(!previewTech||!previewPrint||!staged) return;
  const place=skillPlaces[techButtons.indexOf(previewTech)];
  if(!place) return;
  const left=place.x-distance*place.speed;
  const visible=reduce.matches||left<width&&left+place.width>0;
  skillReel.classList.toggle('has-skill-preview',visible);
  previewPrint.classList.toggle('is-live',visible);
  previewPrint.style.setProperty('--skill-art-x',place.x+place.width*.53+distance*(1-place.speed)+'px');
  previewPrint.style.setProperty('--skill-art-y',place.y+place.height*.52+'px');
}
function positionSkills(distance:number) {
  if(distance===skillOffset||reduce.matches) return;
  skillOffset=distance;
  skillReel.style.setProperty('--skills-x',-distance+'px');
  skillReel.style.setProperty('--skills-distance',distance+'px');
  updateSkillPrint(distance);
}
function installTier(value: Tier) {
  if(value===tier) return;
  tier=value;
  tierTime=performance.now();
  intervalStart=0;
  samples=slow=stalled=badWindows=0;
  if(review) {
    review.tier=TIERS[tier];
    review.tiers.push(TIERS[tier]);
  }
  engine?.resize(width,height,tier);
  canvasDirty=true;
  schedule();
}
function preferred() {
  const explicit=TIERS.indexOf(choice as typeof TIERS[number]);
  return explicit<0?autoTier:explicit as Tier;
}
function updateStatus() {
  status.textContent=engine?`Active: ${TIERS[tier]}`:staged?'Active: Still artwork':'Active: Static layout';
  if(review && !engine) review.tier='Static';
}
function setLayout() {
  const old=staged;
  staged=fits.matches && choice!=='Static' && !(choice==='Auto'&&reduce.matches);
  body.classList.toggle('timeline',staged);
  body.classList.toggle('static',!staged);
  if(old!==staged) {
    for(const [id,{element,anchor}] of targets) {
      anchor.id=staged?id:'';
      element.id=staged?'scene-'+id:id;
    }
    for(const section of chapters) {
      section.inert=false;
      section.classList.remove('is-live','beat-visible');
    }
    if(!staged) {
      body.classList.remove('canvas-art','canvas-name','canvas-r','stage-dark','work-art-live','closing-curtain','monogram-travelling','wormhole','flight-dark','opening-reveal','about-pending','about-release','work-handoff','skills-entering','skills-exiting','skills-particles');
      travelMark.classList.remove('is-live');
      style('--brand','1');
      name.style.visibility='';
    }
    currentChapter=undefined;
    activeProject=-1;
    pointWindow=-1;
  }
  const requested=preferred();
  if(!staged || failed || !requested) {
    engine?.dispose();
    engine=undefined;
    tier=0;
    canvas.hidden=true;
    lastAmbient=0;
    hideCursor();
    resetPointer();
  } else {
    if(!engine) {
      try {
        const renderer=makeRenderer(canvas);
        engine=renderer;
        renderer.setEffectsReduced(effectsReduced);
        pointWindow=-1;
        warm('mountain');
      } catch(error) { failed=true;if(review) console.warn('Particle renderer unavailable',error); }
    }
    if(engine) {
      canvas.hidden=false;
      installTier(requested);
    }
  }
  updateStatus();
  resize=true;
}
function trimEffects(value:boolean) {
  effectsReduced=value;
  engine?.setEffectsReduced(value);
}
function record(now: number,moving: boolean) {
  if(!moving) {lastActive=0;return;}
  const prior=lastActive;
  const interval=now-prior;
  lastActive=now;
  if(!intervalStart || prior && interval>400) {
    intervalStart=now;
    samples=slow=stalled=0;
    return;
  }
  if(!prior) return;
  if(review && review.frames.length<24000) review.frames.push(interval);
  samples++;
  if(interval>25) slow++;
  if(interval>100) stalled++;
  if(!engine || choice!=='Auto') return;
  if(now-intervalStart>=1600) {
    badWindows=samples>=18 && slow/samples>.16?badWindows+1:0;
    intervalStart=now;
    samples=slow=0;
  }
  if(now-tierTime>1800 && (badWindows>=2 || stalled>=2)) {
    if(!effectsReduced){
      trimEffects(true);
      badWindows=stalled=0;
      tierTime=now;
      return;
    }
    if(tier<=1) return;
    autoTier=1;
    installTier(1);
    updateStatus();
  }
}
function warm(id: string) {
  if(!id) return;
  const img=assetUrls.get(id);
  if(img && !warmed.has(id)){
    warmed.add(id);
    img.loading='eager';
  }
  const renderer=engine;
  const alternate=projectIndex(id as Scene)>=0?id+(id==='auranr'?'':'-index')+'-tone.webp':undefined;
  void renderer?.load(id,alternate,img)?.then(()=>{
    if(engine===renderer) schedule();
  });
}
function art(scene: Scene) {
  if(scene==='ridge'||scene==='terrain') return 'mountain';
  if(scene==='ripple'||scene==='name'||scene==='r'||scene==='creation') return '';
  if(studyIndex(scene)>=0) return '';
  return scene;
}
function artRect(id: string): Rect {
  if(id==='mountain') return rects.mountain;
  if(id==='observation') return rects.observation;
  if(id==='kerala') return rects.map;
  return rects.poster;
}
function preload(beat: ReturnType<typeof beatAt>) {
  const i=timeline.indexOf(beat);
  if(pointWindow===i) return;
  pointWindow=i;
  if(i>0&&i<=timeline.indexOf(workEntrance)) {
    const renderer=engine;
    void renderer?.loadCinema(tier===1)?.then(()=>{if(engine===renderer) schedule();});
  }
  if(engine&&!reduce.matches&&i>=3&&i<=timeline.indexOf(workEntrance)&&prewarmedGeometry!==engine){
    const renderer=engine;
    prewarmedGeometry=renderer;
    const prepare=()=>{
      if(renderer!==engine) return;
      renderer.prepareChapters();
      schedule();
    };
    if('requestIdleCallback' in window) window.requestIdleCallback(prepare,{timeout:240});
    else setTimeout(prepare,30);
  }
  for(const offset of [0,1,-1,2]){
    const sample=timeline[i+offset];
    if(!sample) continue;
    warm(art(sample.from));
    warm(art(sample.to));
  }
  if(!reduce.matches&&(sampleSkills(beat.from)||sampleSkills(beat.to))) {
    const renderer=engine;
    void renderer?.loadSkills(tier===1)?.then(()=>{if(engine===renderer) schedule();});
  }
  if(!reduce.matches&&(chapterOf(beat.from)==='about'||chapterOf(beat.to)==='about'||beat.from==='auranr'||beat.to==='auranr')){
    const renderer=engine;
    void renderer?.load('auranr-device','auranr-device.webp')?.then(()=>{if(engine===renderer) schedule();});
  }
  if(!reduce.matches&&(chapterOf(beat.from)==='work'||chapterOf(beat.to)==='work'||beat===aboutEntrance)){
    const renderer=engine;
    void renderer?.loadProjects()?.then(()=>{if(engine===renderer) schedule();});
  }
  if(chapterOf(beat.to)==='contact'){
    const renderer=engine;
    void renderer?.load('name-desktop','geist-name.svg')?.then(()=>{if(engine===renderer) schedule();});
  }
}

function sampleSkills(scene: Scene) {
  return scene==='portfolio'||chapterOf(scene)==='skills';
}

function showChapter(chapter: Chapter) {
  if(chapter===currentChapter) return;
  if(currentChapter==='contact'||chapter==='contact') resetPointer();
  if(chapter!=='work'){
    hoveredProject=-1;
    focusedProject=-1;
  }
  underline(chapter,Boolean(currentChapter&&currentChapter!=='top'));
  currentChapter=chapter;
  const i=chapterIds.indexOf(chapter);
  for(const [j,section] of chapters.entries()) {
    section.classList.toggle('is-live',staged && i===j);
    section.inert=staged && i!==j;
  }
  for(const [j,link] of nav.entries()) {
    if(j===i-1) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  next.hidden=chapter!=='top';
}
function showProject(project: number) {
  if(project<0||project===activeProject) return;
  activeProject=project;
  for(let i=0;i<caseLinks.length;i++){
    projectDescriptions[i].hidden=i!==project;
    projectPosters[i].hidden=i!==project;
    if(i===project) caseLinks[i].setAttribute('aria-current','true');
    else caseLinks[i].removeAttribute('aria-current');
  }
}
function refreshSkillPreview() {
  const button=hoveredTech??focusedTech??selectedTech;
  if(button) prepareSkillInk(button);
  if(button===previewTech) return;
  previewTech?.parentElement?.classList.remove('is-preview');
  previewPrint?.classList.remove('is-live');
  previewTech=button;
  previewPrint=button?skillPrints[Number(button.dataset.print)]:undefined;
  button?.parentElement?.classList.add('is-preview');
  previewPrint?.classList.add('is-live');
  skillReel.classList.toggle('has-skill-preview',Boolean(button));
  updateSkillPrint(skillOffset);
}
function selectTechnology(button?: HTMLButtonElement) {
  if(selectedTech){
    selectedTech.classList.remove('is-selected');
    selectedTech.setAttribute('aria-pressed','false');
  }
  selectedTech=button;
  if(button){
    button.classList.add('is-selected');
    button.setAttribute('aria-pressed','true');
  }
  refreshSkillPreview();
}
function revealTechnology(button: HTMLButtonElement) {
  if(!staged) return;
  const view=skillView.getBoundingClientRect();
  const word=button.getBoundingClientRect();
  if(word.left>=view.left&&word.right<=view.right) return;
  const gap=(word.left+word.right-view.left-view.right)/2;
  if(reduce.matches) {
    skillView.scrollLeft+=gap;
  }else if(skillOverflow>0){
    const place=skillPlaces[techButtons.indexOf(button)];
    if(!place) return;
    const amount=clamp((place.x+place.width*.5-view.width*.5)/(place.speed*skillOverflow));
    jumpScroll(mix(skillTravel.start,skillMovingEnd,amount)*unit);
    drawNow();
  }
}
function darkScene(scene:Scene){
  return scene==='observation'||scene==='creation'||chapterOf(scene)!=='top';
}

function placeWord(rect:MutableRect,mark:Wordmark,move:number) {
  const {aspect,stacked}=mark;
  const {widthFraction,heightFraction}=heroParticles.grid;
  const initial=Math.min(width*widthFraction,height*aspect*heightFraction);
  const landed=Math.min(width*(stacked?.57:.45),height*aspect*.36);
  rect[2]=mix(initial,landed,move);
  rect[3]=rect[2]/aspect;
  rect[0]=mix((width-initial)*.5,gutter,move);
  rect[1]=mix((height-initial/aspect)*.48+(stacked?19:24),height*(stacked?.13:.18),move);
  return initial;
}

function setWord(move:number, blend:number) {
  const initial=placeWord(word,wordmark,move);
  const [inset]=wordmark.ink;
  let textX=word[0]+word[2]*inset;
  let greetingY=word[1];
  let descriptorY=word[1]+word[3];
  if(priorWordmark&&blend<1){
    const old=priorWordmark.mark;
    placeWord(oldWord,old,move);
    textX=mix(oldWord[0]+oldWord[2]*old.ink[0],textX,blend);
    greetingY=mix(oldWord[1],greetingY,blend);
    descriptorY=mix(oldWord[1]+oldWord[3],descriptorY,blend);
  }
  style('--word-width',`${initial}px`);
  style('--word-x',`${word[0]}px`);
  style('--greeting-x',`${textX}px`);
  style('--greeting-y',`${greetingY}px`);
  style('--word-y',`${word[1]}px`);
  style('--word-scale',String(word[2]/initial));
  style('--intro-top',`${descriptorY+(wordmark.stacked?17:23)}px`);
  if(review){
    const {columns,rows,capRows,stroke,stacked}=wordmark;
    review.heroGrid={columns,rows,capRows,stroke,stacked,count:wordmark.points.length/3,pitch:word[2]/columns};
  }
}

function approachRect(target:MutableRect, original:Rect, scale:number, x:number, y:number, focusX:number, focusY:number) {
  target[0]=x+(original[0]-focusX)*scale;
  target[1]=y+(original[1]-focusY)*scale;
  target[2]=original[2]*scale;
  target[3]=original[3]*scale;
}

function renderWormhole(p:number, renderer:typeof engine) {
  const travelInSpace=Boolean(renderer&&!reduce.matches);
  const darkening=travelInSpace?ramp(p,.20,.44):ramp(p,.10,.65);
  const exit=ramp(p,.62,1);
  const shade=mix(247,mix(4,12,exit),darkening);
  style('--flight-background',`rgb(${shade} ${shade} ${mix(243,mix(4,12,exit),darkening)})`);
  style('--flight-ink',shade<118?'var(--white)':'var(--ink)');
  body.classList.toggle('flight-dark',shade<118);

  const ridgeOpacity=1-ramp(p,travelInSpace?.16:.10,travelInSpace?.39:.59);
  const planetOpacity=travelInSpace?ramp(p,.65,.96):ramp(p,.54,.95);
  const approach=travelInSpace?ramp(p,0,.40):0;
  const ridgeZoom=1+.63*approach;
  const focalX=mix(moon[0],width*.50,approach);
  const focalY=mix(moon[1],height*.46,approach);
  approachRect(flyingRidge,rects.mountain,ridgeZoom,focalX,focalY,moon[0],moon[1]);
  const planet=rects.observation;
  const arrival=travelInSpace?ramp(p,.64,1):1;
  const planetZoom=mix(.24,1,arrival);
  const planetX=planet[0]+planet[2]*.51;
  const planetY=planet[1]+planet[3]*.49;
  approachRect(approachingPlanet,planet,planetZoom,mix(width*.5,planetX,arrival),
    mix(height*.46,planetY,arrival),planetX,planetY);

  const gpuRidge=Boolean(renderer?.ready('mountain'));
  const gpuPlanet=Boolean(renderer?.ready('observation'));
  style('--flight-ridge',String(gpuRidge?0:ridgeOpacity));
  style('--flight-planet',String(gpuPlanet?0:planetOpacity));
  style('--flight-sun',String(travelInSpace?0:1-ramp(p,.14,.48)));
  if(!gpuRidge) style('--flight-ridge-transform',`translate(${flyingRidge[0]-rects.mountain[0]}px,${flyingRidge[1]-rects.mountain[1]}px) scale(${ridgeZoom})`);
  if(!gpuPlanet) style('--flight-planet-transform',`translate(${approachingPlanet[0]-planet[0]}px,${approachingPlanet[1]-planet[1]}px) scale(${planetZoom})`);
  if(!renderer) return;

  projection.progress=0;
  projection.transparent=true;
  projection.landscape=undefined;
  projection.release=undefined;
  projection.pitch=undefined;
  projection.pointer=undefined;
  projection.projectHover=false;
  projection.projectMotion=undefined;
  projection.ambient=false;
  projection.time=0;
  projection.dark=false;
  projection.parallax=approach;
  projection.opacity=ridgeOpacity;
  projection.sun=false;
  projection.from=projection.to=gpuRidge?'mountain':'';
  projection.a=projection.b=flyingRidge;
  if(ridgeOpacity>0) renderer.art(projection);

  if(travelInSpace&&p<.86){
    const camera=-1.8+3.5*ramp(p,.18,.47)+22*ramp(p,.36,.82);
    renderer.space(moon,p,camera,darkening,1-ramp(p,.62,.86));
  }

  if(planetOpacity>0){
    projection.from=projection.to=gpuPlanet?'observation':'';
    projection.a=projection.b=approachingPlanet;
    projection.dark=true;
    projection.sun=false;
    projection.opacity=planetOpacity;
    renderer.art(projection);
  }
}

function renderStage(now: number,y: number) {
  position=Math.max(0,Math.min(travel,y/unit));
  const beat=beatAt(reduce.matches?position:cameraPosition);
  const raw=clamp((position-beat.start)/(beat.end-beat.start));
  const p=reduce.matches?raw:cinematicProgress(beat,cameraPosition);
  const phase=ease(p);
  const scene=raw<.5?beat.from:beat.to;
  const handoff=beat===workEntrance;
  const aboutRelease=beat===aboutEntrance;
  const orbitFold=beat===blackHoleEntrance;
  const holeHold=beat.kind==='hold'&&scene==='creation';
  const holeScene=orbitFold||holeHold;
  const chapter=handoff?(p<.88?'about':'work'):aboutRelease?(p<.74?'top':'about'):chapterOf(scene);
  showChapter(chapter);
  const workExit=beat.from==='portfolio'&&beat.to==='sorting';
  const workGallery=chapter==='work'&&!handoff&&!workExit;
  const preview=workGallery?(hoveredProject>=0?hoveredProject:focusedProject):-1;
  const scrollProject=Math.max(0,projectIndex(scene));
  if(handoff||workGallery||workExit) showProject(handoff?0:workExit?3:preview>=0?preview:scrollProject);
  if(!workGallery) projectPreview.reset();
  const previewMoving=workGallery&&projectPreview.update(
    Math.max(0,projectIndex(beat.from)),Math.max(0,projectIndex(beat.to)),p,preview,now,reduce.matches
  );
  preload(beat);
  const first=scene==='name'||scene==='ripple';
  const develop=beat.kind==='develop';
  if((!first&&!develop)||reduce.matches) introDone=true;
  else if(position>.002) interruptOpening(now);
  const retract=beat.kind==='retract';
  const sunTransit=beat.kind==='wormhole';
  const ink=beat.kind==='ink';
  const aboutExit=handoff?ramp(p,0,.18):0;
  const turning=ink;
  const dark=darkScene(scene);
  const curtain=ink&&beat.to==='r';
  const skillPassage=workExit||curtain;
  const idleTerrain=first&&beat.kind==='hold';
  const from=curtain?'':idleTerrain?'mountain':art(beat.from);
  const to=curtain?'':idleTerrain?'mountain':art(beat.to);
  const id=wordSlots[wordSlot];
  const renderer=engine;
  const labelReady=renderer?.ready(id);
  if(!introDone&&introStart<0) introStart=now;
  const openingTime=introDone?introLength:resolveStart>=0?
    mix(resolveFrom,introLength,ramp(now,resolveStart,resolveStart+150)):(now-introStart)/1000;
  if(openingTime>=introLength) introDone=true;
  const openingProgress=clamp(openingTime/introLength);
  const reveal=!introDone;
  const legacyPointer=chapter==='contact';
  const pointerEnabled=Boolean(renderer&&!reduce.matches&&!sunTransit&&!reveal);
  const spring=legacyPointer?hoverSpring:particlePointer;
  const pointerMoving=pointerEnabled&&spring.advance(now);
  const pointer=pointerEnabled&&(Math.abs(spring.pressure)>.002||spring.hasImpulses)?spring:undefined;
  const clock=reduce.matches?0:artClock;
  const effect=sunTransit||aboutRelease?p:phase;
  const mapHold=scene==='kerala'&&beat.kind==='hold';
  const ambient=!reduce.matches && (holeScene||aboutRelease||beat.kind==='hold'&&(chapter==='work'||mapHold));
  const canArt=!!(renderer && renderer.ready(from) && renderer.ready(to));
  const galleryFlow=workGallery&&!reduce.matches&&Boolean(renderer?.projectsReady());
  const auraWeight=galleryFlow?projectPreview.pose[0]:Number(activeProject===0);
  const auraPlate=workGallery&&auraWeight>.94;
  const plate=aboutRelease?ChapterPlate.Formation:handoff?ChapterPlate.Signal:mapHold?ChapterPlate.Map:
    auraPlate?ChapterPlate.Aura:undefined;
  const inPassage=aboutRelease||handoff;

  if(plate){
    chapterFrame.set(plate,p,width,height,rects.map,narrow.matches);
    if(!mapHold||mapEntered===0) mapEntered=clock;
    chapterFrame.time=mapHold?clock-mapEntered+2.4:clock;
    const interactivePlate=mapHold||plate===ChapterPlate.Aura;
    chapterFrame.pointerX=interactivePlate&&pointer?pointer.x:-500;
    chapterFrame.pointerY=interactivePlate&&pointer?pointer.y:-500;
    chapterFrame.pointerLight=interactivePlate&&pointer?1-ramp(Math.min(pointer.ages[0],pointer.ages[1],pointer.ages[2],pointer.ages[3]),.07,.64):0;
    chapterFrame.opacity=1;
  }else mapEntered=0;
  if(inPassage){
    const f=chapterFrame;
    // The still artwork and its label use the same rect as the point field.
    style('--map-x',f.map[0]-rects.map[0]+'px');
    style('--map-y',f.map[1]-rects.map[1]+'px');
    style('--map-zoom',String(f.map[2]/Math.max(1,rects.map[2])));
    style('--marker-x',f.origin[0]-rects.map[0]-rects.map[2]*Number(place.dataset.x)+'px');
    style('--marker-y',f.origin[1]-rects.map[1]-rects.map[3]*Number(place.dataset.y)+'px');
  }else if(mapHold){
    style('--marker-x','0px');
    style('--marker-y','0px');
  }
  const liveDark=sunTransit?p>.91:dark;
  body.classList.toggle('stage-dark',dark);
  body.classList.toggle('wormhole',sunTransit);
  style('--moon-fallback-scale','1');
  body.classList.toggle('about-release',aboutRelease);
  body.classList.toggle('about-pending',aboutRelease||handoff);
  body.classList.toggle('work-handoff',handoff);
  body.classList.toggle('skills-entering',workExit);
  body.classList.toggle('skills-exiting',curtain);
  setChrome(liveDark);
  body.classList.toggle('opening-reveal',reveal);
  style('--title-dom',String(ramp(openingProgress,.11,.70)));
  style('--title-reveal',`${100*ramp(openingProgress,.15,.69)}%`);
  style('--chrome-reveal',String(reveal?ramp(openingProgress,.76,1):1));
  const greeting=(first||develop)?ramp(openingProgress,.09,.30)*(develop?1-ramp(p,0,.34):1):0;
  style('--greeting-opacity',String(greeting));
  style('--descriptor-opacity',String(ramp(openingProgress,.79,1)*(first||develop?1-ramp(position,.09,.34):0)));
  style('--opening-arrow',String(1-ramp(position,.02,.45)));
  next.hidden=chapter!=='top'||position>.44;

  const aboutIn=aboutRelease?ramp(p,.82,.96):1;
  const education=aboutRelease?chapterFrame.activation:1;
  style('--about-copy',String(aboutIn*(1-aboutExit)));
  style('--about-shift',`${(1-aboutIn)*21-aboutExit*22}px`);
  style('--map-still',String(aboutRelease?ramp(p,.43,.78):handoff?1-ramp(p,.1,.53):1));
  style('--education-in',String(education));
  style('--map-label',String(education*(handoff?1-ramp(p,.04,.22):1)));
  style('--marker-in',String(education*(handoff?1-ramp(p,.67,.84):1)));
  about.inert=chapter!=='about'||aboutExit>.55;
  const projectCopy=handoff?ramp(p,.95,1):workExit?1-ramp(p,.04,.31):1;
  style('--project-copy',String(projectCopy));
  style('--work-heading',String(handoff?ramp(p,...chapterMotion.heading):workExit?1-ramp(p,.10,.35):1));
  style('--poster-fallback',String(handoff?ramp(p,.64,.99):workExit?1-ramp(p,.22,.74):1));
  if(workExit){
    style('--work-departure',String(-width*1.08*ramp(p,0,.35))+'px');
    style('--work-art-x',String(-width*.62*ramp(p,.17,.80))+'px');
    style('--work-art-stretch',String(1+.37*Math.sin(ramp(p,.18,.80)*Math.PI)));
    style('--skills-in',String(ramp(p,.78,.98)));
    style('--skills-title-in',String(ramp(p,.65,.89)));
    style('--skills-solid',String(ramp(p,.93,1)));
  }
  if(curtain){
    style('--skills-out',String(1-ramp(p,.22,.54)));
    style('--skills-bank',-17*ramp(p,.06,.46)+'deg');
  }
  style('--contact-mark',String(curtain?ramp(p,.75,.99):1));
  style('--contact-title',String(curtain?ramp(p,.73,.94):1));
  style('--contact-actions',String(curtain?ramp(p,.82,1):1));
  work.classList.toggle('beat-visible',handoff||workExit);
  skills.classList.toggle('beat-visible',workExit||curtain);
  skills.inert=chapter!=='skills'||workExit&&p<.83||curtain&&p>.28;
  work.inert=chapter!=='work'||projectCopy<.1||workExit&&p>.17;
  if(chapter==='skills'||skillPassage){
    const amount=clamp((position-skillTravel.start)/Math.max(.001,skillMovingEnd-skillTravel.start));
    const incoming=workExit?width*.20*(1-ramp(p,.40,.84)):0;
    positionSkills(skillOverflow*amount-incoming+(curtain?width*(.19*p+1.05*p*p):0));
  }
  body.classList.toggle('closing-curtain',curtain);
  if(chapter==='contact') sections.get(chapter)!.inert=curtain&&p<.85;

  const ridgeScene=scene==='ridge'||scene==='terrain';
  const revealRidge=develop?mix(.07,1,ramp(p,.08,.95)):ridgeScene?1:idleTerrain?.07:0;
  const introductionIn=develop?ramp(p,.63,.90):Number(scene==='ridge'||retract||sunTransit);
  const introductionOut=sunTransit?ramp(p,0,.15):0;
  const observationIn=sunTransit?ramp(p,.82,.96):Number(scene==='observation'||beat.from==='observation');
  const observationOut=orbitFold?ramp(p,.025,.20):0;
  const creationHeading=orbitFold?ramp(p,.62,.85):holeHold?1:aboutRelease?1-ramp(p,.07,.27):0;
  style('--creation-heading',String(creationHeading));
  style('--hole-still',String(orbitFold?ramp(p,.20,.76):aboutRelease?1-ramp(p,.30,.76):1));
  style('--saturn-still',String(orbitFold?1-ramp(p,.34,.83):1));
  style('--intro-line',String(introductionIn*(1-introductionOut)));
  style('--observation-line-one',String(observationIn*(1-observationOut)));
  style('--observation-line-two',String((sunTransit?ramp(p,.86,.99):observationIn)*(1-observationOut)));
  style('--ridge-opacity',String(revealRidge));
  style('--moon-fallback-opacity',String(develop?ramp(p,.46,.88):ridgeScene?1:0));
  body.classList.toggle('intro-live',introductionIn>.04&&introductionOut<.98);
  observationStory.classList.toggle('story-live',scene==='observation'||orbitFold||sunTransit);
  creationStory.classList.toggle('story-live',holeScene||aboutRelease);
  body.classList.toggle('landscape-live',ridgeScene||develop);

  const renderSkillArt=Boolean(workExit&&!reduce.matches&&renderer?.skillsReady());
  const drawHole=holeScene&&!reduce.matches;
  const renderArt=!!(renderer && !holeScene && !inPassage && !sunTransit && !skillPassage && canArt && (from||to||turning) && !galleryFlow);
  const travelling=retract && p>=.43 && p<1;
  const monogramBlend=retract?ramp(p,.43,.56):0;
  const wordVisible=first||develop||scene==='ridge'&&!retract||retract&&p<.56;
  const closingVisible=chapter==='contact'&&!turning;
  const showGlyph=Boolean(wordVisible&&labelReady&&!reduce.matches);
  const titleMoving=Boolean(showGlyph&&titleSpring.advance(now));
  const resizeBlend=priorWordmark&&showGlyph&&!retract?
    ramp(now,priorWordmark.time,priorWordmark.time+heroParticles.grid.resizeBlend*1000):1;
  if(resizeBlend===1) priorWordmark=undefined;
  const closingReady=renderer?.ready('name-desktop');
  const torchX=artCursor.centerX,torchY=artCursor.centerY-top;
  const signatureTorch=torchActive&&containsPoint(rects.closing,torchX,torchY,artCursorMotion.torchRadius);
  const drawGlyph=showGlyph||closingVisible&&(pointer||signatureTorch)&&closingReady;
  const starVisibility=position>=spaceEntrance.end?1:sunTransit?ramp(p,.70,1):0;
  const skillArrival=clamp((position-skillsEntrance.start)/(skillsEntrance.end-skillsEntrance.start));
  const skillTraversal=clamp((position-skillTravel.start)/Math.max(.001,skillMovingEnd-skillTravel.start));
  const skillDeparture=clamp((position-skillsExit.start)/(skillsExit.end-skillsExit.start));
  const exitThrust=ramp(skillDeparture,0,.35)*(1-ramp(skillDeparture,.55,.87));
  const turn=ramp(skillDeparture,.15,.47)*(1-ramp(skillDeparture,.70,.97));
  const warp=reduce.matches?0:ramp(skillDeparture,.13,.39)*(1-ramp(skillDeparture,.64,.95));
  const horizontal=.12*skillArrival*skillArrival+.58*skillTraversal+.22*ease(skillDeparture);
  const lateral=ramp(skillArrival,.13,.84)*(1-ramp(skillDeparture,.18,.66));
  const trail=reduce.matches?0:Math.sign(scrollSpeed)*Math.min(42,Math.abs(scrollSpeed)*8*(1+exitThrust))*lateral;
  const forwardTrail=scrollSpeed/(.9+Math.abs(scrollSpeed));
  const quietText=ramp(position,aboutEntrance.start,aboutEntrance.end+.12)*(1-ramp(skillArrival,.20,.91));
  const quietGallery=ramp(skillArrival,.31,1);
  const starOpacity=starVisibility*mix(.89,.40,quietText)*mix(1,.81,quietGallery);
  const starsVisible=starOpacity>.001&&Boolean(renderer);
  const openingPoints=reveal&&!reduce.matches?1:0;
  if(renderer && (plate||drawHole||sunTransit||openingPoints||renderArt||galleryFlow||renderSkillArt||drawGlyph||starsVisible||canvasDirty)){
    renderer.setTorch(torchX,torchY,artCursorMotion.torchRadius,torchActive?artCursorMotion.torchStrength:0);
    renderer.begin();
    if(starsVisible){
      const vertical=Math.max(0,position-spaceEntrance.start)*.018-horizontal*.06;
      const gather=reduce.matches?0:ramp(skillDeparture,.69,.99);
      const [x,y,w,h]=rects.blackHole;
      const approach=aboutRelease?ramp(p,.02,.62):0;
      horizon[0]=mix(x+w*.5,width*.50,approach);
      horizon[1]=mix(y+h*.5,height*.49,approach);
      horizon[2]=w*.12/(1-.93*(aboutRelease?ramp(p,.14,.69):0));
      horizon[3]=holeHold?1:orbitFold?ramp(p,.45,.92):aboutRelease?1-ramp(p,.48,.79):0;
      renderer.starfield(reduce.matches?0:horizontal,reduce.matches?0:vertical,trail,starOpacity,quietText,
        quietGallery,rects.closing,gather,turn,ease(skillDeparture),warp,forwardTrail,horizon);
    }
    canvasDirty=Boolean(plate)||drawHole||sunTransit||Boolean(openingPoints)||renderArt||galleryFlow||renderSkillArt||Boolean(drawGlyph)||starsVisible;
    if(review) review.draws++;
  }
  let artworkDrawn=false;
  if(plate&&renderer&&!reduce.matches){
    chapterFrame.opacity=auraPlate?ramp(auraWeight,.94,1):1;
    artworkDrawn=renderer.chapters(chapterFrame,rects.poster,rects.blackHole);
  }
  const plateDrawn=artworkDrawn;
  if(sunTransit){
    renderWormhole(p,renderer);
  }else if(drawHole&&renderer){
    artworkDrawn=renderer.blackHole(rects.observation,rects.blackHole,orbitFold?p:1,clock,pointer);
  }else if(renderSkillArt&&renderer){
    const title=rects.skillsTitle;
    skillParticleRect[0]=title[0]-skillOffset;
    skillParticleRect[1]=title[1];
    skillParticleRect[2]=title[2];
    skillParticleRect[3]=title[3];
    artworkDrawn=renderer.skillsPass(artRect('portfolio'),skillParticleRect,p);
  }else if(renderArt && renderer && !plateDrawn){
    projection.from=workGallery?projects[activeProject]:from;
    projection.to=workGallery?projection.from:to;
    projection.a=artRect(projection.from);projection.b=artRect(projection.to);
    const fineGrid=from==='kerala'||to==='kerala'||chapter==='work';
    projection.pitch=fineGrid?tier===1&&width>=850?5.4:4.6:undefined;
    projection.progress=effect;
    projection.transparent=true;
    projection.opacity=idleTerrain?.07:1;
    projection.parallax=develop?.42*Math.sin(Math.PI*p):0;
    projection.landscape=develop?p:undefined;
    projection.release=undefined;
    projection.dark=dark;
    projection.time=scene==='observation'&&beat.kind==='hold'?p*.9+.32*Math.sin(clock*.7)*Math.sin(Math.PI*p):clock;
    projection.ambient=ambient;projection.sun=develop||ridgeScene&&!turning;
    projection.sunOpacity=develop?ramp(p,.46,.88):1;
    projection.pointer=pointer;
    const projectRest=chapter==='work'&&beat.kind==='hold';
    projection.projectHover=false;
    projection.projectMotion=projectRest&&pointer&&containsPoint(projection.a,pointer.x,pointer.y)?pointer:undefined;
    artworkDrawn=renderer.art(projection);
  }
  if(galleryFlow&&renderer){
    const alpha=plateDrawn?1-chapterFrame.opacity:1;
    if(alpha>.001) artworkDrawn=renderer.projectFlow(rects.poster,projectPreview.pose,alpha,clock,pointer)||artworkDrawn;
  }
  body.classList.toggle('canvas-art',artworkDrawn);
  body.classList.toggle('skills-particles',workExit&&artworkDrawn);
  body.classList.toggle('work-art-live',artworkDrawn&&(chapter==='work'||handoff||workExit));
  name.style.visibility=wordVisible?'':'hidden';
  let glyphDrawn=false;
  if(wordVisible||travelling||sunTransit&&p<.15) setWord(develop?phase:first?0:1,resizeBlend);
  style('--name-retract',String(1-monogramBlend));
  if(renderer&&openingPoints) renderer.space(moon,0,0,0,0,reveal?openingTime:introLength+clock,openingPoints);
  const [letterStart,,letterWidth]=wordmark.ink;
  const shutter=retract?mix(1.12,letterStart+letterWidth+.01,ramp(p,.10,.56)):1.18;
  style('--word-crop',`${clamp(shutter)*100}%`);
  style('--word-rows',wordmark.stacked&&retract?`${mix(100,45,ramp(p,.07,.35))}%`:'100%');
  if(showGlyph && renderer){
    const surface=titleMoving?titleSpring:undefined;
    const time=reveal?openingTime:introLength;
    if(priorWordmark){
      renderer.lettering(wordSlots[priorWordmark.slot],oldWord,time,1.18,(1-resizeBlend)*(1-monogramBlend),undefined,false,surface);
    }
    glyphDrawn=renderer.lettering(id,word,time,shutter,resizeBlend*(1-monogramBlend),undefined,false,surface);
  }
  body.classList.toggle('canvas-name',glyphDrawn);
  travelMark.classList.toggle('is-live',travelling);
  body.classList.toggle('monogram-travelling',travelling);
  if(travelling){
    const [dx,dy,rw,rh]=wordmark.ink;
    const t=ramp(p,.56,1),scale=ramp(p,.56,.96);
    const w=word[2]*rw,h=word[3]*rh;
    const x=mix(word[0]+dx*word[2]+w*.5,rects.brand[0]+rects.brand[2]*.5,t);
    const y=mix(top+word[1]+dy*word[3]+h*.5,rects.brand[1]+rects.brand[3]*.5,t);
    const size=mix(h,rects.brand[3],scale);
    travelMark.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${size/34})`;
    travelMark.style.opacity=String(monogramBlend);
  }
  const brandVisible=(!first&&!develop&&!ridgeScene)||scene==='terrain'&&!retract;
  style('--brand',brandVisible?'1':'0');
  const contactGlyph=closingVisible&&(pointer||signatureTorch)&&renderer?.lettering('name-desktop',rects.closing,2,1.14,1,pointer,true);
  body.classList.toggle('canvas-r',Boolean(contactGlyph));
  const keepDrawing=ambient&&(renderArt||artworkDrawn||galleryFlow);
  const mapCycle=chapterFrame.time%9.3;
  ambientInterval=mapHold?(mapCycle>1.94?(9.3-mapCycle)*1000:50):effectsReduced?62:tier===1?45:31;
  if(reveal||pointerMoving||titleMoving||previewMoving||resizeBlend<1) schedule();
  if(!reveal && !(chapter==='skills'&&activeRoute.startsWith('skill-'))) updateRoute(chapter==='skills'?'skills':handoff?chapter==='about'?'about':'work-auranr':aboutRelease?chapter:fragment(scene));
  if(review){
    review.position=position;review.progress=raw;review.cameraProgress=p;
    review.cameraLag=position-cameraPosition;review.starTravel=horizontal;review.starTrail=trail;review.starVisibility=starVisibility;review.skillsWarp=warp;
    review.stage=chapterIds.indexOf(chapter);
    review.scene=scene;review.beat=beat.kind;review.from=beat.from;review.to=beat.to;
    review.titleMotion=titleMoving;
    review.edge=effect;review.unit=unit;review.assetReady=Number(artworkDrawn||sunTransit&&renderer);
    review.wormhole=Boolean(sunTransit&&renderer&&!reduce.matches);
    review.cinema=(holeScene||aboutRelease)&&artworkDrawn;
    review.collapse=aboutRelease&&artworkDrawn;
    review.torch=torchActive;
  }
  lastAmbient=keepDrawing?now:0;
}

function renderStatic(y: number) {
  const at=y+Math.min(210,innerHeight*.27);
  let chapter:Chapter='top';
  for(const id of chapterIds) if(at>=(places.get(id)??Infinity)) chapter=id;
  showChapter(chapter);
  const dark=chapter!=='top'||at>=staticSpaceStart;
  setChrome(dark);
  let id:string=chapter;
  if(chapter==='work') {
    let project=0;
    for(const [i,slug] of projects.entries()) if(at>=(places.get('work-'+slug)??Infinity)) project=i;
    showProject(hoveredProject>=0?hoveredProject:focusedProject>=0?focusedProject:project);
    id='work-'+projects[project];
  }
  updateRoute(id);
}

type HistoryState={portfolio?:{position:number; y:number; staged:boolean; focus?:string; beat?:number; progress?:number; version?:2|3}};
function snapshot(focus?: string): HistoryState {
  const at=staged?scrollY/unit:position;
  const beat=beatAt(at);
  return {portfolio:{position:at,y:scrollY,staged,focus,version:3,beat:timeline.indexOf(beat),
    progress:clamp((at-beat.start)/(beat.end-beat.start))}};
}
function updateRoute(route: string) {
  if(route===activeRoute) return;
  activeRoute=route;
  restoreAnchor=undefined;
  const id=location.hash.slice(1);
  const alias=(id==='work'&&route==='work-auranr')||(id==='skills'&&route==='skill-sorting')||(!id&&route==='top');
  try {
    history.replaceState(snapshot(),'',alias?location.href:`#${route}`);
  } catch { /* History may be throttled during unusual input bursts. */ }
}
function frame(now: number) {
  raf=0;
  const elapsed=artFrame?Math.max(.001,(now-artFrame)/1000):1/60;
  if(artFrame) artClock+=elapsed;
  artFrame=now;
  const layoutChanged=resize;
  if(layoutChanged) measure();
  const y=scrollY;
  const moved=lastY!==y;
  const raw=Math.max(0,Math.min(travel,y/unit));
  const delta=lastY<0?0:(y-lastY)/unit;
  const direction=Math.sign(delta);
  const reversed=direction!==0&&scrollDirection!==0&&direction!==scrollDirection;
  if(direction) scrollDirection=direction;
  const jump=cameraReset||layoutChanged||Math.abs(delta)>cinematicPacing.jumpThreshold;
  const smoothingMs=staged&&!reduce.matches&&!jump&&!reversed?cinematicDamping(raw):0;
  const previousCamera=cameraPosition;
  cameraPosition=smoothingMs?mix(raw,cameraPosition,Math.exp(-elapsed*1000/smoothingMs)):raw;
  cameraPosition=Math.min(raw+cinematicPacing.maxLag,Math.max(raw-cinematicPacing.maxLag,cameraPosition));
  if(Math.abs(raw-cameraPosition)<.0003) cameraPosition=raw;
  cameraReset=false;

  // Trails respond to native scroll velocity and settle on the same clock.
  const lateral=staged&&!reduce.matches&&raw>=skillsEntrance.start&&raw<skillsExit.end;
  const previousSpeed=scrollSpeed;
  const targetSpeed=Math.max(-5,Math.min(5,delta/Math.min(.05,elapsed)));
  scrollSpeed=!lateral||jump?0:mix(targetSpeed,reversed?0:scrollSpeed,Math.exp(-elapsed/(moved?.037:.095)));
  if(Math.abs(scrollSpeed)<.025) scrollSpeed=0;
  const cursorMoving=artCursor.advance(now);
  const changed=dirty||layoutChanged||moved||torchActive&&cursorMoving||previousCamera!==cameraPosition||
    previousSpeed!==scrollSpeed||Boolean(lastAmbient&&now-lastAmbient>ambientInterval);
  dirty=false;
  lastY=y;
  if(moved&&currentChapter==='contact') hoverSpring.reset();
  if(changed) {
    if(staged) renderStage(now,y);
    else renderStatic(y);
  }
  if(returnFocus && document.readyState==='complete') {
    document.getElementById(returnFocus)?.focus({preventScroll:true});
    returnFocus=undefined;
  }
  if(cursorMoving||cameraPosition!==raw||scrollSpeed!==0) schedule(false);
  record(now,moved||changed&&staged&&canvasDirty&&(hoverSpring.present||particlePointer.hasImpulses||!introDone));
  if(moved) {
    scrollUnsettled=true;
    schedule(false);
  } else if(scrollUnsettled) {
    scrollUnsettled=false;
    rememberScroll();
  }
  scheduleAmbient(now);
}
function drawNow() {
  dirty=true;
  if(raf) cancelAnimationFrame(raf);
  frame(performance.now());
}
function go(id: string,push=false,focus=false) {
  const target=targets.get(id)?.element;
  if(!target || stop(id)===undefined) return;
  resetPointer();
  if(restoreAnchor) {
    const restored=targets.get(restoreAnchor.id);
    if(restored) restored.anchor.style.top=`${Math.round((stop(restoreAnchor.id)??0)*unit)}px`;
    restoreAnchor=undefined;
  }
  const i=studies.findIndex(study=>id==='skill-'+study);
  const skill=i>=0?techButtons.find(button=>button.dataset.tech===legacySkills[i]):undefined;
  if(skill) selectTechnology(skill);
  if(push||id!=='top') introDone=true;
  if(push && location.hash!==`#${id}`) {
    history.replaceState(snapshot(),'',location.href);
    history.pushState(null,'',`#${id}`);
  }
  activeRoute=id==='work'?'work-auranr':id==='skills'?'skill-sorting':id;
  if(staged) {
    const y=stop(id)!*unit;
    if(id==='top'&&push&&!reduce.matches) window.scrollTo({top:y,behavior:'smooth'});
    else jumpScroll(y);
  }
  else {
    target.scrollIntoView({block:'start'});
  }
  drawNow();
  if(skill) revealTechnology(skill);
  if(focus) {
    const destination=id.startsWith('work-')?target.querySelector<HTMLElement>('a'):
      skill??target.querySelector<HTMLElement>('h1,h2');
    if(destination) {
      if(!destination.matches('a,button,summary')) destination.tabIndex=-1;
      destination.focus({preventScroll:true});
    }
  }
}
function restore(state: HistoryState | null) {
  const entry=state?.portfolio;
  const hash=location.hash.slice(1)||'top';
  const study=studies.findIndex(id=>'skill-'+id===hash);
  const skill=study>=0?techButtons.find(button=>button.dataset.tech===legacySkills[study]):undefined;
  if(skill) selectTechnology(skill);
  if(!entry) {go(hash);return;}
  if(entry.staged===staged) {
    let index=entry.beat, progress=entry.progress;
    if(entry.version===2&&index!==undefined&&index>=6){
      // Version 2 used one beat in place of the arrival, hold and departure.
      if(index===6){
        const third=clamp(progress??0)*3;
        const offset=Math.min(2,Math.floor(third));
        index+=offset;
        progress=third-offset;
      }else index+=2;
    }
    const beat=index===undefined?undefined:timeline[index];
    const at=beat&&progress!==undefined?mix(beat.start,beat.end,progress):entry.position;
    const anchor=targets.get(hash)?.anchor;
    if(staged && anchor) {
      restoreAnchor={id:hash,position:at};
      anchor.style.top=`${Math.round(at*unit)}px`;
    }
    jumpScroll(staged?at*unit:entry.y);
    activeRoute=hash;
    returnFocus=entry.focus;
    drawNow();
    if(skill) revealTechnology(skill);
  } else {
    go(hash);
  }
}
function resizeLayout() {
  const previous=staged;
  const previousPosition=staged?scrollY/unit:position;
  const route=activeRoute;
  if(choice==='Auto' && narrow.matches) autoTier=1;
  setLayout();
  if(previous && staged) resizeTo=previousPosition;
  measure();
  if(previous!==staged) go(route);
  schedule();
}

choice=saved('portfolio-quality')||'Auto';
if(!['Auto',...TIERS].includes(choice)) choice='Auto';
quality.value=choice;
body.classList.add('interactive');
body.classList.remove('opening-pending');
hud.hidden=false;
motion.hidden=false;
history.scrollRestoration='manual';
setLayout();
measure();
function restoreReturn() {
  const raw=saved('portfolio-case-return');
  if(!raw) return false;
  try {
    const item=JSON.parse(raw) as { url:string; at:number; state:HistoryState };
    if(location.href!==item.url || Date.now()-item.at>30*60*1000) return false;
    saved('portfolio-case-return','');
    restore(item.state);
    return true;
  } catch { return false; }
}
function rememberScroll() {
  saved('portfolio-scroll',JSON.stringify({url:location.href,state:snapshot()}));
}
function loadScroll(): HistoryState | null {
  try {
    const item=JSON.parse(saved('portfolio-scroll')||'null') as {url:string;state:HistoryState}|null;
    if(item?.url===location.href) return item.state;
  } catch { /* Continue with browser history if storage is unavailable. */ }
  return history.state as HistoryState|null;
}
if(!restoreReturn()) {
  if(entry?.type==='reload') restore(loadScroll());
  else if(entry?.type==='back_forward') restore(history.state as HistoryState|null);
  else go(location.hash.slice(1)||'top');
}
schedule();

addEventListener('scroll',()=>schedule(false),{passive:true});
function interruptOpening(now=performance.now()) {
  if(introDone||resolveStart>=0) return;
  if(introStart<0) introDone=true;
  else{
    resolveStart=now;
    resolveFrom=clamp((now-introStart)/(introLength*1000))*introLength;
  }
  schedule();
}
addEventListener('wheel',()=>interruptOpening(),{capture:true,passive:true});
addEventListener('touchmove',()=>interruptOpening(),{capture:true,passive:true});
addEventListener('keydown',()=>interruptOpening(),{capture:true});
addEventListener('resize',resizeLayout,{passive:true});
for(const image of new Set(assetUrls.values())) {
  image.addEventListener('load',()=>{
    resize=true;
    if(image.dataset.retried) pointWindow=-1;
    schedule();
  });
  image.addEventListener('error',()=>{
    // A transient failure on a lazy image can otherwise persist for the visit.
    if(image.dataset.retried) return;
    image.dataset.retried='true';
    const retry=new URL(image.src);
    retry.searchParams.set('retry','1');
    image.src=retry.href;
  });
}
addEventListener('online',()=>{pointWindow=-1;schedule();});
reduce.addEventListener('change',()=>{hideCursor();resizeLayout();});
hover.addEventListener('change',hideCursor);
const measureLoadedType=()=>{
  for(const button of techButtons) skillInkKeys.delete(button);
  resize=true;schedule();
};
void document.fonts.ready.then(measureLoadedType);
document.fonts.addEventListener('loadingdone',measureLoadedType);
addEventListener('popstate',event=>restore(event.state as HistoryState|null));
addEventListener('hashchange',()=>{
  const hash=location.hash.slice(1);
  if(hash!==activeRoute && !history.state?.portfolio && hash!=='work' && hash!=='skills') go(hash||'top');
});
addEventListener('pagehide',()=>{
  rememberScroll();
  try { history.replaceState(history.state?.portfolio?.focus?history.state:snapshot(),'',location.href); } catch { /* page is closing */ }
});
addEventListener('pageshow',event=>{
  if(event.persisted && !restoreReturn()) restore(history.state as HistoryState|null);
  if(event.persisted)   if(returnFocus) schedule(false);
});
addEventListener('blur',()=>{hideCursor();resetPointer();schedule();});
document.addEventListener('visibilitychange',()=>{
  hideCursor();
  resetPointer();
  artFrame=0;
  cameraReset=true;
  lastActive=intervalStart=0;
  if(document.hidden && raf) {cancelAnimationFrame(raf);raf=0;}
  if(document.hidden && ambientTimer){clearTimeout(ambientTimer);ambientTimer=0;}
  schedule();
});
function resetPointer() {
  titleSpring.reset();
  hoverSpring.reset();
  particlePointer.reset();
}
function insideArtwork(event: PointerEvent) {
  return event.clientY>=top&&event.clientY<top+height&&
    event.target instanceof Element && windowEl.contains(event.target) &&
    !event.target.closest('a,button,input,textarea,select,[contenteditable],summary,p,h1,h2,h3,header,footer');
}
function containsPoint(rect: Rect,x: number,y: number,padding=0) {
  return x>=rect[0]-padding&&x<rect[0]+rect[2]+padding&&y>=rect[1]-padding&&y<rect[1]+rect[3]+padding;
}
function isSelectingText(event:PointerEvent) {
  const target=event.target;
  return event.buttons!==0&&target instanceof Element&&
    Boolean(target.closest('p,h1,h2,h3,input,textarea,[contenteditable]'))&&
    !target.closest('a,button');
}
function moveCursor(event:PointerEvent) {
  if(!engine||!hover.matches||reduce.matches||event.pointerType==='touch'){
    hideCursor();
    return false;
  }
  const overArtwork=insideArtwork(event);
  if(isSelectingText(event)||!(getSelection()?.isCollapsed??true)){
    hideCursor();
    return overArtwork;
  }
  windowEl.classList.toggle('art-cursor-active',overArtwork);
  setTorch(overArtwork);
  if(artCursor.move(event.clientX,event.clientY,performance.now())) schedule(false);
  return overArtwork;
}
addEventListener('pointerover',moveCursor,{passive:true});
addEventListener('pointerup',moveCursor,{passive:true});
addEventListener('pointermove',event=>{
  const overArtwork=moveCursor(event);
  if(!engine || !hover.matches || reduce.matches || event.pointerType==='touch') return;
  const x=event.clientX, y=event.clientY-top;
  const now=performance.now();
  if(currentChapter==='contact'){
    if(overArtwork&&containsPoint(rects.closing,x,y)) hoverSpring.move(x,y,now);
    else if(hoverSpring.present) hoverSpring.reset();
    else return;
  }else if(event.clientX===pointerX&&event.clientY===pointerY){
    return;
  }else if(overArtwork){
    const overName=currentChapter==='top'&&name.style.visibility!=='hidden'&&containsPoint(word,x,y,heroCursorRadius(width));
    if(overName){
      particlePointer.release();
      const samples=event.getCoalescedEvents?.();
      if(samples?.length){
        for(const sample of samples) titleSpring.move(sample.clientX,sample.clientY-top,sample.timeStamp);
      }else titleSpring.move(x,y,now);
    }else{
      titleSpring.release();
      particlePointer.move(x,y,now);
    }
  }else{
    titleSpring.release();
    particlePointer.release();
  }
  pointerX=event.clientX;
  pointerY=event.clientY;
  schedule();
},{passive:true});
addEventListener('pointerdown',event=>{
  if(isSelectingText(event)) hideCursor();
  if(event.pointerType!=='touch'||!engine||reduce.matches||currentChapter==='contact'||!insideArtwork(event)) return;
  if(currentChapter==='top'&&name.style.visibility!=='hidden'&&containsPoint(word,event.clientX,event.clientY-top)){
    titleSpring.tap(event.clientX,event.clientY-top,performance.now());
    schedule();
    return;
  }
  particlePointer.tap(event.clientX,event.clientY-top,performance.now());
  schedule();
},{passive:true});
addEventListener('pointerout',event=>{
  if(event.relatedTarget) return;
  hideCursor();
  pointerX=pointerY=NaN;
  titleSpring.release();
  hoverSpring.release();
  particlePointer.release();
  schedule();
});
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  failed=true;
  const at=position;
  setLayout();
  resizeTo=at;
  schedule();
});
canvas.addEventListener('webglcontextrestored',()=>{
  // The current scroll position keeps a still composition until an explicit replay.
});
quality.addEventListener('change',()=>{
  choice=quality.value;
  trimEffects(false);
  saved('portfolio-quality',choice);
  resizeLayout();
});
query('#replay').addEventListener('click',()=>{
  if(choice==='Static' || choice==='Auto' && reduce.matches) {
    quality.value=choice=TIERS[baseTier()];
    saved('portfolio-quality',choice);
  }
  failed=false;
  motion.open=false;
  resizeLayout();
  go('top');
  introStart=-1;
  resolveStart=-1;
  introDone=false;
  schedule();
});

function normalClick(event: MouseEvent) {
  return !event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey;
}
for(const link of all<HTMLAnchorElement>('.header a,.hud a,.skip,.to-top')) {
  link.addEventListener('click',event=>{
    if(!normalClick(event)||!link.hash) return;
    event.preventDefault();
    go(link.hash.slice(1),true,event.detail===0);
  });
}
for(const button of techButtons){
  button.addEventListener('focus',()=>{
    prepareSkillInk(button);
    if(button.matches(':focus-visible')) focusedTech=button;
    refreshSkillPreview();
    revealTechnology(button);
  });
  button.addEventListener('blur',()=>{
    if(focusedTech===button) focusedTech=undefined;
    refreshSkillPreview();
  });
  button.addEventListener('pointerenter',event=>{
    if(event.pointerType==='touch') return;
    hoveredTech=button;
    localInkX=event.clientX; localInkY=event.clientY;
    refreshSkillPreview();
  });
  button.addEventListener('pointermove',event=>{
    if(hoveredTech!==button||reduce.matches) return;
    const dots=button.lastElementChild as HTMLElement;
    const rect=dots.getBoundingClientRect();
    const ratio=dots.offsetWidth/Math.max(1,rect.width);
    const dx=event.clientX-localInkX,dy=event.clientY-localInkY;
    localInkX=event.clientX;localInkY=event.clientY;
    dots.style.setProperty('--ink-x',(event.clientX-rect.left)*ratio+'px');
    dots.style.setProperty('--ink-y',event.clientY-rect.top+'px');
    dots.style.setProperty('--ink-dx',Math.max(-4,Math.min(4,dx*.37))+'px');
    dots.style.setProperty('--ink-dy',Math.max(-3,Math.min(3,dy*.32))+'px');
    dots.style.setProperty('--ink-live','1');
    clearTimeout(inkQuiet);
    inkQuiet=window.setTimeout(()=>dots.style.setProperty('--ink-live','0'),130);
  },{passive:true});
  button.addEventListener('pointerleave',()=>{
    if(hoveredTech===button) hoveredTech=undefined;
    (button.lastElementChild as HTMLElement).style.setProperty('--ink-live','0');
    refreshSkillPreview();
  });
  button.addEventListener('click',event=>{
    if(!hover.matches||event.detail===0) selectTechnology(selectedTech===button?undefined:button);
  });
}
for(const [i,link] of caseLinks.entries()){
  link.addEventListener('pointerenter',event=>{
    if(event.pointerType==='touch') return;
    hoveredProject=i;
    schedule();
  });
  link.addEventListener('focus',()=>{
    focusedProject=i;
    schedule();
  });
  link.addEventListener('keydown',event=>{
    const offset=event.key==='ArrowRight'||event.key==='ArrowDown'?1:event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:0;
    if(!offset) return;
    event.preventDefault();
    caseLinks[(i+offset+caseLinks.length)%caseLinks.length].focus({preventScroll:true});
  });
}
projectIndexEl.addEventListener('pointerleave',()=>{
  hoveredProject=-1;
  schedule();
});
projectIndexEl.addEventListener('focusout',event=>{
  if(event.relatedTarget instanceof Node&&projectIndexEl.contains(event.relatedTarget)) return;
  focusedProject=-1;
  schedule();
});
let touchStart: {id: number; x: number; y: number} | undefined;
work.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'&&event.isPrimary&&!(event.target as Element).closest('a')) {
    touchStart={id:event.pointerId,x:event.clientX,y:event.clientY};
    work.setPointerCapture(event.pointerId);
  }
},{passive:true});
work.addEventListener('pointercancel',()=>{touchStart=undefined;});
work.addEventListener('pointerup',event=>{
  const start=touchStart;
  touchStart=undefined;
  if(!staged||!start||event.pointerId!==start.id) return;
  const dx=event.clientX-start.x;
  if(Math.abs(dx)<54||Math.abs(dx)<Math.abs(event.clientY-start.y)*1.6) return;
  const next=projects[activeProject+(dx<0?1:-1)];
  if(next) go('work-'+next,true);
},{passive:true});
for(const [i,link] of caseLinks.entries()){
  link.addEventListener('click',event=>{
    if(!normalClick(event)) return;
    rememberProjectArt(i);
    const state=snapshot(link.id);
    const current=beatAt(position);
    if(state.portfolio&&staged&&(current.from!==projects[i]||current.to!==projects[i])){
      const selected=stop('work-'+projects[i])!;
      const beat=beatAt(selected);
      state.portfolio.position=selected;
      state.portfolio.beat=timeline.indexOf(beat);
      state.portfolio.progress=(selected-beat.start)/(beat.end-beat.start);
    }
    const url=new URL(location.href);
    url.hash='work-'+projects[i];
    history.replaceState(state,'',url);
    saved('portfolio-case-return',JSON.stringify({url:url.href,path:new URL(link.href).pathname,at:Date.now(),state}));
  });
}
let copyStatusTimer=0;
const copy=query<HTMLButtonElement>('[data-email]');
if(navigator.clipboard?.writeText) {
  copy.hidden=false;
  copy.addEventListener('click',async()=>{
    const message=copy.nextElementSibling!;
    try {
      await navigator.clipboard.writeText(copy.dataset.email!);
      message.textContent='Email copied.';
      copy.dataset.copied='true';
      copy.textContent='Copied ✓';
      window.clearTimeout(copyStatusTimer);
      copyStatusTimer=window.setTimeout(()=>{
        message.textContent='';
        copy.textContent='Copy email';
        delete copy.dataset.copied;
      },2600);
    } catch {message.textContent=copy.dataset.email!;}
  });
}

function rememberProjectArt(index: number) {
  if(!staged||reduce.matches) return;
  const [left,top,width,height]=rects.poster;
  if(!width||!height) return;
  const stageBounds=windowEl.getBoundingClientRect();
  saved('portfolio-project-art',JSON.stringify({
    path:new URL(caseLinks[index].href).pathname,at:Date.now(),
    x:stageBounds.x+left,y:stageBounds.y+top,width,height,
  }));
}
