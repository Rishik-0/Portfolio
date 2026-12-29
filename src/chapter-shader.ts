import { pointSize } from './particle-disc';

// Image-sampled fallback for the map and device.
const mapTone = `
float relief(sampler2D image,vec4 box,vec2 center,float pitch){
  vec2 uv=(center-box.xy)/max(vec2(1),box.zw);
  if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return 0.0;
  float level=max(0.0,log2(float(textureSize(image,0).x)*pitch/max(1.0,box.z))-.85);
  return pow(clamp((.970-textureLod(image,uv,level).r)/.52,0.0,1.0),.8);
}
float mapDensity(float tone,float order){
  return clamp(tone+(order-.5)*.09,0.0,1.0)*smoothstep(.018,.115,tone);
}
`;

const textureSamples = `
vec4 plate(sampler2D image,vec4 box,vec2 point,float pitch){
  vec2 uv=(point-box.xy)/max(box.zw,vec2(1));
  if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return vec4(0);
  float level=max(0.0,log2(float(textureSize(image,0).x)*pitch/box.z)-.85);
  return textureLod(image,uv,level);
}
`;

export const signal = `
const float TAU=6.2831853;
float tiltAt(float p){return smoothstep(.65,.94,p);}
float travelAt(float p){return smoothstep(.65,.98,p);}
vec2 ringCenter(vec4 phone){return phone.xy+phone.zw*vec2(684.0/1280.0,400.0/720.0);}
float ringLife(float p,float delay){return clamp((p-.16-delay*.035)/.47,0.0,1.0);}

float signalRadius(vec2 screen,float life){
  return mix(2.0,min(max(screen.x,screen.y)*.66,length(screen)*.64),pow(life,.94));
}
float waveRadius(vec2 screen,float life,float delay){
  return signalRadius(screen,life)*(1.0-delay*.13);
}
float arrivalAt(vec2 point,vec4 phone,float p){
  vec2 q=(point-ringCenter(phone))/max(phone.zw,vec2(1));
  float lead=length(q*vec2(1.0,.65))*.33+q.y*.04;
  return smoothstep(.67+lead,.88+lead,p);
}
`;

export const mapSignal = `
void bendMap(vec2 center,vec2 screen,vec4 field,vec4 phoneBox,float pitch,float p,
    inout vec2 point,inout float highlight,out float retention){
  vec2 delta=center-field.xy;
  float distance=length(delta);
  vec2 outward=delta/max(12.0,distance);
  for(int i=0;i<3;i++){
    float life=ringLife(p,float(i));
    float offset=distance-waveRadius(screen,life,float(i));
    float f=offset/max(12.0,field.w*.58);
    float crest=exp(-f*f);
    float amplitude=smoothstep(0.0,.09,life)*(1.0-smoothstep(.58,.76,p));
    highlight=max(highlight,crest*amplitude);
    point+=outward*crest*amplitude*sin(offset*.12)*pitch*.56;
  }
  float release=smoothstep(.71+clamp(distance/length(screen),0.0,.25)*.21,.907,p);
  vec2 drift=normalize(ringCenter(phoneBox)-field.xy+vec2(.01));
  point+=drift*sin(release*3.14159)*pitch*(.65+.55*sin(distance*.026));
  retention=1.0-release;
}
`;

