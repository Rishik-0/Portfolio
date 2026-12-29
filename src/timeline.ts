export const projects = ['auranr', 'melofi', 'unix-shell', 'portfolio'] as const;
export const studies = ['sorting', 'memory', 'interface', 'clusters'] as const;
export type Art = 'mountain' | 'kerala' | 'r' | 'observation' | 'creation' | typeof projects[number] | typeof studies[number];
export type Scene = 'ripple' | 'name' | 'ridge' | 'terrain' | Art;
export type Chapter = 'top' | 'about' | 'work' | 'skills' | 'contact';
export type Transition = 'hold' | 'develop' | 'retract' | 'wormhole' | 'morph' | 'ink' | 'collapse' | 'signal';

type Pace = readonly [distance: number, curve: number, smoothingMs: number];

// Distances are relative to the original viewport-length ranges.
export const cinematicPacing = {
  mountain: [1.2,.12,30],
  moon: [1.5,.26,43],
  wormhole: [2.25,-.25,65],
  planet: [1.4,0,34],
  orbit: [1.3,.15,38],
  formation: [1.7,.12,44],
  signal: [1.5,.11,39],
  maxLag: .075,
  joinLength: .11,
  jumpThreshold: .70,
} as const;
type Beat = readonly [transition: Transition, from: Scene, to: Scene, screens: number, pace?: Pace];
const hold = (scene: Scene, screens: number): Beat => ['hold', scene, scene, screens];
const beats: Beat[] = [
  hold('name',.15),
  ['develop','name','ridge',.74,cinematicPacing.mountain],
  hold('ridge',.36),
  ['retract','ridge','terrain',.38,cinematicPacing.moon],
  ['wormhole','terrain','observation',1.24,cinematicPacing.wormhole],
  ['hold','observation','observation',.52,cinematicPacing.planet],
  ['morph','observation','creation',.96,cinematicPacing.orbit],
  hold('creation',.45),
  ['collapse','creation','kerala',1.16,cinematicPacing.formation],
  hold('kerala',.5),
  ['signal','kerala','auranr',1.04,cinematicPacing.signal],
  hold('auranr',.23),
  ['morph','auranr','melofi',.27],
  hold('melofi',.19),
  ['morph','melofi','unix-shell',.27],
  hold('unix-shell',.19),
  ['morph','unix-shell','portfolio',.27],
  hold('portfolio',.24),
  ['morph','portfolio','sorting',.84],
  hold('sorting',2.12),
  ['ink','sorting','r',.79],
  hold('r',.36),
];

const anchors = new Map<string, number>();
let end = 0;
export const timeline = beats.map(([kind,from,to,duration,pace]) => {
  const start=end;
  end+=duration*(pace?.[0]??1);
  if (kind==='hold') anchors.set(fragment(to),start+Math.min(.15,duration*.3));
  return {kind,from,to,start,end,pace};
});
export let travel = end;
export const spaceEntrance = timeline.find(beat=>beat.kind==='wormhole')!;
export const blackHoleEntrance = timeline.find(beat=>beat.from==='observation'&&beat.to==='creation')!;
export const aboutEntrance = timeline.find(beat=>beat.kind==='collapse')!;
export const skillTravel = timeline.find(beat=>beat.kind==='hold'&&beat.to==='sorting')!;
export const workEntrance = timeline.find(beat=>beat.from==='kerala'&&beat.to==='auranr')!;
export const skillsEntrance = timeline.find(beat=>beat.from==='portfolio'&&beat.to==='sorting')!;
export const skillsExit = timeline.find(beat=>beat.from==='sorting'&&beat.to==='r')!;
anchors.set('top',0);
anchors.set('about',aboutEntrance.end+.035);
anchors.set('work',anchors.get('work-auranr')!);

anchors.set('skills',skillTravel.start);
for(const study of studies) anchors.set('skill-'+study,anchors.get('skills')!);

export function sizeSkillTravel(screens: number) {
  const previousEnd=skillTravel.end;
  const shift=skillTravel.start+screens-previousEnd;
  if(Math.abs(shift)<.0001) return;
  skillTravel.end+=shift;
  for(const beat of timeline){
    if(beat.start<previousEnd-.0001) continue;
    beat.start+=shift;
    beat.end+=shift;
  }
  const contact=anchors.get('contact')!;
  anchors.set('contact',contact+shift);
  travel+=shift;
}

export function projectIndex(scene: Scene) {
  return projects.indexOf(scene as typeof projects[number]);
}
export function studyIndex(scene: Scene) {
  return studies.indexOf(scene as typeof studies[number]);
}
export function chapterOf(scene: Scene): Chapter {
  if (scene==='kerala') return 'about';
  if (scene==='r') return 'contact';
  if (projectIndex(scene)>=0) return 'work';
  if (studyIndex(scene)>=0) return 'skills';
  return 'top';
}
export function fragment(scene: Scene) {
  const chapter=chapterOf(scene);
  return chapter==='work'?`work-${scene}`:chapter==='skills'?`skill-${scene}`:chapter;
}
export function stop(id: string) {
  return anchors.get(id);
}
export function beatAt(position: number) {
  return timeline.find(beat=>position<beat.end) ?? timeline[timeline.length-1];
}
export const clamp = (x: number) => Math.max(0,Math.min(1,x));
export const mix = (a: number,b: number,t: number) => a+(b-a)*t;
export function ease(x: number) {
  const t=clamp(x);
  return t*t*(3-2*t);
}
export const ramp = (value: number,start: number,end: number) => ease((value-start)/(end-start));

export function cinematicProgress(beat:ReturnType<typeof beatAt>,at:number) {
  const p=clamp((at-beat.start)/(beat.end-beat.start));
  const curve=beat.pace?.[1]??0;
  // The moon slows toward the vanishing point. The tunnel spends more of its
  // travel in the middle, where the curved lanes and camera are visible.
  return beat.kind==='wormhole'?p-curve*Math.sin(p*2*Math.PI)/(2*Math.PI):
    p+curve*p*(1-p);
}

export function cinematicDamping(position:number) {
  const index=timeline.findIndex(beat=>position<beat.end);
  if(index<0) return 0;
  const beat=timeline[index];
  const current=beat.pace?.[2]??0;
  const join=cinematicPacing.joinLength;
  if(index>0&&position-beat.start<join){
    const before=timeline[index-1].pace?.[2]??0;
    return mix((before+current)*.5,current,ramp(position,beat.start,beat.start+join));
  }
  if(index<timeline.length-1&&beat.end-position<join){
    const next=timeline[index+1].pace?.[2]??0;
    return mix(current,(current+next)*.5,ramp(position,beat.end-join,beat.end));
  }
  return current;
}
