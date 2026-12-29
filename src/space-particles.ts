import { pointSize, circleCoverage, particleTorch } from './particle-disc';

export const orderedDither = `
float ordered(ivec2 cell){
  const int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(b[(cell.y&3)*4+(cell.x&3)])+.5)/16.0;
}`;

export const spaceVertex = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 screen;
uniform float scale, pitch;
uniform vec3 moon;
uniform vec4 flight; // scroll, camera depth, darkness, tunnel visibility
uniform vec2 opening; // elapsed time, visibility
uniform int sunColumns;
out vec4 tint;
${pointSize}

${orderedDither}
float random(uint n){
  n=(n^(n>>16u))*0x7feb352du;
  n=(n^(n>>15u))*0x846ca68bu;
  return float((n^(n>>16u))>>8u)/16777216.0;
}
vec2 direction(float angle){return vec2(cos(angle),sin(angle));}
vec2 ndc(vec2 point){return (point/screen*2.0-1.0)*vec2(1,-1);}
void dotStyle(float diameter,float luminance,float opacity){
  circularPoint(diameter*scale);
  tint=vec4(vec3(luminance),opacity);
}
void main(){
  int id=gl_VertexID;
  int sunCount=sunColumns*sunColumns;
  bool solar=id<sunCount;
  uint seed=solar||opening.y>0.0?uint(id)*9u:uint(id-sunCount)*9u+1381u;
  float a=random(seed+1u), b=random(seed+2u), c=random(seed+3u);
  if(opening.y>0.0){
    int cols=int(ceil(screen.x/11.0));
    vec2 point=(vec2(id%cols,id/cols)+.5)*11.0;
    vec2 q=(point/screen-vec2(.30,.47))*vec2(1.0,.75);
    float front=opening.x*1.17-.10;
    float crest=exp(-pow((length(q)-front)/.078,2.0));
    gl_Position=vec4(ndc(point),0,1);
    dotStyle(1.0+crest*.7,.24,crest*.18*(1.0-smoothstep(.63,.93,opening.x)));
    return;
  }

  float p=flight.x;
  vec2 center=mix(moon.xy,screen*vec2(.50,.46),smoothstep(.02,.43,p));
  float focal=min(screen.x,screen.y)*.86;
  float form=0.0, lift=0.0, strength=1.0, radiusOnSun=0.0;
  float z=1.4+42.0*a;
  float heading=6.283185*b;
  vec2 shellPlane=vec2(0.0);
  float shellDepth=0.0;
  if(solar){
    // The first frame uses the landscape sun's exact dot grid and tone.
    ivec2 corner=ivec2(floor((moon.xy-moon.z)/pitch))-1;
    ivec2 cell=corner+ivec2(id%sunColumns,id/sunColumns);
    vec2 offset=(vec2(cell)+.5)*pitch-moon.xy;
    vec2 q=offset/moon.z;
    radiusOnSun=length(q);
    float coverage=1.0-smoothstep(moon.z-pitch*.52,moon.z+pitch*.52,length(offset));
    float albedo=.86-.15*q.y+.10*sin(q.x*9.0+q.y*6.0)*cos(q.y*7.0)
      -.17*exp(-8.0*dot(q+vec2(-.35,.20),q+vec2(-.35,.20)));
    float tone=coverage*albedo;
    strength=clamp(tone+(ordered(cell)-.5)*.105,0.0,1.0)*smoothstep(.013,.10,tone);
    lift=smoothstep(.12,.41,p);
    form=smoothstep(.23+.045*c,.59+.035*b,p);
    z=mix(17.0,6.0,clamp(radiusOnSun,0.0,1.0))+b*10.0;
    heading=radiusOnSun>.002?atan(q.y,q.x):heading;
    float aperture=.41*lift*exp(-1.9*radiusOnSun);
    vec2 fanned=direction(heading+lift*(.20*(1.0-radiusOnSun)+.17*(c-.5)));
    shellPlane=mix(q,fanned*(radiusOnSun+aperture),lift)*moon.z*4.1/focal;
    shellDepth=mix(4.1,1.55,smoothstep(.07,.39,p))+lift*(.48*b+.25*(1.0-radiusOnSun));
  }

  // Both populations flow around the same curved axis. The disc's rim joins
  // the near wall first while its interior points peel into deeper lanes.
  float angle=heading+.066*z+.42*smoothstep(.30,.77,p);
  float lane=.13*sin(3.0*angle+z*.34)+.09*sin(6.0*angle-z*.61);
  float radius=1.18+1.09*pow(c,1.9)+lane;
  float exitOpening=smoothstep(.62,.87,p)*(1.0+.75*c);
  vec2 axis=vec2(.33*sin(z*.16),.24*sin(z*.19+.8));
  vec2 eye=vec2(.33*sin(flight.y*.16),.24*sin(flight.y*.19+.8));
  vec2 plane=direction(angle)*(radius+exitOpening)+axis-eye;
  float depth=z-flight.y;
  if(solar){
    plane=mix(shellPlane,plane,form);
    depth=mix(shellDepth,depth,form);
  }
  // Camera-space depth is clip-space W, including during the solar handoff.
  vec2 projected=plane*focal*vec2(2,-2)/screen;
  gl_Position=depth>.15?vec4(ndc(center)*depth+projected,0,depth):vec4(2,2,0,1);
  float nearFade=smoothstep(.35,1.5,depth);
  float farFade=1.0-smoothstep(15.0,38.0,depth);
  float incoming=mix(smoothstep(.31,.60,p),smoothstep(.18,.51,p),smoothstep(2.0,10.0,depth));
  float brightness=mix(.38,.91,random(seed+4u));
  float density=mix(.23,.83,random(seed+5u));
  float diameter=clamp(focal*mix(.011,.036,random(seed+6u))/max(.6,depth),.7,5.0);
  float opacity=nearFade*farFade*incoming*density;
  float luminance=mix(.31,brightness,flight.z);
  if(solar){
    float rimLight=.20+.12*b+.035*radiusOnSun;
    luminance=mix(.067,brightness,smoothstep(rimLight,rimLight+.20,p));
    float core=max(.9,pitch*.86*sqrt(strength))*(1.0+.11*lift);
    diameter=mix(core,diameter,smoothstep(.19+.045*b,.49+.045*c,p));
    opacity=smoothstep(0.0,.22,strength)*nearFade*mix(1.0,farFade*density,form);
  }
  dotStyle(diameter,luminance,opacity*flight.w);
}`;

export const starfieldVertex = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 screen;
uniform vec4 drift; // horizontal and vertical parallax, signed trail length, visibility
uniform vec2 quiet; // About/Work and Skills/Contact text clearance
uniform vec4 signature;
uniform float gather;
uniform int baseCount;
uniform vec4 flight; // turn, forward travel, tunnel presence, direction
uniform vec4 horizon; // centre, radius and occultation strength
uniform vec2 anchors[6];
out vec2 local;
flat out vec4 light; // radius, signed trail length, brightness, opacity
const vec2 corners[6]=vec2[6](
  vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1)
);
float sampleSeed(uint n){
  n=(n^(n>>16u))*0x7feb352du;
  n=(n^(n>>15u))*0x846ca68bu;
  return float((n^(n>>16u))>>8u)/16777216.0;
}
void main(){
  int id=gl_InstanceID;
  uint seed=uint(id)*7u+958u;
  float depth=float(id%3)*.5;
  float parallax=mix(.28,1.0,depth);
  float sparkle=sampleSeed(seed+2u);
  vec2 origin=vec2(sampleSeed(seed),sampleSeed(seed+1u));
  vec2 q=fract(origin-drift.xy*parallax);
  vec2 point=q*screen;
  float alpha=mix(.20,.60,depth)*mix(.55,1.0,sparkle);
  float radius=mix(.53,.96,depth)*mix(.86,1.13,sparkle);
  if(sparkle>.96) radius+=.16;
  float textSide=screen.x<720.0?smoothstep(.42,.71,q.y):smoothstep(.36,.70,q.x);
  float band=1.0-smoothstep(.20,.47,abs(q.y-.48));
  alpha*=mix(1.0,mix(.30,.79,textSide),quiet.x);
  alpha*=1.0-quiet.y*band*.48;
  vec2 edge=min(q,1.0-q);
  alpha*=smoothstep(0.0,.045,edge.x)*smoothstep(0.0,.045,edge.y)*drift.w;
  float tail=drift.z*parallax*mix(.46,1.0,sparkle);
  vec2 trailAxis=vec2(1.0,0.0);
  if(flight.z>0.0){
    vec2 focus=screen*vec2(.52,.49);
    vec2 ray=(origin-.5)*screen;
    float z=fract(sampleSeed(seed+3u)-flight.y*mix(.28,.72,depth));
    float magnify=.46/(z+.15);
    vec2 projected=focus+ray*magnify;
    point=mix(point,projected,flight.x);
    vec2 radial=ray/max(1.0,length(ray));
    vec2 forward=mix(vec2(1.0,0.0),-radial,flight.x);
    trailAxis=normalize(forward+vec2(.0001,0.0));
    float distance=length(projected-focus);
    float nearLayer=mix(.42,1.0,1.0-z);
    float streak=clamp(distance*.17,2.0,65.0)*nearLayer*flight.z;
    tail=mix(tail,flight.w*streak,flight.x);
    radius*=1.0+nearLayer*flight.z*.35;
    float depthFade=smoothstep(0.0,.11,z)*(1.0-smoothstep(.77,1.0,z));
    float screenFade=1.0-smoothstep(.47,.66,max(abs(projected.x/screen.x-.5),abs(projected.y/screen.y-.5)));
    float exposure=depthFade*screenFade;
    if(id>=baseCount) alpha*=flight.z*exposure*.88;
    else alpha*=mix(1.0,exposure,flight.x*.74);
  }
  if(gather>0.0&&id<baseCount&&id%11==0&&id/11<6){
    vec2 dot=signature.xy+anchors[id/11]*signature.zw;
    point=mix(point,dot,gather);
    alpha*=1.0-smoothstep(.82,1.0,gather);
    tail*=1.0-gather;
  }
  if(horizon.w>0.0){
    alpha*=mix(1.0,smoothstep(horizon.z-1.0,horizon.z+2.0,length(point-horizon.xy)),horizon.w);
  }
  float pad=radius+1.2;
  vec2 corner=corners[gl_VertexID];
  local=mix(vec2(-pad+min(tail,0.0),-pad),vec2(pad+max(tail,0.0),pad),corner);
  vec2 along=trailAxis*local.x+vec2(-trailAxis.y,trailAxis.x)*local.y;
  vec2 position=(point+along)/screen*2.0-1.0;
  gl_Position=vec4(position*vec2(1,-1),0,1);
  light=vec4(radius,tail,mix(.62,.93,sparkle),alpha);
}
`;

export const starfieldFragment = `#version 300 es
precision highp float;
in vec2 local;
flat in vec4 light;
out vec4 color;
${circleCoverage}
${particleTorch}
void main(){
  float edge=max(.25,.48*fwidth(local.y));
  float head=circleCoverage(local,light.x);
  float trail=abs(light.y);
  float along=local.x*sign(light.y);
  float fade=1.0-smoothstep(0.0,max(.01,trail),along);
  float width=light.x*mix(.30,.76,fade);
  float tail=(1.0-smoothstep(width-edge,width+edge,abs(local.y)))*fade;
  tail*=smoothstep(0.0,2.5,trail)*step(0.0,along)*.31;
  vec4 lit=torchLight(vec4(vec3(light.z),light.w));
  color=vec4(lit.rgb,max(head,tail)*lit.a);
}
`;
