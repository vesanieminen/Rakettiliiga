import * as T from 'three'
import { maxSpeed } from './physics'

// A single batch of tapered light streaks per viewport. Draw after the
// arena so they never enter the reflection or the shadow map.
export class SpeedTrails {
  private scene = new T.Scene()
  private uniforms = {
    time: { value: 0 },
    pace: { value: 0 },
    pixel: { value: 0 },
    aspect: { value: 1 },
    motion: { value: new T.Vector3() },
  }
  constructor() {
    const geometry = new T.BufferGeometry()
    const corners = []
    for (let i = 0; i < 136; i++) {
      for (const [x, y] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 0],
        [1, 1],
        [-1, 1],
      ])
        corners.push(x, y, i)
    }
    geometry.setAttribute('position', new T.Float32BufferAttribute(corners, 3))
    const material = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: this.uniforms,
      vertexShader: `
    uniform float time, pace, pixel, aspect;
    uniform vec3 motion;
    varying float alpha, tint;
    varying vec2 uvLine;
    void main(){
      float seed=position.z;
      float a=seed*2.399963;
      tint=fract(0.618*seed);
      float jitter=fract(seed*0.3873);
      float life=fract(time*(1.55+jitter*1.6)+fract(seed*.7549));
      vec2 ray=vec2(cos(a),sin(a));
      ray/=max(abs(ray.x),abs(ray.y));
      vec2 flow=-motion.z*ray-motion.xy*vec2(1./aspect,1.)*1.25;
      float tail=(.03+.23*pace*pace)*(.35+jitter)*(.5+life);
      vec2 p=ray*(.68+.21*tint)+flow*(life*.86-.36-tail*(1.-position.y));
      vec2 lateral=normalize(vec2(-flow.y,flow.x*aspect)+vec2(1e-5));
      p+=lateral*vec2(1./aspect,1.)*pixel*position.x*(.18+position.y)*(.7+jitter);
      uvLine=position.xy;
      float border=max(abs(p.x),abs(p.y));
      alpha=smoothstep(.43,.88,border)*sin(life*3.14159)*smoothstep(.0,.32,pace-jitter*.68)*pace;
      gl_Position=vec4(p,0.,1.);
    }`,
      fragmentShader: `
    varying float alpha,tint;
    varying vec2 uvLine;
    void main(){
      vec3 color=mix(vec3(.32,.85,1.),vec3(1.,.98,.86),tint);
      float strength=smoothstep(0.,.9,uvLine.y)*(1.-abs(uvLine.x));
      gl_FragColor=vec4(color,alpha*strength*.92);
      #include <colorspace_fragment>
    }`,
    })
    const streaks = new T.Mesh(geometry, material)
    streaks.frustumCulled = false
    this.scene.add(streaks)
  }
  render(
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    velocity: T.Vector3,
    seconds: number,
    height: number,
  ) {
    const speed = velocity.length()
    if (speed <= 12) return
    const u = this.uniforms
    u.motion.value.copy(velocity).transformDirection(camera.matrixWorldInverse)
    u.aspect.value = camera.aspect
    u.pixel.value = Math.max(0.002, 1.9 / height)
    u.time.value = seconds
    u.pace.value = Math.min(1, (speed - 12) / (maxSpeed - 12))
    const reset = renderer.info.autoReset
    renderer.info.autoReset = false
    renderer.render(this.scene, camera)
    renderer.info.autoReset = reset
  }
}
