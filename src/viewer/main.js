import * as THREE from 'three';
import { buildExhibits } from './artifacts.js';
import { artifacts } from './catalog.js';
import { installGlass } from './glass.js';
import { createViewerUI } from './viewer-ui.js';
import './viewer.css';

/**
 * The 3D viewer on its own (viewer.html): the model artifacts of catalog.js, opened straight into
 * the inspection (inspection.js; ← → in it switches between them). Cut down from the museum's
 * main.js (chu-digital-museum): no hall, camera rig, tour or zone transitions.
 *
 *   ?inspect=<artifact or zone id>  the one to open first (default: the first model)
 *   ?embed                          inside the particle page's iframe: report loading, readiness and
 *                                   closing to the parent, which plays its particle hand-off
 */
const params = new URLSearchParams(location.search);
const embedded = params.has('embed') && window.parent !== window;
const notifyParent = (type, detail = {}) => { if (embedded) window.parent.postMessage({ source: 'chu-museum', type, ...detail }, '*'); };
const mount = document.querySelector('#scene');
const models = artifacts.filter(item => item.model?.url);
const handheld = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
let renderer, exhibits, inspection, environment;
let modalOpen = false, failed = false, disposing = false, visible = !document.hidden;
const glass = installGlass();
const ui = createViewerUI({ onArtifactClose: () => { modalOpen = false; } });
const setLoading = (progress, message) => { ui.setLoading(progress, message); notifyParent('progress', { progress, message }); };
const events = new AbortController();
document.addEventListener('museum:modal', e => { modalOpen = Boolean(e.detail?.open); }, { signal: events.signal });
document.addEventListener('visibilitychange', () => { visible = !document.hidden; }, { signal: events.signal });

// Back: inside the particle page the parent reverses its hand-off; on its own, back to the story.
function leave() {
  if (disposing) return;
  ui.closeArtifact(); modalOpen = false;
  if (embedded) notifyParent('inspection-closed');
  else location.href = '/';
}

function fail(message, error) {
  failed = true;
  if (error) console.error(message, error);
  notifyParent('error');
  ui.setError(message);
}

async function initialize() {
  try {
    setLoading(.06, '正在准备鉴赏空间');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x030405);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 600 ? 1.25 : 1.75));
    // Phones and tablets (iOS reloads a tab that outgrows its memory): three.js downscales larger
    // image textures to this size on upload; the files and the desktop view keep full resolution.
    if (handheld) renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, 2048);
    mount.append(renderer.domElement);
    glass.attach(renderer);
    renderer.domElement.setAttribute('tabindex', '0');
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      fail('三维画面暂时中断，请刷新页面重试。');
    });
    const resize = () => {
      const width = mount.clientWidth, height = mount.clientHeight;
      if (width && height) renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount); resize();

    // A model loads (with its surface index and artwork repairs) into a holding scene that is never
    // drawn; the inspection takes it from there into its own scene. Only the one opened first loads
    // now; the inspection asks for the others when switching to them (and fetches the neighbours
    // ahead), so the entry no longer waits for every model.
    const holding = new THREE.Scene();
    const requests = new Map(), builds = new Map();
    const loadModel = (artifact, onProgress) => {
      if (!requests.has(artifact.id)) {
        let failure;
        const built = buildExhibits(holding, [artifact], {
          manager: new THREE.LoadingManager(),
          onModelProgress: (_item, event) => onProgress?.(event),
          onModelError: (_item, error) => { failure = error; },
        });
        exhibits.push(built);builds.set(artifact.id, built);
        // A failed load is forgotten, so the next switch can try again.
        requests.set(artifact.id, Promise.all(built.pending).then(() => {
          const model = built.models.get(artifact.id);
          if (!model) throw failure ?? new Error(`${artifact.title}的模型没有载入`);
          return model;
        }).catch(error => { requests.delete(artifact.id); throw error; }));
      }
      return requests.get(artifact.id);
    };
    // Frees a model's geometry and textures (shared with the inspection's clone); the next
    // loadModel fetches it again. Only phones and tablets release models (inspection.js).
    const unloadModel = artifact => {
      const built = builds.get(artifact.id);
      if (!built) return;
      built.dispose(); builds.delete(artifact.id); requests.delete(artifact.id);
      exhibits.splice(exhibits.indexOf(built), 1);
    };
    exhibits = [];
    const wanted = params.get('inspect');
    const firstArtifact = models.find(item => item.id === wanted || item.zoneId === wanted) ?? models[0];
    if (!firstArtifact) { fail('目录里没有文物模型。'); return; }
    const title = firstArtifact.inspection?.title ?? firstArtifact.title;
    let firstModel;
    try {
      firstModel = await loadModel(firstArtifact, event => {
        const ratio = event.total ? Math.min(1, event.loaded / event.total) : 0;
        setLoading(.1 + .7 * ratio, `正在载入${title} · ${Math.round(ratio * 100)}%`);
      });
    } catch (error) {
      fail(`${title}的模型没有载入，请检查 public/models/optimized。`, error); return;
    }
    const collection = models.map(item => ({ artifact: item, model: item === firstArtifact ? firstModel : null, loadModel: () => loadModel(item), unloadModel: () => unloadModel(item) }));

    setLoading(.86, '正在预热鉴赏环境光');
    const [{ createInspectionEnvironment }, { createModelInspector }] = await Promise.all([
      import('./inspection-environment.js'), import('./inspection.js'),
    ]);
    environment = createInspectionEnvironment(renderer);
    const camera = new THREE.PerspectiveCamera();
    await glass.warmup(() => renderer.render(holding, camera));
    inspection = createModelInspector({
      renderer, environment, collection,
      isBlocked: () => modalOpen,
      backLabel: embedded ? '返回' : '首页',
      onInfo: artifact => { modalOpen = true; ui.showArtifact(artifact); },
      onClose: leave,
    });

    let previous = performance.now();
    renderer.setAnimationLoop(time => {
      const dt = Math.min((time - previous) / 1000, .08);
      previous = time;
      if (!visible || failed || !inspection.active) return;
      inspection.update(dt, time / 1000);
      inspection.render();
      glass.render(dt);
    });

    setLoading(1, '粒子已就绪');
    ui.ready();
    ui.setInspection(true);
    if (await inspection.open(firstArtifact, firstModel)) notifyParent('inspection-ready', { id: firstArtifact.id });

    if (import.meta.hot) import.meta.hot.dispose(() => {
      disposing = true; events.abort(); renderer.setAnimationLoop(null); observer.disconnect();
      inspection?.dispose(); environment?.dispose(); exhibits.forEach(built => built.dispose());
      renderer.dispose(); ui.dispose(); renderer.domElement.remove(); glass.dispose();
    });
  } catch (error) {
    fail('当前浏览器无法打开三维鉴赏。请开启硬件加速后重试。', error);
  }
}
initialize();
