// The six sky shards: spinning octahedra with a soft additive halo and a small
// light each. Two start sealed inside the rock; the rest hang just off the island
// faces, and collecting all six ends the run.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE } from './config.js';

const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
const haloGeo = new THREE.OctahedronGeometry(0.64, 0);
const ringGeo = new THREE.TorusGeometry(0.62, 0.022, 6, 24);

export class Shards {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    this.total = 0;
    this.collected = 0;
    this.clock = 0;
  }

  load(sites) {
    this.clear();
    for (const site of sites) {
      const g = new THREE.Group();
      g.position.set(site.x, site.y, site.z);

      const core = new THREE.Mesh(
        coreGeo,
        new THREE.MeshStandardMaterial({
          color: 0x5fd8f5,
          emissive: PALETTE.crystalGlow,
          emissiveIntensity: 0.5,
          metalness: 0.2,
          roughness: 0.25,
          flatShading: true,
        }),
      );
      g.add(core);

      const halo = new THREE.Mesh(
        haloGeo,
        new THREE.MeshBasicMaterial({
          color: PALETTE.crystal,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      g.add(halo);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xd6ffff,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2.6;
      g.add(ring);

      const light = new THREE.PointLight(PALETTE.crystalGlow, 1.2, 7, 2);
      light.position.set(0, 0, 0);
      g.add(light);

      this.group.add(g);
      this.items.push({
        site,
        group: g,
        core,
        halo,
        ring,
        baseY: site.y,
        phase: (site.x * 0.7 + site.z * 1.3) % (Math.PI * 2),
        collected: false,
      });
    }
    this.total = sites.length;
    this.collected = 0;
  }

  clear() {
    for (const item of this.items) {
      this.group.remove(item.group);
      item.core.material.dispose();
      item.halo.material.dispose();
      item.ring.material.dispose();
    }
    this.items.length = 0;
    this.total = 0;
    this.collected = 0;
  }

  /** Spin and bob every uncollected shard; returns how many were just picked up. */
  update(dt, playerPos) {
    this.clock += dt;
    let picked = 0;
    for (const item of this.items) {
      if (item.collected) continue;
      item.group.rotation.y += dt * 1.3;
      item.core.rotation.x += dt * 0.8;
      item.ring.rotation.z += dt * 0.9;
      const bob = Math.sin(this.clock * 1.7 + item.phase) * 0.13;
      item.group.position.y = item.baseY + bob;
      item.halo.scale.setScalar(1 + Math.sin(this.clock * 2.6 + item.phase) * 0.07);

      const dx = playerPos.x - item.site.x;
      const dy = playerPos.y - item.group.position.y;
      const dz = playerPos.z - item.site.z;
      if (dx * dx + dy * dy + dz * dz < 1.55 * 1.55) {
        item.collected = true;
        item.group.visible = false;
        this.collected += 1;
        picked += 1;
      }
    }
    return picked;
  }

  nearest(pos) {
    let best = null;
    for (const item of this.items) {
      if (item.collected) continue;
      const dx = pos.x - item.site.x;
      const dy = pos.y - item.group.position.y;
      const dz = pos.z - item.site.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (!best || distance < best.distance) {
        best = { distance, hidden: item.site.hidden, onSky: item.site.onSky };
      }
    }
    return best;
  }

  /** Positions of still-hidden shards, for the subtle nearby hum. */
  hiddenNear(pos, radius = 7) {
    for (const item of this.items) {
      if (item.collected || !item.site.hidden) continue;
      const dx = pos.x - item.site.x;
      const dy = pos.y - item.group.position.y;
      const dz = pos.z - item.site.z;
      if (dx * dx + dy * dy + dz * dz < radius * radius) return true;
    }
    return false;
  }
}
