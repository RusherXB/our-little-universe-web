export const presets = {
  cinematic: {
    title: 'Cinematic',
    scale: 1,
    shadow: 4096,
    shadowSpan: 104,
    aoSamples: 8,
    reflection: 0.5,
    interval: 1 / 36,
    caustics: 2,
    density: 1,
    shafts: 12
  },
  balanced: {
    title: 'Balanced',
    scale: 0.9,
    shadow: 2048,
    shadowSpan: 92,
    aoSamples: 4,
    reflection: 0.33,
    interval: 1 / 20,
    caustics: 1,
    density: 0.62,
    shafts: 6
  },
  performance: {
    title: 'Performance',
    scale: 0.76,
    shadow: 1024,
    shadowSpan: 76,
    aoSamples: 0,
    reflection: 0,
    interval: Infinity,
    caustics: 0,
    density: 0.32,
    shafts: 0
  }
}

export function qualityFor(name) {
  return Object.hasOwn(presets, name) ? presets[name] : presets.cinematic
}

// Each frame keep only the nearest contributors. Uniform storage is stable
// even when a shoal, flock or boat moves into range on the same frame.
export function actorField(capacity) {
  const data = new Float32Array(capacity * 4)
  const distances = new Float32Array(capacity)
  let x = 0,
    z = 0
  return {
    uniform: { value: data },
    begin(p) {
      x = p.x
      z = p.z
      data.fill(0)
      distances.fill(Infinity)
    },
    add(ax, ay, az, strength = 1) {
      const d = (ax - x) ** 2 + (az - z) ** 2
      if (d >= distances[capacity - 1] || strength <= 0) return
      let i = capacity - 1
      while (i > 0 && distances[i - 1] > d) {
        distances[i] = distances[i - 1]
        for (let k = 0; k < 4; k++) data[i * 4 + k] = data[i * 4 + k - 4]
        i--
      }
      distances[i] = d
      data[4 * i] = ax
      data[4 * i + 1] = ay
      data[4 * i + 2] = az
      data[4 * i + 3] = strength
    }
  }
}

export function createContacts() {
  const dry = actorField(4),
    wet = actorField(8)
  return {
    dry,
    wet,
    lamps: [],
    quality: presets.cinematic,
    begin(p) {
      dry.begin(p)
      wet.begin(p)
    }
  }
}

export const bendGLSL = /*glsl*/ `
uniform vec4 walkers[4];
vec3 bendAt(vec3 point){
  vec3 move=vec3(0.);
  for(int j=0;j<4;j++){
    vec3 delta=point-walkers[j].xyz;
    float force=walkers[j].w*(1.-smoothstep(.08,1.02,length(delta)));
    move+=vec3(delta.x, -.92,delta.z)*force;
  }
  return clamp(move,vec3(-1.),vec3(1.));
}
`
