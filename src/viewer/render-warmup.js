/** Wait without blocking the UI until the submitted warmup work reaches the GPU. */
async function waitForGPU(gl) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  const deadline = performance.now() + 15000;
  try {
    while (!gl.isContextLost()) {
      const status = gl.clientWaitSync(fence, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) return;
      if (status === gl.WAIT_FAILED || performance.now() > deadline) throw new Error('Museum GPU warmup did not complete');
      await new Promise(resolve => setTimeout(resolve, 8));
    }
    throw new Error('WebGL context lost during museum warmup');
  } finally {
    gl.deleteSync(fence);
  }
}

/**
 * Compile AND draw before entry. compileAsync alone does not upload textures,
 * geometry or prepare shadow depth programs. Compile against the final pipeline's
 * framebuffer: screen and HDR targets need different output shader variants.
 */
export async function warmupRenderResources(renderer, scene, camera, options = {}) {
  const canvas = renderer.domElement;
  const visibility = canvas.style.visibility;
  const target = renderer.getRenderTarget();
  const cubeFace = renderer.getActiveCubeFace();
  const mipmapLevel = renderer.getActiveMipmapLevel();
  const culled = new Map();
  const textures = new Set();
  const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
  const shadowNeedsUpdate = renderer.shadowMap.needsUpdate;
  let complete = false;
  try {
    canvas.style.visibility = 'hidden';
    renderer.setRenderTarget(options.target ?? null);
    scene.traverse(object => {
      if (!object.isMesh && !object.isLine && !object.isPoints) return;
      culled.set(object, object.frustumCulled);
      // Include surfaces behind the camera, ready for later exhibit switches/look-around.
      object.frustumCulled = false;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        for (const uniform of Object.values(material.uniforms??{})) if(uniform.value?.isTexture)textures.add(uniform.value);
      }
    });
    textures.forEach(texture => renderer.initTexture(texture));
    await renderer.compileAsync(scene, camera);
    renderer.shadowMap.needsUpdate = true;
    if(options.render)await options.render();else renderer.render(scene, camera);
    await waitForGPU(renderer.getContext());
    complete = true;
  } finally {
    for (const [object, original] of culled) object.frustumCulled = original;
    // Discard the hidden warmup image before exposing the canvas.
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.setRenderTarget(target, cubeFace, mipmapLevel);
    canvas.style.visibility = visibility;
    // Architecture, cases, lights and photo planes are static; camera changes do
    // not invalidate this spotlight's shadow. Mark needsUpdate when assets move.
    renderer.shadowMap.autoUpdate = complete ? false : shadowAutoUpdate;
    if (!complete) renderer.shadowMap.needsUpdate = shadowNeedsUpdate;
  }
}
