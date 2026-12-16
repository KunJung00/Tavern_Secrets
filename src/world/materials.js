// Hand-painted PBR material library.
// Every texture is painted in code at load time (no image files). Each family owns one
// base colour, one normal and one AO+roughness map. Hue comes from vertex colours, so all
// wood in the game is one material, all stone is one material, and so on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Value noise that tiles over u, v in [0, 1) with px by py cells.
function noise(u, v, px, py, s) {
  const x = u * px, y = v * py, ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
  const x0 = (ix % px + px) % px, x1 = (x0 + 1) % px, y0 = (iy % py + py) % py, y1 = (y0 + 1) % py;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (u, v, px, py, s, oct = 3) => {
  let t = 0, amp = 0.5, sum = 0;
  for (let i = 0; i < oct; i++) { t += amp * noise(u, v, px << i, py << i, s + i * 17); sum += amp; amp *= 0.5; }
  return t / sum;
};

// Thin random strokes (scratches, chips), stamped with wrap-around into a float mask.
function strokes(n, count, seed, len, along = null) {
  const out = new Float32Array(n * n);
  for (let k = 0; k < count; k++) {
    let x = hash(k, 1, seed) * n, y = hash(k, 2, seed) * n;
    const a = along === null ? hash(k, 3, seed) * Math.PI : along + (hash(k, 3, seed) - 0.5) * 0.5;
    const L = (0.3 + hash(k, 4, seed)) * len * n;
    for (let t = 0; t < L; t++, x += Math.cos(a), y += Math.sin(a))
      out[((Math.floor(y) % n + n) % n) * n + (Math.floor(x) % n + n) % n] = Math.sin(t / L * Math.PI);
  }
  return out;
}

function texture(data, n, srgb) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// paint(u, v, i) returns [r, g, b, height, roughness, ao].
function build(n, bump, paint) {
  const col = new Uint8Array(n * n * 4), orm = new Uint8Array(n * n * 4), nrm = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const [r, g, b, hh, rough, ao] = paint(x / n, y / n, i);
    col.set([clamp(r) * 255, clamp(g) * 255, clamp(b) * 255, 255], i * 4);
    orm.set([clamp(ao) * 255, clamp(rough) * 255, 255, 255], i * 4);
    h[i] = hh;
  }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * bump;
    const dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * bump;
    const l = Math.hypot(dx, dy, 1);
    nrm.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], i * 4);
  }
  return { map: texture(col, n, true), normalMap: texture(nrm, n), orm: texture(orm, n) };
}

