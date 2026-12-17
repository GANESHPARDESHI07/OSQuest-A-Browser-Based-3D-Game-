import * as THREE from 'three';
import { GameSettings, GpuPowerPreference, GpuTelemetry } from '../../types/common';
import { Logger } from '../../core/Logger';

const log = new Logger('Renderer');

/**
 * Hardware-accelerated Three.js WebGL2 Renderer tuned for Integrated GPUs (low-power)
 * by default, with throttled shadow-map updates, capped pixel ratio, and software-rasterizer detection.
 */
export class Renderer {
  public readonly webgl: THREE.WebGLRenderer;
  private readonly container: HTMLElement;
  private gpuRendererName = 'WebGL2 Hardware GPU';
  private gpuVendorName = 'Unknown';
  private powerPreference: GpuPowerPreference;
  private isWebGL2 = false;
  private isSoftwareRenderer = false;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private currentFrameTimeMs = 16.6;
  private resolutionScale = 0.9;
  private shadowFrameCounter = 0;
  private disposed = false;

  constructor(container: HTMLElement, settings: GameSettings) {
    this.container = container;
    this.resolutionScale = settings.resolutionScale;
    this.powerPreference = settings.gpuPreference;

    if (!Renderer.isWebGLAvailable()) {
      throw new Error('WebGL is unavailable in this browser or GPU context failed to initialize.');
    }

    const webglPowerPref: WebGLPowerPreference =
      settings.gpuPreference === 'integrated'
        ? 'low-power'
        : settings.gpuPreference === 'high-performance'
        ? 'high-performance'
        : 'default';

    this.webgl = new THREE.WebGLRenderer({
      antialias: settings.antialiasEnabled,
      powerPreference: webglPowerPref,
      stencil: false,
      depth: true,
      failIfMajorPerformanceCaveat: false
    });

    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = settings.postProcessingEnabled ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.webgl.toneMappingExposure = 1.05;
    this.webgl.shadowMap.enabled = settings.shadowsEnabled;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    // Render shadow maps on-demand / throttled (~10 Hz) instead of every frame to save iGPU & CPU cycles
    this.webgl.shadowMap.autoUpdate = false;
    this.webgl.shadowMap.needsUpdate = true;

    this.webgl.domElement.style.display = 'block';
    this.webgl.domElement.style.width = '100%';
    this.webgl.domElement.style.height = '100%';
    this.webgl.domElement.setAttribute('aria-label', 'CS Universe 3D Viewport');

    this.container.innerHTML = '';
    this.container.appendChild(this.webgl.domElement);

    this.detectGpuInfo();
    this.applySettings(settings);
    this.resize();

    if (this.isSoftwareRenderer) {
      log.warn(`Software rasterizer detected (${this.gpuRendererName}). Hardware GPU acceleration is disabled in browser settings.`);
    } else {
      log.info(`GPU Renderer initialized [${this.powerPreference} -> ${webglPowerPref}]: ${this.gpuRendererName} (${this.gpuVendorName})`);
    }
  }

  static isWebGLAvailable(): boolean {
    try {
      const canvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
      );
    } catch {
      return false;
    }
  }

  private detectGpuInfo(): void {
    const gl = this.webgl.getContext();
    this.isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      if (typeof renderer === 'string' && renderer.trim()) this.gpuRendererName = renderer;
      if (typeof vendor === 'string' && vendor.trim()) this.gpuVendorName = vendor;
    } else {
      const param = gl.getParameter(gl.RENDERER);
      if (typeof param === 'string') this.gpuRendererName = param;
    }

    const lower = this.gpuRendererName.toLowerCase();
    this.isSoftwareRenderer =
      lower.includes('swiftshader') ||
      lower.includes('llvmpipe') ||
      lower.includes('software rasterizer') ||
      lower.includes('microsoft basic render');
  }

  applySettings(settings: GameSettings): void {
    if (this.disposed) return;
    this.powerPreference = settings.gpuPreference;
    this.resolutionScale = Math.max(0.5, Math.min(1.25, settings.resolutionScale));
    const maxDpr = settings.graphicsQuality === 'high' ? 1.5 : 1.25;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr) * this.resolutionScale;
    this.webgl.setPixelRatio(pixelRatio);
    this.webgl.shadowMap.enabled = settings.shadowsEnabled;
    this.webgl.toneMapping = settings.postProcessingEnabled ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.webgl.shadowMap.needsUpdate = true;
    this.resize();
  }

  requestShadowUpdate(): void {
    this.webgl.shadowMap.needsUpdate = true;
  }

  resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.webgl.setSize(width, height, false);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void {
    if (this.disposed) return;
    if (dt > 0) {
      const instantFps = Math.min(240, 1 / dt);
      this.fpsSamples.push(instantFps);
      if (this.fpsSamples.length > 20) this.fpsSamples.shift();
      this.currentFps = Math.round(
        this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
      );
      this.currentFrameTimeMs = Number((1000 / Math.max(1, this.currentFps)).toFixed(1));
    }

    if (this.webgl.shadowMap.enabled) {
      this.shadowFrameCounter++;
      if (this.shadowFrameCounter >= 6) {
        this.shadowFrameCounter = 0;
        this.webgl.shadowMap.needsUpdate = true;
      }
    }

    this.webgl.render(scene, camera);
  }

  getTelemetry(): GpuTelemetry {
    const info = this.webgl.info;
    const gpuTag = this.isSoftwareRenderer
      ? 'CPU Software Fallback'
      : this.powerPreference === 'integrated'
      ? 'iGPU'
      : this.powerPreference === 'high-performance'
      ? 'dGPU'
      : 'GPU';

    return {
      backend: `${this.isWebGL2 ? 'WebGL2' : 'WebGL1'} (${gpuTag})`,
      gpuRenderer: this.gpuRendererName,
      gpuVendor: this.gpuVendorName,
      powerPreference: this.powerPreference,
      isSoftwareRenderer: this.isSoftwareRenderer,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      fps: this.currentFps,
      frameTimeMs: this.currentFrameTimeMs,
      resolutionScale: this.resolutionScale,
      webgl2: this.isWebGL2
    };
  }

  getDomElement(): HTMLCanvasElement {
    return this.webgl.domElement;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.webgl.dispose();
    if (this.webgl.domElement.parentElement) {
      this.webgl.domElement.parentElement.removeChild(this.webgl.domElement);
    }
    log.info('WebGLRenderer disposed');
  }
}