export const chapterDots = (palette:string,dither:string) => `#version 300 es
precision highp float;
out vec4 tint;
${pointSize}
uniform vec2 screen;
uniform vec3 cursor;
uniform vec4 field, mapBox, phoneBox, timing;
uniform bool rasterMap;
uniform vec3 grid; // pitch, pixel ratio, opacity
uniform ivec4 region;
uniform int mode;
uniform sampler2D kerala, phone;
${palette}
${dither}
${mapTone}
${textureSamples}
${signal}
${mapSignal}
void main(){
  float pitch=grid.x, p=timing.x, tau=timing.y, activation=timing.z;
  ivec2 cell=region.xy+ivec2(gl_VertexID%region.z,gl_VertexID/region.z);
  vec2 center=(vec2(cell)+.5)*pitch;
  vec2 point=center;
  float tone=0.0;
  float order=ordered(cell);
  float highlight=0.0;
  if(rasterMap&&mode!=4&&!(mode==3&&p>=.91)){
    tone=relief(kerala,mapBox,center,pitch);
    float distance=length(center-field.xy);
    if(mode==3){
      float retention;
      bendMap(center,screen,field,phoneBox,pitch,p,point,highlight,retention);
      tone*=retention*(1.0+highlight*.35);
    }
    float approach=exp(-pow((distance-(1.0-activation)*max(mapBox.z,mapBox.w))/
      max(15.0,mapBox.w*.075),2.0))*sin(activation*3.14159);
    float proximity=1.0-smoothstep(5.0,60.0,length(center-cursor.xy));
    proximity*=cursor.z;
    highlight=max(highlight,max(approach*.55,proximity*.36));
    tone*=1.0-approach*.18;
  }
  if(mode==4||mode==3&&p>.67){
    vec2 samplePoint=center;
    if(mode==4){
      // Match the rotation and placement of the authored waveform in art.py.
      vec2 q=(center-phoneBox.xy)/max(phoneBox.zw,vec2(1))*vec2(1280,720);
      vec2 rel=q-vec2(650,360);
      vec2 local=vec2(dot(rel,vec2(.95106,.30902)),dot(rel,vec2(-.30902,.95106)))+vec2(130,240);
      float x=local.x-39.0;
      float line=202.0-sin(x*.075)*12.0-sin(x*.24)*5.0-x*.18;
      float extent=step(0.0,x)*step(x,170.0);
      float thickness=max(5.0,pitch*720.0/max(1.0,phoneBox.w));
      float waveform=extent*(1.0-smoothstep(thickness*.35,thickness,abs(local.y-line)));
      samplePoint.y+=sin(tau*2.7+x*.05)*pitch*.30*waveform;
      float spark=mix(-14.0,184.0,fract(tau*.51));
      highlight=waveform*(1.0-smoothstep(4.0,20.0,abs(x-spark)))*.88;
    }
    float arrival=mode==4?1.0:arrivalAt(center,phoneBox,p);
    if(mode==3){
      // Resolve the incoming cells along the same direction as the signal.
      vec2 direction=normalize(ringCenter(phoneBox)-field.xy+vec2(.01));
      samplePoint+=direction*sin(arrival*3.14159)*pitch*2.2;
    }
    vec4 device=plate(phone,phoneBox,samplePoint,pitch);
    float detail=pow(clamp((device.r-.061)/.83,0.0,1.0),.74)*device.a;
    float exposure=smoothstep(order*.51,order*.51+.42,arrival);
    tone=mix(tone,max(tone,detail),exposure);
    if(mode==4){
      highlight=max(highlight,(1.0-smoothstep(0.0,68.0,length(center-cursor.xy)))*.42*cursor.z);
    }
  }
  float amount=mapDensity(tone,order);
  vec2 ndc=point/screen*2.0-1.0;
  gl_Position=amount>.004?vec4(ndc*vec2(1,-1),0,1):vec4(2,2,0,1);
  circularPoint(max(.75,pitch*.87*sqrt(amount)*(1.0+highlight*.24))*grid.y);
  tint=vec4(mix(WHITE,vec3(1),highlight*.73),
    smoothstep(0.0,.19,amount)*grid.z);
}`;

export const chapterRings = (palette:string,dither:string) => `#version 300 es
precision highp float;
out vec4 tint;
${pointSize}
uniform vec2 screen;
uniform vec4 field, phoneBox, timing;
uniform vec3 grid;
uniform int mode, pointsPerRing;
uniform sampler2D phone;
${palette}
${dither}
${textureSamples}
${signal}
void main(){
  int index=gl_VertexID/pointsPerRing;
  int sampleIndex=gl_VertexID%pointsPerRing;
  float p=timing.x, tau=timing.y, activation=timing.z;
  bool idle=mode==1||mode==2;
  bool settled=mode==4;
  float tilt=settled?1.0:tiltAt(p);
  float transit=settled?1.0:travelAt(p);
  bool primary=index==1||index==3||index==5;
  float delay=(5.0-float(index))*.5;
  float life=ringLife(p,delay);
  float endRadius=(145.0+float(index)*51.0)*phoneBox.z/1280.0;
  float radius=mix(waveRadius(screen,life,delay),endRadius,transit);
  vec2 origin=mix(field.xy,ringCenter(phoneBox),transit);
  float opacity=primary?smoothstep(0.0,.12,life):smoothstep(.75,.97,p);
  if(idle){
    float cycle=mod(tau,9.3);
    float age=mode==1?activation-float(index)*.22:(cycle-float(index)*.28)/1.65;
    radius=mix(7.0,clamp(screen.y*.085,30.0,65.0),clamp(age,0.0,1.0));
    origin=field.xy;
    opacity=index<2?smoothstep(0.0,.18,age)*(1.0-smoothstep(.52,1.0,age))*.62:0.0;
  }
  if(settled){radius=endRadius;opacity=1.0;}
  float squash=idle?1.0:mix(1.0,.4,tilt);
  float high=idle?0.0:-.16*tilt;
  float count=clamp(ceil(TAU*radius*mix(1.0,.77,tilt)/(grid.x*1.35)),12.0,float(pointsPerRing));
  float theta=float(sampleIndex)/count*TAU;
  float c=cos(theta), s=sin(theta);
  vec2 point=origin+vec2(c,s*squash+c*high)*radius;
  float artwork=mode>=3?mix(.82,.32,tilt)*mix(.58,1.18,sin(theta-.7)*.5+.5):.70;
  float pulse=settled?pow(.5+.5*cos(float(index)*.95-tau*1.85),14.0):0.0;
  artwork+=pulse*.19;
  if(mode>=3){
    vec4 device=plate(phone,phoneBox,point,grid.x);
    float occlusion=settled?1.0:arrivalAt(point,phoneBox,p);
    opacity*=1.0-device.a*occlusion;
  }
  float diameter=grid.x*mix(.59,.44,tilt)*(1.0+.1*pulse);
  if(idle) diameter=min(diameter,2.45);
  vec2 ndc=point/screen*2.0-1.0;
  gl_Position=float(sampleIndex)<count&&opacity>.004?vec4(ndc*vec2(1,-1),0,1):vec4(2,2,0,1);
  circularPoint(diameter*grid.y);
  tint=vec4(WHITE,opacity*artwork*grid.z);
}`;