const paints = {
  // Grain runs along u.
  wood() {
    const n = 512, scr = strokes(n, 70, 5, 0.12, 0);
    return build(n, 2.2, (u, v, i) => {
      const warp = fbm(u, v, 3, 5, 11) * 1.6;
      let kx = 0, knot = 0;
      for (let k = 0; k < 5; k++) {
        let du = Math.abs(u - hash(k, 1, 91)), dv = Math.abs(v - hash(k, 2, 91));
        du = Math.min(du, 1 - du) * 0.45; dv = Math.min(dv, 1 - dv);
        const d = Math.hypot(du, dv);
        kx += Math.exp(-d * 22) * 2.2; knot = Math.max(knot, 1 - smooth(0.008, 0.026, d));
      }
      const ring = Math.abs(Math.sin((v * 9 + warp + kx) * Math.PI));
      const dark = Math.pow(1 - ring, 3);
      const fine = noise(u, v, 6, 190, 3), blotch = fbm(u, v, 3, 3, 27);
      const s = scr[i];
      let l = 0.74 + blotch * 0.42 - dark * 0.22 + (fine - 0.5) * 0.22 - knot * 0.3 + s * 0.2;
      return [l * 1.04, l * (0.95 + blotch * 0.08), l * (0.86 + blotch * 0.12), ring * 0.55 + fine * 0.3 - s * 0.4 - knot * 0.3, 0.72 + dark * 0.2 - s * 0.15, 1 - dark * 0.3 - knot * 0.3];
    });
  },
  stone() {
    const n = 512, chips = strokes(n, 55, 8, 0.1);
    return build(n, 3.2, (u, v, i) => {
      const big = fbm(u, v, 3, 3, 41, 4), mid = fbm(u, v, 11, 11, 42), sp = noise(u, v, 128, 128, 43);
      const crack = (1 - smooth(0.004, 0.022, Math.abs(fbm(u, v, 3, 3, 44) - 0.5))) * smooth(0.58, 0.72, noise(u, v, 4, 4, 46));
      const moss = smooth(0.66, 0.84, fbm(u, v, 5, 5, 45)) * 0.6;
      const l = 0.55 + big * 0.62 + (mid - 0.5) * 0.3 + (sp > 0.82 ? 0.14 : sp < 0.12 ? -0.16 : 0) - crack * 0.14 - chips[i] * 0.07;
      return [l * (1.04 - moss * 0.18), l * (0.98 + moss * 0.04), l * (0.96 - moss * 0.22 + (1 - big) * 0.12), big * 0.8 + mid * 0.5 - crack * 0.3 - chips[i] * 0.2, 0.88 + mid * 0.12, 1 - crack * 0.2];
    });
  },
  plaster() {
    const n = 256;
    return build(n, 1.7, (u, v) => {
      const a = fbm(u, v, 3, 3, 51, 4), b = fbm(u, v, 14, 14, 52), stain = smooth(0.55, 0.8, fbm(u, v, 2, 4, 53));
      const crack = (1 - smooth(0.003, 0.014, Math.abs(fbm(u, v, 3, 3, 54) - 0.5))) * smooth(0.6, 0.75, noise(u, v, 3, 3, 55));
      const l = 0.72 + a * 0.4 + (b - 0.5) * 0.18 - stain * 0.2 - crack * 0.26;
      return [l * 1.03, l * 0.97, l * 0.9, a * 0.7 + b * 0.5 - crack * 0.6, 0.95, 1 - crack * 0.3];
    });
  },
  metal() {
    const n = 256, scr = strokes(n, 90, 6, 0.16);
    return build(n, 1.5, (u, v, i) => {
      const a = fbm(u, v, 4, 4, 61, 4), b = noise(u, v, 40, 40, 62), rust = smooth(0.6, 0.8, fbm(u, v, 6, 6, 63)), s = scr[i];
      const l = 0.62 + a * 0.5 + s * 0.42 + (b - 0.5) * 0.14;
      return [l * (1 + rust * 0.3), l * (0.97 - rust * 0.08), l * (0.95 - rust * 0.25), b * 0.5 + a * 0.4 - s * 0.3, 0.46 + rust * 0.4 - s * 0.2, 1];
    });
  },
  fabric() {
    const n = 256;
    return build(n, 1.6, (u, v) => {
      const weave = (Math.sin(u * 128 * Math.PI) * Math.sin(v * 128 * Math.PI)) * 0.5 + 0.5, a = fbm(u, v, 3, 3, 71, 4);
      const thread = noise(u, v, 90, 6, 72) * 0.5 + noise(u, v, 6, 90, 73) * 0.5;
      const l = 0.66 + a * 0.46 + (weave - 0.5) * 0.16 + (thread - 0.5) * 0.24;
      return [l, l * 0.96, l * 0.95, weave * 0.4 + thread * 0.4 + a * 0.5, 0.96, 0.85 + a * 0.15];
    });
  },
  leaf() {
    const n = 256;
    return build(n, 2, (u, v) => {
      const a = fbm(u, v, 6, 6, 81, 3), vein = Math.pow(Math.abs(Math.sin((u * 8 + v * 5 + a * 1.5) * Math.PI)), 8);
      const l = 0.6 + a * 0.62 + vein * 0.18;
      return [l * (0.9 + a * 0.25), l, l * 0.78, a + vein * 0.3, 0.85, 0.75 + a * 0.25];
    });
  },
  // Painted organic surface for food, ceramics, wax and bone.
  painted() {
    const n = 256;
    return build(n, 1.2, (u, v) => {
      const a = fbm(u, v, 4, 4, 95, 4), sp = noise(u, v, 70, 70, 96);
      const l = 0.74 + a * 0.4 + (sp > 0.8 ? 0.1 : sp < 0.14 ? -0.14 : 0);
      return [l * 1.02, l * 0.98, l * 0.93, a + sp * 0.25, 0.62 + a * 0.25, 0.9 + a * 0.1];
    });
  },
  // Ornamental rug, mapped once across the whole piece. Painted in full colour.
  carpet() {
    const n = 512;
    const red = [0.5, 0.075, 0.07], gold = [0.78, 0.53, 0.19], wine = [0.3, 0.035, 0.07];
    return build(n, 1.4, (u, v) => {
      const x = Math.abs(u - 0.5) * 2, y = Math.abs(v - 0.5) * 2, e = Math.max(x, y);
      const a = fbm(u, v, 4, 4, 97, 4), weave = Math.sin(u * n * 1.6) * Math.sin(v * n * 1.6);
      let c = red;
      const lattice = Math.abs(Math.sin((u + v) * 9 * Math.PI) * Math.sin((u - v) * 9 * Math.PI));
      if (lattice > 0.86) c = wine;
      const d = x + y, ang = Math.atan2(y, x), petal = 0.035 * Math.cos(ang * 8);
      if (d < 0.6 + petal) c = gold;
      if (d < 0.54 + petal) c = wine;
      if (d < 0.34 - petal) c = gold;
      if (d < 0.27 - petal) c = red;
      if (d < 0.09) c = gold;
      if (e > 0.76) c = gold;
      if (e > 0.79) c = wine;
      if (e > 0.79 && e < 0.92 && Math.sin((x > y ? v : u) * 34 * Math.PI) * Math.sin((e - 0.79) / 0.13 * Math.PI) > 0.45) c = gold;
      if (e > 0.92) c = gold;
      if (e > 0.95) c = red;
      const l = 0.72 + a * 0.5 + weave * 0.07;
      return [c[0] * l, c[1] * l, c[2] * l, weave * 0.3 + a * 0.6, 0.97, 0.85 + a * 0.15];
    });
  },
};

