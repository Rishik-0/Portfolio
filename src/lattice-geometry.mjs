// Coordinates are shared by the WebGL sculpture and its still fallback.
export function makeLattice(light) {
  const points = new Map();
  const step = light ? .047 : .031;
  function beam(a, b, tone) {
    const length = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
    const count = Math.max(1, Math.round(length/step));
    for (let i=0; i<=count; i++) {
      const position = a.map((value, axis) => value+(b[axis]-value)*i/count);
      const key = position.map(value => Math.round(value*300)).join(',');
      if (!points.has(key) || points.get(key)[3]<tone) points.set(key,[...position,tone]);
    }
  }
  function frame(radius, y, tone) {
    beam([-radius,y,-radius],[ radius,y,-radius],tone);
    beam([ radius,y,-radius],[ radius,y, radius],tone);
    beam([ radius,y, radius],[-radius,y, radius],tone);
    beam([-radius,y, radius],[-radius,y,-radius],tone);
  }

  // Three connected volumes with offset cross-members leave open sightlines
  // through the front faces and into the smaller rooms.
  for (const [r,tone] of [[.94,1],[.62,.79],[.30,.92]]) {
    frame(r,-r,tone);
    frame(r,r,tone);
    for (const x of [-1,1]) for (const z of [-1,1]) {
      beam([x*r,-r,z*r],[x*r,r,z*r],tone);
      beam([x*(r-.027),-r,z*r],[x*(r-.027),r,z*r],tone*.64);
      beam([x*r,-r,z*(r-.027)],[x*r,r,z*(r-.027)],tone*.64);
    }
  }
  frame(.94,-.46,.57);
  frame(.94,.46,.65);
  frame(.62,0,.63);
  frame(.30,0,.72);

  for (const x of [-1,1]) for (const z of [-1,1]) {
    for (const y of [-1,1]) {
      beam([x*.94,y*.94,z*.94],[x*.62,y*.62,z*.62],.9);
      beam([x*.62,y*.62,z*.62],[x*.30,y*.30,z*.30],.78);
      beam([x*.94,y*.46,z*.94],[x*.62,y*.46,z*.62],.59);
      beam([x*.62,y*.62,z*.30],[x*.30,y*.30,z*.30],.66);
    }
    beam([x*.94,-.46,z*.47],[x*.94,.46,z*.47],.70);
    beam([x*.47,-.46,z*.94],[x*.47,.46,z*.94],.64);
    beam([x*.94,-.46,z*.94],[x*.94,0,z*.47],.68);
    beam([x*.47,0,z*.94],[x*.94,.46,z*.94],.75);
    beam([x*.62,-.62,z*.30],[x*.62,.62,z*.30],.68);
  }

  // Alternating perforated decks suggest material without closing the cube.
  for (const y of [-.94,-.62,-.30,.30,.62,.94]) {
    const r=Math.abs(y);
    const rowStep=light?.066:.043;
    for (let x=-r+rowStep; x<r-rowStep/2; x+=rowStep) {
      const outside=Math.abs(x)>r*.55;
      if (!outside && (y>0?x<0:x>0)) continue;
      const back=(x<0)===(y<0)?1:-1;
      beam([x,y,back*(outside?r*.52:r*.74)],[x,y,back*(r-.025)],.47+r*.18);
    }
  }
  for (let i=0;i<9;i++) {
    const x=(i-4)*.046;
    beam([x,-.30,-.19],[x,.30,-.19],.72);
    beam([.19,-.30,x],[.19,.13,x],.62);
  }
  return Float32Array.from([...points.values()].flat());
}

export function latticeView(x, y, z) {
  const turn=.61, tilt=.37;
  const u=x*Math.cos(turn)-z*Math.sin(turn);
  const w=x*Math.sin(turn)+z*Math.cos(turn);
  return [u,y*Math.cos(tilt)-w*Math.sin(tilt),y*Math.sin(tilt)+w*Math.cos(tilt)];
}

export function latticePrint() {
  const points=makeLattice(true);
  const dots=[];
  for(let i=0;i<points.length;i+=4){
    const [x,y,z]=latticeView(points[i],points[i+1],points[i+2]);
    const perspective=4.8/(4.8-z);
    const tone=points[i+3];
    const shade=Math.round(91+123*tone+26*z);
    dots.push([z,`<circle cx="${(270+142*x*perspective).toFixed(1)}" cy="${(270-142*y*perspective).toFixed(1)}" r="${((.65+.58*tone)*perspective).toFixed(2)}" fill="rgb(${shade} ${shade} ${shade})"/>`]);
  }
  dots.sort((a,b)=>a[0]-b[0]);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="540" viewBox="0 0 540 540">'+dots.map(dot=>dot[1]).join('')+'</svg>';
}
