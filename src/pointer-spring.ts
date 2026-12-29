import { heroParticles } from './hero-particles';

const impulseCount = 4;
const impulseLife = .52;

export interface PointerFrame {
  x: number;
  y: number;
  pressure: number;
  impulses: Float32Array;
  ages: Float32Array;
  hasImpulses: boolean;
  collisions?: boolean;
}

const collisionLife = .82;

export class ParticlePointer implements PointerFrame {
  readonly collisions = true;
  x = -300;
  y = -300;
  pressure = 0;
  readonly impulses = new Float32Array(impulseCount * 4);
  readonly ages = new Float32Array(impulseCount).fill(1);
  hasImpulses = false;
  private times = new Float64Array(impulseCount).fill(-Infinity);
  private sampleX = -300;
  private sampleY = -300;
  private sampledAt = -Infinity;
  private next = 0;
  private present = false;

  move(x: number, y: number, now: number) {
    this.x = x;
    this.y = y;
    if (!this.present) {
      this.present = true;
      this.sampleX = x;
      this.sampleY = y;
      this.sampledAt = now;
      return;
    }
    const age = now - this.sampledAt;
    const dx = x - this.sampleX;
    const dy = y - this.sampleY;
    const distance = Math.hypot(dx, dy);
    if (age < 33 || distance < .6) return;
    const speed = distance / Math.min(age, 75);
    const force = Math.min(1, .06 + speed * .55) / distance;
    this.emit(x - dx * .25, y - dy * .25, dx * force, dy * force, now);
    this.sampleX = x;
    this.sampleY = y;
    this.sampledAt = now;
  }

  tap(x: number, y: number, now: number) {
    this.emit(x, y, .16, 0, now);
  }

  private emit(x: number, y: number, dx: number, dy: number, now: number) {
    const offset = this.next * 4;
    this.impulses[offset] = x;
    this.impulses[offset + 1] = y;
    this.impulses[offset + 2] = dx;
    this.impulses[offset + 3] = dy;
    this.times[this.next] = now;
    this.next = (this.next + 1) % impulseCount;
  }

  advance(now: number) {
    this.hasImpulses = false;
    for (let i = 0; i < impulseCount; i++) {
      this.ages[i] = Math.min(1, (now - this.times[i]) / 1000);
      this.hasImpulses ||= this.ages[i] < collisionLife;
    }
    return this.hasImpulses;
  }

  release() {
    this.present = false;
  }

  reset() {
    this.release();
    this.times.fill(-Infinity);
    this.ages.fill(1);
    this.hasImpulses = false;
  }
}

// The spring tracks the cursor in CSS pixels. A short, fixed-size history sends
// directional impulses to the dots without storing per-particle state on the CPU.
export class PointerSpring implements PointerFrame {
  x = -300;
  y = -300;
  pressure = 0;
  impulses = new Float32Array(impulseCount * 4);
  ages = new Float32Array(impulseCount).fill(1);
  hasImpulses = false;
  present = false;

  private targetX = -300;
  private targetY = -300;
  private velocityX = 0;
  private velocityY = 0;
  private pressureVelocity = 0;
  private lastFrame = 0;
  private lastMove = 0;
  private lastImpulse = -Infinity;
  private impulseIndex = 0;
  private impulseTimes = new Float64Array(impulseCount).fill(-Infinity);

  move(x: number, y: number, now: number) {
    if (!this.present) {
      this.x = x;
      this.y = y;
      this.velocityX = this.velocityY = 0;
      this.lastFrame = now;
    } else {
      const dx = x - this.targetX;
      const dy = y - this.targetY;
      const speed = Math.hypot(dx, dy);
      const dt = Math.max(8, now - this.lastMove);
      if (speed / dt > .16 && now - this.lastImpulse >= 90) {
        const offset = this.impulseIndex * 4;
        const force = Math.min(1, speed / dt / 1.1) / speed;
        this.impulses[offset] = this.targetX + dx * .45;
        this.impulses[offset + 1] = this.targetY + dy * .45;
        this.impulses[offset + 2] = dx * force;
        this.impulses[offset + 3] = dy * force;
        this.impulseTimes[this.impulseIndex] = now;
        this.impulseIndex = (this.impulseIndex + 1) % impulseCount;
        this.lastImpulse = now;
      }
    }
    this.targetX = x;
    this.targetY = y;
    this.lastMove = now;
    this.present = true;
  }

  release() {
    this.present = false;
  }