// Vertex colours also scale emission for lit families (flames, window glass, potions).
const tintEmission = material => {
  material.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  material.customProgramCacheKey = () => 'tint-emission';
  return material;
};

const FAMILY = {
  wood:    { paint: 'wood',    tile: 1.9, props: { normalScale: 0.9 }, gain: 1.22 },
  stone:   { paint: 'stone',   tile: 2.3, props: { normalScale: 1.0 }, gain: 1.2 },
  plaster: { paint: 'plaster', tile: 3.2, props: { normalScale: 0.8 }, gain: 1.1 },
  iron:    { paint: 'metal',   tile: 1.1, props: { metalness: 0.7, normalScale: 0.6 }, gain: 1.25 },
  bronze:  { paint: 'metal',   tile: 1.0, props: { metalness: 0.82, roughness: 0.78, normalScale: 0.5 }, gain: 1.2 },
  fabric:  { paint: 'fabric',  tile: 1.3, props: { normalScale: 0.8, side: THREE.DoubleSide }, gain: 1.15 },
  leaf:    { paint: 'leaf',    tile: 1.0, props: { normalScale: 0.7 }, gain: 1.2 },
  painted: { paint: 'painted', tile: 0.9, props: { normalScale: 0.6 }, gain: 1.13 },
  carpet:  { paint: 'carpet',  fit: true, props: { normalScale: 0.6 }, gain: 1 },
  glass:   { props: { roughness: 0.16, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.16 }, emits: true, gain: 1 },
  glow:    { props: { color: '#1a1a1a', roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.85 }, emits: true, gain: 1 },
};

