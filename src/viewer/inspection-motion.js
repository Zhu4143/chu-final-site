const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const range = (value, from, to) => smooth((value - from) / (to - from));
export const INSPECTION_SCAN_SECONDS = 5.4;

/** One presentation value makes a mid-flight reversal continuous. */
export class InspectionMotion {
  constructor(reducedMotion = false) {
    this.reducedMotion = reducedMotion;
    this.scatter = 0;
    this.target = 0;
    this.scanProgress = 1;
    this.scanElapsed = INSPECTION_SCAN_SECONDS+4;
    this.scanRate = 1;
  }
  enter() {
    this.scatter = 0; this.target = 0;
    this.scanProgress = 0; this.scanElapsed = -.35; this.scanRate = 1;
  }
  completeScan() { this.scanRate = 16; }
  settle() {
    this.scatter=0;this.target=0;this.scanProgress=1;
    this.scanElapsed=INSPECTION_SCAN_SECONDS+4;this.scanRate=1;
  }
  toggle() { this.target = 1 - this.target; }
  assemble() { this.target = 0; }
  update(dt) {
    const step = Math.max(0, dt);
    this.scanElapsed += step*(this.scanProgress<1?this.scanRate:1);
    this.scanProgress = clamp(this.scanElapsed / (this.reducedMotion ? .45 : INSPECTION_SCAN_SECONDS));
    const response = this.reducedMotion ? .07 : .23;
    this.scatter += (this.target - this.scatter) * (1 - Math.exp(-Math.max(0, dt) / response));
    if (Math.abs(this.target - this.scatter) < .0005) this.scatter = this.target;
    return this.frame;
  }
  get frame() {
    const scatter = clamp(this.scatter);
    const scanAge=Math.max(0,this.scanElapsed-(this.reducedMotion?.45:INSPECTION_SCAN_SECONDS));
    return {
      scatter,
      spread: this.reducedMotion ? scatter * .15 : scatter,
      reveal: 1 - range(scatter, .015, .48),
      alpha: range(scatter, .005, .2),
      scan: this.scanProgress,
      scanning: this.scanProgress < 1,
      scanAge,
      rays: this.reducedMotion?0:range(this.scanProgress,0,.045)*(1-range(this.scanProgress,.96,1)),
      rain: this.reducedMotion?0:range(this.scanProgress,0,.09)*(1-range(scanAge,.8,3.6)),
      sweep: this.reducedMotion?.8:(.1+scanAge/8)%1,
      phase: scatter === 0 ? (this.scanProgress < 1 ? 'scanning' : 'model') : scatter === 1 ? 'particles' : this.target ? 'dispersing' : 'assembling',
    };
  }
}

/** Same padded vertical boundary as the reveal shader; zero exposes no surface. */
export function inspectionScanHeight(height, progress) {
  return height * (clamp(progress) * 1.09 - .545);
}

/** Front-facing fit, including depth and padding; portrait views retain the full object. */
export function inspectionDistance(size, fov, aspect, padding = 1.18) {
  const values = Array.isArray(size) ? size : [size.x, size.y, size.z];
  if (!values.every(value => Number.isFinite(value) && value >= 0) || Math.max(...values) === 0) throw new Error('文物模型尺寸无效');
  if (!(aspect > 0 && fov > 0 && fov < 180)) throw new Error('鉴赏视口尺寸无效');
  return (Math.max(values[1], values[0] / aspect) / (2 * Math.tan(fov * Math.PI / 360)) + values[2] * .7) * padding;
}

/** Exact critically damped spring; retain velocity when another detail is selected. */
export function criticalSpring(value, velocity, target, dt, omega = 12) {
  const offset = value - target;
  const impulse = velocity + omega * offset;
  const decay = Math.exp(-omega * Math.max(0, dt));
  return {
    value: target + (offset + impulse * dt) * decay,
    velocity: (velocity - omega * impulse * dt) * decay,
  };
}

export function detailPoint(bounds, position) {
  if (!Array.isArray(position) || position.length !== 3 || !position.every(value => Number.isFinite(value) && value >= 0 && value <= 1)) throw new Error('细节锚点应位于模型包围盒内');
  return position.map((value, axis) => bounds.min[axis] + (bounds.max[axis] - bounds.min[axis]) * value);
}
