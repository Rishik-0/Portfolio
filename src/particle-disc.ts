// A padded point sprite leaves room for subpixel coverage around the circle.
// Diameters are specified in draw-buffer pixels by every point program.
export const pointSize = `
out float discRadius;
void circularPoint(float pixels){
  float diameter=max(.25,pixels);
  gl_PointSize=ceil(diameter+1.4);
  discRadius=diameter/(2.0*gl_PointSize);
}
`;

export const circleCoverage = `
float circleCoverage(vec2 offset,float radius){
  float aa=max(.0001,.55*max(length(dFdx(offset)),length(dFdy(offset))));
  return 1.0-smoothstep(radius-aa,radius+aa,length(offset));
}
`;

// Shared by the point and star passes. The torch never adds a full-screen
// layer, and its uniforms stay valid after pointer motion has settled.
export const particleTorch = `
layout(std140) uniform ParticleTorch { vec4 torch; };
vec4 torchLight(vec4 tint){
  if(torch.w<=0.0) return tint;
  vec2 delta=gl_FragCoord.xy-torch.xy;
  float light=1.0-smoothstep(.04,1.0,dot(delta,delta)*torch.z);
  float strength=light*torch.w;
  float target=mix(.38,1.0,smoothstep(.20,.80,tint.r));
  return vec4(mix(tint.rgb,vec3(max(target,tint.r)),strength),
    min(1.0,tint.a*(1.0+strength*.48)));
}
`;

export const discFragment = `#version 300 es
precision highp float;
in vec4 tint;
in float discRadius;
out vec4 color;
${circleCoverage}
${particleTorch}
void main(){
  vec4 lit=torchLight(tint);
  float alpha=circleCoverage(gl_PointCoord-.5,discRadius);
  color=vec4(lit.rgb,alpha*lit.a);
}
`;
