import * as T from 'three'
import { stoneNoise } from './mineral.js'

// Share the mipmapped mineral field. Project from object space on moving
// props and world space on static ground. No new atlas or material groups.
export function surface(options, kind = 'joinery') {
  const mat = new T.MeshStandardMaterial({ roughness: .84, ...options })
  const ground = kind === 'ground', bark = kind === 'bark'
  mat.customProgramCacheKey = () => 'grain/' + kind
  mat.onBeforeCompile = shader => {
    shader.uniforms.grainMap = { value: stoneNoise() }
    shader.vertexShader = 'varying vec3 grainP,grainN;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
      grainN = abs(normal);
      grainP = ${ground ? '(modelMatrix*vec4(transformed,1.)).xyz' : 'position'};
      #include <project_vertex>`)
    shader.fragmentShader = 'varying vec3 grainP,grainN; uniform sampler2D grainMap;\n' +
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec2 coord = ${ground ? 'grainP.xz' : bark ? 'vec2(grainP.x+.68*grainP.z,grainP.y)*vec2(13.,1.8)' : '(grainN.y>.65 ? grainP.xz : (grainN.x>grainN.z ? grainP.zy : grainP.xy))'};
        vec3 broad = texture2D(grainMap,coord*.18).rgb-.5;
        vec3 fine = texture2D(grainMap,coord*.87+.045*broad.rg).rgb-.5;
        float wet = ${ground ? '(1.-smoothstep(.0,.55,abs(grainP.y)+.09*broad.g))' : '0.'};
        float grain = .13*broad.g+.19*fine.g+.08*fine.b;
        ${ground ? '' : 'grain += .027*sin(62.*coord.x+8.*broad.r)*max(0.,1.-fwidth(coord.x)*25.);'}
        diffuseColor.rgb *= (1.+grain)*mix(vec3(1.),vec3(.89,.93,.96),wet)
          + vec3(.10,.03,-.07)*broad.r;
        roughnessFactor = clamp(roughnessFactor+.19*fine.r+.11*broad.g-.33*wet,.43,.98);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 perturb = mat3(viewMatrix)*vec3(fine.g,broad.g,fine.b);
        normal = normalize(normal+.083*perturb);
      `)
  }
  return mat
}
