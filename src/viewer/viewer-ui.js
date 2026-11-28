import {setSurfaceVisible} from './glass.js';

const icons = {
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  home: '<path d="m3 11 9-8 9 8M6 10v10h12V10M10 20v-7h4v7"/>',
  play: '<path d="m9 5 11 7-11 7Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  full: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.8 2.1c-.9.6-1.3 1-1.3 2.4M12 17v.1"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 2v7"/>',
  quality: '<path d="m12 3 9 5v8l-9 5-9-5V8ZM3 8l9 5 9-5M12 13v8"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m3 17 6-6 4 4 3-3 5 5"/><circle cx="15" cy="8" r="1"/>',
  particles: '<circle cx="5" cy="6" r="1"/><circle cx="17" cy="5" r="1"/><circle cx="12" cy="12" r="2"/><circle cx="5" cy="18" r="1"/><circle cx="20" cy="16" r="1"/><path d="m7 8 3 3m4 0 2-3m-6 6-3 2m7-2 4 1"/>',
};

const svg = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.arrow}</svg>`;
const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
import { zones } from './catalog.js';

/**
 * The viewer's own page chrome, cut down from the museum hall's UI (chu-digital-museum/src/ui.js):
 * the loading curtain, a hint line, the artifact information dialog (the inspection's "资料"
 * button) and a fallback when WebGL is unavailable. Markup and class names are the hall's, so
 * viewer.css and glass.js style them unchanged. The inspection itself (inspection.js) mounts its
 * own section into #app and hides this layer's other children while it is open.
 */
export function createViewerUI({ onArtifactClose = () => {} } = {}) {
  const app = document.querySelector('#app');
  const abort = new AbortController();
  const { signal } = abort;
  let modalType = null, lastFocus = null, hintTimer;
  const layer = document.createElement('div');
  layer.className = 'museum-ui';
  layer.dataset.glassRoot = '';
  layer.innerHTML = `
    <div class="scene-hint" role="status" aria-live="polite" hidden></div>
    <div class="museum-loading" role="status" aria-live="polite">
      <div class="loading-ornament"><img class="brand-seal" src="/logo.svg" alt="" /></div><span class="eyebrow">A JOURNEY INTO CHU</span>
      <h2>光影将启，楚风新生</h2><p class="loading-message">正在构建展厅空间</p>
      <div class="loading-track"><span class="loading-fill"></span></div><span class="loading-percent">0%</span>
      <span class="loading-note">三维模型为用户提供的 GLB，纹样修补与说明见各件「资料」</span>
    </div>
    <div class="fallback-panel" hidden></div>
    <div class="modal-scrim" hidden><section class="museum-dialog" role="dialog" aria-modal="true" aria-labelledby="museum-dialog-title" tabindex="-1"><button class="dialog-close icon-button" type="button" data-action="close-modal" aria-label="关闭弹窗">${svg('close')}</button><div class="dialog-content"></div></section></div>
  `;
  app.append(layer);
  layer.querySelector('.scene-hint').classList.add('glass-surface');
  layer.querySelector('.modal-scrim').dataset.glassRoot = '';
  const find = selector => layer.querySelector(selector);
  const dialog = find('.museum-dialog');
  const scrim = find('.modal-scrim');
  const content = find('.dialog-content');
  const notifyModal = open => document.dispatchEvent(new CustomEvent('museum:modal', { detail: { open, type: modalType } }));
  function openModal(type, markup, className = '') {
    if (!modalType) lastFocus = document.activeElement;
    modalType = type;
    dialog.className = `museum-dialog glass-surface ${className}`;
    content.innerHTML = markup;
    setSurfaceVisible(scrim, true, { distance: 18, duration: 380 });
    layer.classList.add('has-modal');
    notifyModal(true);
    find('.dialog-close').focus({ preventScroll: true });
  }
  function closeModal() {
    if (!modalType) return;
    const wasArtifact = modalType === 'artifact';
    modalType = null;
    setSurfaceVisible(scrim, false, { distance: 18, duration: 380 });
    layer.classList.remove('has-modal');
    notifyModal(false);
    if (wasArtifact) onArtifactClose();
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }
  layer.addEventListener('click', event => {
    if (event.target.closest('[data-action="close-modal"]')) closeModal();
  }, { signal });
  scrim.addEventListener('click', event => { if (event.target === scrim) closeModal(); }, { signal });
  document.addEventListener('keydown', event => {
    if (!modalType) return;
    if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
    if (event.key === 'Tab') {
      const focusable = [...dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled && el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (!first) { event.preventDefault(); dialog.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }, { signal });

  const api = {
    setInspection(active) {
      layer.classList.toggle('is-inspecting', !!active);
      [...layer.children].filter(child => child !== scrim).forEach(child => { child.inert = !!active; });
      setSurfaceVisible(find('.scene-hint'), false);
    },
    setLoading(progress, message) {
      const percent = Math.round(Math.max(0, Math.min(100, progress <= 1 ? progress * 100 : progress)));
      find('.loading-fill').style.width = `${percent}%`;
      find('.loading-percent').textContent = `${percent}%`;
      if (message) find('.loading-message').textContent = message;
    },
    ready() {
      find('.museum-loading').classList.add('is-complete');
      layer.classList.add('is-ready');
      window.setTimeout(() => { if (layer.isConnected) find('.museum-loading').hidden = true; }, 650);
    },
    showArtifact(artifact) {
      if (!artifact) return;
      const zone = zones.find(item => item.id === artifact.zoneId);
      const uv = artifact.display?.uv;
      const validCrop = Array.isArray(uv) && uv.length === 4 && uv.every(value => Number.isFinite(value) && value >= 0 && value <= 1) && uv[2] > uv[0] && uv[3] > uv[1];
      let visual = `<img src="${escapeHTML(artifact.image)}" alt="${escapeHTML(artifact.title)}参考图片" />`;
      if (validCrop) {
        const [u0, v0, u1, v1] = uv;
        const cropWidth = u1 - u0, cropHeight = v1 - v0;
        const width = Number(artifact.display.width) || 1;
        const height = Number(artifact.display.height) || 1;
        const ratio = Math.max(.1, width / height);
        visual = `<div class="artifact-image-window" style="aspect-ratio:${ratio}"><img src="${escapeHTML(artifact.image)}" alt="${escapeHTML(artifact.title)}参考图片局部，完整原图可通过下方链接查看" style="width:${100 / cropWidth}%;height:${100 / cropHeight}%;left:${-u0 / cropWidth * 100}%;top:${-(1 - v1) / cropHeight * 100}%;" /></div>`;
      }
      openModal('artifact', `
        <div class="artifact-visual">${visual}<span class="reference-badge">${svg('image')}${artifact.model?.url ? '配套参考图片' : '参考图片 · 非实物模型'}</span><a class="original-image-link" href="${escapeHTML(artifact.image)}" target="_blank" rel="noopener">查看完整参考图 ${svg('arrow')}</a></div>
        <div class="artifact-copy"><span class="eyebrow">${escapeHTML(zone?.title || 'CHU HERITAGE')} / 展品档案</span><h2 id="museum-dialog-title">${escapeHTML(artifact.title)}</h2><div class="artifact-title-rule"></div><p class="artifact-description">${escapeHTML(artifact.description || '展品介绍待补充。')}</p>
        ${artifact.model?.url && !layer.classList.contains('is-inspecting') ? `<button class="artifact-inspect-entry" type="button" data-inspect-artifact="${escapeHTML(artifact.id)}">进入独立鉴赏 ${svg('arrow')}</button>` : ''}
        ${artifact.metadata?.length ? `<dl class="artifact-metadata">${artifact.metadata.map(item => `<div><dt>${escapeHTML(item.label)}</dt><dd>${escapeHTML(item.value)}</dd></div>`).join('')}</dl>` : ''}
        <div class="artifact-source-note"><span>关于当前展示</span><p>${escapeHTML(artifact.detailNote || '当前使用项目参考图片作为展品占位素材。真实文物模型及经核验的馆藏信息将于后续补充。')}</p></div>
        </div>
      `, 'artifact-dialog');
    },
    closeArtifact() { if (modalType === 'artifact') closeModal(); },
    setError(message) {
      this.ready();
      this.setInspection(false);
      layer.classList.add('has-scene-error');
      const fallback = find('.fallback-panel');
      fallback.hidden = false;
      fallback.innerHTML = `<div class="fallback-heading"><span class="eyebrow">THE VIEWER IS UNAVAILABLE</span><h2>三维鉴赏暂时无法打开</h2><p>${escapeHTML(message)}</p><p><a class="original-image-link fallback-home" href="/">返回粒子叙事页 ${svg('arrow')}</a></p></div>`;
    },
    setHint(text) {
      const hint = find('.scene-hint');
      clearTimeout(hintTimer);
      hint.textContent = text;
      setSurfaceVisible(hint, !!text);
      if (text) hintTimer = window.setTimeout(() => { setSurfaceVisible(hint, false); }, 4500);
    },
    dispose() {
      clearTimeout(hintTimer);
      closeModal();
      abort.abort();
      layer.remove();
    },
  };
  return api;
}
