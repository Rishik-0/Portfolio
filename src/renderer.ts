import { discFragment, pointSize } from './particle-disc';
import { heroParticles } from './hero-particles';
import { skillsWordmark } from './wordmark';
import { type PointerFrame, type SurfacePointer } from './pointer-spring';
import { ramp } from './timeline';
import { orderedDither, spaceVertex, starfieldFragment, starfieldVertex } from './space-particles';
import { projectVertex } from './project-shader';
import { ChapterPlate, type ChapterFrame } from './chapter-motion';
import { chapterDots, chapterRings, mapSignal, signal } from './chapter-shader';

export type Rect = readonly [number, number, number, number];
export const TIERS = ['Static', 'Light', 'Balanced', 'Full'] as const;
export type Tier = 0 | 1 | 2 | 3;
const limits = [0, 390000, 760000, 1380000];
const ratios = [0, 1, 1.25, 1.5];

export interface Projection {
  from: string;
  to: string;
  a: Rect;
  b: Rect;
  progress: number;
  dark: boolean;
  time: number;
  sun: boolean;
  sunOpacity: number;
  pointer?: PointerFrame;
  ambient?: boolean;
  landscape?: number;
  release?: number;
  moon: readonly [number, number, number];
  pitch?: number;
  contrast?: number;
  opacity?: number;
  transparent?: boolean;
  parallax?: number;
  projectHover?: boolean;
  projectMotion?: PointerFrame;
}

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.0-p.y);
  gl_Position=vec4(p*2.0-1.0,0,1);
}`;

const palette = `
const vec3 PAPER=vec3(.968627,.968627,.952941);
const vec3 WHITE=vec3(.956863,.956863,.941176);
const vec3 BLACK=vec3(.047059);
const vec3 INK=vec3(.047059);
const vec3 DECOR=vec3(.207843);
`;

const backdrop = `#version 300 es
precision highp float;
out vec4 color;
uniform float sky;
${palette}
void main(){
  color=vec4(mix(PAPER,BLACK,sky),1.0);
}`;

const hoverUniforms = `
uniform vec4 pointer;
uniform vec4 impulses[4], impulseAges;
uniform float collisions;
`;

const displacement = `
vec2 displace(vec2 point,float limit){
  vec2 delta=point-pointer.xy;
  float r=length(delta);
  float falloff=1.0-smoothstep(10.0,120.0,r);
  vec2 offset=delta/max(10.0,r)*falloff*pointer.z*.74;
  if(pointer.w>.5){
    for(int i=0;i<4;i++){
      float age=impulseAges[i];
      if(age>.52) continue;
      vec2 outward=point-impulses[i].xy;
      float distance=length(outward);
      float t=age-distance/580.0;
      if(t<=0.0||distance>158.0) continue;
      vec2 velocity=impulses[i].zw;
      float local=1.0-smoothstep(20.0,158.0,distance);
      float wave=sin(t*34.0)*exp(-12.0*t)*local;
      offset+=(velocity*.86+outward/max(12.0,distance)*length(velocity)*.46)*wave;
    }
  }
  return offset*(limit/max(1.0,length(offset)));
}
`;

const collisionMotion = `
vec2 collide(vec2 point,float limit,out float light){
  vec2 offset=vec2(0);
  light=0.0;
  if(pointer.w<.5) return offset;
  for(int i=0;i<4;i++){
    float age=impulseAges[i];
    if(age>=.82) continue;
    vec2 velocity=impulses[i].zw;
    float speed=length(velocity);
    vec2 delta=point-impulses[i].xy;
    float radius=(45.0+40.0*speed)*clamp(screen.x/900.0,.78,1.0);
    float r=length(delta)/radius;
    if(r>=1.0) continue;
    float falloff=1.0-smoothstep(0.0,1.0,r);
    float spring=sin(age*14.5)*exp(-8.0*age)*(1.0-smoothstep(.48,.72,age));
    offset+=(velocity*.81+normalize(delta+vec2(.001))*(speed*.32+.035))*spring*20.0*falloff;
    float glow=exp(-4.8*age)*(1.0-smoothstep(.57,.82,age));
    light=max(light,(.47+.60*speed)*falloff*falloff*falloff*glow);
  }
  return offset*min(1.0,limit/max(.001,length(offset)));
}
vec3 illuminate(vec3 ink,float dark,float light){
  float silver=mix(.43,1.0,dark);
  return mix(ink,vec3(silver),clamp(light,0.0,1.0));
}
`;

const artVertex = `#version 300 es
precision highp float;
out vec4 tint;
${pointSize}
uniform vec2 screen;
uniform float scale,contrast,moonRadius,sameArt,coverage,parallax;
uniform vec4 areaA,areaB;
uniform vec2 camera, moonCenter;
uniform float ambient;
uniform vec3 projectCue;
uniform ivec4 region; // first grid column and row, column and row count
${hoverUniforms}
uniform vec4 timing; // progress, time, dark, visible moon
uniform vec3 styles; // dot pitch, source kind, destination kind
uniform sampler2D source,target;
${palette}
${displacement}
${collisionMotion}
${orderedDither}
float imageTone(sampler2D tex,vec4 area,vec2 point,float kind){
  if(kind<.5 || min(area.z,area.w)<1.0) return 0.0;
  vec2 q=(point-area.xy)/area.zw;
  if(projectCue.z>.0||length(projectCue.xy)>.0){
    q-=projectCue.xy*(.45+.55*q.y);
  }
  if(ambient>.0&&sameArt>.5){
    if(kind==8.0){
      vec2 radial=q-vec2(.46,.56);
      float outer=smoothstep(.12,.30,length(radial));
      q+=radial*outer*.018*sin(length(radial)*26.0-timing.y*1.7);
    }else if(kind==9.0){
      vec2 vinyl=(q-.5)*vec2(1.0,.5625);
      float angle=sin(timing.y*.44)*.065;
      q+=vec2(-vinyl.y,vinyl.x/.5625)*angle;
    }else if(kind==10.0){
      float terrain=smoothstep(.09,.16,q.x)*(1.0-smoothstep(.85,.91,q.x))*
        smoothstep(.40,.56,q.y)*(1.0-smoothstep(.73,.79,q.y));
      q.y+=terrain*.006*sin(q.x*14.0+q.y*8.0-timing.y*1.05);
    }
  }
  if(kind==2.0) q+=vec2(.018,-.032)*parallax*smoothstep(.35,1.0,q.y);
  if(kind==2.0&&camera.x>=0.0){
    float depth=smoothstep(.43,1.0,q.y);
    q.y-=(1.0-camera.x)*mix(.007,.040,depth);
  }
  if(kind==4.0&&camera.y>0.0) q.y-=camera.y*.082;
  if(kind==4.0&&ambient>.0){
    float swing=sin(timing.y*.31)*.014;
    q+=vec2(q.y-.5,.5-q.x)*swing;
  }
  if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1)))) return 0.0;
  float lod=max(0.0,log2(float(textureSize(tex,0).x)*styles.x/area.z)-1.38);
  float lum=textureLod(tex,q,lod).r;
  if(kind==11.0) return clamp((.978-lum)*contrast,0.0,1.0);
  if(kind<2.5){
    float edge=smoothstep(0.0,.13,q.x)*(1.0-smoothstep(.93,1.0,q.x))*smoothstep(0.0,.08,q.y);
    return pow(clamp((.972-lum)/.89,0.0,1.0),.84)*edge;
  }
  if(kind==5.0) return pow(clamp((.965-lum)/.51,0.0,1.0),.77);
  float gamma=kind==3.0||kind==8.0||kind==9.0?.62:kind==6.0?.78:.74;
  return pow(clamp((lum-.066)/.82,0.0,1.0),gamma);
}
void main(){
  float pitch=styles.x;
  int cols=region.z;
  ivec2 cell=region.xy+ivec2(gl_VertexID%cols,gl_VertexID/cols);
  vec2 center=(vec2(cell)+.5)*pitch;
  float order=ordered(cell);
  float strength;
  float dark=timing.z;
  float p=timing.x;
  vec2 flow=vec2(0);
  float lift=0.0;
  {
    vec2 sampleA=center,sampleB=center;
    bool gallery=styles.y>=3.0&&styles.z>=3.0&&styles.y!=4.0&&styles.z!=4.0&&sameArt<.5;
    float mid=sin(p*3.14159265);
    vec2 normalized=center/screen;
    float current=sin(normalized.y*9.0+normalized.x*5.0);
    if(gallery){
      vec2 q=(center-areaB.xy)/max(vec2(1),areaB.zw)-.5;
      float angle=(styles.y==8.0?1.0:-.72)*mid*.26;
      vec2 arc=vec2(q.y,-q.x)*angle*areaB.zw;
      vec2 currentFlow=vec2(current*4.5,sin(q.x*11.0+q.y*4.0)*13.0)*mid;
      sampleA+=arc+currentFlow;
      sampleB-=arc*.64+currentFlow*.65;
      lift=mid*(.35+.65*current*current);
      flow=vec2(current*6.0,sin(q.x*7.0+q.y*3.0)*12.0)*lift;
    }
    float a=imageTone(source,areaA,sampleA,styles.y);
    float b=sameArt>.5?a:imageTone(target,areaB,sampleB,styles.z);
    float sweep=center.x/screen.x*.27+center.y/screen.y*.18+(order-.5)*.11;
    float cross=smoothstep(sweep-.10,sweep+.50,p);
    cross=mix(p,cross,.65*sin(p*3.14159));
    if(camera.x>=0.0&&styles.z==2.0){
      float depth=clamp((center.y-areaB.y)/areaB.w,0.0,1.0);
      float start=.07+depth*.24+(order-.5)*.11;
      cross=mix(.07,1.0,smoothstep(start,start+.56,camera.x));
    }
    if(gallery){
      float lead=(normalized.y-.5)*.21+(normalized.x-.5)*.22;
      float departure=1.0-smoothstep(.15+lead,.69+lead,p);
      float formation=smoothstep(.37+lead-b*.13,1.0+lead-b*.23,p);
      strength=mix(max(a*departure,b*formation),mix(a,b,p),.24);
      // Complete both ends on the same grid and tone as the still prints.
      strength=mix(strength,mix(a,b,step(.5,p)),1.0-smoothstep(0.0,.19,mid));
    }else{
      strength=mix(a,b,cross);
    }
  }
  if(timing.w>.001){
    vec2 delta=center-moonCenter;
    vec2 moonPoint=delta/max(1.0,moonRadius);
    float disc=1.0-smoothstep(-pitch*.52,pitch*.52,length(delta)-moonRadius);
    float albedo=.86-.15*moonPoint.y+.10*sin(moonPoint.x*9.0+moonPoint.y*6.0)*cos(moonPoint.y*7.0);
    albedo-=.17*exp(-8.0*dot(moonPoint+vec2(-.35,.20),moonPoint+vec2(-.35,.20)));
    strength=max(strength,disc*albedo*timing.w);
  }
  strength=clamp(strength+(order-.5)*.105,0.0,1.0)*smoothstep(.013,.10,strength);
  vec2 point=center+flow*smoothstep(.012,.19,strength);
  float light=0.0;
  if(strength>.004){
    vec2 nudge=collisions>.5?collide(point,10.0,light):displace(point,pitch*2.15);
    point+=nudge*smoothstep(.025,.18,strength);
  }
  vec2 ndc=point/screen*2.0-1.0;
  gl_Position=strength>.004?vec4(ndc.x,-ndc.y,0,1):vec4(2,2,0,1);
  float diameter=max(.9,pitch*(.86-.13*lift+.12*light)*sqrt(strength))*scale;
  circularPoint(diameter);
  vec3 ink=mix(INK,PAPER,dark);
  if(ambient>.0&&styles.y==8.0&&sameArt>.5){
    vec2 q=(center-areaA.xy)/areaA.zw;
    vec2 signal=(q-vec2(.46,.56))*vec2(1.0,1.65);
    float mask=1.0-smoothstep(.09,.21,abs(q.x-.52));
    float pulse=pow(.5+.5*cos(length(signal)*49.0-timing.y*1.7),10.0);
    ink=mix(ink,vec3(.73),ambient*pulse*(1.0-mask)*.40);
  }else if(ambient>.0&&styles.y==9.0&&sameArt>.5){
    vec2 q=(center-areaA.xy)/areaA.zw;
    vec2 fromCenter=(q-.5)*vec2(1.0,.5625);
    float reflection=pow(.5+.5*cos(atan(fromCenter.y,fromCenter.x)-timing.y*.35),10.0);
    ink=mix(ink,vec3(.73),reflection*.23);
  }else if(ambient>.0&&styles.y==10.0&&sameArt>.5){
    vec2 q=(center-areaA.xy)/areaA.zw;
    float tracing=pow(.5+.5*cos(q.x*14.0-q.y*8.0-timing.y*.9),14.0);
    ink=mix(ink,vec3(.78),tracing*.24);
  }else if(ambient>.0&&styles.y==3.0&&sameArt>.5){
    vec2 q=(center-areaA.xy)/areaA.zw;
    vec2 cursor=abs(q-vec2(.543,.417));
    float mask=(1.0-smoothstep(.007,.010,cursor.x))*(1.0-smoothstep(.018,.023,cursor.y));
    float blink=smoothstep(-.36,.28,cos(timing.y*3.2));
    float sweep=mix(.54,.74,fract(timing.y*.36));
    float command=(1.0-smoothstep(.007,.021,abs(q.x-sweep)))*
      (1.0-smoothstep(.024,.043,abs(q.y-.44)))*smoothstep(.18,.72,strength);
    ink=mix(ink,vec3(.19),mask*(.96-blink*.91));
    ink=mix(ink,vec3(.68),command*.34);
  }
  if(projectCue.z>.0) ink=mix(ink,vec3(.83),.20*projectCue.z);
  tint=vec4(illuminate(ink,dark,light),coverage*min(1.0,smoothstep(0.0,.22,strength)*(1.0+light*.36*dark)));
}`;

const cinemaVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 terrain;
layout(location=1) in vec4 planet;
layout(location=2) in vec4 kerala;
out vec4 tint;
${pointSize}
uniform vec2 screen, motion;
uniform float scale, sky, rise, opacity, parallax, pitch, mapPitch, orbitTime;
uniform int shape;
uniform vec4 areaA, mapBox, field, phoneBox, holeBox;
${hoverUniforms}
${palette}
${collisionMotion}
${signal}
${mapSignal}

vec4 pose(int id){return id==0?terrain:id==1?planet:kerala;}
float luma(vec4 a){return mod(floor(a.z*65535.0+.5),32768.0)/32767.0;}
float uniqueCell(vec4 a){return 1.0-step(32768.0,floor(a.z*65535.0+.5));}
float planetSize(float value){return max(.70,pitch*.90*sqrt(value));}
float mapSize(float value){return max(.65,mapPitch*.84*sqrt(value));}
float planetExposure(float value){return smoothstep(.014,.21,value);}
float mapExposure(float value){return smoothstep(.013,.26,value);}
vec3 planetInk(float value){return mix(vec3(.71),WHITE,sqrt(value));}
vec3 mapInk(float value){return mix(vec3(.63),WHITE,sqrt(value));}
vec2 rotateBy(vec2 offset,float angle){
  float c=cos(angle),s=sin(angle);
  return vec2(offset.x*c-offset.y*s,offset.x*s+offset.y*c);
}
vec2 blackHole(out float tone,out float weight,out float diameter){
  float orbit=kerala.w;
  bool photon=orbit<.2;
  float span=clamp((orbit-.2)/.8,0.0,1.0);
  float radius=photon?1.022+.055*orbit/.2:1.16+2.42*span;
  float rate=photon?.14:.053+.34/(radius*radius);
  float angle=(planet.w-.5)*6.2831853+orbitTime*rate;
  float depth=sin(angle);
  vec2 disc=radius*vec2(cos(angle),depth*(photon?1.0:.235));
  if(!photon){
    float impact=length(disc);
    // The far side bends into the upper arc. Near particles retain the disk plane.
    float bent=.5*(impact+sqrt(impact*impact+4.16));
    float back=1.0-smoothstep(-.44,.08,depth);
    disc*=mix(1.0,bent/impact,back)/(1.0-.035*depth*radius);
  }
  float inner=smoothstep(1.018,1.090,length(disc));
  float band=.92+.08*cos(span*37.0+angle*.75);
  tone=photon?.89+.10*cos(angle+1.9):
    (.71-.27*span+.10*depth)*band+.14*exp(-9.0*span);
  weight=max(uniqueCell(planet),uniqueCell(kerala))*
    (photon?mix(.44,.91,inner):inner*(1.0-.57*smoothstep(.72,1.0,span)));
  diameter=max(.85,holeBox.z/296.0*(photon?.98:mix(.81,.61,span)));
  return rotateBy(disc,-.24)*(.12037*holeBox.z);
}
void finish(vec2 point,float diameter,vec3 ink,float visibility){
  vec2 ndc=point/screen*2.0-1.0;
  gl_Position=visibility>.004?vec4(ndc.x,-ndc.y,0,1):vec4(2,2,0,1);
  circularPoint(diameter*scale);
  tint=vec4(ink,visibility*opacity);
}

void main(){
  float p=motion.x, passage=motion.y;
  if(passage==1.0||passage==2.0){
    if(max(uniqueCell(planet),uniqueCell(kerala))<.5){
      finish(vec2(-50.0),.25,BLACK,0.0);
      return;
    }
    float tone,weight,diameter;
    vec2 offset=blackHole(tone,weight,diameter);
    vec2 center=holeBox.xy+holeBox.zw*.5;
    vec3 ink=vec3(tone);
    if(passage==1.0){
      if(p>=1.0){
        finish(center+offset,diameter,ink,weight);
        return;
      }
      float source=luma(planet);
      vec2 start=areaA.xy+planet.xy*areaA.zw;
      float light=0.0;
      if(collisions>.5) start+=collide(start,10.0,light)*smoothstep(.025,.16,source);
      float gather=smoothstep(.04+planet.w*.12,.94+planet.w*.05,p);
      vec2 bend=vec2(-offset.y,offset.x)*(.21*4.0*gather*(1.0-gather));
      finish(mix(start,center+offset,gather)+bend,
        mix(planetSize(source)*(1.0+.11*light),diameter,gather),
        mix(illuminate(planetInk(source),1.0,light),ink,gather),
        mix(planetExposure(source)*uniqueCell(planet),weight,gather));
      return;
    }
    // Push through the horizon while the same orbital tracks resolve into the map.
    float approach=smoothstep(.02,.62,p);
    float plunge=smoothstep(.14,.69,p);
    float zoom=1.0/(1.0-.93*plunge);
    float resolve=smoothstep(.21+kerala.y*.15,.74+kerala.y*.14,p);
    vec2 focus=mix(center,screen*vec2(.50,.49),approach);
    vec2 flight=focus+rotateBy(offset,approach*.32)*zoom*(1.0-.84*resolve);
    vec2 target=mapBox.xy+kerala.xy*mapBox.zw;
    float value=luma(kerala);
    finish(mix(flight,target,resolve),
      mix(diameter*(1.0+.38*approach),mapSize(value),resolve),mix(ink,mapInk(value),resolve),
      mix(weight,mapExposure(value)*uniqueCell(kerala),resolve));
    return;
  }

  vec4 a=pose(shape);
  if(uniqueCell(a)<.5){
    finish(vec2(-50.0),.25,BLACK,0.0);
    return;
  }
  float value=luma(a);
  vec2 point=areaA.xy+a.xy*areaA.zw;
  float coverage=1.0,light=0.0;
  if(shape==2){
    float retention=1.0;
    vec2 center=point;
    if(passage==3.0) bendMap(center,screen,field,phoneBox,mapPitch,p,point,light,retention);
    finish(point,mapSize(value)*(1.0+.18*light),mix(mapInk(value),WHITE,light*.62),mapExposure(value)*retention);
    return;
  }
  if(rise>=0.0){
    point.y+=(1.0-rise)*areaA.w*mix(.007,.040,smoothstep(.43,1.0,a.y));
    float start=.07+a.y*.24;
    coverage=mix(.07,1.0,smoothstep(start,start+.56,rise));
  }
  if(shape==0) point+=areaA.zw*vec2(-.018,.032)*parallax*smoothstep(.35,1.0,a.y);
  if(coverage>.005&&collisions>.5) point+=collide(point,10.0,light)*smoothstep(.025,.16,value);
  if(shape==1){
    finish(point,planetSize(value)*(1.0+.11*light),illuminate(planetInk(value),1.0,light),coverage*planetExposure(value));
  }else{
    finish(point,max(.8,pitch*(.87+light*.08)*sqrt(value)),illuminate(mix(INK,PAPER,sky),sky,light),
      min(1.0,coverage*smoothstep(.018,.23,value)*(1.0+light*.33*sky)));
  }
}`;

const skillsVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 poster;
layout(location=1) in vec4 letters;
out vec4 tint;
${pointSize}
uniform vec2 screen;
uniform vec4 sourceRect, titleRect;
uniform vec2 timing; // scroll progress and point pitch
uniform float scale;
${palette}

void main(){
  float p=timing.x;
  float keeper=1.0-step(.5,letters.z);
  float value=poster.z*2.0;
  float depth=poster.w;
  vec2 origin=sourceRect.xy+poster.xy*sourceRect.zw;
  vec2 destination=titleRect.xy+letters.xy*titleRect.zw;
  float row=floor(poster.y*17.0+.5)/17.0;
  float level=smoothstep(.05,.39,p);
  float align=smoothstep(.19,.52,p);
  float form=smoothstep(.50+letters.x*.08,.88+letters.x*.06,p);
  vec2 rows=vec2(mix(sourceRect.x,titleRect.x,align)+poster.x*mix(sourceRect.z,titleRect.z,align),
    mix(sourceRect.y+row*sourceRect.w,titleRect.y+row*titleRect.w,align));
  vec2 flow=vec2(mix(origin.x,rows.x,align),mix(origin.y,rows.y,level));
  vec2 point=mix(flow,destination,form);
  float startDot=timing.y*.87*sqrt(value);
  float endDot=2.0*letters.w*titleRect.z;
  float diameter=mix(max(.9,startDot),endDot,form);
  float coverage=mix(smoothstep(.006,.24,value),1.0,form);
  coverage*=mix(1.0-smoothstep(.59,.91,p),1.0,keeper)*(1.0-smoothstep(.93,1.0,p));
  float ink=mix(smoothstep(.36,.67,p+(depth-.5)*.20),1.0,form);
  vec2 ndc=point/screen*2.0-1.0;
  gl_Position=coverage>.003?vec4(ndc.x,-ndc.y,0,1):vec4(2,2,0,1);
  circularPoint(diameter*scale);
  vec3 tone=mix(vec3(.78),WHITE,ink);
  tint=vec4(tone,coverage);
}`;

const {pointer:heroPointer, grid:heroGrid, entrance:heroEntrance} = heroParticles;
const glNumber = (value:number) => value.toFixed(4);
const glyphVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 dotShape;
out vec4 tint;
${pointSize}
uniform vec2 screen;
uniform float scale;
uniform vec4 rect;
uniform vec3 pose;
uniform float lightInk, surfaceActive;
uniform vec4 strokes[${heroPointer.segments}];
uniform vec2 strokeState[${heroPointer.segments}];
${hoverUniforms}
${palette}
${displacement}
${collisionMotion}
const float RECOVERY=${glNumber(heroPointer.recovery)};
const float STIFFNESS=${glNumber(heroPointer.stiffness)};
const float DRAG=${glNumber(heroPointer.damping * .5)};
const float TRAVEL=${glNumber(heroPointer.displacement)};

float springResponse(float age){
  float t=max(0.0,age);
  float discriminant=STIFFNESS-DRAG*DRAG;
  float frequency=sqrt(abs(discriminant));
  float swing=t;
  if(frequency>.001){
    swing=(discriminant>0.0?sin(t*frequency):sinh(t*frequency))/frequency;
  }
  return max(0.0,exp(1.0-DRAG*t)*DRAG*swing);
}

vec2 surface(vec2 point,float pitch,out float glow){
  float radius=clamp(screen.x*${glNumber(heroPointer.radiusFraction)},
    ${glNumber(heroPointer.radiusRange[0])},${glNumber(heroPointer.radiusRange[1])});
  vec2 offset=vec2(0);
  glow=0.0;
  for(int i=0;i<${heroPointer.segments};i++){
    vec2 state=strokeState[i];
    if(state.x>=RECOVERY) continue;
    vec4 sweep=strokes[i];
    vec2 path=sweep.zw-sweep.xy;
    float along=clamp(dot(point-sweep.xy,path)/max(1.0,dot(path,path)),0.0,1.0);
    vec2 delta=point-mix(sweep.xy,sweep.zw,along);
    float distance=length(delta);
    float reach=radius*mix(.65,1.0,state.y);
    if(distance>=reach) continue;
    float age=state.x+.018-distance/mix(510.0,1020.0,state.y)+(1.0-along)*.016;
    float response=springResponse(age)*(1.0-smoothstep(RECOVERY-.15,RECOVERY,state.x));
    float falloff=1.0-smoothstep(0.0,reach,distance);
    vec2 normal=delta/max(pitch*1.7,distance);
    vec2 tangent=vec2(-normal.y,normal.x);
    vec2 direction=path/max(pitch,length(path));
    float force=response*falloff*falloff*state.y;
    float alignment=mix(.18,.86,state.y);
    offset+=(normal*(.88-alignment*.53)+direction*alignment+tangent*.07)*force;
    glow=max(glow,response*falloff*(.25+.75*state.y));
  }
  float limit=clamp(pitch*TRAVEL,${glNumber(heroPointer.displacementRange[0])},${glNumber(heroPointer.displacementRange[1])});
  return offset*(limit/(.58+length(offset)));
}

void main(){
  vec2 q=dotShape.xy;
  vec2 p=rect.xy+q*rect.zw;
  float diameter=dotShape.z*rect.z*2.0;
  float opacity=pose.z;
  float light=0.0;
  vec3 ink=mix(INK,PAPER,lightInk);
  if(lightInk<.5){
    float pitch=diameter/${glNumber(heroGrid.diameterRatio)};
    float time=pose.x/${glNumber(heroEntrance.duration)};
    if(time<1.0){
      float front=.075+${glNumber(heroEntrance.direction[0])}*q.x+${glNumber(heroEntrance.direction[1])}*q.y;
      float age=max(0.0,time-front);
      float crest=age*19.0*exp(1.0-age*19.0);
      float settle=smoothstep(0.0,${glNumber(heroEntrance.resolve)},age);
      float seed=smoothstep(.015,.17,time);
      p+=pitch*vec2(-.40,.23)*crest;
      diameter*=mix(.31,1.0,settle);
      opacity*=mix(.17*seed,1.0,settle);
      ink=mix(vec3(.44),INK,settle);
    }
    if(surfaceActive>.5){
      float live=smoothstep(.17,.46,time);
      p+=surface(p,pitch,light)*live;
      light*=live;
      diameter*=1.0+${glNumber(heroPointer.radiusGrowth)}*light;
    }
  }else{
    p+=displace(p,15.0);
  }
  opacity*=1.0-smoothstep(pose.y-.009,pose.y+.008,q.x);
  if(rect.z/rect.w<3.0&&q.y>.54) opacity*=smoothstep(.57,.98,pose.y);
  vec2 ndc=p/screen*2.0-1.0;
  gl_Position=opacity>.001&&diameter>0.0?vec4(ndc.x,-ndc.y,0,1):vec4(2,2,0,1);
  circularPoint(diameter*scale);
  tint=vec4(mix(ink,vec3(.50),light*${glNumber(heroPointer.illumination)}),opacity);
}`;

