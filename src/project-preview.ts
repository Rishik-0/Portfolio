import { clamp, ease, mix } from './timeline';

// Scroll sets the underlying pose directly. Only a pointer/focus override
// approaches its target in time, on the stage's existing animation clock.
export class ProjectPreview {
  readonly pose=new Float32Array([1,0,0,0]);
  private readonly start=this.pose.slice();
  private readonly scroll=this.pose.slice();
  private override=-1;
  private since=-Infinity;

  update(from:number,to:number,progress:number,preview:number,now:number,instant:boolean) {
    this.scroll.fill(0);
    this.scroll[from]=1-progress;
    this.scroll[to]+=progress;
    if(preview!==this.override){
      this.start.set(this.pose);
      this.override=preview;
      this.since=now;
    }
    const t=instant?1:clamp((now-this.since)/265);
    const amount=ease(t);
    for(let i=0;i<this.pose.length;i++){
      this.pose[i]=mix(this.start[i],preview<0?this.scroll[i]:Number(i===preview),amount);
    }
    return t<1;
  }

  reset() {
    this.override=-1;
    this.since=-Infinity;
  }
}
