// Injected before the page's own scripts: a virtual clock so frames can be captured one at a
// time, each exactly 1/fps apart, however long capturing takes. Covers performance.now,
// Date.now, requestAnimationFrame and CSS transitions/animations (paused and stepped).
(() => {
  let now = 0;
  const dateBase = Date.now();
  const realNow = performance.now.bind(performance);
  performance.now = () => now;
  Date.now = () => dateBase + now;
  let queue = [], next = 1;
  window.requestAnimationFrame = cb => { const id = next++; queue.push([id, cb]); return id; };
  window.cancelAnimationFrame = id => { queue = queue.filter(([i]) => i !== id); };
  const seen = new WeakSet();
  window.__advance = ms => {
    now += ms;
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; }
      if (a.playState !== 'finished') a.currentTime = Math.min((a.currentTime || 0) + ms, a.effect?.getComputedTiming().endTime ?? Infinity);
    }
    const q = queue; queue = [];
    for (const [, cb] of q) cb(now);
    return now;
  };
  // While loading, keep the page alive in real time until capture takes over.
  let live = true;
  window.__live = on => { live = on; };
  const tick = () => { if (live) window.__advance(16.7); setTimeout(tick, 16); };
  setTimeout(tick, 16);
  window.__realNow = realNow;
})();
