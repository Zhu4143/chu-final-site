import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { warmupRenderResources } from '../../src/viewer/render-warmup.js';

function fixture(t, failure = null, compileTarget = null) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.08, 120);
  camera.position.set(0, 1.65, 11.5);
  const sharedMap = new THREE.Texture();
  const farMap = new THREE.Texture();
  const alphaMap = new THREE.Texture();
  const sharedMaterial = new THREE.MeshBasicMaterial({ map: sharedMap });
  const farMaterial = new THREE.MeshBasicMaterial({ map: farMap, alphaMap });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), sharedMaterial);
  const farMesh = new THREE.Mesh(new THREE.PlaneGeometry(), [sharedMaterial, farMaterial]);
  farMesh.position.set(10000, 0, 0); // Outside every gallery viewpoint.
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial());
  line.frustumCulled = false;
  const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial());
  points.frustumCulled = true;
  scene.add(mesh, farMesh, line, points);
  const renderables = [mesh, farMesh, line, points];
  const originalFrustum = renderables.map(object => object.frustumCulled);
  const originalTarget = new THREE.WebGLRenderTarget(16, 16);
  const calls = [];
  const context = {
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    ALREADY_SIGNALED: 0x911a,
    TIMEOUT_EXPIRED: 0x911b,
    CONDITION_SATISFIED: 0x911c,
    WAIT_FAILED: 0x911d,
    isContextLost: () => false,
    fenceSync() { calls.push('fence'); return {}; },
    flush() { calls.push('flush'); },
    clientWaitSync() { calls.push('wait'); return this.ALREADY_SIGNALED; },
    deleteSync() { calls.push('deleteSync'); },
  };
  let currentTarget = originalTarget;
  let activeCubeFace = 0;
  let activeMipmapLevel = 0;
  const renderer = {
    domElement: { style: { visibility: 'visible' }, width: 800, height: 600 },
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false },
    initTexture(texture) { calls.push(['texture', texture]); },
    getContext: () => context,
    getRenderTarget: () => currentTarget,
    clear() { calls.push('clear'); assert.equal(currentTarget, null); },
    getActiveCubeFace: () => activeCubeFace,
    getActiveMipmapLevel: () => activeMipmapLevel,
    setRenderTarget(target, cubeFace = 0, mipmapLevel = 0) {
      currentTarget = target; activeCubeFace = cubeFace; activeMipmapLevel = mipmapLevel;
      calls.push(['target', target]);
    },
    async compileAsync(actualScene, actualCamera) {
      calls.push('compile');
      assert.equal(actualScene, scene);
      assert.equal(actualCamera, camera);
      assert.equal(currentTarget, compileTarget, 'compile must use the final pipeline shader variants');
      assert.equal(this.domElement.style.visibility, 'hidden');
      assert.ok(renderables.every(object => object.frustumCulled === false));
      if (failure === 'compile') throw new Error('compile failed');
    },
    render(actualScene, actualCamera) {
      calls.push('render');
      assert.equal(actualScene, scene);
      assert.equal(actualCamera, camera);
      assert.equal(currentTarget, compileTarget, 'warmup must preserve the final pipeline program variants');
      assert.equal(this.domElement.style.visibility, 'hidden');
      assert.ok(renderables.every(object => object.frustumCulled === false));
      assert.equal(this.shadowMap.enabled, true);
      assert.ok(this.shadowMap.autoUpdate || this.shadowMap.needsUpdate, 'first shadow map must be populated');
      if (failure === 'render') throw new Error('render failed');
    },
  };
  const previousRAF = globalThis.requestAnimationFrame;
  if (!previousRAF) globalThis.requestAnimationFrame = callback => setImmediate(() => callback(performance.now()));
  t.after(() => {
    if (!previousRAF) delete globalThis.requestAnimationFrame;
    for (const texture of [sharedMap, farMap, alphaMap]) texture.dispose();
    renderables.forEach(object => {
      object.geometry.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();
    });
    originalTarget.dispose();
  });
  function assertRestored() {
    assert.equal(renderer.domElement.style.visibility, 'visible');
    assert.equal(renderer.getRenderTarget(), originalTarget);
    assert.deepEqual(renderables.map(object => object.frustumCulled), originalFrustum);
    assert.deepEqual(camera.position.toArray(), [0, 1.65, 11.5]);
    assert.equal(renderer.shadowMap.enabled, true);
  }
  return { scene, camera, renderer, context, calls, assertRestored, textures: [sharedMap, farMap, alphaMap] };
}

