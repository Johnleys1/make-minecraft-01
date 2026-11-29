// The voxel world: a dense block grid, one seeded pair of mirrored floating
// islands, chunk bookkeeping for meshing, and a voxel raycast for mining/building.
//
// The two islands are exact mirrors across WORLD.mirror: a block at (x, y, z) of
// the low island also exists at (x, sizeY - 1 - y, z) of the sky island.

import { WORLD } from './config.js';
import { AIR, isSolid } from './blocks.js';

const { sizeX, sizeY, sizeZ, chunkX, chunkZ, mirror } = WORLD;

function hashi(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hashi(ix, iz, seed);
  const b = hashi(ix + 1, iz, seed);
  const c = hashi(ix, iz + 1, seed);
  const d = hashi(ix + 1, iz + 1, seed);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

function fbm(x, z, seed) {
  return valueNoise(x, z, seed) * 0.62 + valueNoise(x * 2.1, z * 2.1, seed + 17) * 0.26 + valueNoise(x * 4.3, z * 4.3, seed + 41) * 0.12;
}

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.data = new Uint8Array(sizeX * sizeY * sizeZ);
    this.lowerTop = new Int16Array(sizeX * sizeZ).fill(-1);
    this.lowerBottom = new Int16Array(sizeX * sizeZ).fill(-1);
    this.dirty = new Set();
    this.spawn = { x: 24.5, y: 20, z: 24.5 };
  }

  index(x, y, z) {
    return (y * sizeZ + z) * sizeX + x;
  }

  inside(x, y, z) {
    return x >= 0 && x < sizeX && y >= 0 && y < sizeY && z >= 0 && z < sizeZ;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.data[this.index(x, y, z)];
  }

  solidAt(x, y, z) {
    return isSolid(this.get(x, y, z));
  }

  /** Set a block and mark the affected chunk (and neighbours across a seam) dirty. */
  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return;
    const i = this.index(x, y, z);
    if (this.data[i] === id) return;
    this.data[i] = id;
    const cx = Math.floor(x / chunkX);
    const cz = Math.floor(z / chunkZ);
    this.dirty.add(cx + ',' + cz);
    if (x % chunkX === 0 && cx > 0) this.dirty.add(cx - 1 + ',' + cz);
    if (x % chunkX === chunkX - 1) this.dirty.add(cx + 1 + ',' + cz);
    if (z % chunkZ === 0 && cz > 0) this.dirty.add(cx + ',' + (cz - 1));
    if (z % chunkZ === chunkZ - 1) this.dirty.add(cx + ',' + (cz + 1));
  }

  generate() {
    const seed = this.seed;
    for (let z = 0; z < sizeZ; z++) {
      for (let x = 0; x < sizeX; x++) {
        const nx = (x + 0.5 - sizeX / 2) / WORLD.seedRadius;
        const nz = (z + 0.5 - sizeZ / 2) / WORLD.seedRadius;
        const dist = Math.hypot(nx, nz);
        if (dist > 1.06) continue;

        const edge = Math.max(0, 1 - dist);
        const n1 = fbm(x * 0.075, z * 0.075, seed);
        const n2 = fbm(x * 0.16 + 31, z * 0.16 - 12, seed + 7);
        const n3 = fbm(x * 0.33 - 8, z * 0.33 + 22, seed + 23);
        const ridge = Math.pow(1 - dist, 1.6);

        const top = WORLD.spawnHeight + Math.round((n1 - 0.5) * 5 + ridge * 2.4);
        const thickness = Math.max(2, Math.round(2 + ridge * 6 + n2 * 5.5));

        const col = z * sizeX + x;
        this.lowerTop[col] = top;
        this.lowerBottom[col] = top - thickness;

        for (let y = top - thickness; y <= top; y++) {
          let id = 1;
          if (y === top) id = (n3 > 0.7 && dist > 0.3) ? 8 : 2;
          else if (y >= top - 2) id = 3;
          else if (n3 > 0.82 && y < top - 2) id = 7;
          else if (n2 > 0.78 && y < top - 4) id = 4;
          this.data[this.index(x, y, z)] = id;

          // The mirrored block: same material, reflected across the sky line.
          const my = sizeY - 1 - y;
          this.data[this.index(x, my, z)] = id;
        }

        // Hanging roots: thin spikes off the low island's underside and, mirrored,
        // off the sky island's top, so both silhouettes read as torn rock.
        if (dist > 0.45 && n2 > 0.66) {
          const extra = 1 + (n3 > 0.7 ? 1 : 0);
          for (let k = 1; k <= extra; k++) {
            const yy = top - thickness - k;
            if (yy > 0) this.data[this.index(x, yy, z)] = 1;
            const my = sizeY - 1 - yy;
            if (my < sizeY) this.data[this.index(x, my, z)] = 1;
          }
        }
      }
    }
    this.pickSpawn();
  }

  columnTop(x, z) {
    const col = z * sizeX + x;
    return this.lowerTop[col];
  }

  /** The highest solid block of the low island below/at `fromY`. */
  surfaceBelow(x, z, fromY = mirror) {
    for (let y = Math.min(fromY, sizeY - 1); y >= 0; y--) {
      if (this.solidAt(x, y, z)) return y;
    }
    return -1;
  }

  pickSpawn() {
    const cx = sizeX >> 1;
    const cz = sizeZ >> 1;
    let best = { x: cx, z: cz, y: mirror - 2 };
    for (let r = 0; r < 6; r++) {
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const x = cx + dx;
        const z = cz + dz;
        if (!this.inside(x, 0, z)) continue;
        const top = this.columnTop(x, z);
        if (top > 0) {
          best = { x, z, y: top + 1 };
          r = 99;
          break;
        }
      }
    }
    this.spawn = { x: best.x + 0.5, y: best.y + 1.0, z: best.z + 0.5 };
    return this.spawn;
  }

  /**
   * Six shard sites: four on the open faces of the two islands and two sealed
   * inside the rock, so the run needs both a flip and a pickaxe worth of digging.
   */
  pickShardSites(count = 6) {
    const spots = [];
    let s = this.seed ^ 0x9e3779b9;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const candidates = [];
    for (let z = 2; z < sizeZ - 2; z++) {
      for (let x = 2; x < sizeX - 2; x++) {
        const top = this.columnTop(x, z);
        if (top < 0) continue;
        const col = z * sizeX + x;
        const bottom = this.lowerBottom[col];
        if (bottom < 0) continue;
        const distToSpawn = Math.hypot(x + 0.5 - this.spawn.x, z + 0.5 - this.spawn.z);
        if (distToSpawn < 6 || top < 4) continue;
        candidates.push({ x, z, top, bottom, distToSpawn });
      }
    }
    // Shuffle with the seed so layouts differ per world but stay deterministic.
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const placed = [];
    const tryPlace = (want, minGap) => {
      for (const c of candidates) {
        if (placed.length >= count) return true;
        if (c.top + 1 >= mirror - 1) continue;
        const px = c.x + 0.5;
        const pz = c.z + 0.5;
        if (placed.some((p) => Math.hypot(p.x - px, p.z - pz) < minGap)) continue;
        placed.push({ ...c, hidden: want.hidden, onSky: want.onSky, x: px, z: pz });
        return true;
      }
      return false;
    };

    // Three sites per island, two of them sealed inside the rock.
    const plan = [
      { hidden: false, onSky: false },
      { hidden: false, onSky: true },
      { hidden: true, onSky: false },
      { hidden: false, onSky: true },
      { hidden: true, onSky: true },
      { hidden: false, onSky: false },
    ];

    for (const want of plan) {
      if (placed.length >= count) break;
      for (const gap of [8, 6, 4, 2, 0]) {
        if (tryPlace(want, gap)) break;
      }
    }

    for (const p of placed) {
      const x = Math.floor(p.x);
      const z = Math.floor(p.z);
      let y;
      if (p.hidden) {
        // Hollow the cell so the shard sits sealed in, two blocks under daylight.
        const local = p.top - 2;
        y = p.onSky ? sizeY - 1 - local : local;
        this.data[this.index(x, y, z)] = AIR;
      } else {
        y = p.onSky ? sizeY - 2 - p.top : p.top + 1;
      }
      spots.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, hidden: p.hidden, onSky: p.onSky });
    }
    return spots;
  }

  /** Amanatides & Woo voxel traversal; returns the first solid block hit. */
  raycast(origin, direction, maxDistance = WORLD.reach ?? 6) {
    const dx = direction.x;
    const dy = direction.y;
    const dz = direction.z;
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;

    const tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
    const tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
    const tDeltaZ = dz === 0 ? Infinity : Math.abs(1 / dz);

    const frac = (v, s) => (s > 0 ? Math.ceil(v) - v : v - Math.floor(v));
    let tMaxX = dx === 0 ? Infinity : frac(origin.x, stepX) * tDeltaX;
    let tMaxY = dy === 0 ? Infinity : frac(origin.y, stepY) * tDeltaY;
    let tMaxZ = dz === 0 ? Infinity : frac(origin.z, stepZ) * tDeltaZ;

    let normal = [0, 0, 0];
    let t = 0;

    if (this.solidAt(x, y, z)) {
      return { x, y, z, normal, distance: 0 };
    }

    while (t <= maxDistance) {
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        normal = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        normal = [0, -stepY, 0];
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        normal = [0, 0, -stepZ];
      }
      if (t > maxDistance) break;
      if (this.solidAt(x, y, z)) {
        return { x, y, z, normal, distance: t };
      }
    }
    return null;
  }
}
