import { pointSize } from './particle-disc';

import { orderedDither } from './space-particles';

export const projectVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 phone;
layout(location=1) in vec4 record;
layout(location=2) in vec4 terminal;
layout(location=3) in vec4 terrain;
uniform vec2 screen, cursor;
uniform vec4 bounds, weights, timing; // opacity, pixel ratio, time, cursor energy
out vec4 tint;
${pointSize}
${orderedDither}

void main(){
  float tau=timing.z;
  vec2 platter=(record.xy-vec2(.5))*vec2(1.0,.5625);
  float turn=.065*sin(tau*.44);
  vec2 spin=vec2(platter.x*cos(turn)-platter.y*sin(turn),platter.x*sin(turn)+platter.y*cos(turn));
  float nearCursor=(1.0-smoothstep(0.0,230.0,length(bounds.xy+bounds.zw*.5-cursor)))*timing.w;
  vec2 recordXY=vec2(.5)+spin*vec2(1.0,1.77778)*(1.0+spin.x*nearCursor*.12);
  recordXY.y+=spin.x*nearCursor*.052;

  vec2 point=phone.xy*weights.x+recordXY*weights.y+terminal.xy*weights.z+terrain.xy*weights.w;
  vec4 tone=vec4(phone.z,record.z,terminal.z,terrain.z);
  float luminance=dot(tone,weights);
  float tilt=4.0*weights.x*weights.y;
  if(phone.w>.5){
    // The corresponding angle is shared by the orbit and the groove. Their
    // interpolated two-axis basis turns the ellipse into a face-on record.
    float curve=smoothstep(0.0,1.0,weights.y/max(.001,weights.x+weights.y));
    point+=(recordXY-phone.xy)*(curve-weights.y/max(.001,weights.x+weights.y))*(weights.x+weights.y);
  }else{
    luminance*=1.0-.23*tilt*weights.x;
  }

  float flatten=4.0*weights.y*weights.z;
  float row=floor(mix(recordXY.y,terminal.y,.55)*21.0+.5)/21.0;
  point.y=mix(point.y,row,flatten*.86);
  if(record.w>.5){
    point.x=mix(point.x,mix(recordXY.x,terminal.x,.45),flatten*.62);
    luminance+=record.z*flatten*.24;
  }

  float raster=4.0*weights.z*weights.w;
  vec2 plane=vec2(floor(mix(terminal.x,terrain.x,.5)*110.0+.5)/110.0,
                  floor(mix(terminal.y,terrain.y,.5)*33.0+.5)/33.0);
  point=mix(point,plane,raster*.84);

  // Direct selections jump between ordered cells, so distant illustrations
  // exchange dots locally instead of sending them across the composition.
  float distant=weights.x*(weights.z+weights.w)+weights.y*weights.w;
  if(distant>.004){
    int first=weights.x>.001?0:1;
    int last=weights.w>.001?3:2;
    vec4 a=first==0?phone:vec4(recordXY,record.zw);
    vec4 b=last==3?terrain:terminal;
    float p=weights[last]/max(.001,weights[first]+weights[last]);
    float gate=mix(.13,.87,ordered(ivec2(floor(mix(a.xy,b.xy,.5)*vec2(128,72)))));
    float before=1.0-smoothstep(gate-.13,gate,p);
    float after=smoothstep(gate,gate+.13,p);
    float related=1.0-clamp(4.0*(weights.x*weights.y+weights.y*weights.z+weights.z*weights.w),0.0,1.0);
    point=mix(point,p<gate?a.xy:b.xy,related);
    luminance=mix(luminance,max(a.z*before,b.z*after),related);
  }

  vec2 block=abs(terminal.xy-vec2(.543,.417));
  float caret=(1.0-step(.009,block.x))*(1.0-step(.032,block.y));
  float blink=smoothstep(-.25,.2,cos(tau*4.4));
  luminance*=1.0-caret*weights.z*(1.0-blink)*.93;
  float reflected=pow(.5+.5*cos(atan(spin.y,spin.x)-tau*.35),9.0);
  luminance*=1.0+weights.y*reflected*.23;

  vec2 pixel=bounds.xy+point*bounds.zw;
  float pitch=bounds.z/164.0;
  float diameter=max(.95,pitch*.95*sqrt(max(luminance,0.0)));
  if(phone.w>.5) diameter=max(diameter,.94+weights.y*.17);
  vec2 ndc=pixel/screen*2.0-1.0;
  float visible=smoothstep(.008,.19,luminance)*timing.x;
  gl_Position=visible>.003?vec4(ndc*vec2(1,-1),0,1):vec4(2,2,0,1);
  circularPoint(diameter*timing.y);
  tint=vec4(vec3(.94),visible);
}`;
