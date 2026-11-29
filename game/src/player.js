// The player: an AABB that walks, jumps and falls along whatever way gravity points.
// Flipping gravity reverses the acceleration, the jump and the camera's roll, so the
// same body can stand on the low island's grass or the sky island's underside.

import * as THREE from '../vendor/three.module.min.js';
import { GAME, PHYS } from './config.js';
import { isSolid } from './blocks.js';

const EPS = 0.0006;
const { halfWidth: HW, halfHeight: HH } = PHYS;

export class Player {
  constructor(world, spawn) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0.4;
    this.pitch = -0.08;
    this.roll = 0;
    this.gravitySign = 1;
    this.grounded = false;
    this.flipCooldown = 0;
    this.walkTime = 0;
    this.bob = 0;
    this.reset(spawn);
  }

  reset(spawn) {
    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.vel.set(0, 0, 0);
    this.gravitySign = 1;
    this.roll = 0;
    this.pitch = -0.06;
    this.grounded = true;
    this.flipCooldown = 0;
    this.bob = 0;
  }

  get flipped() {
    return this.gravitySign < 0;
  }

  /** Camera eye position: above the body when gravity is down, below it when up. */
  eye(out = new THREE.Vector3()) {
    return out.set(this.pos.x, this.pos.y + PHYS.eyeHeight * this.gravitySign + this.bob, this.pos.z);
  }

  forward(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)).normalize();
  }

  /** Screen-space look direction; roll is ignored so movement stays level. */
  look(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)).normalize();
  }

  applyLook(dx, dy) {
    const sens = PHYS.mouseSensitivity;
    this.yaw -= dx * sens;
    // A rolled camera inverts on-screen pitch, so invert the mouse there too.
    this.pitch -= dy * sens * (this.flipped ? -1 : 1);
    const limit = Math.PI / 2 - 0.015;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  flip() {
    if (this.flipCooldown > 0) return false;
    this.gravitySign *= -1;
    this.vel.y = 0;
    this.grounded = false;
    this.flipCooldown = PHYS.flipCooldown;
    return true;
  }

  overlapsSolid(x, y, z) {
    const x0 = Math.floor(x - HW + EPS);
    const x1 = Math.floor(x + HW - EPS);
    const y0 = Math.floor(y - HH + EPS);
    const y1 = Math.floor(y + HH - EPS);
    const z0 = Math.floor(z - HW + EPS);
    const z1 = Math.floor(z + HW - EPS);
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (isSolid(this.world.get(bx, by, bz))) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis and stop at the first solid block. Returns true if blocked. */
  moveAxis(axis, delta) {
    if (delta === 0) return false;
    const p = this.pos;
    if (axis === 'y') {
      const next = p.y + delta;
      if (!this.overlapsSolid(p.x, next, p.z)) {
        p.y = next;
        return false;
      }
      const y0 = Math.floor(next - HH + EPS);
      const y1 = Math.floor(next + HH - EPS);
      const x0 = Math.floor(p.x - HW + EPS);
      const x1 = Math.floor(p.x + HW - EPS);
      const z0 = Math.floor(p.z - HW + EPS);
      const z1 = Math.floor(p.z + HW - EPS);
      let edge = next;
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          for (let bx = x0; bx <= x1; bx++) {
            if (!isSolid(this.world.get(bx, by, bz))) continue;
            edge = delta < 0 ? Math.max(edge, by + 1 + HH) : Math.min(edge, by - HH);
          }
        }
      }
      p.y = edge;
      return true;
    }

    const isX = axis === 'x';
    const next = (isX ? p.x : p.z) + delta;
    const cx = isX ? next : p.x;
    const cz = isX ? p.z : next;
    if (!this.overlapsSolid(cx, p.y, cz)) {
      if (isX) p.x = next;
      else p.z = next;
      return false;
    }
    const x0 = Math.floor((isX ? next : p.x) - HW + EPS);
    const x1 = Math.floor((isX ? next : p.x) + HW - EPS);
    const y0 = Math.floor(p.y - HH + EPS);
    const y1 = Math.floor(p.y + HH - EPS);
    const z0 = Math.floor((isX ? p.z : next) - HW + EPS);
    const z1 = Math.floor((isX ? p.z : next) + HW - EPS);
    let edge = next;
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (!isSolid(this.world.get(bx, by, bz))) continue;
          const wall = isX ? bx : bz;
          edge = delta > 0 ? Math.min(edge, wall - HW) : Math.max(edge, wall + 1 + HW);
        }
      }
    }
    if (isX) p.x = edge;
    else p.z = edge;
    return true;
  }

  update(dt, input) {
    const g = this.gravitySign;
    const up = new THREE.Vector3(0, g, 0);
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);

    // Desired horizontal direction from yaw only (gravity never changes the ground plane).
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    let wx = fx * input.forward + rx * input.strafe;
    let wz = fz * input.forward + rz * input.strafe;
    const wish = Math.hypot(wx, wz);
    if (wish > 1e-4) {
      wx /= wish;
      wz /= wish;
    }
    const speed = input.sprint ? PHYS.sprintSpeed : PHYS.walkSpeed;
    const control = this.grounded ? 1 : 0.45;
    const blend = Math.min(1, PHYS.friction * dt * control);
    this.vel.x += (wx * speed - this.vel.x) * blend;
    this.vel.z += (wz * speed - this.vel.z) * blend;

    // Gravity pulls toward -g, i.e. downward when g = +1 and upward when g = -1.
    this.vel.y -= PHYS.gravity * g * dt;
    this.vel.y = Math.max(-PHYS.terminal, Math.min(PHYS.terminal, this.vel.y));

    if (input.jump && this.grounded) {
      this.vel.y = PHYS.jumpSpeed * g;
      this.grounded = false;
      this.bob = 0;
      input.onJump?.();
    }

    const dx = this.vel.x * dt;
    const dy = this.vel.y * dt;
    const dz = this.vel.z * dt;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.24));
    const sdt = dt / steps;
    let landed = false;
    let blockedFall = false;

    for (let i = 0; i < steps; i++) {
      this.vel.y -= PHYS.gravity * g * sdt * 0;
      const moveY = this.vel.y * sdt;
      const hitY = this.moveAxis('y', moveY);
      if (hitY) {
        if ((moveY < 0 && g > 0) || (moveY > 0 && g < 0)) {
          blockedFall = true;
          landed = true;
        }
        this.vel.y = 0;
      }
      if (this.moveAxis('x', this.vel.x * sdt)) this.vel.x = 0;
      if (this.moveAxis('z', this.vel.z * sdt)) this.vel.z = 0;
    }

    this.grounded = blockedFall;

    // A small head bob while walking on either island.
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.6 && this.grounded;
    if (moving) {
      this.walkTime += dt * (input.sprint ? 13 : 9);
      this.bob = Math.sin(this.walkTime) * 0.045 * g;
    } else {
      this.walkTime = 0;
      this.bob *= Math.max(0, 1 - dt * 8);
    }

    // Roll the view 180 degrees while gravity points up, smoothly.
    const targetRoll = this.flipped ? Math.PI : 0;
    const rollSpeed = 1 - Math.exp(-dt * 9);
    this.roll += (targetRoll - this.roll) * rollSpeed;
    if (Math.abs(targetRoll - this.roll) < 0.001) this.roll = targetRoll;

    if (landed && !this.wasGrounded) input.onLand?.();
    this.wasGrounded = this.grounded;
    if (!this.airborne && !this.grounded) this.airborne = true;
    if (this.grounded) this.airborne = false;
  }

  cameraRoll() {
    return this.roll;
  }
}
