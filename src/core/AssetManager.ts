import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Logger } from './Logger';

const log = new Logger('AssetManager');

/**
 * Manages cached loading of local glTF/GLB models and PBR textures with graceful fallback.
 */
export class AssetManager {
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly gltfLoader = new GLTFLoader();
  private readonly textureCache = new Map<string, THREE.Texture>();
  private readonly gltfCache = new Map<string, GLTF>();
  private readonly failedUrls = new Set<string>();

  async loadTexture(url: string, repeatX = 1, repeatY = 1, anisotropy = 4): Promise<THREE.Texture | null> {
    const cacheKey = `${url}::${repeatX}x${repeatY}`;
    const cached = this.textureCache.get(cacheKey);
    if (cached) return cached;
    if (this.failedUrls.has(url)) return null;

    try {
      const tex = await this.textureLoader.loadAsync(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = anisotropy;
      this.textureCache.set(cacheKey, tex);
      return tex;
    } catch (err) {
      this.failedUrls.add(url);
      log.warn(`Texture load failed (using procedural material fallback): ${url}`, err);
      return null;
    }
  }

  applyTextureQuality(quality: 'low' | 'standard'): void {
    const aniso = quality === 'low' ? 1 : 4;
    for (const tex of this.textureCache.values()) {
      tex.anisotropy = aniso;
      tex.needsUpdate = true;
    }
  }

  async loadGLTF(url: string): Promise<GLTF | null> {
    const cached = this.gltfCache.get(url);
    if (cached) return cached;
    if (this.failedUrls.has(url)) return null;

    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      this.gltfCache.set(url, gltf);
      return gltf;
    } catch (err) {
      this.failedUrls.add(url);
      log.warn(`GLTF load failed (using procedural mesh fallback): ${url}`, err);
      return null;
    }
  }

  async instantiateModel(url: string): Promise<{ root: THREE.Object3D; animations: THREE.AnimationClip[] } | null> {
    const gltf = await this.loadGLTF(url);
    if (!gltf) return null;
    const root = cloneSkeleton(gltf.scene);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { root, animations: gltf.animations };
  }

  getFailedUrls(): string[] {
    return Array.from(this.failedUrls);
  }

  dispose(): void {
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
    this.gltfCache.clear();
    this.failedUrls.clear();
  }
}