const sheets = {}, materials = {};
export function material(family) {
  if (materials[family]) return materials[family];
  const F = FAMILY[family], { normalScale, ...props } = F.props;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...props });
  if (F.paint) {
    const t = sheets[F.paint] ??= paints[F.paint]();
    Object.assign(m, { map: t.map, normalMap: t.normalMap, roughnessMap: t.orm, aoMap: t.orm });
    m.normalScale.setScalar(normalScale);
  }
  m.name = family;
  return materials[family] = F.emits ? tintEmission(m) : m;
}

// A surface is what asset code passes instead of a colour: which family, which tint.
const surface = family => (color, strength = 1) => ({ family, color, strength });
export const S = Object.fromEntries(Object.keys(FAMILY).map(f => [f, surface(f)]));

let serial = 0;
const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
const tint = new THREE.Color();

// Adds UVs and vertex colours to one world-space part.
function dress(mesh) {
  const { family, color, strength } = mesh.userData.surface, F = FAMILY[family];
  const src = mesh.geometry;
  const g = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.clearGroups();
  src.computeBoundingBox();
  const bb = src.boundingBox, scale = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld);
  const size = bb.getSize(new THREE.Vector3()).multiply(scale).toArray();
  // Texture u follows the part's longest side, so wood grain runs along planks and posts.
  let long = size.indexOf(Math.max(...size));
  if (mesh.userData.grain !== undefined) long = mesh.userData.grain;
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2), col = new Float32Array(pos.count * 3);
  serial++;
  const ou = hash(serial, 1, 3), ov = hash(serial, 2, 3);
  const vary = F.emits || F.fit ? 1 : 0.84 + hash(serial, 3, 3) * 0.3;
  tint.set(color).multiplyScalar(F.gain * vary * strength);
  const sc = scale.toArray();
  for (let t = 0; t < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); c.fromBufferAttribute(pos, t + 2);
    nn.subVectors(c, b).cross(v.subVectors(a, b));
    const n = [Math.abs(nn.x * sc[1] * sc[2]), Math.abs(nn.y * sc[0] * sc[2]), Math.abs(nn.z * sc[0] * sc[1])];
    const face = n.indexOf(Math.max(...n));
    let [p, q] = [0, 1, 2].filter(k => k !== face);
    if (q === long) [p, q] = [q, p];
    for (let k = 0; k < 3; k++) {
      const P = [pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k)], o = (t + k) * 2;
      if (F.fit) {
        uv[o] = (P[0] - bb.min.x) / (bb.max.x - bb.min.x); uv[o + 1] = (P[2] - bb.min.z) / (bb.max.z - bb.min.z);
      } else {
        const tile = F.tile ?? 1;
        uv[o] = P[p] * sc[p] / tile + ou; uv[o + 1] = P[q] * sc[q] / tile + ov;
      }
      // Painted-in shading: parts darken slightly toward their underside.
      const rise = (P[1] - bb.min.y) / Math.max(1e-4, bb.max.y - bb.min.y);
      const k2 = F.emits || F.fit ? 1 : 0.78 + 0.26 * smooth(0, 0.75, rise);
      col.set([tint.r * k2, tint.g * k2, tint.b * k2], (t + k) * 3);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Merge every mesh under root into one mesh per material, to keep draw calls low.
// Meshes with a surface get textured; plain-colour meshes (characters) pass through.
export function bake(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const s = o.userData.surface, m = s ? material(s.family) : o.material;
    let g;
    if (s) g = dress(o);
    else {
      g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      g.clearGroups();
    }
    g.applyMatrix4(o.matrixWorld);
    const key = m.uuid + o.castShadow;
    if (!buckets.has(key)) buckets.set(key, { material: m, cast: o.castShadow, list: [] });
    buckets.get(key).list.push(g);
  });
  const out = new THREE.Group();
  for (const { material, cast, list } of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    list.forEach(g => g.dispose());
    m.castShadow = cast; m.receiveShadow = true; out.add(m);
  }
  return out;
}
