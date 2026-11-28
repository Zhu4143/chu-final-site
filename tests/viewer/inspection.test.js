import test from 'node:test';
import assert from 'node:assert/strict';
import { InspectionMotion, INSPECTION_SCAN_SECONDS, inspectionDistance, inspectionScanHeight, criticalSpring, detailPoint } from '../../src/viewer/inspection-motion.js';

test('entry starts at zero and reveals the object monotonically from bottom to top', () => {
  for (const reduced of [false, true]) {
    const motion = new InspectionMotion(reduced);
    motion.enter();
    assert.equal(motion.frame.scan,0);
    assert.equal(motion.frame.phase,'scanning');
    let previous=0;
    for (let i = 0; i < 480; i++) {
      const frame = motion.update(1 / 60);
      for (const key of ['scatter', 'spread', 'reveal', 'alpha','scan']) assert.ok(frame[key] >= 0 && frame[key] <= 1);
      assert.ok(frame.scan>=previous);previous=frame.scan;
      assert.equal(frame.scatter,0,'entry scans, without first showing or dispersing the whole model');
    }
    assert.equal(motion.frame.scan,1);
    assert.equal(motion.frame.phase, 'model');
    assert.equal(motion.frame.reveal, 1);
    assert.equal(motion.frame.alpha, 0);
  }
});

test('particle dispersal remains reversible while the vertical scan continues', () => {
  const motion = new InspectionMotion();
  motion.enter();
  motion.toggle();
  for (let i = 0; i < 30; i++) motion.update(1 / 60);
  const before = motion.scatter;
  const scan=motion.frame.scan;
  motion.toggle();
  assert.equal(motion.scatter, before, 'no snap when reversing');
  assert.equal(motion.frame.scan,scan,'manual reversal does not jump the scan boundary');
  motion.update(1 / 60);
  assert.ok(motion.scatter < before);
  motion.toggle();
  for (let i = 0; i < 300; i++) motion.update(1 / 60);
  assert.equal(motion.frame.phase, 'particles');
  assert.equal(motion.frame.reveal, 0);
  assert.equal(motion.frame.alpha, 1);
});

test('the scan boundary starts below every surface and ends above the whole object', () => {
  const height=1.982;
  assert.ok(inspectionScanHeight(height,0)<-height/2);
  assert.ok(inspectionScanHeight(height,1)>height/2);
  assert.equal(inspectionScanHeight(height,.5),0);
  const motion=new InspectionMotion();motion.enter();
  motion.update(.35);assert.equal(motion.frame.scan,0);
  motion.update(INSPECTION_SCAN_SECONDS/2);assert.ok(Math.abs(motion.frame.scan-.5)<1e-8);
  motion.update(INSPECTION_SCAN_SECONDS/2);assert.equal(motion.frame.scan,1);
  motion.update(100);assert.equal(motion.frame.scan,1,'completed object stays fully visible');
});

test('construction lasers stop at completion, code rain fades later, and a quiet sweep remains',()=>{
  const motion=new InspectionMotion();motion.enter();
  assert.equal(motion.frame.rays,0);assert.equal(motion.frame.rain,0);
  motion.update(2);assert.ok(motion.frame.rays>.99);assert.ok(motion.frame.rain>.99);
  motion.update(INSPECTION_SCAN_SECONDS+.35-2);
  assert.equal(motion.frame.scan,1);assert.equal(motion.frame.rays,0);assert.equal(motion.frame.rain,1);
  const firstSweep=motion.frame.sweep;
  motion.update(4);assert.equal(motion.frame.rain,0);assert.equal(motion.frame.scan,1);assert.notEqual(motion.frame.sweep,firstSweep);
  const reduced=new InspectionMotion(true);reduced.enter();reduced.update(.4);
  assert.equal(reduced.frame.rays,0);assert.equal(reduced.frame.rain,0);
});

test('selecting a detail accelerates an unfinished scan without an immediate visibility jump', () => {
  const motion=new InspectionMotion();motion.enter();motion.update(1.8);
  const before=motion.frame.scan;motion.completeScan();
  assert.equal(motion.frame.scan,before);
  motion.update(.5);assert.equal(motion.frame.scan,1);
});

test('scan replay clears a completed or dispersed presentation and reduced motion finishes quickly', () => {
  for(const reduced of [false,true]) {
    const motion=new InspectionMotion(reduced);motion.enter();motion.update(20);
    motion.toggle();motion.update(3);assert.equal(motion.frame.phase,'particles');
    motion.enter();assert.equal(motion.frame.scan,0);assert.equal(motion.scatter,0);
    motion.update(reduced?1:7);assert.equal(motion.frame.phase,'model');
  }
});

test('camera fit keeps the full bounding box inside desktop and portrait viewports', () => {
  const size = [2.137, 1.982, .723];
  for (const aspect of [2, 1, 390 / 600]) for(const padding of [1.1,1.18]) {
    const distance = inspectionDistance(size, 40, aspect,padding);
    const nearFace = distance - size[2] / 2;
    const halfHeight = nearFace * Math.tan(20 * Math.PI / 180);
    assert.ok(halfHeight * 2 > size[1]);
    assert.ok(halfHeight * aspect * 2 > size[0]);
  }
  assert.throws(() => inspectionDistance([0, 0, 0], 40, 1));
});

test('detail coordinates remain within real bounds, including negative origins', () => {
  const bounds = { min: [-1, -2, -.3], max: [1, 2, .3] };
  assert.deepEqual(detailPoint(bounds, [.5, .75, 1]), [0, 1, .3]);
  assert.throws(() => detailPoint(bounds, [2, .5, .5]));
});

test('camera focus springs can be retargeted without resetting position or velocity', () => {
  let state = { value: 0, velocity: 0 };
  for (let i = 0; i < 10; i++) state = criticalSpring(state.value, state.velocity, 1, 1 / 60);
  const old = { ...state };
  state = criticalSpring(state.value, state.velocity, -1, 0);
  assert.equal(state.value, old.value);
  assert.equal(state.velocity, old.velocity);
  for (let i = 0; i < 240; i++) state = criticalSpring(state.value, state.velocity, -1, 1 / 60);
  assert.ok(Math.abs(state.value + 1) < .0001);
  assert.ok(Math.abs(state.velocity) < .0001);
});