test('warmup initializes shared and offscreen textures once, renders the final framebuffer, and caches static shadows', async t => {
  const f = fixture(t);
  await warmupRenderResources(f.renderer, f.scene, f.camera);
  const initialized = f.calls.filter(call => Array.isArray(call) && call[0] === 'texture').map(call => call[1]);
  assert.equal(initialized.length, f.textures.length);
  assert.deepEqual(new Set(initialized), new Set(f.textures));
  assert.equal(f.calls.filter(call => call === 'render').length, 1);
  assert.ok(f.calls.indexOf('compile') < f.calls.indexOf('render'));
  assert.ok(f.calls.indexOf('render') < f.calls.indexOf('fence'));
  assert.ok(f.calls.indexOf('fence') < f.calls.indexOf('flush'));
  assert.ok(f.calls.indexOf('flush') < f.calls.indexOf('wait'));
  assert.equal(f.calls.filter(call => call === 'deleteSync').length, 1);
  assert.equal(f.renderer.shadowMap.autoUpdate, false);
  f.assertRestored();
});

for (const failure of ['compile', 'render']) {
  test(`${failure} failure restores canvas, target and culling without freezing shadows`, async t => {
    const f = fixture(t, failure);
    await assert.rejects(warmupRenderResources(f.renderer, f.scene, f.camera), new RegExp(`${failure} failed`));
    f.assertRestored();
    assert.equal(f.renderer.shadowMap.autoUpdate, true);
    assert.equal(f.renderer.shadowMap.needsUpdate, false);
    assert.equal(f.calls.includes('fence'), false);
  });
}

test('a pending GPU fence is polled asynchronously and released after completion', async t => {
  const f = fixture(t);
  let polls = 0;
  let yielded = false;
  f.context.clientWaitSync = function () {
    f.calls.push('wait');
    if (++polls === 1) {
      queueMicrotask(() => { yielded = true; });
      return this.TIMEOUT_EXPIRED;
    }
    assert.equal(yielded, true, 'pending fence polling must yield instead of busy-waiting');
    return this.CONDITION_SATISFIED;
  };
  await warmupRenderResources(f.renderer, f.scene, f.camera);
  assert.equal(polls, 2);
  assert.equal(f.calls.filter(call => call === 'deleteSync').length, 1);
  assert.equal(f.renderer.shadowMap.autoUpdate, false);
  f.assertRestored();
});

test('HDR inspection warmup compiles its real target and draws postprocessing before the GPU fence',async t=>{
  const target=new THREE.WebGLRenderTarget(8,8);t.after(()=>target.dispose());
  const f=fixture(t,null,target);
  await warmupRenderResources(f.renderer,f.scene,f.camera,{target,render:()=>{
    assert.equal(f.renderer.getRenderTarget(),target);
    f.renderer.render(f.scene,f.camera);f.calls.push('postprocess');f.renderer.setRenderTarget(null);
  }});
  assert.ok(f.calls.indexOf('postprocess')<f.calls.indexOf('fence'));
  f.assertRestored();
});

test('shader uniform lookup textures are initialized before the first animation without duplicate uploads',async t=>{
  const f=fixture(t),lookup=new THREE.DataTexture(new Float32Array(16),2,2,THREE.RGBAFormat,THREE.FloatType);
  t.after(()=>lookup.dispose());
  f.scene.children[0].material.uniforms={uLookup:{value:lookup},uShared:{value:f.textures[0]}};
  await warmupRenderResources(f.renderer,f.scene,f.camera);
  const uploads=f.calls.filter(call=>Array.isArray(call)&&call[0]==='texture').map(call=>call[1]);
  assert.equal(uploads.filter(texture=>texture===lookup).length,1);
  assert.equal(uploads.filter(texture=>texture===f.textures[0]).length,1);
});
