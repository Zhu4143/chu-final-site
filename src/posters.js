/**
 * 卷二 · 映: the three motion posters (public/posters/, made by tools/import-posters.py).
 *
 * Loading: nothing is fetched until a poster comes within about a screen of view, so the particle
 * story above never pays for them. Then each poster picks its size (phone or desktop) and codec
 * (AV1 where the browser decodes it, else H.264), shows its first frame as a still, and plays only
 * while it is on screen; it pauses when it leaves or the tab is hidden.
 * Reduced motion or Save-Data: the still only, and a play button.
 * Sound: off until a visitor turns it on, one poster at a time, faded in; a poster that leaves the
 * screen falls silent again.
 * Keying (data-key, 漆羽流光): its black ground is taken out live in a small WebGL canvas, so the
 * page's own dust shows between its particles instead of a black box; without WebGL the plain video
 * stays, its edges feathered by CSS.
 */
import './posters.css';

const AV1 = 'video/mp4; codecs="av01.0.05M.08"';

/** Draw `video` (or a still) with alpha following brightness: black goes clear, particles stay. */
function createKeyer(figure, video) {
  const canvas = document.createElement('canvas');
  canvas.className = 'poster-key';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER,
    'attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }'));
  // Premultiplied: colour <= alpha because alpha is at least the brightest channel.
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `precision mediump float; uniform sampler2D t; varying vec2 uv;
    void main(){ vec3 c = texture2D(t, uv).rgb; gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)) * 1.8, 0., 1.)); }`));
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  const draw = source => {
    const w = source.videoWidth || source.naturalWidth, h = source.videoHeight || source.naturalHeight;
    if (!w) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  let raf = 0, last = -1;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (video.readyState >= 2 && video.currentTime !== last) { last = video.currentTime; draw(video); }
  };
  video.addEventListener('playing', () => { cancelAnimationFrame(raf); loop(); });
  video.addEventListener('pause', () => cancelAnimationFrame(raf));
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); figure.classList.remove('is-keyed'); canvas.remove(); });
  video.after(canvas);
  figure.classList.add('is-keyed');
  return { still(src) { const img = new Image(); img.onload = () => { if (video.paused) draw(img); }; img.src = src; } };
}

export function createPosters({ reduced }) {
  const figures = [...document.querySelectorAll('[data-poster]')];
  if (!figures.length) return;
  const phone = matchMedia('(max-width: 760px)').matches;
  const net = navigator.connection;
  const manual = reduced || !!net?.saveData || /(^|-)2g$/.test(net?.effectiveType || '');
  const av1 = !!document.createElement('video').canPlayType(AV1);
  // A pause or a new load can interrupt play(); only a refusal (no autoplay) asks for a tap.
  const start = item => item.video.play().catch(error => { if (error.name === 'NotAllowedError') item.play.hidden = false; });
  const items = figures.map(figure => ({
    figure,
    video: figure.querySelector('video'),
    play: figure.querySelector('.poster-play'),
    sound: figure.querySelector('.poster-sound'),
    loaded: false, visible: false, wanted: !manual, fade: 0,
  }));

  function load(item) {
    if (item.loaded) return;
    item.loaded = true;
    const { figure, video } = item;
    const [desktop, small] = figure.dataset.sizes.split(',');
    const base = `/posters/${figure.dataset.poster}-${phone ? small : desktop}`;
    const keyer = figure.dataset.key !== undefined && createKeyer(figure, video);
    if (keyer) keyer.still(`${base}.webp`);
    else video.poster = `${base}.webp`;
    const sources = figure.dataset.av1 === '0' || !av1 ? [] : [[`${base}.av1.mp4`, AV1]];
    sources.push([`${base}.h264.mp4`, 'video/mp4']);
    for (const [src, type] of sources) video.append(Object.assign(document.createElement('source'), { src, type }));
    video.preload = manual ? 'metadata' : 'auto';
    video.addEventListener('playing', () => figure.classList.add('is-playing'));
    // An early play() can be cut short while the video is still loading; try again once it can play.
    video.addEventListener('canplay', () => sync(item));
    video.addEventListener('error', () => figure.classList.add('is-broken'), true);
    video.load();
    if (manual) item.play.hidden = false;
  }

  function sync(item) {
    const { video } = item;
    if (item.visible && item.wanted && !document.hidden) {
      if (video.paused) start(item);
    } else if (!video.paused) video.pause();
    if (!item.visible && !video.muted) mute(item);
  }

  function mute(item) {
    cancelAnimationFrame(item.fade);
    item.video.muted = true;
    item.sound.setAttribute('aria-pressed', 'false');
    item.figure.classList.remove('is-sounding');
  }

  function unmute(item) {
    items.filter(other => other !== item).forEach(mute);
    const { video } = item;
    video.volume = 0;
    video.muted = false;
    item.sound.setAttribute('aria-pressed', 'true');
    item.figure.classList.add('is-sounding');
    const start = performance.now();
    const step = now => {
      video.volume = Math.min(1, (now - start) / 900);
      if (video.volume < 1) item.fade = requestAnimationFrame(step);
    };
    item.fade = requestAnimationFrame(step);
  }

  // Load about a screen ahead; play from a third in view.
  const near = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) load(items.find(item => item.figure === entry.target));
  }), { rootMargin: '100% 0px' });
  const view = new IntersectionObserver(entries => entries.forEach(entry => {
    const item = items.find(it => it.figure === entry.target);
    item.visible = entry.intersectionRatio >= .3;
    sync(item);
  }), { threshold: [0, .3] });

  for (const item of items) {
    near.observe(item.figure);
    view.observe(item.figure);
    item.play.addEventListener('click', () => {
      load(item);
      item.wanted = true;
      item.play.hidden = true;
      start(item);
    });
    item.sound.addEventListener('click', () => {
      load(item);
      if (item.video.muted) {
        item.wanted = true;
        item.play.hidden = true;
        unmute(item);
        start(item);
      } else mute(item);
    });
  }
  document.addEventListener('visibilitychange', () => items.forEach(sync));
}
