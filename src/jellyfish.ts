import * as T from 'three'
import { randomStream } from './scenery'

// One translucent batch. Each bell contracts on the upstroke, and the
// tentacles lag behind it in the current. A grid keeps the outline smooth.
export function jellyfish(scene: T.Scene, clock: T.IUniform<number>, high: boolean) {
  const r = randomStream(521)
  const data = []
  for (let i = 0; i < (high ? 28 : 17); i++) {
    const angle = i * 2.4,
      radius = 175 + r() * 89
    data.push(
      Math.sin(angle) * radius,
      i === 0 ? 49 : 28 + r() * 110,
      Math.cos(angle) * radius,
      i === 0 ? 15 : 4 + r() * 9,
    )
  }
  const quad = new T.PlaneGeometry(1, 1, 1, high ? 20 : 11)
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(quad.index)
  geo.setAttribute('position', quad.attributes.position)
  geo.setAttribute('anchor', new T.InstancedBufferAttribute(new Float32Array(data), 4))
  geo.instanceCount = data.length / 4
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { seconds: clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `
    uniform float seconds;
    attribute vec4 anchor;
    varying vec2 v;
    varying float pulse;
    void main(){
      float t=seconds*(1.55+.04*anchor.w)+anchor.z;
      pulse=sin(t);
      v=position.xy*vec2(4.,5.)-vec2(0.,.75);
      vec3 p=anchor.xyz;
      p.y+=6.*sin(.23*t)+1.2*sin(t-.7);
      p.x+=10.*sin(.17*t);
      vec4 view=modelViewMatrix*vec4(p,1.);
      float trail=max(0.,-v.y);
      vec2 shape=v*vec2(1.-.14*pulse,1.+.11*pulse);
      shape.x+=trail*(.17*sin(1.3*t+trail*3.)+.14);
      view.xy+=anchor.w*shape;
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `
    varying vec2 v;
    varying float pulse;
    void main(){
      float d=length(v*vec2(1.,1.16));
      float a=.27*exp(-1.6*d*d);
      vec3 col=vec3(.85,.34,1.);
      float lip=length(v*vec2(1.,5.5));
      if(v.y>0. && d<1.){
        a+=.36+.21*d+.08*pulse;
        col+=.37*pow(d,6.);
      }
      if(lip<1.){
        a=.86;
        col=mix(vec3(1.,.8,.93),vec3(.4,.21,.97),smoothstep(.48,.8,lip));
      }else if(v.y<0. && abs(v.x)<.8){
        float strand=v.x*7.+.23*sin(8.*v.y+v.x*7.+pulse);
        float len=1.65+.78*cos(floor(strand+.5)*7.);
        float width=clamp(fwidth(strand),.04,.5);
        a+=.88*(1.-smoothstep(.07,.1+width,abs(fract(strand+.5)-.5)))*(1.-smoothstep(len-.56,len,-v.y));
        col=vec3(1.,.52,.87);
      }
      gl_FragColor=vec4(col,min(a,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.name = 'Drifting jellyfish'
  scene.add(mesh)
}
