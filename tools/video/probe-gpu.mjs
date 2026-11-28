import { launch } from './cdp.mjs';
const c = await launch({ headless: process.argv[2] !== 'headful', args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
console.log(await c.evaluate(`(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL) + ' | parallel: ' + !!gl.getExtension('KHR_parallel_shader_compile'); })()`));
c.close();