function makeProgram(gl: WebGL2RenderingContext,source: string, vertexSource=vertex) {
  const program=gl.createProgram();
  if(!program) throw new Error('WebGL program unavailable');
  for(const [type,text] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,source]] as const){
    const shader=gl.createShader(type);
    if(!shader) throw new Error('WebGL shader unavailable');
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(shader);gl.deleteShader(shader);gl.deleteProgram(program);throw new Error(log??'Shader compile failed');}
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const log=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw new Error(log??'Shader link failed');}
  const torchBlock=gl.getUniformBlockIndex(program,'ParticleTorch');
  if(torchBlock!==gl.INVALID_INDEX) gl.uniformBlockBinding(program,torchBlock,0);
  return program;
}

function locations<K extends string>(gl:WebGL2RenderingContext,p:WebGLProgram,keys:K[]){
  return Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)])) as Record<K,WebGLUniformLocation|null>;
}
function kind(id:string){
  if(!id) return 0;
  if(id==='mountain') return 2;
  if(id==='kerala') return 5;
  if(id==='auranr') return 8;
  if(id==='melofi') return 9;
  if(id==='portfolio') return 10;
  if(id==='print') return 11;
  return id==='observation'?4:3;
}

function cinemaPose(id: string) {
  return id==='mountain'?0:id==='observation'?1:-1;
}
const cinemaUniforms=['screen','scale','sky','rise','opacity','parallax','shape','pitch','mapPitch','areaA','mapBox','field','phoneBox','holeBox','orbitTime','motion','collisions','pointer','impulses[0]','impulseAges'] as const;
const skillUniforms=['screen','scale','sourceRect','titleRect','timing'] as const;
const projectUniforms=['screen','bounds','weights','timing','cursor'] as const;
type PointPoses={vao:WebGLVertexArrayObject;buffer:WebGLBuffer;count:number};
type PointProgram<K extends string>=PointPoses&{
  program:WebGLProgram; uniforms:Record<K,WebGLUniformLocation|null>;
};
type PointerUniforms=Record<'collisions'|'pointer'|'impulses[0]'|'impulseAges',WebGLUniformLocation|null>;

