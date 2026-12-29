const back = document.querySelector<HTMLAnchorElement>('[data-back]');

back?.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  try {
    const raw=sessionStorage.getItem('portfolio-case-return');
    if(!raw) return;
    const saved=JSON.parse(raw) as { url:string; path:string; at:number };
    if(saved.path!==location.pathname || Date.now()-saved.at>30*60*1000) return;
    const target=new URL(saved.url);
    const base=import.meta.env.BASE_URL;
    if(target.origin!==location.origin || (target.pathname!==base&&target.pathname!==base+'index.html')) return;
    event.preventDefault();
    // The explicit return works even when this tab cannot traverse browser history.
    location.replace(target.href);
  } catch { /* The regular href remains available. */ }
});

const shell=document.querySelector<HTMLElement>('.shell-study');
if(shell){
  let inWork=false;
  const output=shell.querySelector('output')!;
  shell.hidden=false;
  shell.addEventListener('click',event=>{
    const command=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-command]')?.dataset.command;
    if(!command) return;
    const prompt=inWork?'guest:~/work$':'guest:~$';
    let result='';
    switch(command){
      case 'cd work':
        if(inWork) result='cd: work: No such directory';
        else inWork=true;
        break;
      case 'cd ..': inWork=false;break;
      case 'ls': result=inWork?'README.md  shell.c':'work';break;
      case 'pwd': result=inWork?'/home/guest/work':'/home/guest';break;
      default: return;
    }
    output.textContent=prompt+' '+command+'\n'+(result?result+'\n':'')+(inWork?'guest:~/work$':'guest:~$');
  });
}

const media=document.querySelector<HTMLElement>('.proof-media');
if(media) void import('./print-proof').then(({setupProof})=>setupProof(media));

function expandProjectArt() {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image=document.querySelector<HTMLImageElement>('.case-main .poster');
  if(!image) return;
  try {
    const raw=sessionStorage.getItem('portfolio-project-art');
    if(!raw) return;
    sessionStorage.removeItem('portfolio-project-art');
    const origin=JSON.parse(raw) as {path:string;at:number;x:number;y:number;width:number;height:number};
    if(origin.path!==location.pathname||Date.now()-origin.at>3000) return;
    const target=image.getBoundingClientRect();
    if(!target.width||!target.height) return;
    image.animate([
      {transform:`translate(${origin.x-target.x}px,${origin.y-target.y}px) scale(${origin.width/target.width},${origin.height/target.height})`,opacity:.36},
      {transform:'none',opacity:1},
    ],{duration:580,easing:'cubic-bezier(.22,.68,.31,1)'});
  } catch { /* Case studies also open directly without transition state. */ }
}
expandProjectArt();

// A case can opt into authentic interface images after its concept print.
if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window){
  const interfaces=document.querySelectorAll<HTMLElement>('.case-interface');
  if(interfaces.length){
    const reveal=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting) continue;
        reveal.unobserve(target);
        target.animate([
          {clipPath:'inset(7% 0 7%)',opacity:.6},
          {clipPath:'inset(0)',opacity:1},
        ],{duration:430,easing:'cubic-bezier(.22,.68,.31,1)'});
      }
    },{threshold:.24});
    interfaces.forEach(figure=>reveal.observe(figure));
  }
}
