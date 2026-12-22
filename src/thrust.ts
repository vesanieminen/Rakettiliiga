import { MathUtils } from 'three'
import { canJump, flipDuration, heldFromGround, type Car, type Input } from './physics'

// Car-local coordinates. Forward is -Z. These are visual actuator positions,
// not extra forces. All cars obey the same flight and fuel rules.
export const rearPorts = [-0.405, -0.135, 0.135, 0.405]
export const liftPorts = [
  [-0.805, -0.96],
  [0.805, -0.96],
  [-0.805, 2.11],
  [0.805, 2.11],
] as const

export function idleJets() {
  return { time: 0, wing: 0, fan: 0, rear: 0, lift: 0, pitch: 0, roll: 0, yaw: 0 }
}
export type JetState = ReturnType<typeof idleJets>

// Sample controls at the same fixed rate as the physics. This preserves even
// short valve pulses in the replay and under low rendering frame rates.
export function advanceJets(j: JetState, car: Car, input: Input, dt: number) {
  const launch = input.jump && canJump(car)
  const airborne = !car.grounded
  const turn = airborne && !launch && !car.flipTime
  const flip = car.flipTime > 0 && car.flipTime <= flipDuration
  // One side fires to start the flip, the other arrests rotation at the end.
  const rollImpulse = flip ? (car.flipTime > flipDuration / 2 ? 1 : -1) : 0
  const speed = car.vel.length()
  const actuate = (from: number, to: number, rate = 26) => MathUtils.damp(from, to, rate, dt)
  j.time = (j.time + dt) % 120
  j.rear = actuate(j.rear, +input.boost, input.boost ? 38 : 18)
  j.lift = launch ? 1 : actuate(j.lift, airborne && input.boost ? 0.29 : 0, airborne ? 6.4 : 30)
  if (launch) j.pitch = j.roll = j.yaw = 0
  const pitch = heldFromGround(car.groundPitch, input.pitch) ? 0 : input.pitch
  j.pitch = actuate(j.pitch, turn ? pitch : rollImpulse * car.flipAxis.x)
  j.roll = actuate(j.roll, turn && input.airRoll ? -input.steer : rollImpulse * car.flipAxis.z)
  j.yaw = actuate(j.yaw, turn && !input.airRoll ? -input.steer : 0)
  const target = input.boost || launch || airborne ? 1 : MathUtils.smoothstep(speed, 14, 30)
  j.wing = actuate(j.wing, target, target > j.wing ? 10 : 4.5)
  j.fan = (j.fan + dt * (speed * 2.4 + j.rear * 96 + j.lift * 50)) % (Math.PI * 2)
}

export function portPower(j: JetState, i: number) {
  if (i < 4) return j.rear
  if (i < 8) {
    const [x, z] = liftPorts[i - 4]
    // To pitch up, exhaust down at the front. Roll works across the car.
    const correction = (Math.sign(x) * j.roll - Math.sign(z) * j.pitch) * 0.67
    return MathUtils.clamp(j.lift + correction, 0, 1)
  }
  // The left port fires to yaw right and vice versa.
  return Math.max(0, i === 8 ? -j.yaw : j.yaw)
}
