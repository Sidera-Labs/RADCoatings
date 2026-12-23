// A physical material that can hold two finishes at once and sweep from one to the other.
import * as THREE from 'three';

// color, metalness, roughness, clear coat, flake sparkle, surface texture, grime
export const FINISH = {
  gloss:    { metal: .05, rough: .42, coat: 1,   flake: 0,   grain: 0 },
  satin:    { metal: .12, rough: .5,  coat: .12, flake: 0,   grain: 0 },
  textured: { metal: 0,   rough: .8,  coat: 0,   flake: 0,   grain: 1 },
  metallic: { metal: .72, rough: .42, coat: 1,   flake: .5,  grain: 0 },
  candy:    { metal: 1,   rough: .26, coat: 1,   flake: .12, grain: 0 },
};
export const RAW = {
  tired:    { color: '#8d8f90', metal: .55, rough: .62, coat: 0, flake: 0, grain: .35, grime: 1 },
  bare:     { color: '#c9ccce', metal: 1,   rough: .36, coat: 0, flake: 0, grain: .12, grime: 0 },
  polished: { color: '#eceeef', metal: 1,   rough: .08, coat: 0, flake: 0, grain: 0,   grime: 0 },
};

const KEYS = ['metal', 'rough', 'coat', 'flake', 'grain', 'grime'];
export function powderMaterial(shared) {
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .045 });
  const u = { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() } };
  for (const k of KEYS) { u[k + 'A'] = { value: 0 }; u[k + 'B'] = { value: 0 }; }
  Object.assign(u, shared);
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vWorld = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObj; varying vec3 vWorld;
        uniform vec3 cA, cB; uniform float uSweep, uHeat, uDust, ${KEYS.flatMap(k => [k + 'A', k + 'B']).join(', ')};
        float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ return .5*vn(p)+.25*vn(p*2.1)+.125*vn(p*4.3)+.0625*vn(p*8.7); }
        float kSweep, kEdge, gGrime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float front = vWorld.x * .8 + vWorld.y * .35 + (fbm(vWorld * 5.) - .47) * .5;
        kSweep = 1. - smoothstep(uSweep - .14, uSweep + .02, front);
        kEdge = kSweep * (1. - kSweep) * 4.;
        gGrime = mix(grimeA, grimeB, kSweep);
        diffuseColor.rgb = mix(cA, cB, kSweep);
        float muck = gGrime * smoothstep(.38, .62, fbm(vObj * 3.2));
        float scuff = gGrime * smoothstep(.62, .7, fbm(vec3(vObj.xy * 26., vObj.z * 5.))) * smoothstep(.86, .98, length(vObj.xy)) * smoothstep(.26, .31, vObj.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .065, .05), muck * .82);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62), scuff);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(roughA, roughB, kSweep), .95, max(uDust * kSweep, muck * .8));`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = mix(metalA, metalB, kSweep) * (1. - max(uDust * kSweep, muck));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float px = length(fwidth(vObj));
        float gr = mix(grainA, grainB, kSweep);
        vec3 gp = vObj * 120.;
        vec3 bump = vec3(vn(gp), vn(gp + 17.), vn(gp + 41.)) - .5;
        normal = normalize(normal + bump * gr * .55 * smoothstep(.03, .004, px));
        float fl = mix(flakeA, flakeB, kSweep) * (1. - uDust);
        vec3 cell = floor(vObj * 210.);
        vec3 fk = vec3(h13(cell), h13(cell + 9.1), h13(cell + 23.7)) - .5;
        normal = normalize(normal + fk * fl * smoothstep(.012, .002, px) * .55);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hot = uHeat * (.55 + .45 * smoothstep(-1.2, 1., -vWorld.y + fbm(vWorld * 2.)));
        totalEmissiveRadiance += vec3(1., .2, .02) * hot * .1 + cB * kEdge * .12;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat = mix(coatA, coatB, kSweep) * (1. - max(uDust * kSweep, muck));`);
  };
  return m;
}

export function setSide(mat, side, spec) {
  const u = mat.userData.u;
  u['c' + side].value.set(spec.color);
  for (const k of KEYS) u[k + side].value = spec[k] ?? 0;
}
export function lerpSide(mat, side, a, b, t) {
  const u = mat.userData.u;
  u['c' + side].value.set(a.color).lerp(new THREE.Color(b.color), t);
  for (const k of KEYS) u[k + side].value = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
}
