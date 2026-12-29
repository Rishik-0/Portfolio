import { PointerSpring } from './pointer-spring';
import { makeRenderer, type Projection, type Rect } from './renderer';

export async function setupProof(media: HTMLElement) {
  const canvas=media.querySelector('canvas')!;
  const controls=media.parentElement!.querySelector<HTMLElement>('.proof-controls')!;
  const inputs=controls.querySelectorAll('input');
  const split=inputs[0],pitch=inputs[1],contrast=inputs[2];
  let renderer: ReturnType<typeof makeRenderer>;
  try {
    renderer=makeRenderer(canvas);
    await renderer.load('print','mountain.webp');
    if(!renderer.ready('print')) {renderer.dispose();return;}
  } catch {return;}
  const rect: [number,number,number,number]=[0,0,1,1];
  const frame: Projection={
    from:'print',to:'print',a:rect as Rect,b:rect,progress:0,
    dark:true,time:0,sun:false,sunOpacity:0,moon:[0,0,0],
  };
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const hover=matchMedia('(hover: hover) and (pointer: fine)');
  const spring=new PointerSpring();
  let raf=0;
  function render(now: number){
    raf=0;
    const moving=spring.advance(now);
    frame.pointer=spring.pressure||spring.hasImpulses?spring:undefined;
    frame.time=now/1000;
    renderer.begin();
    renderer.art(frame);
    if(moving) queue();
  }
  function queue(){
    if(!raf&&!document.hidden) raf=requestAnimationFrame(render);
  }
  function update(){
    media.style.setProperty('--split',split.value+'%');
    frame.pitch=Number(pitch.value);
    frame.contrast=Number(contrast.value);
    queue();
  }
  function leave(){
    spring.release();
    queue();
  }
  const observer=new ResizeObserver(([entry])=>{
    rect[2]=Math.round(entry.contentRect.width);
    rect[3]=Math.round(entry.contentRect.height);
    if(!rect[2]||!rect[3]) return;
    renderer.resize(rect[2],rect[3],2);
    queue();
  });
  controls.hidden=false;
  canvas.hidden=false;
  media.dataset.ready='';
  observer.observe(media);
  controls.addEventListener('input',update);
  media.addEventListener('pointerleave',leave);
  addEventListener('blur',()=>{spring.reset();queue();});
  document.addEventListener('visibilitychange',()=>{spring.reset();queue();});
  media.addEventListener('pointermove',event=>{
    if(!hover.matches||reduce.matches||event.pointerType==='touch') return;
    const bounds=media.getBoundingClientRect();
    spring.move(event.clientX-bounds.left,event.clientY-bounds.top,performance.now());
    queue();
  },{passive:true});
  canvas.addEventListener('webglcontextlost',()=>{
    if(raf) cancelAnimationFrame(raf);
    observer.disconnect();
    controls.hidden=true;
    canvas.hidden=true;
    delete media.dataset.ready;
  },{once:true});
  update();
}
