import * as THREE from 'three';
import { EnvironmentMode, GameSettings } from '../../types/common';

/**
 * Manages atmospheric lighting, sky dome, twinkling stars, moon/sun disc,
 * and single-draw-call Rain & Snow particle weather modes (Day default).
 */
export class LightingSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;

  private mode: EnvironmentMode = 'day';
  private skyMesh: THREE.Mesh;
  private starsPoints: THREE.Points;
  private celestialDisc: THREE.Mesh;
  private rainLines: THREE.LineSegments;
  private snowPoints: THREE.Points;
  private readonly rainCount = 950;
  private readonly snowCount = 850;
  private readonly weatherBox = { w: 44, h: 20, d: 44 };
  private elapsed = 0;

  constructor(scene: THREE.Scene, settings: GameSettings) {
    this.mode = settings.environmentMode ?? 'day';
    scene.background = new THREE.Color(0x60a5fa);
    scene.fog = new THREE.FogExp2(0x93c5fd, 0.0055);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.95);
    this.hemiLight.position.set(0, 60, 0);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    this.sunLight.position.set(36, 54, 28);
    this.sunLight.castShadow = settings.shadowsEnabled;
    this.configureShadowMap(settings.shadowMapSize);

    const d = 75;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 1. Procedural Gradient Sky Dome
    const skyGeo = new THREE.SphereGeometry(240, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1d4ed8) },
        bottomColor: { value: new THREE.Color(0xbae6fd) },
        offset: { value: 18 },
        exponent: { value: 0.65 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + offset).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.skyMesh);

    // 2. Celestial Sun / Moon Disc
    this.celestialDisc = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    scene.add(this.celestialDisc);

    // 3. Starfield Dome (900 stars across upper sky hemisphere for Night)
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92); // Upper hemisphere only
      const r = 205;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.45, transparent: true, opacity: 0.92, depthWrite: false })
    );
    scene.add(this.starsPoints);

    // 4. Rainfall Streaks (1 draw call, looping around player)
    const rainPos = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * this.weatherBox.w;
      const ry = Math.random() * this.weatherBox.h;
      const rz = (Math.random() - 0.5) * this.weatherBox.d;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx;
      rainPos[i * 6 + 4] = ry - 0.75;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.68 })
    );
    scene.add(this.rainLines);

    // 5. Snowfall Particles (1 draw call, drifting around player)
    const snowPos = new Float32Array(this.snowCount * 3);
    for (let i = 0; i < this.snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * this.weatherBox.w;
      snowPos[i * 3 + 1] = Math.random() * this.weatherBox.h;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * this.weatherBox.d;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.24, transparent: true, opacity: 0.9 })
    );
    scene.add(this.snowPoints);

    this.applySettings(settings, scene);
  }

  configureShadowMap(size: 512 | 1024 | 2048): void {
    this.sunLight.shadow.mapSize.set(size, size);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  applySettings(settings: GameSettings, scene?: THREE.Scene): void {
    this.mode = settings.environmentMode ?? 'day';
    this.sunLight.castShadow = settings.shadowsEnabled;
    if (this.sunLight.shadow.mapSize.x !== settings.shadowMapSize) {
      this.configureShadowMap(settings.shadowMapSize);
    }

    const uniforms = (this.skyMesh.material as THREE.ShaderMaterial).uniforms;
    const discMat = this.celestialDisc.material as THREE.MeshBasicMaterial;

    if (this.mode === 'day') {
      uniforms.topColor.value.set(0x1d4ed8);
      uniforms.bottomColor.value.set(0xbae6fd);
      this.ambientLight.color.set(0xffffff);
      this.ambientLight.intensity = 0.72;
      this.hemiLight.color.set(0xe0f2fe);
      this.hemiLight.groundColor.set(0x475569);
      this.hemiLight.intensity = 0.92;
      this.sunLight.color.set(0xfffbeb);
      this.sunLight.intensity = 1.9;
      this.starsPoints.visible = false;
      this.rainLines.visible = false;
      this.snowPoints.visible = false;
      this.celestialDisc.visible = true;
      discMat.color.set(0xfef08a);
      if (scene && scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(0x93c5fd);
        scene.fog.density = settings.viewDistance === 'near' ? 0.011 : 0.0045;
      }
    } else if (this.mode === 'night') {
      uniforms.topColor.value.set(0x020617);
      uniforms.bottomColor.value.set(0x0f172a);
      this.ambientLight.color.set(0x93c5fd);
      this.ambientLight.intensity = 0.42;
      this.hemiLight.color.set(0x38bdf8);
      this.hemiLight.groundColor.set(0x0f172a);
      this.hemiLight.intensity = 0.48;
      this.sunLight.color.set(0xbfdbfe);
      this.sunLight.intensity = 0.85;
      this.starsPoints.visible = true;
      this.rainLines.visible = false;
      this.snowPoints.visible = false;
      this.celestialDisc.visible = true;
      discMat.color.set(0xe2e8f0);
      if (scene && scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(0x091122);
        scene.fog.density = settings.viewDistance === 'near' ? 0.014 : 0.0075;
      }
    } else if (this.mode === 'rain') {
      uniforms.topColor.value.set(0x1e293b);
      uniforms.bottomColor.value.set(0x475569);
      this.ambientLight.color.set(0xcbd5e1);
      this.ambientLight.intensity = 0.56;
      this.hemiLight.color.set(0x94a3b8);
      this.hemiLight.groundColor.set(0x1e293b);
      this.hemiLight.intensity = 0.68;
      this.sunLight.color.set(0xcbd5e1);
      this.sunLight.intensity = 0.95;
      this.starsPoints.visible = false;
      this.rainLines.visible = true;
      this.snowPoints.visible = false;
      this.celestialDisc.visible = false;
      if (scene && scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(0x334155);
        scene.fog.density = 0.014;
      }
    } else {
      // snow
      uniforms.topColor.value.set(0x334155);
      uniforms.bottomColor.value.set(0xcbd5e1);
      this.ambientLight.color.set(0xf1f5f9);
      this.ambientLight.intensity = 0.78;
      this.hemiLight.color.set(0xe2e8f0);
      this.hemiLight.groundColor.set(0x475569);
      this.hemiLight.intensity = 0.88;
      this.sunLight.color.set(0xe0f2fe);
      this.sunLight.intensity = 1.25;
      this.starsPoints.visible = false;
      this.rainLines.visible = false;
      this.snowPoints.visible = true;
      this.celestialDisc.visible = false;
      if (scene && scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(0x94a3b8);
        scene.fog.density = 0.012;
      }
    }
  }

  update(dt: number, playerPos: THREE.Vector3, _scene: THREE.Scene): void {
    this.elapsed += dt;
    const snapX = Math.round(playerPos.x / 4) * 4;
    const snapZ = Math.round(playerPos.z / 4) * 4;

    if (this.mode === 'night') {
      this.sunLight.position.set(snapX - 38, 52, snapZ - 26);
      this.celestialDisc.position.set(playerPos.x - 110, 125, playerPos.z - 80);
      const starMat = this.starsPoints.material as THREE.PointsMaterial;
      starMat.opacity = 0.78 + Math.sin(this.elapsed * 1.8) * 0.16;
      this.starsPoints.position.set(playerPos.x, 0, playerPos.z);
    } else {
      this.sunLight.position.set(snapX + 42, 62, snapZ + 28);
      this.celestialDisc.position.set(playerPos.x + 115, 130, playerPos.z + 75);
    }
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();
    this.skyMesh.position.copy(playerPos);

    if (this.rainLines.visible) {
      this.rainLines.position.set(playerPos.x, 0, playerPos.z);
      const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fall = 19 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        let yTop = arr[i * 6 + 1] - fall;
        if (yTop < 0.2) {
          yTop = this.weatherBox.h;
          const rx = (Math.random() - 0.5) * this.weatherBox.w;
          const rz = (Math.random() - 0.5) * this.weatherBox.d;
          arr[i * 6] = rx;
          arr[i * 6 + 2] = rz;
          arr[i * 6 + 3] = rx;
          arr[i * 6 + 5] = rz;
        }
        arr[i * 6 + 1] = yTop;
        arr[i * 6 + 4] = yTop - 0.75;
      }
      attr.needsUpdate = true;
    }

    if (this.snowPoints.visible) {
      this.snowPoints.position.set(playerPos.x, 0, playerPos.z);
      const attr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fall = 2.6 * dt;
      for (let i = 0; i < this.snowCount; i++) {
        let y = arr[i * 3 + 1] - fall;
        if (y < 0.1) {
          y = this.weatherBox.h;
          arr[i * 3] = (Math.random() - 0.5) * this.weatherBox.w;
          arr[i * 3 + 2] = (Math.random() - 0.5) * this.weatherBox.d;
        } else {
          arr[i * 3] += Math.sin(this.elapsed * 1.4 + i) * 0.45 * dt;
        }
        arr[i * 3 + 1] = y;
      }
      attr.needsUpdate = true;
    }
  }
}
