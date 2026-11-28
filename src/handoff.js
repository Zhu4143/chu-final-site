/**
 * Hand-off from this page into the 3D viewer (viewer.html) without a visible page load.
 *
 *   focusing   text fades, the camera centres the vessel; the viewer starts in a hidden iframe
 *   loading    a gold scan sweeps the particles while the viewer reports its progress (?embed)
 *   revealing  the particles burst outward as the inspection page fades in over them
 *   inside     the iframe covers the page; this page stops drawing
 *   returning  the viewer's back button reverses all of the above
 *
 * Messages come only from the iframe's own origin and carry { source: 'chu-museum', type }.
 */
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const LOADING_NOTE = '正在凝聚鉴赏空间';

export function createHandoff({ url, fallbackUrl, reduced, onStart, onEnd }) {
  const overlay = document.querySelector('.handoff');
  const percent = overlay.querySelector('[data-handoff-percent]');
  const note = overlay.querySelector('[data-handoff-note]');
  overlay.querySelector('[data-handoff-open]').href = fallbackUrl;
  overlay.querySelectorAll('[data-handoff-cancel]').forEach(b => b.addEventListener('click', () => back()));
  const origin = new URL(url, location.href).origin;
  const speed = reduced ? 4 : 1;
  let phase = 'idle', frame = null, silence = null, broken = false;
  let focus = 0, scan = 0, burst = 0, cover = 0, progress = 0, shown = 0, ready = false;

  function setPhase(next) { phase = next; overlay.dataset.phase = next; }

  function start() {
    if (phase !== 'idle') return;
    progress = shown = 0; ready = broken = false;
    setPhase('focusing');
    onStart();
    frame = document.createElement('iframe');
    frame.className = 'inspect-frame';
    frame.title = '粒子鉴赏';
    frame.allow = 'camera; fullscreen; autoplay';
    frame.src = `${url}&embed`;
    document.body.append(frame);
    note.textContent = LOADING_NOTE;
    // The viewer may fail to start (no WebGL, a blocked host), or a slow connection may hold back
    // its first report; the message below withdraws this warning if the viewer speaks up later.
    silence = setTimeout(() => fail('鉴赏页载入较慢，可以继续等待，或用下面的链接在新页面打开。'), 30000);
  }

  function fail(message) {
    if (phase === 'idle' || phase === 'returning') return;
    clearTimeout(silence);
    note.textContent = message;
    setPhase('failed');
  }

  function back() {
    if (phase === 'idle' || phase === 'returning') return;
    clearTimeout(silence);
    if (frame) frame.style.pointerEvents = 'none';
    setPhase('returning');
  }

  addEventListener('message', event => {
    if (event.origin !== origin || event.data?.source !== 'chu-museum' || !frame || event.source !== frame.contentWindow) return;
    const { type } = event.data;
    if ((type === 'progress' || type === 'inspection-ready') && phase === 'failed' && !broken) {
      setPhase('loading'); note.textContent = LOADING_NOTE;
    }
    if (type === 'progress') {
      clearTimeout(silence);
      progress = Math.max(progress, clamp01(event.data.progress) * .82);
    } else if (type === 'inspection-ready') { clearTimeout(silence); ready = true; }
    else if (type === 'inspection-closed') back();
    else if (type === 'error') { broken = true; fail('鉴赏页暂时无法打开，可直接在新页面中打开。'); }
  });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && ['focusing', 'loading', 'failed'].includes(phase)) back();
  });

  function update(dt) {
    const step = dt * speed;
    if (phase === 'focusing' || phase === 'loading' || phase === 'failed') {
      focus = Math.min(1, focus + step / 1.5);
      scan = phase === 'failed' ? Math.max(0, scan - step) : Math.min(1, scan + step / 1.2);
      if (phase === 'focusing' && focus >= 1) setPhase('loading');
      // After the museum has loaded it still samples the model; creep instead of stalling.
      if (progress >= .82 && !ready) progress = Math.min(.97, progress + dt * .025);
      shown += ((ready ? 1 : progress) - shown) * Math.min(1, dt * 3);
      percent.textContent = String(Math.round(shown * 100)).padStart(2, '0');
      overlay.style.setProperty('--p', shown.toFixed(3));
      if (phase === 'loading' && ready && shown > .96) setPhase('revealing');
    } else if (phase === 'revealing') {
      burst = Math.min(1, burst + step / 1.5);
      scan = Math.max(0, scan - step * 1.5);
      cover = smooth(.12, .78, burst);
      if (burst >= 1) {
        setPhase('inside');
        frame.style.pointerEvents = 'auto';
        frame.focus();
      }
    } else if (phase === 'returning') {
      cover = Math.max(0, cover - step / .8);
      burst = Math.max(0, burst - step / 1.6);
      scan = Math.max(0, scan - step);
      if (burst < .35) focus = Math.max(0, focus - step / 1.4);
      if (focus <= 0 && cover <= 0) {
        frame?.remove(); frame = null;
        setPhase('idle');
        onEnd();
      }
    }
    if (frame) frame.style.opacity = cover.toFixed(3);
    return { active: phase !== 'idle', hidden: phase === 'inside', focus, scan, burst };
  }

  return { start, update, back };
}
