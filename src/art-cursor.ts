export const artCursorMotion = {
  diameter: 12,
  color: '#fff',
  followRate: 22.5, // per second
  settleDistance: 1,
  torchRadius: 128,
  torchStrength: .78,
} as const;

export class ArtCursor {
  private readonly element=document.createElement('span');
  private x=0;
  private y=0;
  private targetX=0;
  private targetY=0;
  private lastFrame=0;
  private visible=false;
  private following=false;

  get centerX() { return this.x; }
  get centerY() { return this.y; }

  constructor(parent:HTMLElement) {
    const dot=this.element;
    dot.className='art-cursor';
    dot.setAttribute('aria-hidden','true');
    dot.style.setProperty('--cursor-size',artCursorMotion.diameter+'px');
    dot.style.setProperty('--cursor-color',artCursorMotion.color);
    parent.append(dot);
  }

  move(x:number,y:number,now:number) {
    if(this.visible&&x===this.targetX&&y===this.targetY) return this.following;
    this.targetX=x;
    this.targetY=y;
    if(!this.visible){
      this.visible=true;
      this.x=x;
      this.y=y;
      this.paint();
      this.element.classList.add('is-visible');
      return false;
    }
    if(!this.following) this.lastFrame=now;
    this.following=true;
    return true;
  }

  advance(now:number) {
    if(!this.following) return false;
    const dt=Math.max(0,(now-this.lastFrame)/1000);
    this.lastFrame=Math.max(now,this.lastFrame);
    const weight=1-Math.exp(-artCursorMotion.followRate*dt);
    this.x+=(this.targetX-this.x)*weight;
    this.y+=(this.targetY-this.y)*weight;
    if(Math.hypot(this.x-this.targetX,this.y-this.targetY)<=artCursorMotion.settleDistance){
      this.x=this.targetX;
      this.y=this.targetY;
      this.following=false;
    }
    this.paint();
    return true;
  }

  hide() {
    if(!this.visible) return;
    this.visible=this.following=false;
    this.element.classList.remove('is-visible');
  }

  private paint() {
    this.element.style.transform=`translate3d(${this.x}px,${this.y}px,0) translate(-50%,-50%)`;
  }
}
