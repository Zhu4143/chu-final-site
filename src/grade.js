import { Vector2 } from 'three';

/** Final look: lacquer-red glow behind the subject, slight lens fringe, vignette and film grain. */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uState: { value: 0 },
    uResolution: { value: new Vector2(1, 1) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uState;
    uniform vec2 uResolution;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5;
      float r2 = dot(c, c);
      vec2 shift = c * r2 * .012;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + shift).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - shift).b;

      // A low vermilion haze, strongest where the artefact sits; it cools while dispersed.
      float scatter = 1. - abs(clamp(uState, 0., 2.) - 1.);
      vec2 glowAt = vec2(mix(.18, 0., scatter), .02);
      float glow = exp(-dot(c - glowAt * vec2(1., 1.), c - glowAt) * 5.5);
      col += mix(vec3(.075, .016, .008), vec3(.03, .02, .018), scatter) * glow;

      col *= mix(1., .38, smoothstep(.12, .62, r2 * 1.6));
      float g = hash(vUv * uResolution + fract(uTime * 13.) * 91.) - .5;
      col += g * .018;
      gl_FragColor = vec4(max(col, 0.), 1.);
    }
  `,
};
