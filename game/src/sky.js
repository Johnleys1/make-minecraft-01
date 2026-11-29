// The sky dome: a gradient with a warm sun glow and a faint star field, drawn by
// one small fragment shader. No texture, no image file.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE } from './config.js';

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uLow;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;
    vec3 color = mix(uHorizon, uTop, smoothstep(0.0, 0.72, h));
    color = mix(color, uLow, smoothstep(0.0, -0.62, h));

    float sun = max(dot(dir, normalize(uSunDir)), 0.0);
    color += uSunColor * (pow(sun, 220.0) * 1.5 + pow(sun, 12.0) * 0.14 + pow(sun, 3.0) * 0.05);

    // Sparse stars high in the dome, only where the sky is dark.
    vec3 cell = floor(dir * 170.0);
    float star = step(0.9975, hash(cell));
    color += vec3(0.9, 0.95, 1.0) * star * smoothstep(0.25, 0.8, h) * 0.7;

    // A thin warm band at the horizon for depth.
    color += vec3(1.0, 0.62, 0.42) * pow(1.0 - abs(h), 14.0) * 0.05;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createSky(sunDir) {
  const geometry = new THREE.SphereGeometry(260, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader,
    fragmentShader,
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uLow: { value: new THREE.Color(PALETTE.skyLow) },
      uSunColor: { value: new THREE.Color(PALETTE.sun) },
      uSunDir: { value: sunDir.clone().normalize() },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/**
 * Drifting cloud slabs far outside the islands: cheap box clusters that give the
 * sky a sense of scale and something to pass behind the world.
 */
export function createClouds() {
  const group = new THREE.Group();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({
    color: 0xdfe9f2,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
    fog: true,
  });
  const count = 18;
  const clouds = new THREE.InstancedMesh(geometry, material, count * 3);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const pos = new THREE.Vector3();
  let i = 0;
  for (let c = 0; c < count; c++) {
    const angle = (c / count) * Math.PI * 2 + (c % 3) * 0.17;
    const radius = 75 + ((c * 37) % 45);
    const baseX = Math.cos(angle) * radius;
    const baseZ = Math.sin(angle) * radius;
    const baseY = 18 + ((c * 23) % 26);
    for (let p = 0; p < 3; p++) {
      pos.set(baseX + p * 4.5 - 4.5, baseY + (p === 1 ? 1.2 : 0), baseZ + (p === 2 ? 2.4 : 0));
      scale.set(9 + ((c + p) % 4) * 2.4, 1.5 + (p % 2) * 0.6, 5 + ((c * 3 + p) % 3) * 1.7);
      matrix.compose(pos, quat, scale);
      clouds.setMatrixAt(i++, matrix);
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  group.add(clouds);
  group.userData.drift = (dt) => {
    group.rotation.y += dt * 0.004;
  };
  return group;
}
