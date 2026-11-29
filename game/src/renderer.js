// The three.js view: renderer, camera, sun and sky, one mesh per world chunk, and
// the wireframe box that shows which block the crosshair is on.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, WORLD } from './config.js';
import { createBlockAtlas } from './textures.js';
import { buildChunkGeometry } from './mesher.js';
import { createSky, createClouds } from './sky.js';

const SUN_DIR = new THREE.Vector3(0.48, 0.82, 0.3).normalize();

export class SceneView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(PALETTE.fog, 62, 180);

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.06, 420);
    this.camera.position.set(WORLD.sizeX / 2, 22, WORLD.sizeZ / 2);

    this.atlas = createBlockAtlas();
    this.terrainMaterial = new THREE.MeshLambertMaterial({
      map: this.atlas,
      vertexColors: true,
    });

    this.chunks = new Map();
    this.chunkGroup = new THREE.Group();
    this.scene.add(this.chunkGroup);

    this.sky = createSky(SUN_DIR);
    this.scene.add(this.sky);

    this.clouds = createClouds();
    this.scene.add(this.clouds);

    const hemi = new THREE.HemisphereLight(0xbfd8f2, 0x4a3d56, 1.35);
    this.scene.add(hemi);

    // Lifts shaded faces and the inside of mined holes out of pure black.
    this.scene.add(new THREE.AmbientLight(0xa8bcd4, 0.55));

    const sun = new THREE.DirectionalLight(0xfff0d0, 2.3);
    sun.position.copy(SUN_DIR).multiplyScalar(90).add(new THREE.Vector3(WORLD.sizeX / 2, 20, WORLD.sizeZ / 2));
    sun.target.position.set(WORLD.sizeX / 2, 20, WORLD.sizeZ / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.0009;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;

    const rim = new THREE.DirectionalLight(PALETTE.crystalGlow, 0.32);
    rim.position.set(-30, -25, -20);
    this.scene.add(rim);

    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.selection = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xf6ffe6, transparent: true, opacity: 0.85, fog: false }),
    );
    this.selection.visible = false;
    this.scene.add(this.selection);

    this.world = null;
    this.resize();
  }

  setWorld(world) {
    this.world = world;
    for (const mesh of this.chunks.values()) {
      this.chunkGroup.remove(mesh);
      mesh.geometry.dispose();
    }
    this.chunks.clear();
    world.dirty.clear();
    const { sizeX, sizeZ } = WORLD;
    for (let cz = 0; cz < sizeZ / WORLD.chunkZ; cz++) {
      for (let cx = 0; cx < sizeX / WORLD.chunkX; cx++) {
        world.dirty.add(cx + ',' + cz);
      }
    }
    this.updateChunks();
  }

  updateChunks() {
    if (!this.world) return;
    for (const key of this.world.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      const geometry = buildChunkGeometry(this.world, cx, cz);
      const existing = this.chunks.get(key);
      if (existing) {
        this.chunkGroup.remove(existing);
        existing.geometry.dispose();
        this.chunks.delete(key);
      }
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, this.terrainMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.chunks.set(key, mesh);
      this.chunkGroup.add(mesh);
    }
    this.world.dirty.clear();
  }

  showSelection(hit) {
    if (!hit) {
      this.selection.visible = false;
      return;
    }
    this.selection.visible = true;
    this.selection.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  setCameraPose(x, y, z, yaw, pitch, roll) {
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(pitch, yaw, roll, 'YXZ');
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.pixelScale = this.renderer.getDrawingBufferSize(new THREE.Vector2()).y;
  }

  render(dt) {
    this.clouds.userData.drift?.(dt);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}
