import * as T from 'three'

// One instanced draw for all tiers. Each fan faces the viewer, with arms
// modelled in shoulder-local coordinates so the hands follow the sleeves.
export function crowd(scene: T.Scene, seats: number[], shirts: number[]) {
  const geo = new T.InstancedBufferGeometry()
  const vertices: number[] = [],
    parts: number[] = []
  function panel(x: number, y: number, width: number, height: number, fabric: number, arm = 0) {
    for (const i of [0, 1, 2, 2, 1, 3]) {
      vertices.push(x + ((i & 1) - 0.5) * width, y + (i >> 1) * height, 0)
      parts.push(fabric, arm)
    }
  }
  panel(0, 0, 0.52, 0.5, 0)
  panel(0, 0.45, 0.62, 0.72, 1)
  panel(0, 1.17, 0.38, 0.4, 2)
  panel(0, 1.48, 0.41, 0.15, 0)
  for (const arm of [-1, 1]) {
    panel(0, 0, 0.2, 0.44, 1, arm)
    panel(0, 0.44, 0.16, 0.42, 2, arm)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('part', new T.Float32BufferAttribute(parts, 2))
  geo.setAttribute('seat', new T.InstancedBufferAttribute(new Float32Array(seats), 4))
  geo.setAttribute('shirt', new T.InstancedBufferAttribute(new Float32Array(shirts), 3))
  geo.instanceCount = seats.length / 4
  const uniforms = { clock: { value: 0 }, cheer: { value: 0 } }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec4 seat;
      attribute vec3 shirt;
      attribute vec2 part;
      uniform float clock, cheer;
      varying vec3 tint;
      void main(){
        float phase = seat.w;
        float beat = clock * (3.4 + 0.65 * sin(phase)) + phase;
        vec2 p = position.xy;
        float side = part.y;
        if(side != 0.0){
          float wave = smoothstep(-0.45,0.35,sin(beat*0.49 + side*1.7));
          float angle = mix(-1.22,1.06 + 0.55*sin(beat + side),wave);
          angle = mix(angle,1.18 + 0.42*sin(beat*2.7 + side*0.45),cheer);
          vec2 dir = vec2(side*cos(angle),sin(angle));
          p = vec2(side*0.26,1.06) + dir*p.y + vec2(-dir.y,dir.x)*p.x;
        }
        p.y += 0.06*sin(beat) + cheer*(0.25+0.65*abs(sin(beat*1.7)));
        p.x += 0.09*sin(beat*0.76)*p.y;
        vec4 centre = modelViewMatrix * vec4(seat.xyz,1.0);
        centre.xy += p;
        gl_Position = projectionMatrix * centre;
        vec3 skin = mix(vec3(0.27,0.11,0.06),vec3(1.,0.68,0.44),fract(phase));
        tint = part.x < 0.5 ? vec3(0.032,0.042,0.079) : part.x < 1.5 ? shirt : skin;
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor = vec4(tint,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.name = 'Katsomo crowd'
  scene.add(mesh)
  return (time: number, goal: boolean, dt: number) => {
    uniforms.clock.value = time
    uniforms.cheer.value = T.MathUtils.damp(uniforms.cheer.value, Number(goal), goal ? 12 : 2, dt)
  }
}
