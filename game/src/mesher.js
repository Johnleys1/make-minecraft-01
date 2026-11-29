// Turns a chunk of voxels into one BufferGeometry: a quad per exposed block face,
// with the block's atlas tile and a baked shade per face direction. Hidden faces
// between solid blocks are never emitted, so both islands draw as one shell each.

import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from './config.js';
import { AIR, faceTile, isSolid } from './blocks.js';
import { tileUv } from './textures.js';

const { chunkX, chunkZ, sizeY } = WORLD;

// dir: outward normal; corners: the quad's 4 corners in local block space;
// uv: atlas coordinates per corner, keeping the pattern upright on every face.
// flip: wind the two triangles the other way where this corner order would make
// them face inward (top, -z and +z as written below).
const FACES = [
  { dir: [-1, 0, 0], face: 'side', shade: 0.74, corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], uv: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { dir: [1, 0, 0], face: 'side', shade: 0.86, corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], uv: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { dir: [0, -1, 0], face: 'bottom', shade: 0.55, corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { dir: [0, 1, 0], face: 'top', shade: 1.0, flip: true, corners: [[0, 1, 0], [1, 1, 0], [0, 1, 1], [1, 1, 1]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { dir: [0, 0, -1], face: 'side', shade: 0.7, flip: true, corners: [[1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { dir: [0, 0, 1], face: 'side', shade: 0.9, flip: true, corners: [[0, 1, 1], [1, 1, 1], [0, 0, 1], [1, 0, 1]], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] },
];

const INDICES = [0, 1, 2, 2, 1, 3];
const INDICES_FLIPPED = [0, 2, 1, 1, 2, 3];

/**
 * Build the geometry for the chunk whose lower corner is (cx * chunkX, 0, cz * chunkZ).
 * Returns null when the chunk holds no visible face.
 */
export function buildChunkGeometry(world, cx, cz) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const flips = [];

  const x0 = cx * chunkX;
  const z0 = cz * chunkZ;
  const x1 = Math.min(x0 + chunkX, WORLD.sizeX);
  const z1 = Math.min(z0 + chunkZ, WORLD.sizeZ);

  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      for (let y = 0; y < sizeY; y++) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;

        for (const f of FACES) {
          const nx = x + f.dir[0];
          const ny = y + f.dir[1];
          const nz = z + f.dir[2];
          if (isSolid(world.get(nx, ny, nz))) continue;

          const tile = tileUv(faceTile(id, f.face));
          // A little per-block brightness jitter keeps large stone walls alive.
          const jitter = 0.94 + ((x * 31 + y * 17 + z * 13 + id * 7) % 9) * 0.012;
          const shade = f.shade * jitter;

          flips.push(f.flip === true);
          for (let k = 0; k < 4; k++) {
            const c = f.corners[k];
            positions.push(x + c[0], y + c[1], z + c[2]);
            normals.push(f.dir[0], f.dir[1], f.dir[2]);
            const uv = f.uv[k];
            uvs.push(uv[0] ? tile.u1 : tile.u0, uv[1] ? tile.v1 : tile.v0);
            colors.push(shade, shade, shade);
          }
        }
      }
    }
  }

  if (positions.length === 0) return null;

  const positions32 = new THREE.Float32BufferAttribute(positions, 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions32);
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const count = positions.length / 3;
  const index = new Uint32Array((count / 4) * 6);
  for (let q = 0, v = 0; q < count / 4; q++, v += 4) {
    const order = flips[q] ? INDICES_FLIPPED : INDICES;
    for (let i = 0; i < 6; i++) index[q * 6 + i] = v + order[i];
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
