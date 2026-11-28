/**
 * 卷二: the ordinary-flow sections after the particle story (collection, story, about, sources).
 * Renders the fifteen museum records, the exhibit dialog, scroll reveals and the top navigation.
 */
import collection from './collection.json';
import './volume.css';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const META = [
  ['年代', 'date'], ['出土地点', 'place'], ['出土年份', 'excavationYear'], ['材质工艺', 'technique'],
  ['文物尺寸', 'dimensions'], ['馆藏单位', 'source'], ['资料平台', 'sourceChannel'], ['来源记录', 'accession'],
  ['图像权利', 'license'], ['资料核对', 'retrieved'],
];

export function createVolume({ reduced, goto = {} }) {
  /* ---------- gallery ---------- */
  const track = $('[data-gallery-track]');
  track.innerHTML = collection.map((item, i) => `
    <button type="button" class="piece${item.dark ? ' is-dark' : ''}" data-piece="${i}" style="--i:${i}">
      <span class="piece-photo"><img src="${item.image}" alt="${item.name}" loading="lazy" decoding="async"
        width="${item.imageWidth}" height="${item.imageHeight}" /></span>
      <span class="piece-index">${pad(i + 1)}</span>
      <span class="piece-name">${item.name}</span>
      <span class="piece-date">${item.date}</span>
      <span class="piece-type">${item.type}</span>
    </button>`).join('');
  $('[data-gallery-total]').textContent = pad(collection.length);
  const pieces = $$('.piece', track);
  const galleryIndex = $('[data-gallery-index]');
  const galleryBar = $('.gallery-progress span');

  function syncGallery() {
    const max = track.scrollWidth - track.clientWidth;
    const f = max > 0 ? track.scrollLeft / max : 0;
    galleryBar.style.transform = `scaleX(${Math.max(.04, f)})`;
    const step = pieces[1] ? pieces[1].offsetLeft - pieces[0].offsetLeft : 1;
    galleryIndex.textContent = pad(Math.min(collection.length, Math.round(track.scrollLeft / step) + 1));
  }
  track.addEventListener('scroll', syncGallery, { passive: true });
  const page = dir => track.scrollBy({ left: dir * track.clientWidth * .8, behavior: reduced ? 'auto' : 'smooth' });
  $('[data-gallery-prev]').addEventListener('click', () => page(-1));
  $('[data-gallery-next]').addEventListener('click', () => page(1));

  // Drag to scroll with a mouse; touch already scrolls natively.
  let drag = null;
  track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) { drag.moved = true; track.classList.add('is-dragging'); }
    track.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    track.classList.remove('is-dragging');
    if (moved) track.addEventListener('click', e => e.stopPropagation(), { capture: true, once: true });
  });

  /* ---------- exhibit dialog ---------- */
  const dialog = $('[data-exhibit]');
  let current = 0;
  function show(i) {
    current = (i + collection.length) % collection.length;
    const item = collection[current];
    const img = $('[data-exhibit-img]');
    img.src = item.fullImage;
    img.alt = item.name;
    $('[data-exhibit-media]').classList.toggle('is-dark', item.dark);
    $('[data-exhibit-index]').textContent = `${pad(current + 1)} / ${pad(collection.length)}`;
    $('[data-exhibit-type]').textContent = item.type;
    $('[data-exhibit-name]').textContent = item.name;
    $('[data-exhibit-date]').textContent = item.date;
    $('[data-exhibit-desc]').textContent = item.description;
    $('[data-exhibit-meta]').innerHTML = META.filter(([, k]) => item[k])
      .map(([label, k]) => `<div><dt>${label}</dt><dd>${item[k]}</dd></div>`).join('');
    $('[data-exhibit-link]').href = item.sourceURL;
  }
  track.addEventListener('click', e => {
    const piece = e.target.closest('[data-piece]');
    if (!piece) return;
    show(Number(piece.dataset.piece));
    dialog.showModal();
    document.documentElement.classList.add('is-modal');
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('is-modal');
    pieces[current]?.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  $('[data-exhibit-close]').addEventListener('click', () => dialog.close());
  $('[data-exhibit-prev]').addEventListener('click', () => show(current - 1));
  $('[data-exhibit-next]').addEventListener('click', () => show(current + 1));
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });

  /* ---------- reveals ---------- */
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-in');
    seen.unobserve(entry.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal').forEach(el => seen.observe(el));

  /* ---------- navigation ---------- */
  const sections = ['collection', 'story', 'posters', 'about'].map(id => document.getElementById(id));
  const navLinks = $$('.top-nav a');
  $$('[data-goto]').forEach(el => el.addEventListener('click', e => {
    e.preventDefault();
    const id = el.dataset.goto;
    if (goto[id]) return goto[id]();
    const top = id === 'top' ? 0 : document.getElementById(id).getBoundingClientRect().top + scrollY - 70;
    scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  }));

  const timeline = $('[data-timeline]');
  /** `shelf`: the scroll story is resting on the shelf. */
  function update(shelf) {
    const h = innerHeight;
    let active = shelf ? 'shelf' : 'top';
    for (const s of sections) if (s.getBoundingClientRect().top < h * .45) active = s.id;
    navLinks.forEach(a => a.classList.toggle('is-current', a.dataset.goto === active));
    // The timeline's gold line draws itself as it crosses the viewport.
    const r = timeline.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (h * .85 - r.top) / (h * .55)));
    timeline.style.setProperty('--t', t.toFixed(3));
  }
  addEventListener('resize', syncGallery);
  syncGallery();
  return { update };
}
