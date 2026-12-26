import * as T from 'three'

// Motion runs in arena space, before projection into any player's view.
// Compile only the paths used by this venue. Static vertices use tag zero.
const paths = {
  train: 'p.z += a.x * (72. * sin(t * .29) - 45.);',
  gondola: `
    float x = 35. * sign(a.x) + 34. * sin(t * .23 + a.z);
    p.x += x - a.x;
    p.y += 25. + 23. * (x / 77.) * (x / 77.) - a.y;
    p.z += .035 * min(0.,p.y - 25. - 23.*x*x/5929.) * sin(t*1.6+a.z);`,
  beacon: `
    float angle=t*1.42+a.x;
    float facing=dot(normalize(cameraPosition.xz-a.xy),vec2(cos(angle),sin(angle)));
    vColor.rgb *= .63+2.2*pow(max(0.,facing),10.);`,
  panel: `
    float angle = .42*sin(t*.18) * a.x;
    p.xy = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * (p.xy-a.yz) + a.yz;`,
  harbour: `
    float angle=.115*sin(.077*t+a.x);
    p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
    p.y+=.55*sin(t*1.35+a.x);`,
  boat: `
    float phase = t*1.7 + a.x;
    float roll = .052*sin(phase);
    p.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * (p.xy-a.xy) + a.xy;
    p.y += .44*sin(phase+.8);
    p.x += a.z * 9.*sin(t*.19);`,
  glint: 'p.x += 3.*sin(t*1.2+a.x); p.y += .17*sin(t*2.+a.x);',
  kelp: 'p.x += max(0.,p.y-a.y)*.17*sin(t*1.35+a.x*.3+p.y*.14);',
  tree: 'p.x += .026*max(0.,p.y-a.y)*sin(t*1.4+a.x*.12+a.z*.07);',
  frond: 'p.y += .09*length(p.xz-a.xz)*sin(t*1.9+p.x*.15+p.z*.22);',
  crane: `
    float phase=t*.49+a.x;
    p.x += 6.*sin(phase*.55);
    p.y += clamp((32.5-p.y)/12.,0.,1.)*5.5*sin(phase);`,
  ember: `
    float u=fract(t*a.z+a.x);
    p.y += 17.*u;
    p.x += 10.*u*u + sin(u*9.+a.x*28.)*1.6;
    vColor.rgb *= (1.-smoothstep(.55,1.,u))*1.65;`,
  leaf: `
    float u=fract(a.x+t*a.y);
    p.y -= u*43.;
    p.x += sin(u*21.+a.z)*2.7 + 4.*u;
    p.z += cos(u*24.+a.z)*2.;`,
  rain: 'p.y -= 95.*fract(a.x+t*a.y);',
  fish: `
    float phase = a.x + t*a.y;
    float beat = t*6. + a.x*113.;
    float radius = a.z + sin(beat)*max(0.,-p.x)*.34;
    float along = sign(a.y)*p.x;
    p = vec3(radius*sin(phase)+along*cos(phase),
      p.y+3.*sin(t*.73+a.x*5.)+.42*sin(beat),
      radius*cos(phase)-along*sin(phase));`,
  bubble: `
    p.y += 88.*fract(a.x+t*a.y);
    p.x += sin(t*1.4+a.z)*1.3;`,
  gull: `
    p.y += abs(p.x-a.x)*.48*sin(t*4.4+a.z) + 3.*sin(t*.8+a.z);
    p.x += a.y*68.*sin(.17*t+a.z);`,
}
export type Motion = keyof typeof paths

export class AnimationBatch {
  private kinds: Motion[] = []
  private tags: number[] = []
  private current = [0, 0, 0, 0]

  set(kind?: Motion, x = 0, y = 0, z = 0) {
    if (kind && !this.kinds.includes(kind)) this.kinds.push(kind)
    this.current = [kind ? this.kinds.indexOf(kind) + 1 : 0, x, y, z]
  }
  vertex(index: number) {
    if (!this.current[0]) return
    while (this.tags.length < index * 4) this.tags.push(0)
    this.tags.push(...this.current)
  }
  apply(geo: T.BufferGeometry, mat: T.MeshBasicMaterial, clock: T.IUniform<number>) {
    if (!this.kinds.length) return
    const tags = new Float32Array(geo.attributes.position.count * 4)
    tags.set(this.tags)
    geo.setAttribute('motion', new T.BufferAttribute(tags, 4))
    const code = this.kinds.map((kind, i) => `if(motion.x==${i + 1}.){ ${paths[kind]} }`).join('\n')
    const key = this.kinds.join(',')
    mat.customProgramCacheKey = () => key
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = clock
      shader.vertexShader =
        'uniform float seconds; attribute vec4 motion;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          vec3 p = position;
          vec3 a = motion.yzw;
          float t = seconds;
          ${code}
          vec3 transformed = p;`,
        )
    }
  }
}