  reset() {
    this.release();
    this.pressure = this.pressureVelocity = this.velocityX = this.velocityY = 0;
    this.hasImpulses = false;
    this.ages.fill(1);
    this.impulseTimes.fill(-Infinity);
    this.lastImpulse = -Infinity;
    this.lastFrame = 0;
  }

  advance(now: number) {
    const dt = this.lastFrame ? Math.min(.075, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    const goal = this.present ? 1 : 0;
    this.hasImpulses = false;
    for (let i = 0; i < impulseCount; i++) {
      const age = (now - this.impulseTimes[i]) / 1000;
      this.ages[i] = Math.min(age, 1);
      if (age < impulseLife) this.hasImpulses = true;
    }

    // Closed-form, underdamped oscillator. The response is stable at different
    // display refresh rates and allows a small overshoot after a flick.
    const decay = Math.exp(-13 * dt);
    const cos = Math.cos(18 * dt);
    const sin = Math.sin(18 * dt);
    const offsetX = this.x - this.targetX;
    const offsetY = this.y - this.targetY;
    const offsetP = this.pressure - goal;
    const sx = (this.velocityX + 13 * offsetX) / 18;
    const sy = (this.velocityY + 13 * offsetY) / 18;
    const sp = (this.pressureVelocity + 13 * offsetP) / 18;
    const x = (offsetX * cos + sx * sin) * decay;
    const y = (offsetY * cos + sy * sin) * decay;
    const pressure = (offsetP * cos + sp * sin) * decay;
    this.x = this.targetX + x;
    this.y = this.targetY + y;
    this.pressure = goal + pressure;
    this.velocityX = (sx * cos - offsetX * sin) * 18 * decay - 13 * x;
    this.velocityY = (sy * cos - offsetY * sin) * 18 * decay - 13 * y;
    this.pressureVelocity = (sp * cos - offsetP * sin) * 18 * decay - 13 * pressure;
    const settling = Math.abs(pressure) + Math.abs(this.pressureVelocity) / 24 > .009 ||
      this.present && Math.abs(x) + Math.abs(y) + (Math.abs(this.velocityX) + Math.abs(this.velocityY)) / 24 > .34;
    if (!settling) {
      this.pressure = goal;
      this.pressureVelocity = this.velocityX = this.velocityY = 0;
      this.x = this.targetX;
      this.y = this.targetY;
    }
    return this.hasImpulses || settling;
  }
}

// Each sample describes a swept segment in CSS pixels. The shader evaluates
// the same damped response for every dot near that segment.
const {segments:surfaceSegments, recovery:surfaceRecovery, sampleMs:surfaceSampleMs} = heroParticles.pointer;

export class SurfacePointer {
  readonly segments = new Float32Array(surfaceSegments * 4);
  readonly state = new Float32Array(surfaceSegments * 2);
  private readonly times = new Float64Array(surfaceSegments).fill(-Infinity);
  private index = 0;
  private x = 0;
  private y = 0;
  private started = 0;
  private lastMove = -Infinity;
  private tracking = false;

  move(x: number, y: number, now: number) {
    if (!this.tracking || now - this.lastMove > 120) {
      this.index = (this.index + 1) % surfaceSegments;
      this.x = x;
      this.y = y;
      this.started = now;
      this.tracking = true;
      this.write(x, y, now, .19);
    } else {
      const distance = Math.hypot(x - this.x, y - this.y);
      if (distance < .35) return;
      this.write(x, y, now, Math.min(1, .18 + distance / Math.max(12, now - this.started) * .52));
      if (now - this.started >= surfaceSampleMs) {
        this.index = (this.index + 1) % surfaceSegments;
        this.x = x;
        this.y = y;
        this.started = now;
      }
    }
    this.lastMove = now;
  }

  tap(x: number, y: number, now: number) {
    this.release();
    this.move(x,y,now);
    this.state[this.index * 2 + 1] = .56;
    this.release();
  }

  private write(x: number, y: number, now: number, force: number) {
    const i = this.index;
    const offset = i * 4;
    this.segments[offset] = this.x;
    this.segments[offset + 1] = this.y;
    this.segments[offset + 2] = x;
    this.segments[offset + 3] = y;
    this.state[i * 2 + 1] = force;
    this.times[i] = now;
  }

  advance(now: number) {
    let active = false;
    for (let i = 0; i < surfaceSegments; i++) {
      const age = (now - this.times[i]) / 1000;
      this.state[i * 2] = Math.min(surfaceRecovery, age);
      active ||= age < surfaceRecovery;
    }
    return active;
  }

  release() { this.tracking = false; }

  reset() {
    this.release();
    this.times.fill(-Infinity);
    this.state.fill(0);
  }
}
