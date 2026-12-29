export const skillDepths = [
  {speed:1.19, size:1, weight:880, ink:'#F4F4F0'},
  {speed:.93, size:.70, weight:690, ink:'#C5C5C5'},
  {speed:.69, size:.49, weight:540, ink:'#999999'},
] as const;

export type SkillBox = {width:number; height:number; speed:number};
export type SkillPlacement = SkillBox & {x:number; y:number};

export function skillDepth(index:number) {
  return [0,2,1,2,0,1,2,1,0,2,1][index%11];
}

function touches(a:SkillPlacement,b:SkillPlacement,width:number,gap:number) {
  if(a.y>=b.y+b.height+gap||b.y>=a.y+a.height+gap) return false;
  // Only compare while both words are on screen. Their relative movement is linear.
  const start=Math.max(0,(a.x-width-gap)/a.speed,(b.x-width-gap)/b.speed);
  const end=Math.min((a.x+a.width+gap)/a.speed,(b.x+b.width+gap)/b.speed);
  if(start>end) return false;
  const relative=(at:number)=>a.x-b.x-(a.speed-b.speed)*at;
  const x=relative(start), y=relative(end);
  return Math.min(x,y)<b.width+gap&&Math.max(x,y)>-a.width-gap;
}

export function scatterSkills(width:number,height:number,heading:SkillPlacement,boxes:readonly SkillBox[]) {
  const locations: SkillPlacement[]=[];
  const padding=Math.max(14,height*.085);
  const gap=Math.min(38,Math.max(15,width*.025));
  let arrival=width*.07;
  for(const [i,box] of boxes.entries()){
    const pitch=width*(width<600?.21:.165);
    arrival+=pitch*(.80+((i*13)%9)*.045);
    const available=Math.max(0,height-padding*2-box.height);
    const word={...box,x:0,y:0};
    const preferred=(i*.61803398875+.59)%1;
    // Move a crowded word later in the flight, keeping keyboard order stable.
    while(true){
      word.x=width*.51-box.width*.5+arrival*box.speed;
      let fitted=false;
      for(let attempt=0;attempt<15;attempt++){
        const alternate=attempt%2===0?1:-1;
        const normalized=(preferred+alternate*Math.ceil(attempt/2)*.129+1)%1;
        word.y=padding+available*normalized;
        if(!touches(word,heading,width,gap)&&locations.every(other=>!touches(word,other,width,gap))){
          fitted=true;
          break;
        }
      }
      if(fitted) break;
      arrival+=width*.12;
    }
    locations.push(word);
  }
  return {locations, travel:arrival+width*.15};
}

let ink: CanvasRenderingContext2D | null | undefined;

export function skillDotImage(text:string,width:number,height:number,font:string,tracking:string,size:number) {
  ink??=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  if(!ink||width<2||height<2) return '';
  const ctx=ink;
  ctx.canvas.width=width;
  ctx.canvas.height=height;
  ctx.font=font;
  ctx.letterSpacing=tracking;
  const {fontBoundingBoxAscent:ascent,fontBoundingBoxDescent:descent}=ctx.measureText(text);
  ctx.fillText(text,0,(height+ascent-descent)*.5);
  const {data}=ctx.getImageData(0,0,width,height);
  const pitch=Math.max(2.7,Math.min(6.6,size*.095));
  const reach=Math.min(2,Math.max(1,Math.round(pitch*.29)));
  let circles='';
  for(let y=pitch*.5;y<height;y+=pitch) for(let x=pitch*.5;x<width;x+=pitch){
    let opacity=0;
    for(let py=Math.max(0,Math.floor(y)-reach);py<=Math.min(height-1,Math.floor(y)+reach);py++){
      for(let px=Math.max(0,Math.floor(x)-reach);px<=Math.min(width-1,Math.floor(x)+reach);px++){
        opacity+=data[(py*width+px)*4+3];
      }
    }
    const coverage=opacity/(255*(2*reach+1)**2);
    if(coverage<.13) continue;
    const radius=pitch*.34*Math.min(1,.52+coverage);
    circles+=`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${radius.toFixed(2)}"/>`;
  }
  return circles?`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${circles}</svg>`:'';
}
