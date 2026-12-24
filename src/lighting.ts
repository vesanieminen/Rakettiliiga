import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { randomStream } from './scenery'
import { halfWidth, back } from './goal'

// Grain in world units. The same normal and roughness tile is used on the
// central pitch and inside both nets so the material continues across seams.
export function finishMaps(turf: boolean, glossy: boolean) {
  const n = 256,
    bytes = new Uint8Array(4 * n * n)
  const random = randomStream(4196)
  const noise = Float32Array.from({ length: n * n }, () => random() - 0.5)
  const at = (x: number, y: number) => noise[(x & 255) + n * (y & 255)]
  const strength = turf ? 78 : glossy ? 8 : 26
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = i >> 8
    const fiber = (at(x, y) + at(x, y + 1) + at(x, y + 2) + at(x, y + 3)) * 0.5
    const cut = (y % 64 < 2 || x % 128 < 2) && !turf
    bytes[i * 4] = 128 + strength * (at(x - 1, y) - at(x + 1, y))
    bytes[i * 4 + 1] = Math.min(
      255,
      Math.max(0, (glossy ? 160 : turf ? 220 : 194) + fiber * 62 + (cut ? 20 : 0)),
    )
    bytes[i * 4 + 2] = 128 + strength * fiber * 0.66
    bytes[i * 4 + 3] = 255
  }
  const tile = new T.DataTexture(bytes, n, n, T.RGBAFormat)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.generateMipmaps = true
  tile.repeat.set((2 * halfWidth) / 4, (2 * back) / 4)
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}

export function physicalFloor(
  geo: T.BufferGeometry,
  paint: T.Texture,
  tile: T.Texture,
  dimensions: string,
  inset: boolean,
  glossy: boolean,
  turf: boolean,
) {
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, 0.5 + pos.getX(i) / (halfWidth * 2), 0.5 - pos.getZ(i) / (back * 2))
  if (inset) geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({
    map: paint,
    roughnessMap: tile,
    roughness: turf ? 1 : glossy ? 0.54 : 0.87,
    metalness: turf ? 0.01 : glossy ? 0.17 : 0.09,
    side: inset ? T.DoubleSide : T.BackSide,
  })
  mat.customProgramCacheKey = () => 'pitch-' + Number(inset) + '-' + Number(turf)
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 fieldPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfieldPoint=position;',
      )
    shader.fragmentShader =
      'varying vec3 fieldPoint;\n' +
      dimensions +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 p=fieldPoint;
        if(p.y>1.65)discard;
        ${inset ? '' : 'if(abs(p.z)>endWall-bend && abs(p.x)<post+10.)discard;'}
        #include <map_fragment>
        vec3 grain=texture2D(roughnessMap,vRoughnessMapUv).rgb;
        diffuseColor.rgb*=(1.+(grain.b-.5)*1.48+(grain.r-.5)*.8)*(1.-.7*smoothstep(.35,1.6,p.y));
        vec3 dye=p.z<0.?vec3(1.,.165,.09):vec3(.13,1.,.69);
        totalEmissiveRadiance+=dye*(1.6*exp(-abs(p.y-1.42)*33.)+.1*exp(-abs(p.y-1.42)*5.));
        // Light spilling from the two metal goal frames.
        float distToFrame=length(vec2(abs(p.x)-post,abs(p.z)-endWall));
        totalEmissiveRadiance+=dye*(.9*exp(-distToFrame*.44)+.12*exp(-abs(abs(p.z)-endWall)*.15)*(1.-smoothstep(post,post+6.,abs(p.x))));
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(grain.r-.5,0.,grain.b-.5));
      `,
        )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  return mesh
}

// A downsampled reflected view only for polished surfaces. Mip levels
// blur reflections over distance. Dry turf and grit need no second pass.
export function wetReflection(gloss: number, tile: T.Texture, surfaces: T.Mesh[]) {
  const mirror = new Reflector(new T.PlaneGeometry(halfWidth * 2 - 15, 192 - 15), {
    textureWidth: 576,
    textureHeight: 320,
    clipBias: 0.001,
    multisample: 0,
  })
  mirror.rotation.x = -Math.PI / 2
  mirror.position.y = 0.016
  const target = mirror.getRenderTarget()
  target.texture.generateMipmaps = true
  target.texture.minFilter = T.LinearMipmapLinearFilter
  const mat = mirror.material as T.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  mat.uniforms.finish = { value: tile }
  mat.uniforms.gloss = { value: gloss }
  mat.vertexShader = `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 wp;
    void main(){vUv=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  mat.fragmentShader = `varying vec4 vUv;varying vec3 wp;
    uniform sampler2D tDiffuse,finish;uniform float gloss;
    void main(){
      vec2 uv=vUv.xy/vUv.w;
      vec3 wave=texture2D(finish,wp.xz*.18).rgb-.5;
      vec3 viewDir=normalize(cameraPosition-wp);
      float rim=pow(1.-abs(viewDir.y),3.);
      float fade=1.-smoothstep(.85,1.,max(abs(wp.x)/64.5,abs(wp.z)/88.5));
      vec3 reflected=textureLod(tDiffuse,uv+wave.rb*vec2(.11,.38),1.05+wave.g*2.+rim*.7).rgb;
      gl_FragColor=vec4(reflected,gloss*fade*(.22+.43*rim));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  mirror.renderOrder = -5
  const reflect = mirror.onBeforeRender
  mirror.onBeforeRender = function (...args) {
    for (const mesh of surfaces) mesh.visible = false
    try {
      reflect.apply(this, args)
    } finally {
      for (const mesh of surfaces) mesh.visible = true
    }
  }
  return mirror
}

export function venueLighting(renderer: T.WebGLRenderer, arena: T.Scene) {
  // Capture the actual stadium once. Large highlights above the sidelines
  // make the shoulder lines readable on the dark finishes.
  const generator = new T.PMREMGenerator(renderer)
  const softbox = new T.MeshBasicMaterial({ color: new T.Color(5.5, 5.7, 6.1), side: T.DoubleSide })
  const strip = new T.PlaneGeometry(3, 76)
  const rig = new T.Group()
  for (const s of [-1, 1]) {
    const panel = new T.Mesh(strip, softbox)
    panel.position.set(44 * s, 39, 0)
    panel.lookAt(0, 0, 0)
    rig.add(panel)
  }
  arena.add(rig)
  const env = generator.fromScene(arena, 0, 0.2, 650, { size: 256, position: new T.Vector3(0, 5, 0) })
  arena.remove(rig)
  strip.dispose()
  softbox.dispose()
  generator.dispose()
  return env
}
