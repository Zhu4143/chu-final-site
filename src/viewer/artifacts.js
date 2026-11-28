import * as THREE from 'three';
import { applySurfaceArtwork } from './surface-artwork.js';
import { applyLacquerRepair } from './lacquer-repair.js';
import { applyLidArtwork } from './lid-artwork.js';
import {loadSurfaceIndices} from './surface-index.js';

function labelTexture(title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 220;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#191614'; ctx.fillRect(0, 0, 1024, 220);
  ctx.strokeStyle = '#7d6345'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(64, 20); ctx.lineTo(960, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9d9bf'; ctx.font = '42px "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 512, 94);
  ctx.fillStyle = '#b69d7b'; ctx.font = '25px "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, 512, 155);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Reference photo panels and explicitly supplied models share each exhibit slot.
 * Real artifact geometry may enter this scene ONLY through an explicitly configured GLB/GLTF URL.
 */
export function buildExhibits(scene, artifacts, { manager, onModelError, onAssetError, onModelProgress } = {}) {
  const group = new THREE.Group();
  group.name = 'Exhibits: reference images and user models';
  scene.add(group);
  const picks = [];
  const assets = [];
  const pending = [];
  const models = new Map();
  let disposed = false;
  const loader = new THREE.TextureLoader(manager);
  for (const artifact of artifacts) {
    const { width, height, uv } = artifact.display;
    const exhibit = new THREE.Group();
    exhibit.name = artifact.id;
    exhibit.position.fromArray(artifact.position);
    group.add(exhibit);
    const fallbackTexture = labelTexture('图片暂未加载', '请检查图片资源');
    const photoMaterial = new THREE.MeshBasicMaterial({
      map: fallbackTexture, side: THREE.DoubleSide, toneMapped: false
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), photoMaterial);
    panel.name = `reference-image:${artifact.id}`;
    panel.position.y = height / 2 + 0.26;
    panel.userData.artifactId = artifact.id;
    exhibit.add(panel);
    picks.push(panel);
    assets.push(fallbackTexture);
    const texture = loader.load(artifact.image, loaded => {
      if (disposed) { loaded.dispose(); return; }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 4;
      if (uv) {
        loaded.offset.set(uv[0], uv[1]);
        loaded.repeat.set(uv[2] - uv[0], uv[3] - uv[1]);
      }
      photoMaterial.map = loaded;
      photoMaterial.needsUpdate = true;
    }, undefined, () => onAssetError?.(artifact));
    assets.push(texture);

    // A museum picture frame, not a geometry approximation of the artifact.
    const frameGeometry = new THREE.EdgesGeometry(new THREE.PlaneGeometry(width + 0.04, height + 0.04));
    const frame = new THREE.LineSegments(frameGeometry, new THREE.LineBasicMaterial({ color: 0xa88a60 }));
    frame.position.copy(panel.position);
    exhibit.add(frame);
    const labelMap = labelTexture(artifact.title.replace(/（参考）/g, ''), '参考图片  /  点击了解');
    assets.push(labelMap);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(width + 0.5, 2.9), 0.52),
      new THREE.MeshBasicMaterial({ map: labelMap, toneMapped: false, side: THREE.DoubleSide })
    );
    label.position.set(0, -0.25, artifact.zoneId === 'central' ? 2.425 : 1.28);
    label.userData.artifactId = artifact.id;
    exhibit.add(label);
    picks.push(label);
    if (artifact.model?.url) {
      pending.push((async () => {
        try {
          const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
          const gltf = await new GLTFLoader(manager).loadAsync(artifact.model.displayUrl??artifact.model.url, event => onModelProgress?.(artifact, event));
          if (disposed) {
            disposeObject(gltf.scene);
            return;
          }
          const model = gltf.scene;
          if(artifact.model.surfaceIndex)await loadSurfaceIndices(model,artifact.model.surfaceIndex);
          await applySurfaceArtwork(model,artifact.model.surfaceArtwork,manager);
          await applyLacquerRepair(model,artifact.model.lacquerRepair,manager);
          await applyLidArtwork(model,artifact.model.lidArtwork,manager);
          if(disposed){disposeObject(model);return;}
          model.name = `user-supplied-model:${artifact.id}`;
          model.rotation.fromArray(artifact.model.rotation);
          model.scale.setScalar(artifact.model.scale);
          model.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(model);
          if (bounds.isEmpty()) throw new Error('模型不包含可见几何数据');
          const center = bounds.getCenter(new THREE.Vector3());
          model.position.set(-center.x, -bounds.min.y + 0.06, -center.z);
          model.position.add(new THREE.Vector3().fromArray(artifact.model.offset));
          model.traverse(object => {
            if (object.isMesh) {
              object.userData.artifactId = artifact.id;
              object.castShadow = true;
              object.receiveShadow = true;
              picks.push(object);
            }
          });
          exhibit.add(model);
          models.set(artifact.id, model);
          panel.visible = false;
          frame.visible = false;
          const realLabel = labelTexture(artifact.title.replace(/（参考）/g, ''), '独立鉴赏  /  点击进入');
          assets.push(realLabel);
          label.material.map = realLabel;
          label.material.needsUpdate = true;
        } catch (error) {
          onModelError?.(artifact, error);
          // Retain the image when a user-supplied model fails to load.
        }
      })());
    }
  }
  return {
    picks,
    pending,
    models,
    dispose() {
      disposed = true;
      models.clear();
      disposeObject(group);
      assets.forEach(texture => texture.dispose());
      scene.remove(group);
    }
  };
}

function disposeObject(group) {
  group.traverse(object => {
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}
