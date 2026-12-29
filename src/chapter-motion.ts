import { markers } from './markers.mjs';
import { mix, ramp } from './timeline';
import type { Rect } from './renderer';

const campus=markers.find(marker=>marker.label==='Amritapuri')!;
const campusX=campus.x/100, campusY=campus.y/100;

export const chapterMotion={
  radialBand:.054,
  mapSpotlight:.68,
  mapDock:[.74,1] as const,
  education:[.89,.99] as const,
  focus:[0,.23] as const,
  heading:[.88,.955] as const,
} as const;

export const ChapterPlate={Formation:1, Map:2, Signal:3, Aura:4} as const;
type Plate=typeof ChapterPlate[keyof typeof ChapterPlate];

export class ChapterFrame {
  mode:Plate=ChapterPlate.Map;
  map:[number,number,number,number]=[0,0,1,1];
  origin:[number,number]=[0,0];
  progress=0;
  band=1;
  activation=1;
  time=0;
  pointerX=-500;
  pointerY=-500;
  pointerLight=0;
  opacity=1;

  set(mode:Plate,p:number,width:number,height:number,map:Rect,compact:boolean) {
    const tuning=chapterMotion;
    this.mode=mode;
    this.progress=p;
    const forming=mode===ChapterPlate.Formation;
    const signal=mode===ChapterPlate.Signal;
    const scale=signal?1+.13*ramp(p,...tuning.focus):1;
    const anchorX=map[0]+map[2]*campusX, anchorY=map[1]+map[3]*campusY;
    const largeHeight=Math.min(height*(compact?.60:tuning.mapSpotlight),width*.88*9/8);
    const dock=forming?ramp(p,...tuning.mapDock):1;
    const w=forming?mix(largeHeight*8/9,map[2],dock):map[2]*scale;
    const h=forming?mix(largeHeight,map[3],dock):map[3]*scale;
    this.map[0]=forming?mix((width-w)*.5,map[0],dock):anchorX-w*campusX;
    this.map[1]=forming?mix((height-h)*.5,map[1],dock):anchorY-h*campusY;
    this.map[2]=w;
    this.map[3]=h;
    this.origin[0]=this.map[0]+w*campusX;
    this.origin[1]=this.map[1]+h*campusY;
    this.activation=forming?ramp(p,...tuning.education):1;
    this.band=Math.max(19,height*tuning.radialBand);
  }
}