function matchSkillsHeading(data:ArrayBuffer) {
  const points=skillsWordmark().points;
  const packed=new Uint16Array(data);
  const order=Array.from({length:packed.length/8},(_,i)=>i*8+4);
  const path=(x:number,y:number)=>Math.floor(x/4096)*65536+y;
  order.sort((a,b)=>path(packed[a],packed[a+1])-path(packed[b],packed[b+1]));
  const targets=Array.from({length:points.length/3},(_,i)=>i*3);
  targets.sort((a,b)=>path(points[a]*65535,points[a+1]*65535)-path(points[b]*65535,points[b+1]*65535));
  let previous=-1;
  for(const [rank,at] of order.entries()){
    const slot=Math.floor(rank*targets.length/order.length);
    const point=targets[slot];
    packed[at]=Math.round(points[point]*65535);
    packed[at+1]=Math.round(points[point+1]*65535);
    packed[at+2]=slot===previous?65535:32767;
    packed[at+3]=Math.round(points[point+2]*65535);
    previous=slot;
  }
}

export function makeRenderer(canvas: HTMLCanvasElement){
  const context=canvas.getContext('webgl2',{alpha:true,depth:false,stencil:false,antialias:false});
  if(!context) throw new Error('WebGL 2 unavailable');
  const gl=context;
  const torchBuffer=gl.createBuffer();
  if(!torchBuffer) throw new Error('Particle lighting buffer unavailable');
  const torchData=new Float32Array(4);
  gl.bindBuffer(gl.UNIFORM_BUFFER,torchBuffer);
  gl.bufferData(gl.UNIFORM_BUFFER,torchData,gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER,0,torchBuffer);
  const art=makeProgram(gl,discFragment,artVertex);
  const glyph=makeProgram(gl,discFragment,glyphVertex);
  const background=makeProgram(gl,backdrop);
  const space=makeProgram(gl,discFragment,spaceVertex);
  const stars=makeProgram(gl,starfieldFragment,starfieldVertex);
  const a=locations(gl,art,['screen','scale','contrast','coverage','parallax','moonRadius','sameArt','areaA','areaB','pointer','impulses[0]','impulseAges','moonCenter','camera','ambient','projectCue','region','collisions','timing','styles','source','target']);
  const g=locations(gl,glyph,['screen','scale','rect','pointer','impulses[0]','impulseAges','collisions','pose','lightInk','surfaceActive','strokes[0]','strokeState[0]']);
  const bg=locations(gl,background,['sky']);
  const s=locations(gl,space,['screen','scale','pitch','moon','sunColumns','flight','opening']);
  const starUniforms=locations(gl,stars,['screen','drift','quiet','signature','gather','anchors[0]','flight','baseCount','horizon']);
  const signatureAnchors=new Float32Array(12);
  const textures=new Map<string,WebGLTexture>();
  const dots=new Map<string,{vao:WebGLVertexArrayObject;buffer:WebGLBuffer;count:number}>();
  const pending=new Set<string>();
  const blank=gl.createTexture();
  if(!blank) throw new Error('Texture unavailable');
  gl.bindTexture(gl.TEXTURE_2D,blank);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  let width=1,height=1,quality:Tier=1,dead=false,scale=1,pixelRatio=1,effectsReduced=false;
  const chapterPitch=()=>width<700?4.5:quality===1?5.6:4.8;
  const root=import.meta.env.BASE_URL+'art/';
  let cinema: (PointProgram<typeof cinemaUniforms[number]>&{columns:readonly number[]}) | undefined;
  let skillPoints: (PointProgram<typeof skillUniforms[number]>&{columns:number}) | undefined;
  let projectPoints: PointProgram<typeof projectUniforms[number]> | undefined;
  let projectsPending=false;
  let chapterPrograms: ReturnType<typeof makeChapterPrograms> | undefined;
  let chapterFailed=false;
  function makeChapterPrograms(){
    const dots=makeProgram(gl,discFragment,chapterDots(palette,orderedDither));
    const rings=makeProgram(gl,discFragment,chapterRings(palette,orderedDither));
    const keys=['screen','field','phoneBox','timing','grid','mode','phone'] as const;
    return {
      dots,rings,
      points:locations(gl,dots,[...keys,'mapBox','cursor','region','kerala','rasterMap']),
      waves:locations(gl,rings,[...keys,'pointsPerRing']),
    };
  }
  function prepareChapters(){
    if(chapterPrograms||chapterFailed||dead||gl.isContextLost()) return;
    try { chapterPrograms=makeChapterPrograms(); }
    catch(error){ chapterFailed=true;warnPoints(error); }
  }
  const ready=(id:string)=>!id||textures.has(id)||dots.has(id)||Boolean(cinema&&cinemaPose(id)>=0);
  let cinemaPending=false, skillsPending=false;
  function uploadPointer(uniforms: PointerUniforms, pointer?: PointerFrame) {
    gl.uniform1f(uniforms.collisions,Number(Boolean(pointer?.collisions)));
    if (!pointer) {
      gl.uniform4f(uniforms.pointer,-300,-300,0,0);
      return;
    }
    gl.uniform4f(uniforms.pointer,pointer.x,pointer.y,pointer.pressure,Number(pointer.hasImpulses));
    if (pointer.hasImpulses) {
      gl.uniform4fv(uniforms['impulses[0]'],pointer.impulses);
      gl.uniform4fv(uniforms.impulseAges,pointer.ages);
    }
  }
  const blend=()=>{
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  };
  async function loadPoses<K extends string>(file: string, count: number, vertexSource: string, names: readonly K[], remap?: (data:ArrayBuffer)=>void) {
    const response=await fetch(root+file);
    if(!response.ok||!response.body) throw new Error('Point poses unavailable: '+file);
    let data=await response.arrayBuffer();
    const bytes=new Uint8Array(data);
    // Some static servers apply Content-Encoding before the browser supplies the body.
    if(bytes[0]===31&&bytes[1]===139) {
      const unpacked=new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')));
      data=await unpacked.arrayBuffer();
    }
    const stride=count*8;
    if(dead||gl.isContextLost()||!data.byteLength||data.byteLength%stride) return;
    remap?.(data);
    const program=makeProgram(gl,discFragment,vertexSource);
    const vao=gl.createVertexArray(),buffer=gl.createBuffer();
    if(!vao||!buffer){
      gl.deleteProgram(program);
      if(vao) gl.deleteVertexArray(vao);
      if(buffer) gl.deleteBuffer(buffer);
      return;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(let i=0;i<count;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.UNSIGNED_SHORT,true,stride,i*8);
    }
    gl.bindVertexArray(null);
    return {program,uniforms:locations(gl,program,[...names]),vao,buffer,count:data.byteLength/stride,data};
  }
  function warnPoints(error: unknown) {
    if(import.meta.env.DEV||location.search.includes('review=1')) console.warn('Point poses unavailable',error);
  }
  function setLettering(id:string, points:Float32Array) {
    if(dead||gl.isContextLost()) return false;
    const old=dots.get(id);
    const vao=old?.vao??gl.createVertexArray();
    const buffer=old?.buffer??gl.createBuffer();
    if(!vao||!buffer) return false;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindVertexArray(null);
    dots.set(id,{vao,buffer,count:points.length/3});
    return true;
  }

  return {
    ready,
    setLettering,
    setEffectsReduced(value:boolean){effectsReduced=value;},
    projectsReady:()=>Boolean(projectPoints),
    loadProjects(){
      if(projectPoints||projectsPending) return;
      projectsPending=true;
      return loadPoses('project-flow.bin.gz',4,projectVertex,projectUniforms)
        .then(result=>{
          if(!result) return;
          const {data:_,...points}=result;
          projectPoints=points;
        }).catch(warnPoints).finally(()=>{projectsPending=false;});
    },
    projectFlow(bounds:Rect,pose:Float32Array,opacity:number,time:number,pointer?:PointerFrame){
      const points=projectPoints;
      if(!points||gl.isContextLost()) return false;
      blend();
      gl.useProgram(points.program);
      gl.bindVertexArray(points.vao);
      const u=points.uniforms;
      const energy=pointer?1-ramp(Math.min(pointer.ages[0],pointer.ages[1],pointer.ages[2],pointer.ages[3]),.09,.73):0;
      gl.uniform2f(u.screen,width,height);
      gl.uniform4f(u.bounds,...bounds);
      gl.uniform4fv(u.weights,pose);
      gl.uniform4f(u.timing,opacity,scale,time,energy);
      gl.uniform2f(u.cursor,pointer?.x??-400,pointer?.y??-400);
      gl.drawArrays(gl.POINTS,0,quality===1?Math.floor(points.count*.73):points.count);
      gl.bindVertexArray(null);
      return true;
    },
    loadCinema(light: boolean) {
      if(cinema||cinemaPending) return;
      cinemaPending=true;
      const columns=light?[168,150,76]:[296,224,106];
      return loadPoses(light?'cinema-light.bin.gz':'cinema-balanced.bin.gz',3,cinemaVertex,cinemaUniforms)
        .then(result=>{
          if(!result) return;
          const {data:_,...points}=result;
          cinema={...points,columns};
        }).catch(warnPoints).finally(()=>{cinemaPending=false;});
    },
    skillsReady:()=>Boolean(skillPoints),
    loadSkills(light: boolean) {
      if(skillPoints||skillsPending) return;
      skillsPending=true;
      return loadPoses(light?'skills-light.bin.gz':'skills-balanced.bin.gz',2,skillsVertex,skillUniforms,matchSkillsHeading)
        .then(result=>{
          if(!result) return;
          const {data:_,...points}=result;
          skillPoints={...points,columns:light?110:176};
        }).catch(warnPoints);
    },
    skillsPass(source:Rect,title:Rect,progress:number) {
      const points=skillPoints;
      if(!points||gl.isContextLost()) return false;
      blend();
      gl.useProgram(points.program);
      gl.bindVertexArray(points.vao);
      const u=points.uniforms;
      gl.uniform2f(u.screen,width,height);
      gl.uniform1f(u.scale,scale);
      gl.uniform4f(u.sourceRect,...source);
      gl.uniform4f(u.titleRect,...title);
      gl.uniform2f(u.timing,progress,source[2]/points.columns);
      gl.drawArrays(gl.POINTS,0,points.count);
      gl.bindVertexArray(null);
      return true;
    },
    load(id:string,asset?:string,still?:HTMLImageElement){
      if(!id||pending.has(id)||cinema&&cinemaPose(id)>=0) return;
      pending.add(id);
      const imageFile=asset??id+'.webp';
      if(imageFile.endsWith('.svg')){
        return fetch(root+imageFile.replace('.svg','.dots')).then(response=>{
          if(!response.ok) throw new Error('Glyph data unavailable');
          return response.arrayBuffer();
        }).then(data=>{
          if(dead) return;
          const points=new Float32Array(data);
          if(id==='name-desktop'){
            const count=points.length/3;
            for(let i=0;i<6;i++){
              const index=Math.floor(count*(i+.5)/6)*3;
              signatureAnchors[i*2]=points[index];
              signatureAnchors[i*2+1]=points[index+1];
            }
          }
          setLettering(id,points);
        }).catch(()=>{pending.delete(id);});
      }
      function decode(source: string){
        const image=new Image();
        image.src=source;
        return image.decode().then(()=>image);
      }
      const source=asset?root+asset:still?.src??root+imageFile;
      const decoded=still?.complete&&still.naturalWidth&&still.src===source
        ?Promise.resolve(still):decode(source);
      return decoded.catch(()=>{
        if(dead) throw new Error('Renderer disposed');
        // Reuse the poster if the separate halftone source is unavailable.
        if(still && still.src!==source) return decode(still.src);
        const retry=new URL(source,location.href);
        retry.searchParams.set('retry','1');
        return decode(retry.href);
      }).then(image=>{
        if(dead) return;
        const texture=gl.createTexture();
        if(!texture) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        textures.set(id,texture);

      }).catch(()=>{pending.delete(id);});
    },
    resize(w:number,h:number,tier:Tier){
      if(width===w&&height===h&&quality===tier&&pixelRatio===devicePixelRatio) return;
      width=w;height=h;quality=tier;pixelRatio=devicePixelRatio;
      const resolution=Math.min(pixelRatio,ratios[tier],Math.sqrt(limits[tier]/(w*h)));
      canvas.width=Math.max(1,Math.round(w*resolution));
      canvas.height=Math.max(1,Math.round(h*resolution));
      scale=Math.min(gl.drawingBufferWidth/w,gl.drawingBufferHeight/h);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    },
    setTorch(x:number,y:number,radius:number,strength:number){
      const sx=gl.drawingBufferWidth/width, sy=gl.drawingBufferHeight/height;
      const cx=Math.fround(x*sx),cy=Math.fround((height-y)*sy);
      const inverse=Math.fround(1/(radius*radius*sx*sy));
      const power=Math.fround(strength);
      if(!power&&!torchData[3]||torchData[0]===cx&&torchData[1]===cy&&torchData[2]===inverse&&torchData[3]===power) return;
      torchData[0]=cx;torchData[1]=cy;torchData[2]=inverse;torchData[3]=power;
      gl.bindBuffer(gl.UNIFORM_BUFFER,torchBuffer);
      gl.bufferSubData(gl.UNIFORM_BUFFER,0,torchData);
    },
    begin(){
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    starfield(horizontal:number,vertical:number,trail:number,opacity:number,quietText:number,
      quietGallery:number,signature:Rect,gather:number,turn:number,advance:number,warp:number,direction:number,horizon:Rect){
      if(gl.isContextLost()) return;
      const u=starUniforms;
      blend();
      gl.useProgram(stars);
      gl.bindVertexArray(null);
      gl.uniform2f(u.screen,width,height);
      gl.uniform4f(u.drift,horizontal,vertical,trail,opacity);
      gl.uniform2f(u.quiet,quietText,quietGallery);
      gl.uniform4f(u.signature,...signature);
      gl.uniform1f(u.gather,dots.has('name-desktop')?gather:0);
      gl.uniform2fv(u['anchors[0]'],signatureAnchors);
      const baseCount=effectsReduced?(width<700?40:72):width<700?62:quality===1?86:quality===3?144:122;
      gl.uniform1i(u.baseCount,baseCount);
      gl.uniform4f(u.flight,turn,advance,warp,direction);
      gl.uniform4f(u.horizon,...horizon);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,baseCount+(warp>.001?(effectsReduced?48:width<700?72:145):0));
    },
    space(moon:Projection['moon'], progress:number, camera:number, darkness:number, tunnel:number, time=0, intro=0){
      const pitch=width<700?4.6:quality===1?6.4:5.8;
      const columns=Math.ceil(moon[2]*2/pitch)+4;
      const tunnelPoints=effectsReduced?1800:quality===1?2600:quality===2?5200:8000;
      blend();
      gl.useProgram(space);
      gl.uniform2f(s.screen,width,height);
      gl.uniform1f(s.scale,scale);
      gl.uniform1f(s.pitch,pitch);
      gl.uniform3f(s.moon,...moon);
      gl.uniform1i(s.sunColumns,columns);
      gl.uniform4f(s.flight,progress,camera,darkness,tunnel);
      gl.uniform2f(s.opening,time,intro);
      const count=intro>0?Math.ceil(width/11)*Math.ceil(height/11):columns*columns+tunnelPoints;
      gl.drawArrays(gl.POINTS,0,count);
    },
    prepareChapters,
    blackHole(saturn:Rect,hole:Rect,p:number,time:number,pointer?:PointerFrame){
      const packed=cinema;
      if(!packed||gl.isContextLost()) return false;
      const u=packed.uniforms;
      blend();
      gl.useProgram(packed.program);
      gl.bindVertexArray(packed.vao);
      gl.uniform2f(u.screen,width,height);
      gl.uniform1f(u.scale,scale);
      gl.uniform1f(u.opacity,1);
      gl.uniform1f(u.sky,1);
      gl.uniform1f(u.pitch,saturn[2]/packed.columns[1]);
      gl.uniform4f(u.areaA,...saturn);
      gl.uniform4f(u.holeBox,...hole);
      gl.uniform2f(u.motion,p,1);
      gl.uniform1f(u.orbitTime,time);
      uploadPointer(u,pointer);
      gl.drawArrays(gl.POINTS,0,packed.count);
      gl.bindVertexArray(null);
      return true;
    },
    chapters(f:ChapterFrame,phone:Rect,hole:Rect){
      const mapTexture=textures.get('kerala');
      const phoneTexture=textures.get('auranr-device');
      const forming=f.mode===ChapterPlate.Formation;
      const signal=f.mode===ChapterPlate.Signal;
      const needsMap=f.mode!==ChapterPlate.Aura;
      const needsPhone=f.mode>=ChapterPlate.Signal;
      const packed=needsMap?cinema:undefined;
      if(chapterFailed||gl.isContextLost()||forming&&!packed||
        needsMap&&!packed&&!mapTexture||needsPhone&&!phoneTexture) return false;
      prepareChapters();
      if(!chapterPrograms) return false;
      const {dots,rings,points,waves}=chapterPrograms;
      const pitch=chapterPitch();
      const [x,y]=f.origin;
      const pad=pitch*3;
      if(packed&&(!signal||f.progress<.908)){
        const u=packed.uniforms;
        blend();
        gl.useProgram(packed.program);
        gl.bindVertexArray(packed.vao);
        gl.uniform2f(u.screen,width,height);
        gl.uniform1f(u.scale,scale);
        gl.uniform1f(u.opacity,1);
        gl.uniform1f(u.rise,-1);
        gl.uniform1f(u.parallax,0);
        gl.uniform1f(u.sky,1);
        gl.uniform1i(u.shape,2);
        gl.uniform4f(u.areaA,...f.map);
        gl.uniform4f(u.mapBox,...f.map);
        gl.uniform4f(u.field,x,y,f.activation,f.band);
        gl.uniform4f(u.phoneBox,...phone);
        gl.uniform2f(u.motion,f.progress,forming?2:signal?3:0);
        if(forming){
          gl.uniform4f(u.holeBox,...hole);
          gl.uniform1f(u.orbitTime,f.time);
        }
        gl.uniform1f(u.mapPitch,f.map[2]/packed.columns[2]);
        uploadPointer(u);
        gl.drawArrays(gl.POINTS,0,packed.count);
        gl.bindVertexArray(null);
      }
      let left=width,top=height,right=0,bottom=0;
      if(needsMap&&!packed&&(!signal||f.progress<.91)){
        left=f.map[0];top=f.map[1];right=left+f.map[2];bottom=top+f.map[3];
      }
      if(needsPhone&&(!signal||f.progress>.67)){
        left=Math.min(left,phone[0]);top=Math.min(top,phone[1]);
        right=Math.max(right,phone[0]+phone[2]);bottom=Math.max(bottom,phone[1]+phone[3]);
      }
      const col=Math.max(0,Math.floor((left-pad)/pitch));
      const row=Math.max(0,Math.floor((top-pad)/pitch));
      const cols=Math.min(Math.ceil(width/pitch),Math.ceil((right+pad)/pitch))-col;
      const rows=Math.min(Math.ceil(height/pitch),Math.ceil((bottom+pad)/pitch))-row;
      blend();
      type PlateUniforms=Pick<typeof points,'screen'|'field'|'phoneBox'|'timing'|'grid'|'mode'|'phone'>;
      function plate(u:PlateUniforms) {
        gl.uniform2f(u.screen,width,height);
        gl.uniform4f(u.field,x,y,f.activation,f.band);
        gl.uniform4f(u.phoneBox,...phone);
        gl.uniform4f(u.timing,f.progress,f.time,f.activation,0);
        gl.uniform3f(u.grid,pitch,scale,f.opacity);
        gl.uniform1i(u.mode,f.mode);
        gl.uniform1i(u.phone,1);
      }
      if(needsPhone){
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D,phoneTexture??blank);
      }
      if(cols>0&&rows>0){
        gl.useProgram(dots);
        plate(points);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D,mapTexture??blank);
        gl.uniform1i(points.kerala,0);
        gl.uniform4f(points.mapBox,...f.map);
        gl.uniform1i(points.rasterMap,Number(needsMap&&!packed));
        gl.uniform3f(points.cursor,f.pointerX,f.pointerY,f.pointerLight);
        gl.uniform4i(points.region,col,row,cols,rows);
        gl.drawArrays(gl.POINTS,0,cols*rows);
      }
      if((!forming||f.activation>0)&&(!signal||f.progress>.16)){
        // The shader indexes a maximum slot count per ring. Bound it to the
        // largest possible ring in this frame while preserving sample order.
        const life=Math.min(1,Math.max(0,(f.progress-.1425)/.47));
        const signalRadius=2+1.065*Math.min(Math.max(width,height)*.66,Math.hypot(width,height)*.64)*Math.pow(life,.94);
        const tilt=ramp(f.progress,.65,.98);
        const outer=(145+6*51)*phone[2]/1280;
        const radius=signal?outer*tilt+signalRadius*(1-tilt):outer;
        const count=f.mode<=ChapterPlate.Map?100:Math.max(12,Math.ceil((radius+8)*6.284/(pitch*1.35)));
        gl.useProgram(rings);
        plate(waves);
        gl.uniform1i(waves.pointsPerRing,count);
        gl.drawArrays(gl.POINTS,0,count*(f.mode<=ChapterPlate.Map?2:7));
      }
      return true;
    },
    art(f:Projection){
      if(gl.isContextLost()||!ready(f.from)||!ready(f.to)) return false;
      const [mx,my,moonRadius]=f.moon;
      const pitch=f.pitch??(width<700?4.6:quality===1?6.4:5.8);
      const sky=Number(f.dark);
      if(!f.transparent){
        gl.disable(gl.BLEND);
        gl.useProgram(background);
        gl.uniform1f(bg.sky,sky);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }

      const shapeA=cinemaPose(f.from), shapeB=cinemaPose(f.to);
      const developing=f.landscape!==undefined&&shapeB===0;
      const cloud=cinema&&(developing||shapeA>=0&&shapeB>=0)?cinema:undefined;
      blend();
      if(cloud){
        const u=cloud.uniforms;
        gl.useProgram(cloud.program);
        gl.bindVertexArray(cloud.vao);
        gl.uniform2f(u.screen,width,height);
        gl.uniform1f(u.scale,scale);
        gl.uniform1f(u.rise,f.landscape??-1);
        gl.uniform1f(u.opacity,f.opacity??1);
        gl.uniform1f(u.parallax,f.parallax??0);
        gl.uniform2f(u.motion,f.progress,0);
        uploadPointer(u,f.pointer);
        const shape=developing?0:shapeA;
        const bounds=developing?f.b:f.a;
        gl.uniform1f(u.sky,sky);
        gl.uniform1i(u.shape,shape);
        gl.uniform1f(u.pitch,bounds[2]/cloud.columns[shape]);
        gl.uniform4f(u.areaA,...bounds);
        gl.drawArrays(gl.POINTS,0,cloud.count);
        gl.bindVertexArray(null);
      }

      // The moon and project plates share the existing grid renderer.
      // When a point pose owns a plate, the grid does not draw a second copy.
      const from=cloud?'':f.from;
      const to=cloud?'':f.to;
      const sun=f.sun&&f.sunOpacity>.001;
      if(!from&&!to&&!sun) return true;
      gl.useProgram(art);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,textures.get(from)??blank);
      gl.uniform1i(a.source,0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,textures.get(to)??blank);
      gl.uniform1i(a.target,1);
      gl.uniform2f(a.screen,width,height);
      gl.uniform1f(a.scale,scale);
      gl.uniform1f(a.contrast,f.contrast??1);
      gl.uniform1f(a.coverage,f.opacity??1);
      gl.uniform1f(a.parallax,f.parallax??0);
      gl.uniform1f(a.moonRadius,moonRadius);
      gl.uniform1f(a.sameArt,Number(from===to&&f.a===f.b));
      gl.uniform4f(a.areaA,...f.a);gl.uniform4f(a.areaB,...f.b);
      uploadPointer(a,f.pointer);
      gl.uniform2f(a.moonCenter,mx,my);
      gl.uniform2f(a.camera,f.landscape??-1,f.release??0);
      gl.uniform1f(a.ambient,Number(Boolean(f.ambient)));
      const motion=f.projectMotion;
      const [artLeft,artTop,artWidth,artHeight]=f.a;
      const age=motion?Math.min(...motion.ages):1;
      const drift=motion?(1-ramp(age,.12,.82))*.024:0;
      gl.uniform3f(a.projectCue,motion?((motion.x-artLeft)/Math.max(1,artWidth)-.5)*drift:0,
        motion?((motion.y-artTop)/Math.max(1,artHeight)-.5)*drift:0,Number(Boolean(f.projectHover)));
      gl.uniform4f(a.timing,f.progress,f.time,sky,sun?f.sunOpacity:0);
      gl.uniform3f(a.styles,pitch,kind(from),kind(to));

      // Keep cell IDs in screen space while skipping vertices outside the art.
      const boundsA=from?f.a:f.b;
      const boundsB=to?f.b:f.a;
      const moonOnly=sun&&!from&&!to;
      const margin=36;
      const columns=Math.ceil(width/pitch),rows=Math.ceil(height/pitch);
      const left=moonOnly?mx-moonRadius:Math.min(boundsA[0],boundsB[0]);
      const top=moonOnly?my-moonRadius:Math.min(boundsA[1],boundsB[1]);
      const right=moonOnly?mx+moonRadius:Math.max(boundsA[0]+boundsA[2],boundsB[0]+boundsB[2]);
      const bottom=moonOnly?my+moonRadius:Math.max(boundsA[1]+boundsA[3],boundsB[1]+boundsB[3]);
      const col=sun&&!moonOnly?0:Math.max(0,Math.min(columns,Math.floor((left-margin)/pitch)));
      const row=sun&&!moonOnly?0:Math.max(0,Math.min(rows,Math.floor((top-margin)/pitch)));
      const spanX=sun&&!moonOnly?columns:Math.max(1,Math.min(columns,Math.ceil((right+margin)/pitch))-col);
      const spanY=sun&&!moonOnly?rows:from||to||sun?Math.max(0,Math.min(rows,Math.ceil((bottom+margin)/pitch))-row):0;
      gl.uniform4i(a.region,col,row,spanX,spanY);
      gl.drawArrays(gl.POINTS,0,spanX*spanY);
      return true;
    },
    lettering(id:string,rect:Rect,time:number,shutter:number,opacity:number,pointer?:PointerFrame,lightInk=false,surface?:SurfacePointer){
      const data=dots.get(id);
      if(!data) return false;
      blend();
      gl.useProgram(glyph);
      gl.bindVertexArray(data.vao);
      gl.uniform2f(g.screen,width,height);
      gl.uniform1f(g.scale,scale);
      gl.uniform4f(g.rect,...rect);
      uploadPointer(g,pointer);
      gl.uniform3f(g.pose,time,shutter,opacity);
      gl.uniform1f(g.lightInk,lightInk ? .58+.42*Math.max(0,Math.min(1,pointer?.pressure??0)) : 0);
      gl.uniform1f(g.surfaceActive,Number(Boolean(surface)));
      if(surface){
        gl.uniform4fv(g['strokes[0]'],surface.segments);
        gl.uniform2fv(g['strokeState[0]'],surface.state);
      }
      gl.drawArrays(gl.POINTS,0,data.count);
      gl.bindVertexArray(null);
      return true;
    },
    dispose(){
      dead=true;
      for(const texture of textures.values()) gl.deleteTexture(texture);
      for(const {vao,buffer} of dots.values()){gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);}
      for(const points of [cinema,skillPoints,projectPoints]) if(points){
        gl.deleteVertexArray(points.vao);gl.deleteBuffer(points.buffer);gl.deleteProgram(points.program);
      }
      if(chapterPrograms){
        for(const program of [chapterPrograms.dots,chapterPrograms.rings]) gl.deleteProgram(program);
      }
      gl.deleteBuffer(torchBuffer);gl.deleteTexture(blank);gl.deleteProgram(art);gl.deleteProgram(glyph);gl.deleteProgram(background);gl.deleteProgram(space);gl.deleteProgram(stars);
      canvas.width=1;canvas.height=1;
    },
  };
}
