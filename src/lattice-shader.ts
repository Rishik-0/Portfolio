import { pointSize } from './particle-disc';

export const cubeProjection = `
vec3 cubeView(vec3 shape,float yaw,float tilt) {
  float x=shape.x*cos(yaw)-shape.z*sin(yaw);
  float depth=shape.x*sin(yaw)+shape.z*cos(yaw);
  return vec3(x,shape.y*cos(tilt)-depth*sin(tilt),shape.y*sin(tilt)+depth*cos(tilt));
}
vec2 cubeScreen(vec3 rotated,vec2 center,float extent) {
  return center+vec2(rotated.x,-rotated.y)*extent*(4.8/(4.8-rotated.z));
}
const float FACE_EXTENT=(4.8-.94)/(4.8*1.88);
`;

export const latticeVertex = (pointerUniforms:string, pointerResponse:string, palette:string) => `#version 300 es
precision highp float;
layout(location=0) in vec4 target;
layout(location=1) in vec4 planet;
uniform vec2 screen;
uniform vec4 face;
uniform vec3 passage; // progress, flattening, grid pitch
uniform float scale, sourcePitch;
uniform vec4 sourceRect, formRect;
uniform vec4 sculpture; // transition, time, ambient amplitude, pointer amplitude
${pointerUniforms}
${pointerResponse}
${palette}
${cubeProjection}
out vec4 tint;
${pointSize}

void main(){
  float p=sculpture.x;
  float tau=sculpture.y;
  float local=target.w;
  float sourceValue=mod(floor(planet.z*65535.0+.5),32768.0)/32767.0;
  float isCopy=step(32768.0,floor(planet.z*65535.0+.5));
  float forming=smoothstep(.44+abs(target.y)*.08,.81+abs(target.z)*.07,p);
  float yaw=.61+.085*sin(tau*.22)*sculpture.z-.17*(1.0-forming);
  float tilt=.37+.046*sin(tau*.16)*sculpture.z;
  yaw*=1.0-face.w;
  tilt*=1.0-face.w;
  vec3 shape=target.xyz;
  if(passage.x>=0.0) shape.z=mix(shape.z,.94,passage.y);
  vec3 rotated=cubeView(shape,yaw,tilt);
  float front=rotated.z;
  float depth=4.8-front;
  float perspective=4.8/depth;
  vec2 center=face.z>0.0?face.xy:formRect.xy+formRect.zw*.5;
  float extent=face.z>0.0?face.z*FACE_EXTENT:formRect.z*.263;
  vec2 destination=cubeScreen(rotated,center,extent);
  if(passage.x>=0.0){
    float frontMember=smoothstep(.48,.94,target.z);
    float snap=smoothstep(.16,.28,passage.x)*frontMember;
    vec2 point=mix(destination,(floor(destination/passage.z)+.5)*passage.z,snap);
    float cubeSize=clamp(formRect.z*.0048,1.1,3.6)*(.64+.38*local)*perspective;
    float diameter=mix(cubeSize,passage.z*.58,snap);
    float structure=clamp(.55+.24*front,0.0,1.0);
    float depthFade=1.0-smoothstep(.09,.23,passage.x)*(1.0-frontMember);
    float surface=1.0-smoothstep(.18,.32,passage.x);
    float alpha=(.47+.5*local)*mix(.61,1.0,structure)*depthFade*surface;
    float shade=clamp(.33+.36*local+.22*structure,0.0,.98);
    vec2 ndc=(point/screen*2.0-1.0)*vec2(1,-1);
    gl_Position=alpha>.004?vec4(ndc,0,1):vec4(2,2,0,1);
    circularPoint(max(.8,diameter)*scale);
    tint=vec4(mix(vec3(shade),WHITE,snap),alpha);
    return;
  }

  // Saturn releases along its orbital plane. The shared leftward current
  // bends into open architectural floors before their finer points lock in.
  vec2 origin=sourceRect.xy+planet.xy*sourceRect.zw;
  vec2 orbital=(planet.xy-vec2(.51,.49))*vec2(1.0,800.0/1080.0);
  float plane=orbital.x*.375+orbital.y*.927;
  float ring=smoothstep(.20,.29,length(orbital));
  float release=mix(.19+planet.w*.10,.015+abs(plane)*.19,ring);
  float peel=smoothstep(release,release+.27,p);
  float travel=smoothstep(release+.10,release+.48,p);
  float arc=sin(3.14159*travel);
  float lane=clamp((planet.y-.48)*1.9,-.55,.55);
  float depthSweep=1.0+arc*(.13+.18*planet.w);
  vec2 current=vec2(destination.x+formRect.z*.11,destination.y*.52+formRect.y*.48+formRect.w*.27);
  vec2 drift=vec2(-orbital.y,orbital.x)*formRect.z*.30*peel*ring;
  drift+=vec2(-.15,sin(lane*7.0+p*4.2)*.18)*formRect.z*arc*depthSweep;
  vec2 point=mix(mix(origin,current,travel)+drift,destination,forming);
  float alphaStart=smoothstep(.018,.23,sourceValue)*(1.0-isCopy*(1.0-.72*peel));
  float structureLight=clamp(.55+.24*front,0.0,1.0);
  float alphaEnd=(.47+.50*local)*mix(.61,1.0,structureLight);
  float alpha=mix(alphaStart,alphaEnd,forming);
  if(local<0.0) alpha=alphaStart*(1.0-smoothstep(.47,.84,p));

  float sourceSize=max(.8,sourcePitch*.87*sqrt(sourceValue));
  float formSize=clamp(formRect.z*.0048,1.1,3.6)*(.64+.38*local)*perspective;
  float diameter=mix(sourceSize*(1.0+arc*.16),formSize,forming);
  float pulseTrack=mix(-1.5,1.5,smoothstep(.60,.93,p));
  float pulseDelta=(shape.x+shape.z*.24-pulseTrack)*3.9;
  float pulse=exp(-pulseDelta*pulseDelta)*smoothstep(.60,.67,p)*(1.0-smoothstep(.89,.99,p));
  float luminance=clamp(.33+.36*local+.22*structureLight+.22*pulse,0.0,.98);
  float light=0.0;
  if(sculpture.w>.0&&collisions>.5&&local>0.0){
    vec2 bend=collide(point,5.0,light);
    if(pointer.w>.5){
      for(int i=0;i<4;i++){
        vec2 delta=point-impulses[i].xy;
        float distance=length(delta);
        float age=impulseAges[i]-distance/270.0;
        if(age<=0.0||distance>=104.0||impulseAges[i]>=.82) continue;
        float wave=exp(-age*14.0)*sin(age*21.0)*(1.0-smoothstep(18.0,104.0,distance));
        bend+=delta/max(distance,1.0)*(wave*1.7);
        light=max(light,abs(wave)*.23);
      }
    }
    point+=bend*sculpture.w*mix(.44,1.0,structureLight);
    luminance=mix(luminance,.99,light*sculpture.w);
    diameter*=1.0+.13*light;
  }
  vec2 ndc=(point/screen*2.0-1.0)*vec2(1,-1);
  float clipDepth=mix(4.8/depthSweep,depth,forming);
  gl_Position=alpha>.004?vec4(ndc*clipDepth,0,clipDepth):vec4(2,2,0,1);
  circularPoint(max(.8,diameter)*scale);
  tint=vec4(mix(PAPER,vec3(luminance),forming),alpha);
}`;
