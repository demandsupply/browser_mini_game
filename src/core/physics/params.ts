import { PHYSICS } from '../../config';

export type PhysicsParams = { readonly [K in keyof typeof PHYSICS]: number };

/**
 * Scales every length-based parameter (GDD 8.2 part B: page physics = 1.2 physics x 2).
 * Times, ticks and the air-control ratio are unchanged.
 */
export function scalePhysics(k: number, base: PhysicsParams = PHYSICS): PhysicsParams {
  return {
    ...base,
    gravity: base.gravity * k,
    maxRunSpeed: base.maxRunSpeed * k,
    groundAccel: base.groundAccel * k,
    groundDecel: base.groundDecel * k,
    jumpVelocity: base.jumpVelocity * k,
    jumpCutVelocity: base.jumpCutVelocity * k,
    maxFallSpeed: base.maxFallSpeed * k,
    hitboxW: base.hitboxW * k,
    hitboxH: base.hitboxH * k,
    spriteW: base.spriteW * k,
    spriteH: base.spriteH * k,
  };
}
